import asyncio
from types import SimpleNamespace

import pytest

from executiva.artifacts.schemas import SummaryOptions
from executiva.artifacts.service import GeneratedArtifactService


class RecordingCache:
    def __init__(self):
        self.items = {}
        self.saved = []

    def get(self, cache_key):
        return self.items.get(cache_key)

    def save(self, cache_key, **values):
        self.saved.append((cache_key, values))
        self.items[cache_key] = SimpleNamespace(**values)


class FakeAI:
    provider_id = "test"
    model = "test/model"

    def __init__(self, result="**Resumo** criado para o teste"):
        self.result = result
        self.calls = 0

    def summarize(self, text, options):
        self.calls += 1
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


class FakeAudio:
    voice = "voz-de-teste"

    def __init__(self):
        self.calls = []

    async def synthesize(self, text):
        self.calls.append(text)
        return b"audio-de-teste"


class FakeStorage:
    def __init__(self):
        self.audio = {}

    def get_cached_audio(self, blob_name):
        return self.audio.get(blob_name)

    def save_cached_audio(self, blob_name, data):
        self.audio[blob_name] = data


def make_service(cache=None, ai=None, audio=None, storage=None):
    return GeneratedArtifactService(
        cache=cache or RecordingCache(),
        storage=storage or FakeStorage(),
        ai_service=ai or FakeAI(),
        audio_service=audio or FakeAudio(),
        ttl_days=7,
    )


def test_reuses_cached_summary_without_calling_ai_again():
    ai = FakeAI()
    service = make_service(ai=ai)
    options = SummaryOptions()

    first = service.get_or_create_summary("nota-123", "Texto de origem.", options, user_id=17)
    second = service.get_or_create_summary("nota-123", "Texto de origem.", options, user_id=17)

    assert first == second
    assert len(first[1]) == 64
    assert ai.calls == 1


def test_cache_miss_generates_and_saves_summary():
    cache = RecordingCache()
    service = make_service(cache=cache)

    summary, cache_key = service.get_or_create_summary(
        "nota-123", "Texto de origem para criar um resumo.",
        SummaryOptions(), user_id=17,
    )

    assert summary == "**Resumo** criado para o teste"
    assert len(cache_key) == 64
    assert len(cache.saved) == 1
    assert cache.saved[0][1]["kind"] == "summary"


def test_ai_error_is_not_saved_in_cache():
    cache = RecordingCache()
    service = make_service(cache=cache, ai=FakeAI(RuntimeError("IA indisponível")))

    with pytest.raises(RuntimeError, match="IA indisponível"):
        service.get_or_create_summary(
            "nota-123", "Texto de origem.", SummaryOptions(), user_id=17,
        )

    assert cache.saved == []


def test_cache_miss_synthesizes_and_saves_audio():
    cache = RecordingCache()
    storage = FakeStorage()
    audio = FakeAudio()
    service = make_service(cache=cache, storage=storage, audio=audio)

    first = asyncio.run(service.get_or_create_audio(
        note_id="nota-123", variant="adapted",
        text="**Resumo** do texto.", user_id=17,
    ))
    second = asyncio.run(service.get_or_create_audio(
        note_id="nota-123", variant="adapted",
        text="**Resumo** do texto.", user_id=17,
    ))

    assert first == second
    assert first[0] == b"audio-de-teste"
    assert len(first[1]) == 64
    assert storage.audio == {f"{first[1]}.mp3": b"audio-de-teste"}
    assert audio.calls == ["Resumo do texto."]
    assert len(cache.saved) == 1
    assert cache.saved[0][1]["kind"] == "audio"


def test_summary_cache_is_shared_for_same_note_and_options():
    ai = FakeAI()
    service = make_service(ai=ai)
    options = SummaryOptions()
    first = service.get_or_create_summary("nota-123", "Texto de origem.", options, user_id=17)
    other = service.get_or_create_summary("nota-123", "Texto de origem.", options, user_id=18)

    assert first == other
    assert ai.calls == 1
    assert service.cached_summary("nota-123", "Texto de origem.", options, 18, first[1]) == first


def test_summary_cache_separates_options_and_document_versions():
    ai = FakeAI()
    service = make_service(ai=ai)
    standard = SummaryOptions()
    short = SummaryOptions(length="short")
    first = service.get_or_create_summary("nota-123", "Texto de origem.", standard, user_id=17)
    different_options = service.get_or_create_summary("nota-123", "Texto de origem.", short, user_id=18)
    changed_source = service.get_or_create_summary("nota-123", "Texto alterado.", standard, user_id=18)

    assert len({first[1], different_options[1], changed_source[1]}) == 3
    assert ai.calls == 3
    with pytest.raises(ValueError):
        service.cached_summary("nota-123", "Texto de origem.", short, 18, first[1])
