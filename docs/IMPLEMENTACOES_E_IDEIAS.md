# exe.cuTIva — implementações verificadas e ideias futuras

Levantamento do código local em 11 de dezembro de 2026. **Implementado** significa que existe um percurso de código; não equivale a uma validação de funcionamento em todos os ambientes. As propostas no fim deste ficheiro não estão implementadas.

## Implementações presentes no código

| Área | O que existe | Evidência principal |
|---|---|---|
| Interface | Aplicação HTML, CSS e JavaScript com navegação por `#inicio`, `#explorar`, `#nota-…`, `#biblioteca`, `#carregar`, `#conta`, `#entrar`, `#registar` e `#contactos`; cabeçalho, rodapé e vistas gerados pelo JavaScript. | `frontend/html/`, `frontend/js/app.js`, `frontend/css/app.css` |
| Conta | Registo, login por cookie HTTP-only, consulta da sessão, logout e alteração do nome e da palavra-passe. A rota de perfil também recebe uma fotografia, mas o upload falha no estado atual (ver limitações). | `src/executiva/users/router.py`, `frontend/js/api.js`, `frontend/js/app.js` |
| Exploração | Catálogo público de apontamentos com filtros por escola, curso, ano e disciplina, paginação na API, grelha/lista no frontend e consulta do original sem sessão. A estrutura académica vem de um JSON do projeto. | `src/executiva/notes/router.py`, `src/executiva/academic_structure/data.json`, `frontend/js/app.js` |
| Documentos | Upload autenticado de PDF ou PNG com título e classificação académica; limite de 10 MiB na API, verificação básica do PDF, armazenamento do original e tentativa de criar miniatura. Consulta, download autenticado e eliminação pelo autor. | `src/executiva/notes/service.py`, `src/executiva/notes/router.py`, `src/executiva/notes/processors/image_extractor.py` |
| Texto de leitura | Extração do texto selecionável de PDFs com `pypdfium2` e apresentação num painel separado do original. O endpoint de leitura exige sessão. | `src/executiva/notes/processors/text_extractor.py`, `src/executiva/notes/router.py`, `frontend/js/app.js` |
| Gostos | Marcar e desmarcar gosto num apontamento, consultar a contagem e listar os apontamentos de que o utilizador gostou. | `src/executiva/notes/router.py`, `src/executiva/notes/repository.py`, `frontend/js/app.js` |
| Resumos | Pedido autenticado de resumo em texto e exportação em PDF. Opções de perfil, extensão, português/inglês e glossário chegam ao backend. A chamada atual usa LiteLLM e o modelo configurado em `SUMMARY_MODEL`. | `src/executiva/notes/router.py`, `src/executiva/artifacts/schemas.py`, `src/executiva/ai/service.py`, `src/executiva/notes/processors/pdf_generator.py` |
| Cache de resumos | Chave SHA-256 baseada no apontamento, texto, modelo, versão e opções. A mesma combinação pode reutilizar o resumo entre utilizadores; guardar o resultado na Biblioteca continua a ser uma escolha individual. | `src/executiva/artifacts/service.py`, `src/executiva/artifacts/cache_repository.py` |
| Áudio Edge TTS | Tarefas assíncronas com API de início, consulta de estado e obtenção do MP3; worker dedicado; áudio original ou do resumo; deteção automática de português/inglês com Lingua e escolha manual do idioma da voz. O resultado temporário usa cache por utilizador. Existe ainda uma rota direta de áudio para compatibilidade. | `src/executiva/audio/`, `src/executiva/notes/router.py`, `frontend/js/api.js`, `frontend/js/app.js` |
| Biblioteca | Separadores para apontamentos do autor, apontamentos com gosto e resumos/áudios guardados. O resumo só é guardado por ação do utilizador; um áudio temporário pode ser ouvido antes de ser guardado. Áudios guardados são copiados para armazenamento permanente. Resumos e áudios guardados mantêm-se quando o original é removido, com indicação de indisponibilidade do original. | `src/executiva/artifacts/`, `src/executiva/notes/repository.py`, `frontend/js/app.js` |
| Preferências de leitura | Tema de sistema, claro, sépia, escuro e alto contraste; escala, fontes disponíveis, tamanho e espaçamento do texto, alinhamento, foco de linha e redução de movimento. Persistem no `localStorage` do navegador. | `frontend/js/prefs.js`, `frontend/css/app.css` |
| Leitura no navegador | Botões de reproduzir, pausar, parar e alterar velocidade através de `speechSynthesis`; destaque da palavra usando eventos de fronteira do navegador. É um percurso distinto do áudio Edge TTS do Estúdio. | `frontend/js/app.js` (`Speaker`) |
| Denúncias | O utilizador autenticado pode enviar uma denúncia de apontamento. Uma rota de consulta com filtro, limite e paginação é restrita ao papel `moderator`. Não existe no router atual uma rota para decidir ou encerrar denúncias. | `src/executiva/notes/router.py`, `src/executiva/moderation/router.py`, `src/executiva/notes/reports.py` |
| Contactos | Página com endereço de contacto quando configurado e indicação do botão de denúncia para um apontamento concreto. | `src/executiva/api/router.py`, `frontend/js/app.js` |
| Infraestrutura | FastAPI, PostgreSQL, Azurite, Nginx e worker de áudio em Docker Compose; adaptadores de armazenamento local, Azure e GCP; deploy por Ansible e migrações Alembic. | `docker-compose.yml`, `deploy.yml`, `alembic/`, `src/executiva/storage/` |

## Limitações e comportamento ainda incompleto

- **Avatar:** a rota `PATCH /api/auth/me` recebe a imagem, mas troca a variável dos bytes por um objeto Pillow antes de chamar `base64.b64encode`; o upload de PNG devolveu HTTP 500 nos logs de 11 de dezembro. Isto é um defeito a corrigir, não uma funcionalidade concluída.
- **OCR:** o código atualmente usado por `NoteService.read_note_content` extrai texto selecionável de PDFs. Não há OCR ligado a este percurso, nem extração de texto de PNG. PDFs digitalizados e imagens podem, portanto, produzir texto vazio e impedir o resumo ou áudio.
- **Documentos longos:** `AIService.summarize` envia `text[:4000]` ao fornecedor. A divisão de documentos em blocos e a síntese de todos os blocos descritas na versão anterior do relatório não estão ligadas ao serviço atual.
- **Moderação:** o backend permite criar e listar denúncias, mas o router de moderação não expõe decisão, ocultação, remoção ou restauro; o frontend não tem painel de moderação.
- **Avaliação do resumo:** os botões existem na interface, mas o valor e comentário vivem apenas enquanto a vista está aberta; não são enviados nem persistidos.
- **Biblioteca:** o repositório tem `unpin`, mas não há rota nem botão para remover um resumo ou áudio guardado.
- **Preferências:** são locais ao navegador; não acompanham o utilizador entre dispositivos.
- **Idiomas da interface:** existem ficheiros `frontend/locales/pt-PT.json` e `en.json`, mas o frontend atual não apresenta um seletor nem aplica essas traduções às vistas.
- **Destaque da leitura Edge TTS:** só o leitor `speechSynthesis` destaca palavras. O fluxo Edge TTS conserva apenas os bytes MP3; não guarda tempos por palavra.
- **Acessibilidade:** existem controlos e atributos de apoio, mas o código por si só não comprova conformidade WCAG. São necessárias avaliações com teclado, leitores de ecrã, contraste e pessoas utilizadoras.

## Ideias para implementações futuras

Estas entradas são propostas para decidir, estimar e testar antes de implementar. A sua presença neste registo não significa aprovação nem funcionalidade existente.

| Prioridade sugerida | Ideia | Implementação a estudar |
|---|---|---|
| Alta | Corrigir o upload do avatar | Preservar os bytes ao validar com Pillow e testar `PATCH /api/auth/me` com PNG, JPEG, WebP e ficheiros inválidos. |
| Alta | Ler no painel de texto com Edge TTS e destacar a palavra | Reutilizar tarefas e cache de áudio; recolher eventos `WordBoundary` durante a síntese, guardar tempos associados ao MP3, expor endpoint autenticado e sincronizar o destaque com `HTMLAudioElement.currentTime`. Preservar pausa, retoma, velocidade e paragem. Alinhar o texto do resumo por etapas com o áudio completo. O áudio continua temporário até o utilizador o guardar. |
| Alta | OCR para PDFs digitalizados e PNG | Detetar ausência de texto selecionável, extrair texto das páginas/imagens por um serviço adequado, combinar o resultado com o texto existente e testar limites, privacidade e fidelidade. |
| Alta | Resumir documentos além dos primeiros 4 000 caracteres | Dividir e consolidar texto com limites explícitos, controlo de custos, testes de fidelidade e indicação de falha quando não for possível cobrir todo o documento. |
| Média | Concluir o fluxo de moderação | Definir decisões, permissões e auditoria; criar rotas de decisão e painel para moderadores, com testes de autorização e visibilidade. |
| Média | Guardar a avaliação do resumo | Criar persistência e API para a classificação e comentário, ligados ao resumo concreto; decidir depois se a opinião influencia novas gerações. |
| Média | Remover itens guardados da Biblioteca | Expor uma operação autenticada que use `unpin`, confirmar a ação na interface e preservar os ficheiros partilhados por outros utilizadores. |
| Média | Sincronizar preferências de leitura na conta | Criar API e persistência por utilizador, com regra clara para conciliar as preferências locais e as da conta. |
| Média | Ajudas que não dependam da perceção da cor | Rever estados, avisos e gráficos para acrescentar texto, ícones e padrões; validar contraste e uso com simuladores e pessoas com daltonismo, sem presumir que um único «modo daltónico» serve todos. |
| Média | Legendas temporizadas para o áudio | Reutilizar os tempos por palavra ou frase do TTS e oferecer uma transcrição sincronizada, com controlo de visibilidade e tamanho. Pode aproveitar a infraestrutura proposta para o destaque na Leitura. |
| Baixa | Mais opções de fonte para a leitura | Avaliar e disponibilizar, mediante testes de legibilidade e licença, Helvetica, Courier e Computer Modern Unicode além das fontes já presentes; manter a escolha individual. |
| Baixa | Internacionalizar toda a interface | Ligar os catálogos de tradução existentes às vistas, acrescentar seletor de idioma e testar a navegação e os estados de erro nos dois idiomas. |
| Baixa | Personalização institucional | Estudar uma estrutura por escola ou instituição para apresentar dados e identidade próprios, com isolamento de permissões e configuração, caso a plataforma venha a servir várias organizações. |
| Baixa | Outros tipos de material na Biblioteca | Avaliar upload e consulta de MP3, vídeo e transcrições partilhadas, com formatos, limites, direitos de acesso e reprodução definidos antes de alterar o modelo de dados. |

## Referência para o relatório

O ficheiro `exe-cuTIva-Concecao-Tecnica-e-Implementacao.md` em Downloads foi redigido com base no código de 7 de dezembro. Antes de o usar como descrição do estado atual, atualizar particularmente as secções 3.4.3, 3.5.4 e 4.1–4.7 com este levantamento. As afirmações antigas sobre OCR, processamento completo de documentos longos e decisões de moderação não correspondem aos percursos atuais do código.
