import io
from importlib import import_module
from fastapi import HTTPException
from starlette import status


try:
    pdfium = import_module("pypdfium2")
except ImportError:
    pdfium = None
    
def generate_pdf_thumbnail_bytes(
        file_bytes: bytes,
        filename: str,
        *,
        max_page_dimension:float=1440
) -> bytes | None:
    
    """Gera uma miniatura PNG da primeira página de um PDF. Devolve None se o ficheiro não for PDF, se o motor PDF não estiver instalado ou se a renderização falhar.
    """
    if pdfium is None or not filename.lower().endswith(".pdf"):
        return None

    file = pdfium.PdfDocument(file_bytes)

    try:
        if len(file) == 0:
            return None
        page = file[0]
        width, height = page.get_size()

        if max(width, height) > max_page_dimension:
            raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail="A primeira página do PDF excede as dimensões permitidas.")
        image = page.render(scale=1).to_pil()

        buffer = io.BytesIO()
        image.save(buffer, format="PNG")
        return buffer.getvalue()
    finally:
        file.close()
