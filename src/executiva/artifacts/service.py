import hashlib
from datetime import datetime, timezone, timedelta

from executiva.artifacts.schemas import SummaryOptions
from executiva.artifacts.cache_repository import GeneratedCacheRepository
from executiva.audio.service import summary_for_speech

class GeneratedArtifactService:
    """Gera e reutiliza resumos e áudio associados aos apontamentos."""
    PROMPT_VERSION = "summary-options-v1"
    AUDIO_VERSION = "mp3-v2"

    def __init__(
            self,
            cache: GeneratedCacheRepository,
            storage,
            ai_service,
            audio_service,
            ttl_days: int
    ):
        """Recebe a sessão, o armazenamento, os serviços de IA e áudio e o prazo de cache; cria o repositório que gere as entradas geradas.
        """
        self.cache = cache
        self.storage = storage
        self.ai_service = ai_service
        self.audio_service = audio_service
        self.ttl_days = ttl_days

    @staticmethod
    def _hash(value: str) -> str:
        """Calcula o SHA-256 de uma cadeia UTF-8 e devolve o resumo hexadecimal
        usado para identificar conteúdo e cache.
        """
        return hashlib.sha256(value.encode("utf-8")).hexdigest()


    def summary_cache_key(
            self,
            note_id: str,
            text: str,
            options: SummaryOptions,
            user_id: int
    ) -> str:
        # A geração é partilhada para o mesmo documento, modelo e opções.
        # A propriedade dos itens guardados continua em SavedArtifact.user_id.
        source_hash = self._hash(text)
        return self._hash(
            f"summary|shared-v1|{note_id}|{source_hash}|"
            f"{self.ai_service.provider_id}|{self.ai_service.model}|"
            f"{self.PROMPT_VERSION}|{options.model_dump_json()}"
        )

    def cached_summary(
            self,
            note_id: str,
            original_text: str,
            options: SummaryOptions,
            user_id: int,
            supplied_key: str,
    ) -> tuple[str, str]:
        expected = self.summary_cache_key(note_id, original_text, options, user_id)
        if supplied_key != expected:
            raise ValueError("O resumo não corresponde a este apontamento e às opções escolhidas.")

        item = self.cache.get(expected)
        if item is None or item.kind != "summary" or item.note_id != note_id or not item.result_text:
            raise ValueError("O resumo expirou. Gera-o novamente.")
        return item.result_text, expected

    def summary_text_for_audio(
            self,
            note_id: str,
            original_text: str,
            options: SummaryOptions,
            user_id: int,
            summary_cache_key: str | None,
            summary_artifact_id: int | None,
    ) -> str:
        if summary_artifact_id is not None:
            saved = self.cache.get_saved_for_user(
                user_id, summary_artifact_id
            )
            if (
                    saved is None
                    or saved.note_id != note_id
                    or saved.kind != "summary"
                    or saved.variant != "adapted"
                    or not saved.result_text
            ):
                raise ValueError("Resumo guardado não encontrado.")
            return saved.result_text

        if summary_cache_key is not None:
            text, _ = self.cached_summary(
                note_id,
                original_text,
                options,
                user_id,
                summary_cache_key,
            )
            return text

        raise ValueError(
            "Gera ou escolhe um resumo antes de criar o áudio."
        )

    def expected_audio_key(
            self,
            note_id: str,
            variant: str,
            text: str,
            user_id: int,
    ) -> str:
        spoken_text = (
            summary_for_speech(text)
            if variant == "adapted"
            else text
        )
        source_hash = self._hash(spoken_text)
        return self._hash(
            f"audio|user:{user_id}|{note_id}|{variant}|{source_hash}|"
            f"{self.audio_service.voice}|{self.AUDIO_VERSION}"
        )

    def cached_audio_key(
            self,
            note_id: str,
            variant: str,
            text: str,
            user_id: int,
            supplied_key: str,
    ) -> str:
        expected = self.expected_audio_key(
            note_id, variant, text, user_id
        )
        if supplied_key != expected:
            raise ValueError(
                "O áudio não corresponde a este utilizador e apontamento."
            )
        item = self.cache.get(expected)
        if (
                item is None
                or item.kind != "audio"
                or item.variant != variant
                or item.note_id != note_id
                or not item.blob_name
                or self.storage.get_cached_audio(item.blob_name) is None
        ):
            raise ValueError("O áudio expirou. Gera-o novamente.")

        return expected

    def get_or_create_summary(
            self,
            note_id: str,
            text: str,
            options: SummaryOptions | None = None,
            *,
            user_id: int,
    ) -> tuple[str, str]:
        options = options or SummaryOptions()
        source_hash = self._hash(text)
        cache_key = self.summary_cache_key(
            note_id, text, options, user_id
        )

        cached = self.cache.get(cache_key)
        if cached is not None and cached.result_text:
            return cached.result_text, cache_key

        summary = self.ai_service.summarize(text, options)
        now = datetime.now(timezone.utc)

        self.cache.save(
            cache_key,
            note_id=note_id,
            kind="summary",
            variant="adapted",
            source_hash=source_hash,
            result_text=summary,
            blob_name=None,
            created_at=now,
            last_used_at=now,
            expires_at=now + timedelta(days=self.ttl_days),
        )
        return summary, cache_key

    async def get_or_create_audio(
            self,
            note_id: str,
            variant: str,
            text: str,
            user_id: int,
    ) -> tuple[bytes, str]:
        # Calcula a chave a partir do texto original recebido. O método
        # expected_audio_key trata a limpeza do Markdown quando necessária.
        cache_key = self.expected_audio_key(
            note_id, variant, text, user_id
        )
        spoken_text = (
            summary_for_speech(text)
            if variant == "adapted"
            else text
        )
        source_hash = self._hash(spoken_text)
        blob_name = f"{cache_key}.mp3"

        cached = self.cache.get(cache_key)
        if cached is not None and cached.blob_name:
            audio_bytes = self.storage.get_cached_audio(
                cached.blob_name
            )
            if audio_bytes is not None:
                return audio_bytes, cache_key

        audio_bytes = await self.audio_service.synthesize(spoken_text)
        self.storage.save_cached_audio(blob_name, audio_bytes)

        now = datetime.now(timezone.utc)
        self.cache.save(
            cache_key,
            note_id=note_id,
            kind="audio",
            variant=variant,
            source_hash=source_hash,
            result_text=None,
            blob_name=blob_name,
            created_at=now,
            last_used_at=now,
            expires_at=now + timedelta(days=self.ttl_days),
        )
        return audio_bytes, cache_key
