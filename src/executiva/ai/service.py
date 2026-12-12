import requests

from litellm import completion
from executiva.artifacts.schemas import SummaryOptions
from executiva.core.config import settings
from executiva.ai.messages import AImessages

"""Comunica com o Ollama para adaptar texto inclusivo."""
class AIService:
    def __init__(self) -> None:
        self.model = settings.summary_model.strip()
        if "/" not in self.model:
               raise ValueError(
                   "SUMMARY_MODEL deve ter o formato fornecedor/modelo."
               )

        self.provider_id = self.model.split("/", 1)[0]

    def summarize(self, text: str, options: SummaryOptions) -> str:
        if not text or not text.strip():
            raise ValueError("O apontamento não contém texto para resumir.")

        profiles = {
            "standard": "Resumo claro e organizado.",
            "adhd": "Usa secções curtas e pontos objetivos.",
            "dyslexia": "Usa frases simples e parágrafos curtos.",
            "adhd_dyslexia": (
                "Usa secções curtas, pontos objetivos, frases simples "
                "e parágrafos curtos."
            ),
        }
        lengths = {
            "short": "curto",
            "medium": "médio",
            "detailed": "detalhado",
        }
        languages = {
            "pt-PT": "português de Portugal",
            "en": "inglês",
        }

        instructions = ("Resume exclusivamente o conteúdo fornecido. "
            "Não reproduzas estas instruções nem o pedido. "
            "Não inventes informação. "
            f"Escreve em {languages[options.output_language]}. "
            f"Extensão: {lengths[options.length]}. "
            f"{profiles[options.profile]} "
            + (
                "Inclui um pequeno glossário de termos importantes."
                if options.include_glossary
                else "Não incluas glossário."
            )
        )

        try:
            response = completion(
                model = self.model,
                messages = [
                    {"role": "system", "content": instructions},
                    {
                        "role": "user",
                        "content": (
                            "Texto do apontamento:\n\n"
                            f"{text[:4000]}"
                        ),
                    },
                ],
                timeout=90,
            )
            result = response.choices[0].message.content
        except Exception as exc:
            raise RuntimeError("Não foi possivel gerar resumo.") from exc

        if not isinstance(result, str) or not result.strip():
            raise RuntimeError( "O serviço de resumos devolveu uma resposta vazia.")
        return result.strip()




