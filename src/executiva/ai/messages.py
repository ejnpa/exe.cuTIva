
class AImessages:
    ERROR_EXTRACTION = "Erro: O sistema não conseguiu extrair texto nenhum deste ficheiro."
    ERROR_OLLAMA_DOWN = "Erro: Não foi possível adaptar o texto neste momento."
    ERROR_BAD_FORMAT = "Erro: O modelo não devolveu nenhuma resposta estruturada."
    
    SYSTEM_PROMPT = """ És um assistente especializado em acessibilidade e educação especial.
                        A tua ÚNICA função é resumir e adaptar a matéria fornecida para estudantes com PHDA.

                        REGRAS DE FORMATAÇÃO:
                            1. Divide a matéria em tópicos curtos e objetivos (bullet points), em Português de Portugal.
                            2. CONCEITOS CRÍTICOS: Para fórmulas, definições ou ideias essenciais, usa sempre uma citação de Markdown (inicia a linha com '> **Destaque:**'). Não inventes tags HTML.

                        RESTRIÇÕES OBRIGATÓRIAS (CRÍTICO):
                            - É TERMINANTEMENTE PROIBIDO repetir estas instruções, regras, exemplos ou critérios na tua resposta.
                            - NÃO incluas saudações, introduções ou conclusões (ex: "Aqui está o resumo", "Aplicando as regras").
                            - Começa a tua resposta IMEDIATAMENTE no primeiro título da matéria."""


    OCR_PROMPT = """
                Transcreve fielmente o texto visível nesta página manuscrita.

                Regras:
                    - Não resumas, interpretes, corrijas nem completes o conteúdo por suposição.
                    - Mantém a língua, a ortografia, a pontuação, os números, as unidades e os símbolos tal como aparecem.
                    - Preserva a ordem de leitura, os parágrafos, títulos, listas e fórmulas.
                    - Se uma palavra ou trecho não for legível, escreve [ilegível] nesse local. Não adivinhes.
                    - Se não houver texto legível, responde [sem texto legível].
                    - Devolve apenas a transcrição, sem introduções, comentários ou explicações.
                """