from executiva.core.security import (
    create_access_token,
    get_password_hash,
    verify_password
)
from executiva.users.repository import UserRepository

class UserService:
    def __init__(self, repo: UserRepository):
        """Recebe e conserva o repositório que executa as operações de persistência de utilizadores.
        """
        self.repo = repo

    def register_new_user(self, username: str, email: str, password: str):
        """Verifica se o email já está registado, cria o hash da palavra-passe e pede ao repositório para guardar o novo utilizador. Devolve None quando o email já existe.
        """
        existing_user = self.repo.get_by_email(email)
        if existing_user:
            return None

        hashed_password = get_password_hash(password)

        user_data = {
            "username": username,
            "email": email,
            "password": hashed_password
        }
        return self.repo.create(user_data)

    def authenticate_user(self, email: str, password: str) -> str | None:
        """Procura a conta pelo email e verifica a palavra-passe. Se as credenciais forem válidas, devolve um JWT; caso contrário, devolve None.
        """
        user = self.repo.get_by_email(email)
        if not user:
            return None
        if not verify_password(password, user.password):
            return None

        return create_access_token(data={"sub": user.email})

    def update_profile(
        self,
        user,
        username: str | None,
        current_password: str | None,
        new_password: str | None,
        avatar_data: str | None,
    ):
        """Atualiza nome, palavra-passe e/ou avatar após validar a palavra-passe atual quando necessário."""
        if username is not None:
            cleaned_username = username.strip()
            if not cleaned_username:
                raise ValueError("O nome não pode ficar vazio.")
            user.username = cleaned_username

        if new_password:
            if not current_password or not verify_password(current_password, user.password):
                raise ValueError("A palavra-passe atual está incorreta.")
            if len(new_password) < 8:
                raise ValueError("A nova palavra-passe deve ter pelo menos 8 caracteres.")
            user.password = get_password_hash(new_password)

        if avatar_data is not None:
            user.avatar_data = avatar_data

        return self.repo.save(user)
