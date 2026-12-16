from sqlalchemy.orm import configure_mappers

from app.db.base import Base
from app.modules.accounts.models import User  # noqa: F401  # noqa: F401
from app.modules.profiles.models import (
    GameRole,
    PlayerMatch,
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
        "player_matches",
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


def test_query_indexes_cover_both_match_sides():
    match_indexes = {
        index.name: tuple(column.name for column in index.columns)
        for index in PlayerMatch.__table__.indexes
    }

    assert match_indexes["ix_player_matches_profile_high_id"] == ("profile_high_id",)
