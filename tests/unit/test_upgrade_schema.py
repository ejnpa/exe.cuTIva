import pytest

from scripts.upgrade_schema import (
    BASELINE_REVISION,
    CURRENT_REVISION,
    unversioned_revision,
)


class Inspector:
    def __init__(self, *, available=False, cache_fk=True, tables=None):
        self.available = available
        self.cache_fk = cache_fk
        self.tables = tables or [
            "users", "notes", "note_reports", "generated_cache", "saved_atifacts",
        ]

    def get_table_names(self):
        return self.tables

    def get_columns(self, table):
        if table == "users":
            return [{"name": "avatar_data"}]
        return ([{"name": "original_available"}] if self.available else [])

    def get_foreign_keys(self, table):
        return ([{"name": "saved_atifacts_cache_key_fkey"}] if self.cache_fk else [])


def test_recognizes_existing_baseline_and_completed_migration():
    assert unversioned_revision(Inspector()) == BASELINE_REVISION
    assert unversioned_revision(Inspector(available=True, cache_fk=False)) == CURRENT_REVISION


def test_rejects_partial_or_unknown_schema():
    with pytest.raises(RuntimeError, match="parcialmente"):
        unversioned_revision(Inspector(available=True, cache_fk=True))
    with pytest.raises(RuntimeError, match="não corresponde"):
        unversioned_revision(Inspector(tables=["users"]))
