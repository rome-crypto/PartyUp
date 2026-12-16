from functools import lru_cache

from pydantic import BaseModel, PositiveInt, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class RateLimits(BaseModel):
    ip: PositiveInt = 600
    account: PositiveInt = 300
    search: PositiveInt = 60
    profile: PositiveInt = 10
    blocks: PositiveInt = 30
    likes: PositiveInt = 60
    messages: PositiveInt = 60
    reports: PositiveInt = 5
    registration: PositiveInt = 5
    login: PositiveInt = 10
    failed_pair: PositiveInt = 5
    challenge: PositiveInt = 10


class Settings(BaseSettings):
    app_name: str = "PartyUp API"
    app_version: str = "0.1.0"
    debug: bool = False
    limits: RateLimits = RateLimits()
    max_body_bytes: PositiveInt = 65536

    database_url: str = "postgresql+asyncpg://partyup:partyup@localhost:5432/partyup"

    frontend_url: str = "http://localhost:5173"
    jwt_secret_key: str | None = None
    access_token_minutes: int = 24 * 60

    model_config = SettingsConfigDict(
        env_file=".env",
        env_nested_delimiter="__",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def require_production_jwt_secret(self) -> Settings:
        if not self.jwt_secret_key or len(self.jwt_secret_key) < 32:
            raise ValueError("JWT_SECRET_KEY must be set to at least 32 characters")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
