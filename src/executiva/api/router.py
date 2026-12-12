from fastapi import APIRouter

from executiva.artifacts.router import router as artifact_router
from executiva.notes.router import router as notes_router
from executiva.moderation.router import router as moderation_router
from executiva.users.router import router as users_router
from executiva.core.config import settings
from executiva.audio.router import router as audios_router
api_router = APIRouter()

api_router.include_router(users_router)
api_router.include_router(artifact_router)
api_router.include_router(notes_router)
api_router.include_router(moderation_router)

api_router.include_router(audios_router)


@api_router.get("/api/config", tags=["Config"])
def get_front_end_config():
    return {
        "contact_email": settings.contact_email,
        "default_language": settings.default_language,
        "max_upload_size_bytes": settings.max_upload_size_bytes,
    }
