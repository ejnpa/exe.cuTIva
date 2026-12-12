import base64
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Response, status, Form, File, UploadFile
from sqlalchemy.orm import Session
from PIL import Image, UnidentifiedImageError

from executiva.core.config import settings
from executiva.core.security import get_current_user, get_password_hash, verify_password
from executiva.db.session import get_db
from executiva.users.repository import UserRepository
from executiva.users.models import User
from executiva.users.schemas import UserCreate, UserPublic
from executiva.users.service import UserService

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

    return{"message": "Login efetuado com sucesso."}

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

@router.get("/me", response_model=UserPublic)
def read_current_user(
        current_user: User = Depends(get_current_user),
):
    return UserPublic.model_validate(current_user)

@router.patch("/me", response_model=UserPublic)
def update_current_user(
        username: str | None = Form(default=None),
        avatar: UploadFile | None = File(default=None),
        current_password: str | None = Form(default=None),
        new_password: str | None = Form(default=None),
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
):
    if username is not None:
        username=username.strip()
        if not 1 <= len(username) <= 80:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="O nome deve ter entre 1 e 80 caracteres."
            )
        current_user.username = username

    if avatar is not None:
        image = avatar.file.read(1_500_001)
        if not image or len(image) > 1_500_001:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A fotografia deve ter até 1,5 MB."
            )

        try:
            with Image.open(BytesIO(image)) as parsed_image:
                image_format = parsed_image.format
                parsed_image.verify()
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, detail="A foto não é uma imagem válida")from exc
        mime_types = {
            "PNG": "image/png",
            "JPEG": "image/jpeg",
            "WEBP": "image/webp",
        }
        mime_type= mime_types.get(image_format)
        if mime_type is None:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Formato não suportado."
            )

        encoded = base64.b64encode(image).decode("ascii")
        current_user.avatar_data = f"data:{mime_type};base64,{encoded}"

    if current_password is not None or new_password is not None:
        if not current_password or not new_password:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Indica a palavra-passe atual e a nova."
            )
        if not verify_password(current_password, current_user.password):
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                detail="A palavra-passe atual está incorreta."
            )
        if len(new_password) < 8 or len(new_password.encode("utf-8")) > 72:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A nova palavra-passe deve ter pelo menos 8 caracteres e até 72 bytes."
            )
        current_user.password = get_password_hash(new_password)

    db.commit()
    db.refresh(current_user)
    return UserPublic.model_validate(current_user)
