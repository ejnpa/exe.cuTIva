import edge_tts
import asyncio
import logging
import time

from collections.abc import AsyncIterator


logger = logging.getLogger(__name__)


class AudioService:
    """Gera áudio MP3 a partir de texto usando o Edge TTS."""
    voice = "pt-PT-RaquelNeural"
    # Evita deixar uma síntese pendente indefinidamente se o serviço remoto parar
    # de enviar dados. O limite aplica-se a cada espera entre blocos, não à duração
    # total de documentos extensos.
    CHUNK_IDLE_TIMEOUT_SECONDS = 60

    async def stream_audio(self, text: str) -> AsyncIterator[bytes]:
        """Pede ao Edge TTS a síntese do texto e produz, à medida que chegam,
         apenas os blocos de áudio do fluxo.
        """
        if not text or not text.strip():
            return

        # PDFs frequently yield CR/LF and repeated whitespace. Normalize before
        # sending the text to Edge TTS, which can stall on these extracted breaks.
        normalized_text = " ".join(text.split())
        comm = edge_tts.Communicate(normalized_text, self.voice)

        stream = comm.stream().__aiter__()
        while True:
            try:
                chunk = await asyncio.wait_for(
                    stream.__anext__(),
                    timeout=self.CHUNK_IDLE_TIMEOUT_SECONDS,
                )
            except StopAsyncIteration:
                break
            except asyncio.TimeoutError as exc:
                raise RuntimeError(
                    "O Edge TTS não enviou áudio durante 60 segundos."
                ) from exc

            if chunk.get("type") == "audio":
                audio_bytes = chunk.get("data")
                if audio_bytes:
                    yield audio_bytes

    async def synthesize(self, text: str) -> bytes:
        """Consome todos os blocos produzidos por stream_audio e junta-os num único conjunto de bytes MP3.
        """
        started_at = time.monotonic()
        chunks = [chunk async for chunk in self.stream_audio(text)]
        if not chunks:
            raise RuntimeError("O serviço de áudio não devolveu conteúdo.")
        audio = b"".join(chunks)
        logger.info(
            "Áudio TTS concluído: chars=%s bytes=%s segundos=%.1f",
            len(text),
            len(audio),
            time.monotonic() - started_at,
        )
        return audio


