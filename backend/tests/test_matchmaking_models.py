from sqlalchemy.orm import configure_mappers

from app.db.base import Base
from app.modules.accounts.models import User  # noqa: F401  # noqa: F401
from app.modules.profiles.models import (
    ChatMessage,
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
        "chat_messages",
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


def test_query_indexes_cover_chat_pages_and_both_match_sides():
    chat_indexes = {
        index.name: tuple(column.name for column in index.columns)
        for index in ChatMessage.__table__.indexes
    }
    match_indexes = {
        index.name: tuple(column.name for column in index.columns)
        for index in PlayerMatch.__table__.indexes
    }

    assert chat_indexes["ix_chat_messages_match_created_id"] == (
        "match_id",
        "created_at",
        "id",
    )
    assert match_indexes["ix_player_matches_profile_high_id"] == ("profile_high_id",)
