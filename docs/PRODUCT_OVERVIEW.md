# Levantamento funcional — exe.cuTIva

**Data da análise:** 17-11-2026  
**Âmbito:** leitura da documentação do repositório e do código existente em `frontend/`, `src/executiva/`, `nginx/` e configuração relacionada.  
**Alterações:** nenhum ficheiro de código foi alterado. Este documento regista o comportamento observável no código; não é uma proposta de redesign nem uma confirmação de funcionamento em produção.

## Como interpretar este levantamento

“Implementado no código” significa que existe um percurso de interface e/ou endpoint correspondente. A análise foi estática: não foram iniciados os serviços nem executados testes neste levantamento. Funcionalidades que dependem de configuração, armazenamento, IA ou serviços externos só funcionam com essas dependências disponíveis. Os casos marcados como incompletos têm lacunas explícitas entre página, frontend e API.

## 1. Objetivo da plataforma

A documentação existente (`README.md`) descreve a exe.cuTIva como uma plataforma para organizar e partilhar apontamentos académicos, centralizando materiais de estudo e permitindo que estudantes descubram recursos partilhados pela comunidade.

O código concretiza esse objetivo através de registo e autenticação de utilizadores, upload de materiais com metadados de escola/curso/ano/disciplina, catálogo público, gostos, gestão dos próprios apontamentos e visualização de documentos. Também contém geração de resumos adaptados e de áudio. O prompt de IA identifica estudantes com PHDA como público-alvo da adaptação de texto.

Não há no código uma gestão de escolas/instituições por conta, grupos de estudo, mensagens entre estudantes, comentários, pagamentos, painel de administração ou sistema de permissões por função.

## 2. Módulos e funcionalidades implementados

### Contas e perfil

- Registo com nome, email e palavra-passe. O backend guarda hash da palavra-passe, não a palavra-passe em texto simples.
- Início de sessão por email e palavra-passe. O backend emite JWT num cookie `HttpOnly` e `SameSite=Lax`, com configuração `Secure` controlada por ambiente.
- Terminar sessão remove o cookie.
- Consulta do perfil autenticado e atualização do nome, avatar e palavra-passe. A palavra-passe atual é exigida quando se define uma nova.
- O avatar é limitado no backend a PNG, JPEG ou WebP até 1,5 MB, com verificação da assinatura do ficheiro, e é devolvido como data URL.

**Ficheiros principais:** `frontend/html/login.html`, `register.html`, `profile.html`; `frontend/js/profile.js`, `frontend/js/core/auth.js`, `frontend/js/components/components.js`; `src/executiva/users/` e `src/executiva/core/security.py`.

### Estrutura académica

- O endpoint `/api/notes/structure` devolve uma árvore JSON de escolas, cursos, anos e disciplinas.
- O formulário de upload usa essa árvore para ativar sucessivamente os selects de escola, curso, ano e disciplina.
- A estrutura é carregada de `src/executiva/academic_structure/data.json`; não é uma gestão editável pela interface.

**Ficheiros principais:** `frontend/js/components/cascade.js`, `frontend/js/services/notesService.js`, `src/executiva/academic_structure/`.

### Apontamentos e ficheiros

- Upload autenticado com título, escola, curso, ano, disciplina e ficheiro.
- A interface pede PDF. O backend aceita extensões `.pdf` e `.png`, aplica um limite de tamanho configurado (por omissão 10 MiB) e verifica assinatura básica de PDF quando a extensão é `.pdf`.
- Ficheiros são guardados através de um adaptador de armazenamento. Podem ser usados fornecedores `LOCAL`, `GCP` ou `AZURE`, escolhidos por `CLOUD_PROVIDER` (por omissão `AZURE`).
- O backend tenta criar uma miniatura da primeira página de um PDF se `pypdfium2` estiver disponível.
- A lista pública apresenta materiais; a área pessoal lista os materiais do autor atual.
- O autor pode apagar os próprios apontamentos. O backend impede apagar apontamentos de outro autor.
- O detalhe público devolve metadados, URL da visualização e, se existir, URL de miniatura.

**Ficheiros principais:** `frontend/html/upload.html`, `subjects.html`, `myNotes.html`; `frontend/js/pages/myNotes.js`, `frontend/js/services/notesService.js`; `src/executiva/notes/` e `src/executiva/storage/`.

### Pesquisa e descoberta

- A página inicial contém um formulário de pesquisa que envia `q` para `subjects.html`.
- A página Explorar carrega a lista de `/api/notes/` e filtra no navegador por título, disciplina, curso e escola.
- A API também aceita filtros por `school`, `course`, `year` e `subject`, mas a página atual não envia esses filtros para o servidor nem apresenta controlos de filtro académico.
- A resposta da listagem pública é produzida sem o ID do utilizador atual; por isso, `liked_by_user` é falso nessa listagem mesmo quando a sessão já gostou do material. A contagem de gostos é apresentada, mas o estado pessoal inicial do botão não é refletido corretamente em Explorar.
- Os resultados incluem metadados, contagem de gostos e ação para abrir o documento.

### Gostos

- Utilizadores autenticados podem adicionar ou remover o gosto de um apontamento.
- A API guarda a relação utilizador/apontamento e devolve o estado e a contagem.
- A interface de Explorar mostra uma ligação para iniciar sessão a quem não está autenticado.

### Visualização e adaptação de documentos

- Um modal partilhado abre o documento original num `iframe`.
- Para utilizadores autenticados, o modal mostra ações para pedir resumo, preparar áudio e guardar um artefacto.
- Para gerar o resumo adaptado, o backend extrai o texto selecionável do PDF com `pypdfium2`, sem invocar OCR, e de DOCX se `python-docx` estiver disponível. A leitura de conteúdo pela rota `/read` pode usar OCR visual em páginas com pouco texto selecionável. O formulário atual restringe a seleção a PDF e o upload backend não aceita DOCX.
- A adaptação envia até 4.000 caracteres ao Ollama, usando o modelo `llama3` e instruções para produzir tópicos curtos em Português de Portugal destinados a estudantes com PHDA.
- O resumo é convertido em PDF, com Markdown sanitizado e regras de apresentação para leitura. A saída inclui formatação biónica que coloca parte das palavras a negrito.
- O áudio é sintetizado em MP3 através de Edge TTS, com a voz `pt-PT-RaquelNeural`.
- Resumos e áudio são reutilizados em cache. O prazo de cache predefinido é sete dias; itens guardados ficam preservados enquanto estiverem associados à biblioteca.

**Ficheiros principais:** `frontend/js/components/documentViewer.js`, `frontend/js/services/notesService.js`; `src/executiva/notes/processors/`, `src/executiva/ai/`, `src/executiva/audio/`, `src/executiva/artifacts/`.

### Armazenamento e persistência

- Os modelos SQLAlchemy guardam utilizadores, apontamentos, gostos, cache de artefactos e referências a artefactos guardados.
- A base de dados predefinida é SQLite (`sqlite:///./database.db`), configurável por `DATABASE_URL`.
- Os binários dos apontamentos, miniaturas e áudio em cache passam pelo adaptador de storage. O avatar é guardado como data URL no registo do utilizador.
- A configuração exige `SECRET_KEY` e `STORAGE_CONNECTION_STRING`; o fornecedor de storage e o URL do Ollama também dependem da configuração de ambiente.

## 3. Perfis de utilizador

O código não define papéis como administrador, moderador, professor ou estudante com permissões distintas. Há dois estados funcionais:

| Estado | Capacidades visíveis no produto |
|---|---|
| Visitante sem sessão | Ver página inicial e catálogo, pesquisar materiais e abrir documentos/miniaturas servidos publicamente; aceder a login/registo. Não pode gostar, carregar, gerir perfil ou pedir resumos/áudio através dos controlos autenticados. |
| Utilizador autenticado | Capacidades do visitante, mais perfil, upload, lista dos próprios apontamentos, gostos, eliminação dos próprios materiais, adaptação/áudio e pedido para guardar artefactos. O backend associa autoria e operações à conta autenticada. |

A interface usa o nome de utilizador em `localStorage` para apresentar opções e fazer alguns redirecionamentos. Isso é estado visual do navegador; a API valida o cookie JWT nos endpoints protegidos. A existência de conteúdo em `localStorage` não constitui autorização.

## 4. Páginas e percursos de navegação

As páginas estáticas são servidas pelo Nginx a partir de `/html/`. O cabeçalho e o rodapé são inseridos por `frontend/js/components/components.js` nas páginas que carregam esse script.

| Página | Conteúdo e percurso implementados | Estado observado |
|---|---|---|
| `index.html` | Página inicial, pesquisa para `subjects.html?q=...`, cartões de áreas, links de explorar/contactos/registo. | Implementada. |
| `subjects.html` | Catálogo público, pesquisa local e resultados com ações de gosto e visualização. | Implementada; pesquisa/filtros académicos são limitados ao comportamento descrito acima. |
| `login.html` | Formulário de login; em caso de sucesso guarda identificador visual em `localStorage` e volta à página inicial. | Implementada no código. |
| `register.html` | Cria conta e encaminha para login; não inicia sessão automaticamente. | Implementada no código. |
| `upload.html` | Formulário autenticado; após sucesso encaminha para `myNotes.html`. | Implementada para PDF no percurso da interface, sujeita a storage/configuração. |
| `myNotes.html` | Lista própria com abrir, gostar e apagar. Um controlo no HTML redireciona para login se não encontrar utilizador local; API também exige sessão. | Implementada no código. |
| `profile.html` | Carrega e atualiza nome, avatar e palavra-passe via API. | Implementada no código. |
| `contacts.html` | Formulário com nome, email, assunto e mensagem. O submit mostra aviso de indisponibilidade e limpa os valores; não existe endpoint de contacto no router da API. | Interface presente, envio não implementado. |
| `library.html` | Apresenta apontamentos próprios e resumos/áudios guardados. Pesquisa/filtros e modos de apresentação correm no cliente. | Interface ligada a `GET /api/notes/me` e `GET /api/library`; vídeos, transcrições, coleções e métricas de armazenamento não são fornecidos pela API. |

Percurso principal: visitante → explorar/pesquisar → abrir documento; visitante → registar → iniciar sessão → carregar apontamento → vê-lo em “Os meus apontamentos” → abrir documento e pedir resumo/áudio → guardar o artefacto → consultar apontamentos e artefactos na Biblioteca.

## 5. Estado funcional: implementado, incompleto ou ausente

| Funcionalidade | Classificação baseada no código | Limite/observação |
|---|---|---|
| Registo, login, logout, sessão JWT | Implementada | Execução depende de variáveis de configuração válidas. |
| Consulta/edição de perfil | Implementada | Avatar sujeito a formato e limite de 1,5 MB. |
| Carregar PDF com metadados académicos | Implementada na interface e backend | Storage configurado; thumbnail depende da biblioteca PDF disponível. |
| Árvore académica e selects dependentes | Implementada | Dados vêm do JSON local; não há gestão administrativa. |
| Catálogo público | Implementado | O frontend descarrega a lista completa e pesquisa localmente. |
| Estado pessoal do gosto em Explorar | Incompleto | A API de listagem não recebe/utiliza utilizador atual; o estado `liked_by_user` vem falso na listagem pública. |
| Filtros académicos server-side | Endpoint implementado | A interface não o utiliza. |
| Gostar/não gostar | Implementado | Exige sessão. |
| Listar/eliminar apontamentos próprios | Implementado | Eliminação autorizada apenas ao autor. |
| Abrir ficheiro original/miniatura | Implementado | Rotas `/view` e `/thumbnail` não exigem sessão no router atual. |
| Download como anexo | Endpoint implementado | Não foi encontrado uso no frontend. Exige sessão; a implementação consultada não verifica autoria. |
| Ler texto extraído | Endpoint implementado | Não foi encontrado uso no frontend. Exige sessão; o router não confirma autoria, apesar do comentário descrever essa intenção. |
| Gerar PDF adaptado | Implementado no percurso do modal | Requer sessão, texto extraível e Ollama/modelo acessível; não há verificação de autoria neste endpoint. |
| Gerar/ouvir áudio | Implementado no percurso do modal | Requer sessão, texto extraível e Edge TTS; cache depende do storage. |
| Guardar resumo/áudio | Endpoint e botão implementados | Backend só permite guardar artefactos de apontamentos do próprio utilizador; o modal apresenta a ação para qualquer sessão, pelo que pode receber erro 403 noutros apontamentos. |
| Consultar artefactos guardados | Implementado | `GET /api/library` e página `library.html`; lista resumos/áudios associados pelo utilizador. |
| Remover artefactos guardados | Não implementado na API/interface encontrada | Existe operação interna de remoção de associação na repository, mas não há endpoint para a interface. |
| Contactar a equipa | Incompleto | Formulário sem envio real e sem endpoint; mostra aviso e repõe o formulário. |
| Pesquisa por texto no backend | Não implementada como endpoint de pesquisa | Pesquisa atual é no cliente, após obter todos os resultados. |
| Ficheiros DOCX | Incompleto/incoerente | Extrator e visualização suportam DOCX em código, mas upload backend atual não aceita `.docx` e a interface aceita apenas PDF. |

“Implementada” não significa testada nesta análise nem garante disponibilidade das dependências externas no ambiente de execução.

## 6. Personalização da experiência

Existem as seguintes preferências de interface:

- **Idioma:** PT-PT e inglês, com preferência guardada em `localStorage` (`preferred_language`). O idioma inicial é PT-PT. A tradução usa `data-i18n` e os JSON em `frontend/locales/`.
- **Tema:** claro/escuro, guardado em `localStorage` por identificador local do utilizador ou visitante. Sem preferência guardada, o tema inicial segue `prefers-color-scheme`.
- **Leitura:** tamanho normal/grande, espaçamento normal/amplo, alinhamento à esquerda e fonte predefinida/OpenDyslexic. As opções são guardadas por utilizador/visitante e aplicadas através de atributos `data-*` no `<body>`.
- **Preferência tipográfica:** as fontes OpenDyslexic estão incluídas localmente em `frontend/fonts/`.

A cobertura da tradução não é integral: há texto e mensagens ainda fixos em português. A aplicação do tema escuro também não cobre uniformemente todas as superfícies. Estas são observações do código, não afirmações de conformidade ou de comportamento verificado visualmente.

## 7. Acessibilidade implementada

Mecanismos encontrados no código:

- Labels associados a campos em formulários principais, `autocomplete` em dados de conta e tipos de input adequados para email/palavra-passe.
- Estados `aria-live`/`role="status"` no estado do visualizador e mensagem do perfil; mensagens `role="alert"` em login/registo.
- Nomes acessíveis em alguns botões de ícone, SVG decorativos ocultados com `aria-hidden`, alternativa vazia para miniaturas decorativas em cartões.
- Estado acessível `aria-expanded` em controlos de menus/perfil/idioma; `aria-pressed` para gostos e opções de leitura; `role="switch"` no tema.
- O modal declara `role="dialog"`, `aria-modal`, título associado, foco inicial no botão de fechar, Escape para fechar e tentativa de devolver foco ao acionador.
- Opções de leitura (incluindo OpenDyslexic) e suporte CSS a `prefers-reduced-motion`.
- O PDF adaptado recebe tamanho e espaçamento de leitura definidos no seu CSS, além da formatação biónica.

Limites observáveis: não há confinamento de foco no modal; o menu lateral não gere completamente foco/teclado; nem todos os controlos têm foco visível definido; estados dinâmicos e strings não estão todos traduzidos; não foi medida a relação de contraste nem conduzida avaliação WCAG. Portanto, os mecanismos listados não permitem afirmar conformidade global.

## 8. Componentes visuais reutilizáveis

A reutilização é feita com funções de template e classes CSS, não com Web Components ou framework:

| Componente | Localização | Reutilização |
|---|---|---|
| Cabeçalho, navegação, seletor de idioma, perfil e menu lateral | `frontend/js/components/components.js` | HTML inserido no início do body. Inclui tema e preferências de leitura. |
| Rodapé | `frontend/js/components/components.js` | HTML inserido no fim do body. |
| Botão primário e formulário base | `frontend/css/style.css` (`.app-primary-button`, `.app-form`) | Login, registo, contacto e perfil; upload tem classes e estilos próprios. |
| Cartão de autenticação | `.auth-card` | Login e registo. |
| Cartão de recurso e cartão pessoal | `.resource-card`, `.card-estudo` | Explorar e apontamentos pessoais; partilham algumas regras CSS. |
| Cartões de categoria | `.subject-card` e variantes | Página inicial. |
| Alertas/toasts | `frontend/js/core/UI.js` (`window.showAlerts`) | Mensagens de operação em várias páginas. |
| Modal de documento | `frontend/js/components/documentViewer.js`, `.document-modal*` | Original, resumo, áudio e ação de guardar. |
| Selects académicos dependentes | `frontend/js/components/cascade.js` | Upload de apontamento. |
| Editor de perfil | `.profile-*`, `frontend/js/profile.js` | Página de perfil. |

O cabeçalho atual monta ações de autenticação em `frontend/js/components/components.js`; `frontend/js/core/auth.js` fornece `getCurrentUser()` e centraliza `logout()`. `renderAuthArea()` foi removida por não ter chamadas.

## 9. Comunicação entre frontend e endpoints FastAPI

### Transporte e configuração

- `frontend/js/core/config.js` define `API_BASE_URL` como `${window.location.origin}/api`.
- Em execução atrás do Nginx, o browser faz pedidos same-origin a `/api/...`; `nginx/nginx.conf` encaminha `/api/` para o serviço FastAPI.
- O FastAPI agrupa routers de utilizadores (`/api/auth`), apontamentos (`/api/notes`) e biblioteca (`/api/library`).
- Pedidos autenticados usam o cookie `access_token`; os `fetch` principais especificam `credentials: 'include'`. O cookie é `HttpOnly`, portanto o JavaScript não lê o JWT.

### Mapa de endpoints

| Método e rota | Função | Utilização no frontend/acesso |
|---|---|---|
| `POST /api/auth/register` | Criar conta | `register.html`; JSON; não autentica automaticamente. |
| `POST /api/auth/login` | Validar credenciais e emitir cookie | `login.html`; formulário (`username`, `password`); devolve mensagem e nome. |
| `GET /api/auth/me` | Obter perfil atual | `profile.js`; requer cookie válido. |
| `PATCH /api/auth/me` | Atualizar nome, palavra-passe e/ou avatar | `profile.js`; multipart; requer cookie. |
| `POST /api/auth/logout` | Apagar cookie de sessão | `frontend/js/core/auth.js`, chamado por `frontend/js/components/components.js` e pela página inicial; requer pedido ao mesmo serviço. |
| `GET /api/notes/structure` | Obter hierarquia académica | `notesService.getStructure()` usado por `frontend/js/components/cascade.js`. |
| `GET /api/notes/` | Listar materiais e aplicar filtros académicos de query | `subjects.html` usa a rota sem filtros e faz pesquisa local. |
| `POST /api/notes/upload` | Carregar material e metadados | `upload.html`; multipart; exige sessão. |
| `GET /api/notes/me` | Listar materiais do utilizador atual | `notesService.getAll()` em `frontend/js/pages/myNotes.js`; exige sessão. |
| `GET /api/notes/{id}` | Devolver metadados de um material | Serviço JavaScript tem `getById()`, sem uso encontrado no frontend. |
| `GET /api/notes/{id}/read` | Extrair/devolver conteúdo textual | Sem uso encontrado; exige sessão. |
| `GET /api/notes/{id}/view` | Devolver ficheiro inline | `frontend/js/components/documentViewer.js` via `iframe`; sem exigência de sessão no router atual. |
| `GET /api/notes/{id}/thumbnail` | Devolver miniatura | Usado como `img src` nos cartões; sem exigência de sessão no router atual. |
| `GET /api/notes/{id}/download` | Devolver ficheiro como anexo | Sem uso encontrado no frontend; exige sessão. |
| `DELETE /api/notes/{id}` | Eliminar apontamento | `notesService.delete()`; exige sessão e autoria. |
| `GET /api/notes/{id}/adapt` | Gerar resumo PDF | `notesService.adapt()` no modal; exige sessão. |
| `GET /api/notes/{id}/audio?audio_type=...` | Gerar/reutilizar áudio original ou adaptado | `notesService.getAudioUrl()` no modal; exige sessão. |
| `POST /api/notes/{id}/like` | Registar gosto | `notesService.setLike()`; exige sessão. |
| `DELETE /api/notes/{id}/like` | Remover gosto | `notesService.setLike()`; exige sessão. |
| `POST /api/library/save` | Gerar/reutilizar e associar resumo/áudio à biblioteca | `notesService.saveArtifact()`; exige sessão e, no router atual, que o apontamento seja do próprio utilizador. |
| `GET /api/library` | Listar artefactos guardados pelo utilizador | `notesService.getLibrary()` em `frontend/js/pages/library.js`; exige sessão. |

Não foi encontrado endpoint de contacto nem endpoint para remover artefactos guardados da biblioteca.

## Dependências externas e condições de execução

A presença do código não garante que todos os fluxos estejam disponíveis em qualquer instalação:

- `SECRET_KEY` e configuração de storage são necessárias para inicialização segundo `README.md`/`core/config.py`.
- O fornecedor de storage depende de `CLOUD_PROVIDER` e das respetivas credenciais.
- A geração de resumo depende de Ollama no `OLLAMA_URL` e do modelo `llama3`.
- A síntese de voz depende do serviço Edge TTS.
- Extração de texto e miniaturas dependem das bibliotecas PDF/DOCX opcionais disponíveis.
- O ambiente Docker/Nginx é responsável por servir HTML, CSS, JS, locales, fontes e encaminhar API; a raiz redireciona para `/html/`.

## Referências de código e documentação

- Objetivo e stack declarados: `README.md`.
- Entrega estática e proxy: `nginx/nginx.conf`.
- Inicialização FastAPI e CORS: `src/executiva/main.py`.
- Routers: `src/executiva/users/router.py`, `notes/router.py`, `artifacts/router.py`.
- Frontend: páginas em `frontend/html/`, estilos em `frontend/css/style.css`, scripts em `frontend/js/`, traduções em `frontend/locales/`.
