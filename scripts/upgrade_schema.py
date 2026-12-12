"""Aplica migrações a uma instalação existente já criada antes do Alembic."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from executiva.db.session import engine


BASELINE_REVISION = "2fa18f173d1f"
CURRENT_REVISION = "6d91c2f4a8b7"


def unversioned_revision(inspector) -> str:
    """Reconhece apenas os dois esquemas existentes conhecidos."""
    tables = set(inspector.get_table_names())
    required = {"users", "notes", "note_reports", "generated_cache", "saved_atifacts"}
    if not required.issubset(tables):
        raise RuntimeError(
            "A base de dados não corresponde ao esquema existente. "
            "Não é seguro atribuir-lhe uma versão Alembic automaticamente."
        )

    users_columns = {column["name"] for column in inspector.get_columns("users")}
    saved_columns = {column["name"] for column in inspector.get_columns("saved_atifacts")}
    saved_fks = {fk["name"] for fk in inspector.get_foreign_keys("saved_atifacts")}
    if "avatar_data" not in users_columns:
        raise RuntimeError("A coluna users.avatar_data não existe no esquema base.")

    has_availability = "original_available" in saved_columns
    has_cache_fk = "saved_atifacts_cache_key_fkey" in saved_fks
    if not has_availability and has_cache_fk:
        return BASELINE_REVISION
    if has_availability and not has_cache_fk:
        return CURRENT_REVISION
    raise RuntimeError("O esquema dos artefactos está parcialmente migrado ou é desconhecido.")


def main() -> None:
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    inspector = inspect(engine)
    if "alembic_version" not in inspector.get_table_names():
        revision = unversioned_revision(inspector)
        command.stamp(config, revision)
        print(f"Esquema existente identificado: {revision}")
    command.upgrade(config, "head")


if __name__ == "__main__":
    main()
