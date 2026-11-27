import io
import os
from fastapi import HTTPException
from importlib import import_module

from starlette import status

try:
    pdfium = import_module("pypdfium2")
except ImportError:
    pdfium = None

try:
    docx = import_module("docx")
except ImportError:
    docx = None
    
    
    
def _extract_pdf(file_bytes: bytes) -> str:
    """Extrai o texto de todas as páginas de um PDF com pypdfium2. Devolve uma cadeia vazia quando a biblioteca não está disponível ou o documento não pode ser lido.
    """
    try:
        if not pdfium:
            return ""
        file = pdfium.PdfDocument(file_bytes)
        text = "".join(page.get_textpage().get_text_range() + "\n\n" for page in file)
        file.close()
        return text.strip()
    except Exception as e:
        print(f"[DEBUG EXTRACTOR ERRO] Falha ao ler PDF: {e}")
        return ""    




SUPPORTED_EXTRACTORS = {
    ".pdf": _extract_pdf,
}    


def validate_pdf_limits(
    file_bytes: bytes,
    *,
    max_pages: int,
    max_pdf_page_dimension: float,
) -> None:
    """Valida páginas e dimensões sem renderizar o documento."""
    if not pdfium:
        return

    pdf = pdfium.PdfDocument(file_bytes)
    try:
        if len(pdf) > max_pages:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="O PDF excede o número máximo de páginas.",
            )
        for page in pdf:
            width, height = page.get_size()
            page_dimension = max(float(width), float(height))
            if page_dimension > max_pdf_page_dimension:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail="Uma página do PDF excede as dimensões permitidas.",
                )
    finally:
        pdf.close()


def extract_text_from_file(file_bytes: bytes, filename: str) -> str:
    """Escolhe o extrator pela extensão do nome do ficheiro e devolve o texto extraído. Para formatos não suportados ou erros de leitura, devolve uma cadeia vazia.
    """
    _, extension = os.path.splitext(filename.lower())
    
    extract_function = SUPPORTED_EXTRACTORS.get(extension)
    
    if not extract_function:
        return ""
    
    try:
        return extract_function(file_bytes)
    except Exception as e:
        print(f"Erro ao extrair texto do ficheiro {filename}: {e}")    
        return""

def extract_pdf_for_ocr(
        file_bytes: bytes,
        min_text_chars: int = 80,
        analyze_all_pages: bool = False,
        include_image_pages: bool = False,
        max_pages: int = 100,
        max_pdf_page_dimension: float = 1440,
) -> list[tuple[str, bytes | None]]:
    """Devolve (texto extraído, PNG ou None) por página, pela ordem do PDF."""
    if not pdfium:
        return []
    pdf = pdfium.PdfDocument(file_bytes)
    results = []

    try:
        if len(pdf) > max_pages:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="O PDF excede o número máximo de páginas."
            )
        for page in pdf:
            width, height = page.get_size()
            page_dimension = max(float(width), float(height))
            if page_dimension > max_pdf_page_dimension:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail="Uma página do PDF excede as dimensões permitidas."
                )
            page_text = page.get_textpage().get_text_range().strip()

            # Renderizar apenas a página atual quando necessário.
            image_png = None

            has_embedded_images = False
            if include_image_pages:
                img_type = pdfium.raw.FPDF_PAGEOBJ_IMAGE
                has_embedded_images = any(page.get_objects(filter=[img_type]))

            should_render = (
                analyze_all_pages
                or len(page_text) < min_text_chars
                or (include_image_pages and has_embedded_images)
            )


            if should_render:
                # 150 DPI: 150 píxeis por polegada / 72 pontos por polegada.
                rendered_page = page.render(scale=150 / 72)
                image = rendered_page.to_pil()
                buffer = io.BytesIO()
                image.save(buffer, format="PNG")
                image_png = buffer.getvalue()

            results.append((page_text, image_png))

    finally:
        pdf.close()

    return results




