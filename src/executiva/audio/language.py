from lingua import Language, LanguageDetectorBuilder

from executiva.audio.service import summary_for_speech

VOICES = {
    "pt-PT": "pt-PT-DuarteNeural",
    "en": "en-US-AriaNeural",
}

_detector = (
    LanguageDetectorBuilder.from_languages(Language.PORTUGUESE, Language.ENGLISH)
    .with_minimum_relative_distance(0.10)
    .build()
)

def choose_voice(text: str, requested: str = "auto") -> tuple[str, str]:
    if requested != "auto":
        if requested not in VOICES:
            raise ValueError("Idioma do áudio não suportado.")
        return requested, VOICES[requested]

    plain = summary_for_speech(text).strip()
    detected = _detector.detect_language_of(plain[:8000])

    if detected == Language.ENGLISH:
        language = "en"
    elif detected == Language.PORTUGUESE:
        language = "pt-PT"
    else:
        raise ValueError("Não foi possível identificar o idioma. Escolhe-o nas opções de áudio.")

    return language, VOICES[language]
