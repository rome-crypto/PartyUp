from starlette.staticfiles import StaticFiles

from app.main import app as api

site = StaticFiles(directory="dist", html=True)


async def app(scope, receive, send):
    # На Render один порт для сайта и API. Запуск и остановку обрабатывает FastAPI.
    if scope["type"] == "http" and not scope["path"].startswith("/api/"):
        await site(scope, receive, send)
    else:
        await api(scope, receive, send)
