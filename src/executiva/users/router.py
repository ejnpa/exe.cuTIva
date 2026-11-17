import base64

from fastapi import APIRouter, Depends, HTTPException, Response, status, Form, File, UploadFile
from sqlalchemy.orm import Session

from executiva.core.config import settings
from executiva.db.session import get_db
from executiva.users.repository import UserRepository
from executiva.users.schemas import UserCreate, UserPublic
from executiva.users.service import UserService
from executiva.core.security import get_current_user
from executiva.users.models import User

router = APIRouter(
    prefix="/api/auth",
    tags=["auth"]
)

def get_user_service(db: Session = Depends(get_db)) -> UserService:
    """Cria o serviço de utilizadores para o pedido atual."""
    return UserService(repo=UserRepository(db))

@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    response_model=UserPublic
)
def register_user(
    user: UserCreate,
    user_service: UserService = Depends(get_user_service)
) -> UserPublic:
    """Regista uma conta e devolve apenas os campos públicos."""
    new_user = user_service.register_new_user(
        user.username,
        user.email,
        user.password
    )
    if new_user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Existe uma conta com este email."
        )
    return UserPublic.model_validate(new_user)

@router.post("/login")
def login(
        response: Response,
        username: str = Form(...),
        password: str = Form(...),
        user_service: UserService = Depends(get_user_service)
):
    """Valida as credenciais e coloca o token num cookie HTTP-only."""

    token = user_service.authenticate_user(username, password)

    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciais inválidas."
        )

    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure = settings.cookie_secure,
        path= "/",
        max_age= 60 * 60 * 24
    )

    return{"message": "Login efetuado com sucesso.", "username": username}


@router.get("/me", response_model=UserPublic)
def get_my_profile(current_user: User = Depends(get_current_user)) -> UserPublic:
    """Devolve os dados públicos do utilizador autenticado, incluindo o avatar, se existir."""
    return UserPublic.model_validate(current_user)


@router.patch("/me", response_model=UserPublic)
async def update_my_profile(
    username: str | None = Form(default=None),
    current_password: str | None = Form(default=None),
    new_password: str | None = Form(default=None),
    avatar: UploadFile | None = File(default=None),
    current_user: User = Depends(get_current_user),
    user_service: UserService = Depends(get_user_service),
) -> UserPublic:
    """Atualiza os campos enviados do perfil. Limita o avatar a imagens PNG, JPEG ou WebP até 1,5 MB."""
    avatar_data = None
    if avatar is not None and avatar.filename:
        allowed_types = {"image/png", "image/jpeg", "image/webp"}
        if avatar.content_type not in allowed_types:
            raise HTTPException(status_code=415, detail="Usa uma imagem PNG, JPEG ou WebP.")

        image_bytes = await avatar.read(1_500_001)
        if len(image_bytes) > 1_500_000:
            raise HTTPException(status_code=413, detail="A imagem não pode exceder 1,5 MB.")
        if not image_bytes:
            raise HTTPException(status_code=400, detail="O ficheiro da imagem está vazio.")

        valid_signature = (
            (avatar.content_type == "image/png" and image_bytes.startswith(b"\x89PNG\r\n\x1a\n"))
            or (avatar.content_type == "image/jpeg" and image_bytes.startswith(b"\xff\xd8\xff"))
            or (avatar.content_type == "image/webp" and image_bytes.startswith(b"RIFF") and image_bytes[8:12] == b"WEBP")
        )
        if not valid_signature:
            raise HTTPException(status_code=400, detail="O conteúdo do ficheiro não corresponde a uma imagem válida.")

        encoded = base64.b64encode(image_bytes).decode("ascii")
        avatar_data = f"data:{avatar.content_type};base64,{encoded}"

    try:
        updated_user = user_service.update_profile(
            current_user,
            username,
            current_password,
            new_password,
            avatar_data,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return UserPublic.model_validate(updated_user)

@router.post("/logout")
def logout(response: Response):
    """Remove do navegador o cookie que contém o token de sessão."""
    response.delete_cookie(
        key="access_token",
        httponly=True,
        samesite="lax",
        secure = settings.cookie_secure
    )
    return {"message": "Sessão terminada."}
