import pytest
from pydantic import ValidationError

from app.modules.profiles.schemas import ProfileUpdate


def test_profile_size_limits() -> None:
    roles = ["carry", "mid", "offlane", "soft_support", "hard_support"]
    ProfileUpdate(bio="я" * 500, role_codes=roles)
    with pytest.raises(ValidationError):
        ProfileUpdate(bio="я" * 501)
    with pytest.raises(ValidationError):
        ProfileUpdate(role_codes=[*roles, "mid"])


def test_profile_nickname_trims_outer_whitespace_and_preserves_internal_spaces() -> None:
    profile = ProfileUpdate.model_validate({"nickname": "  Player One\t"})

    assert profile.nickname == "Player One"


@pytest.mark.parametrize("nickname", ["", " ", "\t\n"])
def test_profile_nickname_rejects_blank_values(nickname: str) -> None:
    with pytest.raises(ValidationError):
        ProfileUpdate.model_validate({"nickname": nickname})


def test_partial_profile_update_can_omit_nickname() -> None:
    profile = ProfileUpdate.model_validate({"region": "EU West"})

    assert profile.nickname is None


def test_profile_nickname_accepts_frontend_limit_of_40_characters() -> None:
    profile = ProfileUpdate.model_validate({"nickname": "x" * 40})

    assert profile.nickname == "x" * 40


def test_profile_nickname_rejects_more_than_40_characters() -> None:
    with pytest.raises(ValidationError):
        ProfileUpdate.model_validate({"nickname": "x" * 41})
