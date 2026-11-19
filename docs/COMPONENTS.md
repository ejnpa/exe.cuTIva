# Inventário e regras de componentes — exe.cuTIva

Este documento descreve a reutilização que existe hoje e como evoluí-la dentro da arquitetura atual. Um componente é aqui uma unidade visual/comportamental reutilizável em HTML/CSS/JavaScript vanilla; não implica framework nem custom elements.

## Componentes existentes

| Componente | Implementação atual | Páginas/uso | Estado/nota |
|---|---|---|---|
| Cabeçalho global | `frontend/js/components.js` (`renderHeader`, `renderDashboardChrome`) e `frontend/css/components.css` | Injetado por JavaScript nas páginas HTML | Usa a versão visual mais recente do cabeçalho da dashboard. Com sessão confirmada por `GET /api/auth/me`, o topo mantém o seletor de idioma e os dados de conta aparecem no drawer; sem sessão, mostra Entrar/Criar conta. |
| Rodapé global | `frontend/js/components.js` (`renderFooter`) | Inserido em todas as páginas | Marca, slogan e copyright. |
| Menu lateral (drawer) | Markup e comportamento em `frontend/js/components.js`; estilos em `frontend/css/components.css` | Injetado com o cabeçalho nas páginas HTML | Reutiliza o drawer visual mais recente, mostra identidade da conta quando autenticada e concentra logout, navegação e controlos de tema/leitura. |
| Seletor de idioma | `components.js`, `frontend/js/language.js`, `frontend/locales/*.json` | Cabeçalho | PT-PT/EN, menu e aplicação via `data-i18n`; há cadeias ainda codificadas diretamente. |
| Alternador de tema | `components.js`, `frontend/js/theme.js` | Menu lateral | Armazena preferência e atualiza `data-theme`. |
| Opções de leitura | `components.js`, `frontend/js/readingOptions.js` | Menu lateral | Tamanho, espaçamento, fonte e alinhamento. |
| Formulário base | `.app-form` e `.app-primary-button` em `frontend/css/style.css` | Login, registo, contactos, perfil; upload usa regras próprias | Reutilização parcial de layout e controlos. |
| Cartão de autenticação | `.auth-card` | `login.html`, `register.html` | Fundo, contorno, raio e sombra partilhados. |
| Cartão de recurso | `.resource-card` | `subjects.html` | Metadados, gosto e ação para abrir documento. |
| Cartão pessoal | `.card-estudo` e `.card-acoes-secundarias`; HTML por `frontend/js/myNotes.js` | `myNotes.html` | Abrir, gostar e apagar. Partilha algumas regras com `.resource-card`. |
| Mensagem/toast | `window.showAlerts` em `frontend/js/UI.js` | Fluxos variados | Container e estilo são criados/definidos dinamicamente; desaparece ao fim de quatro segundos. |
| Modal do documento | `frontend/js/documentViewer.js` e `.document-modal*` em CSS da página | Explorar materiais | Leitor de documento, gerar resumo, preparar áudio e guardar artefactos. |
| Cascata académica | `frontend/js/cascade.js`; `notesService.js` | `upload.html` | Selects escola → curso → ano → disciplina. |
| Editor de perfil | `profile.html`, `frontend/js/profile.js`, classes `.profile-*` | `profile.html` | Avatar, dados de conta e palavra-passe. |
| Cartões de categoria | `.subject-card` e variantes `.coral`, `.lilac`, `.yellow`, `.blue` | `index.html` | Quatro cartões ligados à exploração. |
| Biblioteca | `frontend/html/library.html`, `frontend/js/library.js`, `frontend/js/libraryDocumentViewer.js`, `frontend/js/services/notesService.js`, `frontend/css/library.css`, `frontend/css/library-viewer.css` | Biblioteca | Lista apontamentos próprios e artefactos guardados; filtros, pesquisa, grelha/lista, leitor de áudio e modal de leitura com texto extraído, download do original, resumo, áudio e guardar artefactos através das rotas existentes. |

## Regras obrigatórias de reutilização

1. Pesquisar este inventário e `frontend/css/style.css` antes de criar uma segunda implementação do mesmo padrão.
2. Uma alteração comum ao cabeçalho, rodapé, toast, modal ou preferências deve ficar na implementação partilhada e refletir-se em todas as páginas que a carregam.
3. Não duplicar chamadas HTTP ou regras de negócio dentro de componentes visuais; os componentes chamam serviços vanilla e recebem/mostram estados.
4. Cada componente dinâmico deve definir os seus estados relevantes: normal, foco, desativado, carregamento, vazio, erro ou sucesso.
5. Componentes gerados por JavaScript devem ter nomes, semântica e labels acessíveis; conteúdo variável deve ser escapado/validado.
6. Preferir HTML semântico e funções pequenas (render/init/handlers) a strings grandes com markup e lógica misturados.
7. Só generalizar após repetição real ou necessidade transversal; não criar uma camada genérica para um único caso sem benefício claro.
8. Manter classes e nomes coerentes com o padrão existente. Evitar estilos inline e handlers inline.

## Carregamento partilhado atual

- As páginas HTML carregam `config.js`, `language.js`, `readingOptions.js` e `components.js` antes do controlador específico da página.
- `components.js` injeta o cabeçalho e o drawer; o HTML de cada página não deve duplicar esses elementos.
- `components.css` deve ser carregado depois do CSS específico da página para manter o aspeto do componente comum.
- A identidade da sessão é confirmada pela API (`/api/auth/me`); `localStorage` não concede acesso.

## Estrutura proposta mantendo JavaScript vanilla

A organização seguinte é uma proposta incremental, não uma alteração já feita:

- `components.js`: apenas renderização e inicialização de elementos transversais.
- `UI.js`: menu, alertas e interações globais pequenas.
- `services/`: pedidos HTTP e tratamento comum de respostas.
- `pages/`: um ficheiro JS por página/fluxo (por exemplo, login, registo, pesquisa, upload, perfil, biblioteca), inicializado apenas na página correspondente.
- `style.css`: tokens, base, componentes, páginas e media queries organizados em secções claras. A divisão em vários CSS pode ser considerada depois, se o ficheiro continuar a crescer.

Esta estrutura não usa framework, bundler nem altera FastAPI/Nginx.

## Propostas que aguardam aprovação

| Proposta | Porquê aguardar |
|---|---|
| Acrescentar vídeos, transcrições, coleções, progresso ou gestão de armazenamento à biblioteca | Não existem os respetivos contratos/ações na API atual; requer decisão de produto e implementação backend. |
| Ligar o formulário de contactos | Requer decisão sobre endpoint FastAPI e destinatário/processamento das mensagens. |
| Unificar a fonte de estado de sessão e os dois caminhos de logout | Pode alterar experiência de autenticação e deve ser coordenada com FastAPI/cookies. |
| Criar uma camada comum de pedidos HTTP ou mover scripts inline para `js/pages/` | É refatoração interna compatível com a arquitetura, mas a criação de estrutura nova deve ser planeada e aprovada antes de implementação. |
| Dividir `style.css` em folhas por componente/página | Altera organização e ordem de carregamento; não é necessária para correções locais. |
| Alterar visualmente cabeçalho, cartões ou identidade da marca | Mudança transversal com impacto na experiência e consistência do produto. |

## Observações

- `auth.js` fornece `getCurrentUser()` e `logout()` a consumidores existentes. O cabeçalho partilhado confirma a sessão com `/api/auth/me` e apresenta a ação de terminar sessão no drawer.
- `subjects.html`, `login.html`, `register.html`, `upload.html` e `contacts.html` ainda alojam lógica inline. A auditoria recomenda removê-la gradualmente para módulos vanilla externos.
- `library.html` apresenta a biblioteca ligada aos endpoints existentes. O modal “Adicionar à Biblioteca” ainda não submete conteúdo; o endpoint de upload existente é específico para apontamentos PDF e não corresponde aos campos desse modal.
- Os nomes acima descrevem a implementação observada; não garantem que todas as páginas sejam servidas ou que todos os fluxos estejam ligados em produção.
