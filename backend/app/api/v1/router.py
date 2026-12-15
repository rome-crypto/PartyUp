from fastapi import APIRouter
from pydantic import BaseModel

from app.modules.accounts.router import router as accounts_router
from app.modules.auth.router import router as auth_router
from app.modules.chat.router import router as chat_router
from app.modules.discovery.router import router as discovery_router
from app.modules.matches.router import router as matches_router
from app.modules.moderation.router import router as moderation_router
from app.modules.profiles.router import router as profiles_router


class ErrorResponse(BaseModel):
    detail: str


router = APIRouter()

# Общие ответы для OpenAPI. Health не расходует лимит запросов.
for module in (
    auth_router,
    accounts_router,
    profiles_router,
    discovery_router,
    matches_router,
    chat_router,
    moderation_router,
):
    router.include_router(
        module,
        responses={
            413: {"model": ErrorResponse, "description": "Превышен размер тела запроса"},
            429: {
                "model": ErrorResponse,
                "description": "Превышен лимит запросов",
                "headers": {
                    "Retry-After": {
                        "description": "Через сколько секунд можно повторить запрос",
                        "schema": {"type": "integer", "minimum": 1},
                    }
                },
            },
        },
    )


@router.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok"}
