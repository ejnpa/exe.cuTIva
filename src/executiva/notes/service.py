
import hashlib
import logging
import uuid
from datetime import datetime, timedelta, timezone

from pathlib import Path
from urllib.parse import unquote

from fastapi import HTTPException, UploadFile

from executiva.ai.vision_ocr import VisionOCRService
from executiva.core.config import settings
from executiva.notes.processors.image_extractor import generate_pdf_thumbnail_bytes
from executiva.notes.processors.text_extractor import (
    extract_text_from_file,
    extract_pdf_for_ocr,
    validate_pdf_limits,
)
from executiva.notes.repository import NotesRepository


logger = logging.getLogger(__name__)

class NoteService:
    def __init__(
        self,
        repo: NotesRepository,
        storage,
        vision_ocr: VisionOCRService | None = None,
        external_vision_ocr = None,
        ocr_cache=None,
    ):
        """Recebe o repositório de apontamentos e o fornecedor de armazenamento, que serão usados nas operações deste serviço.
        """
        self.repo = repo
        self.storage = storage
        self.vision_ocr = vision_ocr
        self.external_vision_ocr = external_vision_ocr
        self.ocr_cache = ocr_cache

    def process_upload(self, title: str,
                       school: str,
                       course: str,
                       year: str,
                       subject: str,
                       file: UploadFile,
                       author_email: str):
        """Valida extensão, tamanho e estrutura básica do PDF ou DOCX; gera um identificador único, guarda o documento e, quando possível, uma miniatura, e cria o registo na base de dados. Se a criação do registo falhar, tenta remover os ficheiros já enviados.
        """
        original_name = (file.filename or "upload").replace("\\","/").split("/")[-1]
        extension = Path(original_name).suffix.lower()

        if extension not in {".pdf", ".png"}:
            raise HTTPException(
                status_code=415,
                detail="Formato não suportado."
            )

        file_bytes = file.file.read(settings.max_upload_size_bytes + 1)

        if len(file_bytes) > settings.max_upload_size_bytes:
            raise HTTPException(
                status_code=413,
                detail="O ficheiro excede o limite."
            )
        if not file_bytes:
            raise HTTPException(status_code=400, detail="O ficheiro está vazio.")

        if extension == ".pdf" and file_bytes.find(b"%PDF-") not in range(1024):
            raise HTTPException(
                status_code=400,
                detail="O conteúdo não corresponde a um PDF válido."
            )
        if extension == ".pdf":
            try:
                validate_pdf_limits(
                    file_bytes,
                    max_pages=settings.max_pdf_pages,
                    max_pdf_page_dimension=settings.max_pdf_page_dimension,
                )
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(
                    status_code=400,
                    detail="O ficheiro PDF não pode ser processado.",
                ) from exc
        if extension == ".png" and not file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            raise HTTPException(
                status_code=400,
                detail="O conteúdo não corresponde a uma imagem PNG válida.",
            )

        new_id = str(uuid.uuid4())
        safe_filename = f"{new_id}_{original_name.replace(' ', '_')}"


        file_url = None
        thumbnail_url = None
        thumbnail_name = None
        try:
            file_url = self.storage.upload_files_to_storage(file_bytes, safe_filename)
            thumb_bytes = generate_pdf_thumbnail_bytes(
                file_bytes,
                safe_filename,
                max_page_dimension=settings.max_pdf_page_dimension,
            )

            if thumb_bytes:
                thumbnail_name = f"thumb_{safe_filename}.png"
                thumbnail_url = self.storage.upload_files_to_storage(
                    thumb_bytes,
                    thumbnail_name,
                )
            note_data = {
                "id": new_id,
                "title": title,
                "school": school,
                "course": course,
                "year": year,
                "subject": subject,
                "author": author_email,
                "file_url": file_url,
                "thumbnail_url": thumbnail_url,
            }
            return self.repo.create(note_data)
        except Exception:
            # Evita deixar ficheiros órfãos se a gravação da base de dados falhar.
            for stored_name in (safe_filename, thumbnail_name):
                if stored_name:
                    try:
                        self.storage.delete_file_from_storage(stored_name)
                    except Exception:
                        pass
            raise

    def read_note_content(
        self,
        note_id: str,
        *,
        include_visual_descriptions: bool = False,
        allow_external_ocr: bool = False,
    ) -> dict | None:
        """Obtém o apontamento, descarrega o ficheiro do armazenamento e extrai o texto. Devolve metadados e conteúdo extraído, None se o apontamento não existir e HTTP 404 se o ficheiro físico não puder ser descarregado.
        """
        source = self._get_note_file(note_id)
        if source is None:
            return None
        note, file_bytes, filename = source

        extension = Path(filename).suffix.lower()

        if extension == ".png":
            ocr_service = self._select_ocr(allow_external_ocr)
            try:
                if include_visual_descriptions and not allow_external_ocr:
                    if self.vision_ocr is None:
                        raise RuntimeError("O serviço local de análise visual não está disponível.")
                    result = self._analyze_page_cached(
                        note_id=note_id,
                        image_bytes=file_bytes,
                        page_index=0,
                        existing_text="",
                        include_visual_descriptions=True,
                    )
                    content = self._format_vision_result(result)
                else:
                    content = self._transcribe_cached(
                        note_id, file_bytes, ocr_service, page_index=0
                    )
                    if self._is_unreadable(content):
                        content = ""

                    if include_visual_descriptions:
                        if self.vision_ocr is None:
                            raise RuntimeError("O serviço local de análise visual não está disponível.")
                        result = self._analyze_page_cached(
                            note_id=note_id,
                            image_bytes=file_bytes,
                            page_index=0,
                            existing_text=content,
                            include_visual_descriptions=True,
                        )
                        description = self._format_vision_result(
                            result,
                            include_transcription=not bool(content),
                        )
                        content = self._join_content(content, description)
            except RuntimeError as exc:
                model = getattr(ocr_service, "model", "OCR")
                raise HTTPException(
                    status_code=502,
                    detail=f"Falha no OCR com o modelo '{model}': {exc}",
                ) from exc
            return self._build_note_content(note, content)

        if extension == ".pdf":
            try:
                page_results = extract_pdf_for_ocr(
                    file_bytes,
                    analyze_all_pages=include_visual_descriptions,
                    include_image_pages=True,
                    max_pages=settings.max_pdf_pages,
                    max_pdf_page_dimension=settings.max_pdf_page_dimension,
                )
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(
                    status_code=422,
                    detail="Não foi possível processar as páginas deste PDF.",
                ) from exc

            if not page_results:
                content = extract_text_from_file(file_bytes, filename)
                return self._build_note_content(note, content)

            page_texts = []
            for page_index, (extracted_text, image_png) in enumerate(page_results):
                extracted_text = (extracted_text or "").strip()
                page_content = extracted_text

                if image_png is not None:
                    ocr_service = self._select_ocr(allow_external_ocr)
                    try:
                        if not allow_external_ocr:
                            if self.vision_ocr is None:
                                raise RuntimeError("O serviço local de análise visual não está disponível.")
                            if include_visual_descriptions:
                                result = self._analyze_page_cached(
                                    note_id=note_id,
                                    image_bytes=image_png,
                                    page_index=page_index,
                                    existing_text=extracted_text,
                                    include_visual_descriptions=True,
                                )
                                additional_content = self._format_vision_result(
                                    result,
                                    include_transcription=True,
                                )
                            else:
                                additional_content = self._transcribe_cached(
                                    note_id,
                                    image_png,
                                    self.vision_ocr,
                                    page_index,
                                )
                                if self._is_unreadable(additional_content):
                                    additional_content = extracted_text
                            page_content = self._join_content(
                                extracted_text,
                                additional_content,
                            )
                        else:
                            transcription = self._transcribe_cached(
                                note_id, image_png, ocr_service, page_index
                            )
                            if self._is_unreadable(transcription):
                                transcription = extracted_text
                            page_content = transcription

                            if include_visual_descriptions:
                                if self.vision_ocr is None:
                                    raise RuntimeError("O serviço local de descrição visual não está disponível.")
                                result = self._analyze_page_cached(
                                    note_id=note_id,
                                    image_bytes=image_png,
                                    page_index=page_index,
                                    existing_text=transcription,
                                    include_visual_descriptions=True,
                                )
                                description = self._format_vision_result(
                                    result,
                                    include_transcription=False,
                                )
                                page_content = self._join_content(transcription, description)
                    except RuntimeError as exc:
                        model = getattr(ocr_service, "model", "OCR")
                        raise HTTPException(
                            status_code=502,
                            detail=f"Falha no OCR com o modelo '{model}': {exc}",
                        ) from exc

                if page_content and page_content.strip():
                    page_texts.append(page_content.strip())
            return self._build_note_content(note, "\n\n".join(page_texts))

        content = extract_text_from_file(file_bytes, filename)
        return self._build_note_content(note, content)

    @staticmethod
    def _is_readable(text: str) -> bool:
        """Verifica se o texto é legível."""
        return bool(text and text.strip()) and text.strip().casefold() not in {
            "[sem texto legível]",
            "[sem texto legivel]",
        }

    @staticmethod
    def _is_unreadable(text: str | None) -> bool:
        return not NoteService._is_readable(text or "")

    def _transcribe_cached(
        self,
        note_id: str,
        image_bytes: bytes,
        ocr_service,
        page_index: int,
    ) -> str:
        """Transcreve uma página e reutiliza o resultado enquanto a cache for válida."""
        if self.ocr_cache is None:
            return ocr_service.transcribe_page(image_bytes)

        source_hash = hashlib.sha256(image_bytes).hexdigest()
        model = getattr(ocr_service, "model", ocr_service.__class__.__name__)
        cache_key = hashlib.sha256(
            f"ocr-v1|{note_id}|{page_index}|{source_hash}|{model}".encode("utf-8")
        ).hexdigest()

        cached = self.ocr_cache.get(cache_key)
        if cached is not None and cached.result_text:
            return cached.result_text

        text = ocr_service.transcribe_page(image_bytes)
        now = datetime.now(timezone.utc)
        provider = "google" if "google" in model.casefold() else "ollama"
        ttl_days = settings.generated_cache_ttl_days
        self.ocr_cache.save(
            cache_key,
            note_id=note_id,
            kind="ocr",
            variant=provider,
            source_hash=source_hash,
            result_text=text,
            blob_name=None,
            created_at=now,
            last_used_at=now,
            expires_at=now + timedelta(days=ttl_days),
        )
        return text

    def _analyze_page_cached(
        self,
        *,
        note_id: str,
        image_bytes: bytes,
        page_index: int,
        existing_text: str,
        include_visual_descriptions: bool,
    ) -> str:
        """Reutiliza a análise local da mesma imagem e do mesmo contexto textual."""
        if self.vision_ocr is None:
            raise RuntimeError("O serviço local de análise visual não está disponível.")

        model = getattr(self.vision_ocr, "model", self.vision_ocr.__class__.__name__)
        image_hash = hashlib.sha256(image_bytes).hexdigest()
        context_hash = hashlib.sha256(existing_text.encode("utf-8")).hexdigest()
        cache_key = hashlib.sha256(
            (
                f"vision-analysis-v1|{note_id}|{page_index}|{image_hash}|"
                f"{context_hash}|{model}|{int(include_visual_descriptions)}"
            ).encode("utf-8")
        ).hexdigest()

        if self.ocr_cache is not None:
            cached = self.ocr_cache.get(cache_key)
            if cached is not None and cached.result_text:
                logger.info(
                    "Cache hit OCR visual: note_id=%s page=%s model=%s",
                    note_id,
                    page_index + 1,
                    model,
                )
                return cached.result_text

        result = self.vision_ocr.analyze_page(
            image_bytes,
            existing_text=existing_text,
            include_visual_descriptions=include_visual_descriptions,
        )

        if self.ocr_cache is not None:
            now = datetime.now(timezone.utc)
            self.ocr_cache.save(
                cache_key,
                note_id=note_id,
                kind="ocr",
                variant="vision-local",
                source_hash=image_hash,
                result_text=result,
                blob_name=None,
                created_at=now,
                last_used_at=now,
                expires_at=now + timedelta(days=settings.generated_cache_ttl_days),
            )

        return result

    @staticmethod
    def _join_content(*parts: str) -> str:
        return "\n\n".join(part.strip() for part in parts if part and part.strip())

    @staticmethod
    def _format_vision_result(
        result: str,
        include_transcription: bool = True,
    ) -> str:
        """Retira as secções da resposta visual e devolve apenas conteúdo útil."""
        if "DESCRIÇÃO VISUAL:" not in result:
            return result.strip()

        transcription, description = result.split("DESCRIÇÃO VISUAL:", 1)
        transcription = transcription.removeprefix("TRANSCRIÇÃO:").strip()
        description = description.strip()
        parts = []

        if include_transcription and transcription.lower() not in {
            "[sem texto legível]",
            "[sem texto adicional]",
        }:
            parts.append(transcription)
        if description.lower() not in {"[não solicitada]", "[sem elementos visuais relevantes]"}:
            parts.append(f"Descrição visual: {description}")

        return "\n\n".join(parts)

    def read_note_content_without_ocr(self, note_id: str) -> dict | None:
        """Extrai apenas o texto selecionável do ficheiro, sem invocar OCR."""
        source = self._get_note_file(note_id)
        if source is None:
            return None
        note, file_bytes, filename = source
        content = extract_text_from_file(file_bytes, filename)
        return self._build_note_content(note, content)

    def _select_ocr(self, allow_external_ocr: bool):
        if not allow_external_ocr:
            if self.vision_ocr is None:
                raise HTTPException(
                    status_code=503,
                    detail="O serviço local de OCR não está disponível.",
                )
            return self.vision_ocr
        if not settings.google_vision_enabled or self.external_vision_ocr is None:
            raise HTTPException(
                status_code= 503,
                detail="O OCR externo não está disponível nesta plataforma."
            )

        return self.external_vision_ocr

    def _get_note_file(self, note_id: str):
        note = self.repo.get_by_id(note_id)
        if note is None:
            return None
        if not note.file_url:
            raise HTTPException(
                status_code=404,
                detail="O apontamento não tem ficheiro associado."
            )
        filename = unquote(note.file_url.split("/")[-1])
        try:
            file_bytes = self.storage.download_files_from_storage(filename)
        except Exception as exc:
            raise HTTPException(
                status_code=404,
                detail="O ficheiro físico já não existe no servidor."
            ) from exc
        return note, file_bytes, filename

    @staticmethod
    def _build_note_content(note, content: str) -> dict:
        return {
            "id": note.id,
            "title": note.title,
            "subject": note.subject,
            "file_url": f"/api/notes/{note.id}/view",
            "thumbnail_url":( f"/api/notes/{note.id}/thumbnail"
                             if note.thumbnail_url
                                else None),
            "content": content
        }

    def get_filtered_notes(
            self,
            school = None,
            course = None,
            year = None,
            subject = None,
            *,
            limit: int = 25,
            offset: int = 0,
    ) -> list[dict]:
        """Encaminha os filtros académicos para o repositório e devolve os apontamentos correspondentes.
        """
        return self.repo.get_all_with_filters(
            school = school,
            course = course,
            year = year,
            subject = subject,
            limit=limit,
            offset=offset,
        )

    def get_my_notes(self,
                     author_email: str,
                     current_user_id: int,
                     *,
                     limit: int=25,
                     offset:int=0) -> list[dict]:
        """Devolve os apontamentos do email do utilizador atual, incluindo o estado dos gostos desse utilizador.
        """
        return self.repo.get_by_author(author_email, current_user_id, limit=limit, offset=offset)

    def get_note_by_id(self, note_id: str):
        """Delega no repositório a procura de um apontamento pelo identificador.
        """
        return self.repo.get_by_id(note_id)

    def prepare_download(self, note_id: str) -> dict | None:
        """Obtém os bytes do ficheiro original e determina o nome a apresentar ao navegador. Devolve None se o registo não existir.
        """
        note = self.repo.get_by_id(note_id)
        if note is None or not note.file_url:
            return None

        stored_name = unquote(note.file_url.split("/")[-1])
        try:
            file_bytes = self.storage.download_files_from_storage(stored_name)
        except Exception as exc:
            raise HTTPException(status_code=404, detail="Ficheiro não encontrado.",
                                )from exc

        original_name = stored_name.split("_", 1)[-1]
        return {"bytes": file_bytes, "filename": original_name}

    def delete_note(self, note_id: str, current_user_email: str) -> bool:
        """Apaga o apontamento e os ficheiros associados após confirmar a autoria.

        Devolve HTTP 404 se o registo não existir e HTTP 403 se pertencer a outro
        utilizador. Erros ao remover ficheiros físicos são registados como aviso;
        a remoção do registo da base de dados prossegue para evitar referências
        inválidas a ficheiros que já não possam ser recuperados.
        """
        note = self.repo.get_by_id(note_id)
        if note is None:
            raise HTTPException(
                status_code=404,
                detail="Apontamento não encontrado"
            )

        if note.author != current_user_email:
            raise HTTPException(
                status_code=403,
                detail="Não tem permissão para efetuar esta ação"
            )
        stored_names =[]
        if note.file_url:
            stored_names.append(unquote(note.file_url.rsplit("/", 1)[1]))
        if note.thumbnail_url:
            stored_names.append(unquote(note.thumbnail_url.rsplit("/", 1)[1]))

        for stored_name in stored_names:
            try:
                self.storage.delete_file_from_storage(stored_name)
            except Exception:
                pass

        self.repo.delete_note(note_id)
        return True


    def like_note(self, note_id: str, user_id: int) -> dict:
        """Regista o gosto do utilizador e devolve a contagem atualizada."""
        note = self.repo.get_by_id(note_id)

        if note is None:
            raise HTTPException(
                status_code=404,
                detail="Apontamento não encontrado"
            )

        self.repo.add_like(note_id, user_id)
        return {"liked": True, "likes_count": self.repo.count_likes(note_id)}

    def get_liked_note(
        self,
        user_id: int,
        *,
        limit: int = 25,
        offset: int = 0,
    ) -> list[dict]:
        """Devolve os apontamentos visíveis de que o utilizador gostou."""
        return self.repo.get_liked_by_user(user_id, limit=limit, offset=offset)


    def delete_like(self, note_id: str, user_id: int) -> dict:
        """Remove o gosto do utilizador e devolve a contagem atualizada."""
        note = self.repo.get_by_id(note_id)

        if note is None:
            raise HTTPException(
                status_code=404,
                detail="Apontamento não encontrado"
            )
        self.repo.remove_like(note_id, user_id)

        return {"liked": False, "likes_count": self.repo.count_likes(note_id)}
