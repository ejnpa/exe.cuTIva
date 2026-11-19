import base64

import requests

from executiva.core.config import settings
from executiva.ai.messages import AImessages


class VisionOCRService:
    def __init__(self):
        base_url = settings.ollama_url.rstrip("/")
        if base_url.endswith("/api/generate"):
            base_url = base_url.removesuffix("/api/generate")

        self.chat_url = f"{base_url}/api/chat"
        self.model = settings.ollama_vision_model


    def transcribe_page(self, image_png: bytes) -> str:
        if not image_png:
            raise RuntimeError("A página não contém uma imagem válida.")

        image_base64 = base64.b64encode(image_png).decode("ascii")

        payload = {
            "model": self.model,
            "messages": [
               {
                   "role": "user",
                   "content": AImessages.OCR_PROMPT,
                   "images": [image_base64],
               }
           ],
            "stream": False,
           "options": {"temperature": 0},
       }

        response = None
        try:
            response = requests.post(
                self.chat_url,
                json=payload,
                timeout=(5, 45),
            )
            response.raise_for_status()
            data = response.json()
        except requests.exceptions.HTTPError as exc:
            error_response = exc.response or response
            status_code = error_response.status_code if error_response is not None else "desconhecido"
            try:
                payload = error_response.json() if error_response is not None else {}
                detail = payload.get("error", "") if isinstance(payload, dict) else ""
            except (AttributeError, ValueError):
                detail = ""
            if not detail and error_response is not None:
                detail = error_response.text
            if "model" in detail.lower() and "not found" in detail.lower():
                raise RuntimeError(
                    f"O modelo de OCR '{self.model}' não está instalado no Ollama."
                ) from exc
            if isinstance(detail, str) and detail.strip():
                detail = " ".join(detail.split())[:300]
                raise RuntimeError(
                    f"O Ollama respondeu HTTP {status_code}: {detail}"
                ) from exc
            raise RuntimeError(
                f"O Ollama rejeitou o pedido de OCR (HTTP {status_code})."
            ) from exc
        except requests.exceptions.Timeout as exc:
            raise RuntimeError("O Ollama demorou demasiado tempo a responder ao OCR.") from exc
        except requests.exceptions.ConnectionError as exc:
            raise RuntimeError("Não foi possível ligar ao Ollama para executar o OCR.") from exc
        except requests.RequestException as exc:
            raise RuntimeError("O pedido de OCR ao Ollama falhou.") from exc
        except ValueError as exc:
            raise RuntimeError("O serviço local devolveu uma resposta inválida.") from exc

        if not isinstance(data, dict):
            raise RuntimeError("O serviço local devolveu uma resposta inválida.")

        message = data.get("message")
        text = message.get("content") if isinstance(message, dict) else None

        if not isinstance(text, str) or not text.strip():
            raise RuntimeError("Não foi possível reconhecer texto nesta página.")

        return text.strip()
