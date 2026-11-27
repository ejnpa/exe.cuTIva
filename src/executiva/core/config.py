from pydantic import Field

from  pydantic_settings import BaseSettings, SettingsConfigDict




class Settings(BaseSettings):

    storage_connection_string: str
    ollama_url: str = "http://100.89.13.43:11434"
    ollama_vision_model: str = "qwen2.5vl:7b"
    ollama_vision_num_ctx: int = 4096
    database_url: str = "sqlite:///./database.db"
    secret_key: str
    generated_cache_ttl_days: int = 7
    max_pdf_pages: int = Field(default=100, ge=1, le=500)
    max_pdf_page_dimension: float = Field(default=1440, gt=0)
    max_upload_size_bytes: int = Field(default=10 * 1024 * 1024, gt=0)
    cookie_secure: bool = True
    google_vision_enabled: bool = False
    google_vision_endpoint: str = "eu-vision.googleapis.com"


    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )

settings = Settings()

        
