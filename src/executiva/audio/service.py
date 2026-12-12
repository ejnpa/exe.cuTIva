import edge_tts
import markdown
import re

from collections.abc import AsyncIterator
from html.parser import HTMLParser


class _TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list) -> None:
        if tag in {"p", "br", "li", "h1", "h2", "h3", "h4"}:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        self.parts.append(data)


def summary_for_speech(text: str) -> str:
    """Remove a formatação Markdown antes de enviar o resumo ao TTS."""
    parser = _TextExtractor()
    parser.feed(markdown.markdown(text))
    plain = "".join(parser.parts)
    plain = re.sub(r"[ \t]+", " ", plain)
    return re.sub(r"\n{3,}", "\n\n", plain).strip()


class AudioService:
    def __init__(self, voice: str = "pt-PT-DuarteNeural"):
        self.voice = voice

    async def stream_audio(self, text: str) -> AsyncIterator[bytes]:
        """Pede ao Edge TTS a síntese do texto e produz, à medida que chegam,
         apenas os blocos de áudio do fluxo.
        """
        if not text or not text.strip():
            return

        comm = edge_tts.Communicate(text.strip(), self.voice)
        async for chunk in comm.stream():
            if chunk.get("type") == "audio":
                audio_bytes = chunk.get("data")
                if audio_bytes:
                    yield audio_bytes

    async def synthesize(self, text: str) -> bytes:
        """Consome todos os blocos produzidos por stream_audio e junta-os num único conjunto de bytes MP3.
        """
        chunks = [
            chunk
            async for chunk in self.stream_audio(text)
        ]
        if not chunks:
            raise RuntimeError("O serviço de áudio não devolveu conteúdo.")
        return b"".join(chunks)

