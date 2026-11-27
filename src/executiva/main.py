from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from executiva.api.router import api_router
from executiva.storage.factory import get_storage_provider


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.storage = get_storage_provider()
    yield
    # Fechar aqui o cliente, se o SDK/provider expuser um método close.
    client = getattr(app.state.storage, "blob_service_client", None)
    if client is None:
        client = getattr(app.state.storage, "client", None)
    if client and hasattr(client, "close"):
        client.close()

app = FastAPI(
    title= "Notes API",
    description="API Restful para formatação de textos com foco em PHDA",
    version = "1.0.0",
    lifespan = lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://100.89.13.43"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)

@app.get("/")
def root():
    """Responde ao pedido da página inicial da API com uma mensagem de boas-vindas e o endereço da documentação interativa.
    """
    return {
        "message": "Bem-vindo à API!",
        "docs": "/docs"
    }
