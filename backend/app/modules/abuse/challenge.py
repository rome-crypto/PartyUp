import hashlib
import hmac
import logging
from datetime import datetime
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, Field

from app.modules.abuse.services import _subject_hash

logger = logging.getLogger(__name__)
LIFETIME = 120


class Proof(BaseModel):
    expires: int = Field(ge=0, le=2**53)
    challenge: str = Field(pattern=r"^[a-f0-9]{64}$")
    nonce: int = Field(ge=0, le=2**53)


class ProofChallenge(BaseModel):
    code: Literal["proof_required"] = "proof_required"
    challenge: str
    expires: int = Field(description="Unix-время истечения задачи в секундах")
    bits: int = Field(description="Число нулевых старших битов SHA-256", ge=16, le=22)


class ProofRequired(BaseModel):
    detail: ProofChallenge


def require_proof(
    proof: Proof | None, pair_hash: str, last_error: datetime, now: datetime, excess: int
) -> None:
    # После проверки пароля последняя ошибка изменится или история будет очищена.
    # Поэтому тот же ответ не даёт второй попытки даже в другом процессе.
    bits = min(22, 16 + excess)
    timestamp = int(now.timestamp())

    def sign(expires: int) -> str:
        value = f"{pair_hash}:{last_error.isoformat()}:{bits}:{expires}"
        return _subject_hash("login-proof", value)

    if proof and timestamp < proof.expires <= timestamp + LIFETIME:
        if hmac.compare_digest(sign(proof.expires), proof.challenge):
            digest = hashlib.sha256(f"{proof.challenge}:{proof.nonce}".encode()).digest()
            if int.from_bytes(digest, "big") < 1 << (256 - bits):
                return

    logger.warning("login_proof_required bits=%d", bits)
    expires = timestamp + LIFETIME
    raise HTTPException(
        status_code=403,
        detail=ProofChallenge(challenge=sign(expires), expires=expires, bits=bits).model_dump(),
        headers={"Cache-Control": "no-store"},
    )
