# Inventário e regras de componentes — exe.cuTIva

Este documento descreve a reutilização que existe hoje e como evoluí-la dentro da arquitetura atual. Um componente é aqui uma unidade visual/comportamental reutilizável em HTML/CSS/JavaScript vanilla; não implica framework nem custom elements.

## Componentes existentes

| Componente | Implementação atual | Páginas/uso | Estado/nota |
|---|---|---|---|
| Cabeçalho global | `frontend/js/components.js` (`renderHeader`) | Inserido em todas as páginas | Marca, navegação, idioma, menu lateral e controlos de conta. Estado autenticado é inferido de `localStorage`. |
| Rodapé global | `frontend/js/components.js` (`renderFooter`) | Inserido em todas as páginas | Marca, slogan e copyright. |
| Menu lateral | Markup em `components.js`; comportamento em `frontend/js/UI.js`; estilos em `style.css` | Todas as páginas onde é carregado o componente partilhado | Inclui navegação e opções de leitura/tema. Gestão de foco incompleta. |
| Seletor de idioma | `components.js`, `frontend/js/language.js`, `frontend/locales/*.json` | Cabeçalho | PT-PT/EN, menu e aplicação via `data-i18n`; há cadeias ainda codificadas diretamente. |
| Alternador de tema | `components.js`, `frontend/js/theme.js` | Menu lateral | Armazena preferência e atualiza `data-theme`. |
| Opções de leitura | `components.js`, `frontend/js/readingOptions.js` | Menu lateral | Tamanho, espaçamento, fonte e alinhamento. |
| Formulário base | `.app-form` e `.app-primary-button` em `frontend/css/style.css` | Login, registo, contactos, perfil; upload usa regras próprias | Reutilização parcial de layout e controlos. |
| Cartão de autenticação | `.auth-card` | `login.html`, `register.html` | Fundo, contorno, raio e sombra partilhados. |
| Cartão de recurso | `.resource-card` | `subjects.html` | Metadados, gosto e ação para abrir documento. |
| Cartão pessoal | `.card-estudo` e `.card-acoes-secundarias`; HTML por `frontend/js/myNotes.js` | `myNotes.html` | Abrir, gostar e apagar. Partilha algumas regras com `.resource-card`. |
| Mensagem/toast | `window.showAlerts` em `frontend/js/UI.js` | Fluxos variados | Container e estilo são criados/definidos dinamicamente; desaparece ao fim de quatro segundos. |
| Modal do documento | `frontend/js/documentViewer.js`; `.document-modal*` em `style.css` | Explorar e apontamentos pessoais | Original, resumo, áudio e guardar artefacto; foco não está totalmente confinado. |
| Cascata académica | `frontend/js/cascade.js`; `structureService.js` | `upload.html` | Selects escola → curso → ano → disciplina. |
| Editor de perfil | `profile.html`, `frontend/js/profile.js`, classes `.profile-*` | `profile.html` | Avatar, dados de conta e palavra-passe. |
| Cartões de categoria | `.subject-card` e variantes `.coral`, `.lilac`, `.yellow`, `.blue` | `index.html` | Quatro cartões ligados à exploração. |
| Biblioteca | `frontend/html/library.html` | Rota/página prevista | Ainda sem componente de conteúdo. |

## Regras obrigatórias de reutilização

1. Pesquisar este inventário e `frontend/css/style.css` antes de criar uma segunda implementação do mesmo padrão.
2. Uma alteração comum ao cabeçalho, rodapé, toast, modal ou preferências deve ficar na implementação partilhada e refletir-se em todas as páginas que a carregam.
3. Não duplicar chamadas HTTP ou regras de negócio dentro de componentes visuais; os componentes chamam serviços vanilla e recebem/mostram estados.
4. Cada componente dinâmico deve definir os seus estados relevantes: normal, foco, desativado, carregamento, vazio, erro ou sucesso.
5. Componentes gerados por JavaScript devem ter nomes, semântica e labels acessíveis; conteúdo variável deve ser escapado/validado.
6. Preferir HTML semântico e funções pequenas (render/init/handlers) a strings grandes com markup e lógica misturados.
7. Só generalizar após repetição real ou necessidade transversal; não criar uma camada genérica para um único caso sem benefício claro.
8. Manter classes e nomes coerentes com o padrão existente. Evitar estilos inline e handlers inline.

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
| Definir e implementar componente de biblioteca | Requer decisão de produto sobre tipos de artefacto, apresentação, organização e contrato da API. |
| Ligar o formulário de contactos | Requer decisão sobre endpoint FastAPI e destinatário/processamento das mensagens. |
| Unificar a fonte de estado de sessão e os dois caminhos de logout | Pode alterar experiência de autenticação e deve ser coordenada com FastAPI/cookies. |
| Criar uma camada comum de pedidos HTTP ou mover scripts inline para `js/pages/` | É refatoração interna compatível com a arquitetura, mas a criação de estrutura nova deve ser planeada e aprovada antes de implementação. |
| Dividir `style.css` em folhas por componente/página | Altera organização e ordem de carregamento; não é necessária para correções locais. |
| Alterar visualmente cabeçalho, cartões ou identidade da marca | Mudança transversal com impacto na experiência e consistência do produto. |

## Observações

- `auth.js` contém `renderAuthArea`/`logout` enquanto `components.js` monta também cabeçalho, conta e logout; a sobreposição deve ser compreendida antes de remover qualquer caminho.
- `subjects.html`, `login.html`, `register.html`, `upload.html` e `contacts.html` ainda alojam lógica inline. A auditoria recomenda removê-la gradualmente para módulos vanilla externos.
- `library.html` está vazio; não se deve inferir o seu comportamento apenas a partir do botão “Adicionar à biblioteca”.
- Os nomes acima descrevem a implementação observada; não garantem que todas as páginas sejam servidas ou que todos os fluxos estejam ligados em produção.
