"""Prepare existing databases for report moderation and note visibility.

Run once after deploying the application version that defines these models:
    python -m scripts.migrate_moderation
"""

from sqlalchemy import Index, inspect, text

from executiva.db.base import Base
from executiva.db.session import engine
from executiva.moderation.models import NoteReport  # noqa: F401
from executiva.notes.models import Notes  # noqa: F401
from executiva.users.models import User  # noqa: F401


def main() -> None:
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())

    with engine.begin() as connection:
        if "users" in tables:
            user_columns = {
                column["name"] for column in inspect(connection).get_columns("users")
            }
            if "role" not in user_columns:
                connection.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN role "
                        "VARCHAR NOT NULL DEFAULT 'student'"
                    )
                )

        if "notes" in tables:
            note_columns = {
                column["name"] for column in inspect(connection).get_columns("notes")
            }
            if "visibility_status" not in note_columns:
                connection.execute(
                    text(
                        "ALTER TABLE notes ADD COLUMN visibility_status "
                        "VARCHAR(20) NOT NULL DEFAULT 'visible'"
                    )
                )

    # Creates note_reports and any other currently missing tables after the
    # existing tables have received the columns required by their models.
    Base.metadata.create_all(bind=engine)
    Index("ix_notes_visibility_status", Notes.visibility_status).create(
        bind=engine,
        checkfirst=True,
    )
    print("Migração de moderação concluída.")


if __name__ == "__main__":
    main()
