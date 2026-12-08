from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "PartyUp API"
    app_version: str = "0.1.0"
    debug: bool = True

    database_url: str = "postgresql+asyncpg://partyup:partyup@localhost:5432/partyup"

    frontend_url: str = "http://localhost:5173"
    jwt_secret_key: str | None = None
    access_token_minutes: int = 60

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def require_production_jwt_secret(self) -> Settings:
        if not self.debug and (not self.jwt_secret_key or len(self.jwt_secret_key) < 32):
            raise ValueError(
                "JWT_SECRET_KEY must be set to at least 32 characters when DEBUG is false"
            )
        if self.debug and not self.jwt_secret_key:
            self.jwt_secret_key = "local-development-only-secret-not-for-production"
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
