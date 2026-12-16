from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class PreferencesUpdate(BaseModel):
    mmr_min: int | None = Field(default=None, ge=0)
    mmr_max: int | None = Field(default=None, ge=0)
    preferred_region: str | None = Field(default=None, max_length=32)
    preferred_language: str | None = Field(default=None, max_length=16)
    mic_required: bool | None = None

    @model_validator(mode="after")
    def valid_range(self) -> PreferencesUpdate:
        if self.mmr_min is not None and self.mmr_max is not None and self.mmr_min > self.mmr_max:
            raise ValueError("mmr_min must not exceed mmr_max")
        if "mic_required" in self.model_fields_set and self.mic_required is None:
            raise ValueError("mic_required cannot be null")
        return self


class ProfileUpdate(BaseModel):
    nickname: str | None = Field(default=None, min_length=1, max_length=40)
    avatar_url: str | None = Field(default=None, max_length=2048)
    age: int | None = Field(default=None, ge=1, le=120)
    language: str | None = Field(default=None, max_length=16)
    play_style: str | None = Field(default=None, max_length=100)
    has_microphone: bool | None = None
    steam_id: str | None = Field(default=None, min_length=1, max_length=32, pattern=r"^[^\s/]+$")
    mmr: int | None = Field(default=None, ge=0)
    rank: str | None = Field(default=None, max_length=32)
    region: str | None = Field(default=None, max_length=32)
    bio: str | None = Field(default=None, max_length=500)
    is_searching: bool | None = None
    role_codes: list[str] | None = Field(default=None, max_length=5)
    preferences: PreferencesUpdate | None = None

    @field_validator("nickname", mode="before")
    @classmethod
    def trim_nickname(cls, value: str | None) -> str | None:
        if isinstance(value, str):
            return value.strip()
        return value

    @model_validator(mode="after")
    def reject_null_non_nullable_fields(self) -> ProfileUpdate:
        for field in ("nickname", "is_searching", "steam_id"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class PreferencesRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    mmr_min: int | None
    mmr_max: int | None
    preferred_region: str | None
    preferred_language: str | None
    mic_required: bool


class RoleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    code: str
    name: str


class PublicProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    nickname: str
    avatar_url: str | None
    age: int | None
    language: str | None
    play_style: str | None
    has_microphone: bool | None
    mmr: int | None
    rank: str | None
    region: str | None
    bio: str | None
    is_searching: bool
    created_at: datetime
    updated_at: datetime
    preferred_roles: list[RoleRead]


class ProfileRead(PublicProfileRead):
    steam_id: str | None
    preferences: PreferencesRead | None
