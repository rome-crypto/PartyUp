from fastapi import HTTPException, Request
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.config import settings
from app.db.session import SessionFactory
from app.modules.abuse.services import enforce_rate_limit


def _error(request: Request, status: int, detail: str, headers=None) -> JSONResponse:
    response = JSONResponse({"detail": detail}, status, headers)
    if request.headers.get("origin") == settings.frontend_url:
        response.headers["Access-Control-Allow-Origin"] = settings.frontend_url
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Access-Control-Expose-Headers"] = "Retry-After"
        response.headers["Vary"] = "Origin"
    return response


class RequestLimits:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope, receive)
        if not (request.method == "GET" and scope["path"] == "/api/v1/health"):
            ip = request.client.host if request.client else "unknown"
            try:
                async with SessionFactory() as session:
                    await enforce_rate_limit(
                        session, scope="ip", subject=ip, limit=settings.limits.ip
                    )
            except HTTPException as error:
                response = _error(request, error.status_code, error.detail, error.headers)
                await response(scope, receive, send)
                return

        # Проверяем фактический размер, включая запросы без Content-Length.
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > settings.max_body_bytes:
                response = _error(request, 413, "Request body too large")
                await response(scope, receive, send)
                return
            body.extend(chunk)
            if not message.get("more_body"):
                break

        delivered = False

        async def replay():
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": bytes(body)}

        await self.app(scope, replay, send)
