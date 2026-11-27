import base64
import io
from PIL import Image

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
        return self._request(image_png, AImessages.OCR_PROMPT)

    def analyze_page(
        self,
        image_png: bytes,
        existing_text: str = "",
        include_visual_descriptions: bool = False,
    ) -> str:
        prompt = AImessages.build_vision_prompt(
            include_visual_descriptions=include_visual_descriptions,
            existing_text=existing_text,
        )
        return self._request(image_png, prompt)

    def _request(self, image_png: bytes, prompt: str) -> str:
        try:
            with Image.open(io.BytesIO(image_png)) as image:
                image = image.convert("RGB")
                image.thumbnail((1400, 1400))

                buffer = io.BytesIO()
                image.save(buffer, format="JPEG", quality=85)
                image_png = buffer.getvalue()
        except Exception as exc:
            raise RuntimeError("Erro ao processar imagem") from exc

        image_base64 = base64.b64encode(image_png).decode("ascii")

        payload = {
            "model": self.model,
            "messages": [
               {
                   "role": "user",
                   "content": prompt,
                   "images": [image_base64],
               }
           ],
            "stream": False,
            "options": {
                "temperature": 0,
                "num_ctx": settings.ollama_vision_num_ctx,
            },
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
                error_body = (
                    error_response.json() if error_response is not None else {}
                )

                detail = error_body.get("error", "") if isinstance(error_body, dict) else ""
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
