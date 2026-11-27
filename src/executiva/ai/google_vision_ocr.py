from google.api_core.client_options import ClientOptions
from google.api_core.exceptions import GoogleAPICallError
from google.cloud import vision

from executiva.core.config import settings

class GoogleVisionOCRService:
    """Transcreve texto impresso e manuscrito com Cloud Vision."""
    model = "google-cloud-vision:document_text_detection"

    def __init__(self):
        options = ClientOptions(api_endpoint=settings.google_vision_endpoint)
        self.client = vision.ImageAnnotatorClient(transport="rest", client_options=options)

    def transcribe_page(self, image_bytes: bytes) -> str:
        if not image_bytes:
            raise RuntimeError("A página não contém uma imagem válida.")

        try:
            image = vision.Image(content=image_bytes)
            response = self.client.document_text_detection(image=image)
        except GoogleAPICallError as exc:
            raise RuntimeError(f"A chamada ao Google Cloud Vision falhou: {exc}") from exc

        if response.error.message:
            raise RuntimeError(f"Cloud Vision respondeu com erro: {response.error.message}")

        annotation = response.full_text_annotation
        text = annotation.text.strip() if annotation else ""

        return text or "[sem texto legível]"
