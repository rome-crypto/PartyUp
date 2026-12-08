from sqlalchemy.orm import configure_mappers

from app.db.base import Base
from app.modules.accounts.models import User  # noqa: F401  # noqa: F401
from app.modules.profiles.models import (
    GameRole,
    PlayerPreference,
    PlayerProfile,
    player_roles,
)


def test_matchmaking_tables_are_registered():
    expected = {
        "users",
        "player_profiles",
        "game_roles",
        "player_roles",
        "player_preferences",
    }
    assert expected.issubset(Base.metadata.tables)


def test_game_roles_have_stable_codes():
    assert list(GameRole.__table__.primary_key.columns.keys()) == ["code"]
    assert GameRole.__table__.c.sort_order.unique


def test_profile_matchmaking_relationships():
    configure_mappers()
    assert PlayerProfile.preferences.property.uselist is False
    assert PlayerProfile.preferred_roles.property.secondary is player_roles
    assert PlayerPreference.profile.property.back_populates == "preferences"
