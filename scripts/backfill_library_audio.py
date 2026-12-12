import uuid

from executiva.artifacts.models import SavedArtifact
from executiva.db.session import SessionLocal
from executiva.storage.factory import get_storage_provider
import executiva.users.models  # Regista a tabela users para o FK de SavedArtifact.


def main() -> None:
    storage = get_storage_provider()

    with SessionLocal() as db:
        items = (
            db.query(SavedArtifact)
            .filter(SavedArtifact.kind == "audio")
            .all()
        )

        for item in items:
            if not item.blob_name:
                raise RuntimeError(f"Áudio {item.id} sem nome de ficheiro.")

            # Permite voltar a executar o script após uma interrupção.
            if storage.get_library_audio(item.blob_name) is not None:
                continue

            audio = storage.get_cached_audio(item.blob_name)
            if audio is None:
                raise RuntimeError(
                    f"Áudio {item.id} não encontrado na cache. "
                    "Não prosseguir com a eliminação de originais."
                )

            new_name = f"{uuid.uuid4().hex}.mp3"
            storage.save_library_audio(new_name, audio)

            try:
                item.blob_name = new_name
                db.commit()
            except Exception:
                db.rollback()
                storage.delete_library_audio(new_name)
                raise


if __name__ == "__main__":
    main()
