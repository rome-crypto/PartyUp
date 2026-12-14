import time
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.core import security
from app.core.config import Settings


def test_settings_require_secret_even_in_debug(monkeypatch) -> None:
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    monkeypatch.delenv("DEBUG", raising=False)
    for debug in (False, True):
        with pytest.raises(ValidationError, match="JWT_SECRET_KEY"):
            Settings(_env_file=None, debug=debug)
    monkeypatch.setenv("LIMITS__IP", "123")
    config = Settings(_env_file=None, jwt_secret_key="a" * 32)
    assert config.debug is False
    assert config.limits.ip == 123
    monkeypatch.setenv("LIMITS__IP", "0")
    with pytest.raises(ValidationError):
        Settings(_env_file=None, jwt_secret_key="a" * 32)


@pytest.fixture
def jwt_secret(monkeypatch: pytest.MonkeyPatch) -> str:
    secret = "test-jwt-secret-0123456789abcdef0123456789abcdef0123456789abcdef"
    monkeypatch.setattr(security.settings, "jwt_secret_key", secret)
    return secret


def test_access_token_round_trip(jwt_secret: str) -> None:
    user_id = uuid4()
    token_id = uuid4()
    token = security.create_access_token(
        user_id,
        token_id,
        datetime.now(UTC) + timedelta(minutes=5),
    )

    assert security.decode_access_token(token) == (user_id, token_id)


def test_invalid_access_tokens_are_rejected(jwt_secret: str) -> None:
    claims = {
        "sub": str(uuid4()),
        "jti": str(uuid4()),
        "iat": int(time.time()),
        "exp": int((datetime.now(UTC) + timedelta(minutes=5)).timestamp()),
    }
    missing_iat = claims.copy()
    missing_iat.pop("iat")
    missing_jti = claims.copy()
    missing_jti.pop("jti")
    missing_exp = claims.copy()
    missing_exp.pop("exp")
    invalid_subject = claims | {"sub": "not-a-uuid"}
    invalid_token_id = claims | {"jti": []}
    expired = claims | {"exp": int((datetime.now(UTC) - timedelta(minutes=5)).timestamp())}
    invalid_tokens = [
        jwt.encode(claims, "wrong-signing-secret-with-32-characters", algorithm="HS256"),
        jwt.encode(claims, jwt_secret, algorithm="HS384"),
        jwt.encode(missing_iat, jwt_secret, algorithm="HS256"),
        jwt.encode(missing_jti, jwt_secret, algorithm="HS256"),
        jwt.encode(missing_exp, jwt_secret, algorithm="HS256"),
        jwt.encode(invalid_subject, jwt_secret, algorithm="HS256"),
        jwt.encode(invalid_token_id, jwt_secret, algorithm="HS256"),
        jwt.encode(expired, jwt_secret, algorithm="HS256"),
        "not.a.jwt",
    ]

    for token in invalid_tokens:
        with pytest.raises(HTTPException) as error:
            security.decode_access_token(token)

        assert error.value.status_code == 401
