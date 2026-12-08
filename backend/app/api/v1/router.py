from fastapi import APIRouter

from app.modules.accounts.router import router as accounts_router
from app.modules.auth.router import router as auth_router
from app.modules.chat.router import router as chat_router
from app.modules.discovery.router import router as discovery_router
from app.modules.matches.router import router as matches_router
from app.modules.moderation.router import router as moderation_router
from app.modules.profiles.router import router as profiles_router

router = APIRouter()

router.include_router(auth_router)
router.include_router(accounts_router)
router.include_router(profiles_router)
router.include_router(discovery_router)
router.include_router(matches_router)
router.include_router(chat_router)
router.include_router(moderation_router)


@router.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok"}
