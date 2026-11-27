# Auditoria do frontend

**Data:** 17-11-2026  
**Âmbito:** inspeção estática de `frontend/html`, `frontend/css`, `frontend/js`, configuração de entrega estática em `nginx/nginx.conf` e arquitetura declarada em `README.md`/`src/executiva/main.py`.  
**Restrições:** nenhum ficheiro da aplicação foi alterado. Este relatório é o único ficheiro criado. Não foram executados testes nem feita validação visual em diferentes navegadores/dispositivos.

## Resumo executivo

O frontend tem uma identidade visual consistente e já oferece um conjunto útil de preferências de leitura, temas, pesquisa, formulários, cartões de materiais e visualizador de documentos. A arquitetura atual — HTML estático, CSS, JavaScript vanilla e API FastAPI — é adequada para continuar e não precisa de ser substituída.

As melhorias prioritárias são completar a página da biblioteca, consolidar interações e estado partilhados, reforçar acessibilidade por teclado e leitores de ecrã, cobrir larguras móveis estreitas e uniformizar estados de carregamento/erro/sucesso. O CSS concentra quase toda a interface num ficheiro de 1.246 linhas; não é necessário introduzir um framework para o organizar melhor.

## Componentes visuais identificados

| Componente | Onde aparece | Observações |
|---|---|---|
| Cabeçalho global: marca, navegação, idioma e autenticação/perfil | Gerado em `frontend/js/components/components.js`; estilos em `frontend/css/style.css` | Reutilizado em todas as páginas através de inserção no DOM. |
| Menu lateral e preferências de leitura | `frontend/js/components/components.js`, `frontend/js/core/UI.js`, `frontend/js/core/readingOptions.js` | Inclui tema claro/escuro, tamanho, espaçamento, fonte OpenDyslexic e alinhamento. |
| Rodapé | Gerado por `frontend/js/components/components.js` | Reutilização adequada, embora os links tenham caminhos relativos diferentes dos links do cabeçalho. |
| Página inicial | `frontend/html/index.html` | Hero com pesquisa, indicadores, cartões de áreas e secção de passos. |
| Formulários de autenticação | `login.html`, `register.html` | Cartão de formulário, mensagens de erro e ligações entre login/registo. |
| Formulário de partilha | `upload.html` | Campos académicos encadeados, seleção de PDF, submissão e feedback. |
| Formulário de contacto | `contacts.html` | Interface completa, mas o envio está explicitamente desativado e o formulário é reposto após o aviso. |
| Pesquisa e cartões de materiais | `subjects.html` | Pesquisa por texto, metadados, gosto e abertura do documento. |
| Cartões pessoais | `myNotes.html`, `frontend/js/pages/myNotes.js` | Abrir documento, gostar e eliminar; inclui estados de vazio e erro. |
| Edição de perfil | `profile.html`, `frontend/js/profile.js` | Avatar, nome/email e alteração de palavra-passe. |
| Biblioteca | `library.html` | Atualmente contém apenas um título genérico e um `<body>` vazio. |
| Modal de documento | `frontend/js/components/documentViewer.js` | Iframe, ações de original/resumo/áudio/biblioteca, estado e áudio. |
| Alertas temporários | `frontend/js/core/UI.js` | Toast global criado dinamicamente. |
| Tokens e tema | Início de `frontend/css/style.css`, `frontend/js/core/theme.js` | Variáveis de marca e substituições para tema escuro. |

## Achados e prioridades

### P1 — Corrigir fluxos incompletos e barreiras de utilização

#### 1. Biblioteca sem interface nem fluxo visível

- **Ficheiros:** `frontend/html/library.html`; `frontend/js/services/notesService.js`; `frontend/js/components/documentViewer.js`; `frontend/css/style.css`.
- **Evidência:** `library.html` tem `<title>Title</title>` e corpo vazio. O visualizador oferece “Adicionar à biblioteca” e chama `POST /library/save`, mas não há página que apresente os itens guardados.
- **Impacto:** o utilizador pode guardar um resumo/áudio sem um destino visual claro para os reencontrar; uma rota disponível aparenta estar avariada.
- **Proposta:** definir o conteúdo esperado da biblioteca e ligar a página à API FastAPI existente; incluir estados de carregamento, lista, vazio, erro e remoção/abertura, com os mesmos padrões de cartão da área pessoal.

#### 2. Modal sem gestão completa de foco e sem nome acessível para a barra de ações

- **Ficheiros:** `frontend/js/components/documentViewer.js`; estilos `.document-modal*` em `frontend/css/style.css`.
- **Evidência:** o modal declara `role="dialog"` e `aria-modal="true"`, coloca foco no botão de fechar e tenta devolvê-lo ao elemento anterior; não confina o foco dentro do diálogo enquanto está aberto. A barra de ações usa `<nav>` sem rótulo e contém ações do modal, não navegação de página.
- **Impacto:** a tecla Tab pode levar o utilizador para elementos atrás do modal; leitores de ecrã podem não perceber o propósito da barra.
- **Proposta:** implementar ciclo de foco, fechar com Escape, repor foco de forma consistente, impedir interação com o fundo enquanto aberto e dar um nome acessível à região de ações. Manter o modal em JavaScript vanilla.

#### 3. Menus não ficam plenamente operáveis por teclado

- **Ficheiros:** `frontend/js/components/components.js`, `frontend/js/core/UI.js`, `frontend/css/style.css`.
- **Evidência:** o menu lateral abre/fecha e atualiza `aria-expanded`, mas não move o foco para o menu, não o confina, não devolve o foco ao botão ao fechar e os links podem continuar na ordem de tabulação quando o painel está apenas deslocado para fora do ecrã. O seletor de idioma declara `role="menu"`/`menuitem`, mas não implementa navegação por setas e gestão de foco esperadas para esse padrão.
- **Impacto:** operações comuns de navegação são mais difíceis sem rato e o estado anunciado pode divergir do foco real.
- **Proposta:** dar gestão de foco ao menu lateral; escolher entre implementar integralmente o padrão ARIA de menu ou usar uma lista de botões HTML normal para o idioma. Fechar menus com Escape e devolver o foco ao acionador.

#### 4. O envio do formulário de contacto não funciona

- **Ficheiros:** `frontend/html/contacts.html`; API em `src/executiva/api/router.py` (confirmar se existe ou deve existir endpoint apropriado).
- **Evidência:** o submit apenas mostra “O envio de mensagens ainda não está disponível” e repõe o formulário.
- **Impacto:** o utilizador preenche todos os campos e perde o conteúdo apesar de não ter enviado a mensagem.
- **Proposta:** ligar o formulário a um endpoint FastAPI, ou marcar claramente a funcionalidade como indisponível e preservar os valores introduzidos. Mostrar confirmação apenas após resposta bem-sucedida.

### P2 — Melhorar responsividade, legibilidade e estados da interface

#### 5. Colunas de cartões podem exceder a largura em ecrãs muito estreitos

- **Ficheiros:** `frontend/css/style.css`, regra `.resource-grid, .grelha-cards` (linha aproximada 350).
- **Evidência:** `repeat(auto-fill, minmax(320px, 1fr))` impõe um mínimo de 320 px ao cartão, além do espaço ocupado por margens/padding do contentor.
- **Impacto:** em telemóveis estreitos ou com zoom, o conteúdo pode criar scroll horizontal.
- **Proposta:** usar um mínimo fluido limitado pela largura disponível (por exemplo `min(100%, ...)`), testar a 320 px e com zoom elevado e rever os controlos dos cartões.

#### 6. A pesquisa remove o contorno de foco sem substituto explícito

- **Ficheiros:** `frontend/css/style.css`, `.main-search input` e `.resource-search input` (linhas aproximadas 245 e 347).
- **Evidência:** ambas as regras definem `outline: 0`; não encontrei um estado `:focus-visible` específico para esses campos. Os formulários comuns têm mudança de borda em `:focus`, mas não há um estilo consistente de foco visível para todos os controlos.
- **Impacto:** fica difícil perceber que campo recebeu foco durante navegação por teclado.
- **Proposta:** definir estados `:focus-visible` coerentes para links, botões, pesquisa, campos e selects, usando contorno com contraste e afastamento suficientes.

#### 7. Tema escuro cobre superfícies principais, mas deixa superfícies fixas em claro

- **Ficheiros:** variáveis no início de `frontend/css/style.css`; bloco do tema escuro a partir da linha aproximada 876.
- **Evidência:** há uma lista de superfícies convertidas, mas `.profile-card` mantém `background: #fff` (regra por volta da linha 668), e áreas como `.steps-section`, superfícies de upload/contactos e alguns textos/bordas usam cores claras fixas. O avatar e estados de formulário também têm valores hard-coded.
- **Impacto:** o modo escuro apresenta cartões claros ou contraste inconsistente em algumas páginas.
- **Proposta:** mapear superfícies, texto, bordas, estados e cartões a tokens semânticos; acrescentar tokens específicos de feedback/elevação e rever cada página nos dois temas.

#### 8. Strings e feedback variam entre páginas e idiomas

- **Ficheiros:** nove páginas em `frontend/html`; `frontend/js/core/language.js`; ficheiros em `frontend/locales/`; `frontend/js/pages/myNotes.js`, `profile.js`, `frontend/js/components/documentViewer.js`, `frontend/js/core/UI.js`.
- **Evidência:** há traduções `data-i18n`, mas várias mensagens e rótulos do perfil, upload, modal e erros estão escritos diretamente em português no JavaScript/HTML. `contacts.html` também apresenta alertas em linha.
- **Impacto:** mudar para inglês não traduz toda a experiência e mensagens podem divergir entre páginas.
- **Proposta:** centralizar rótulos e mensagens de sucesso/erro nos ficheiros de locale, garantindo que conteúdo dinâmico reaplica a tradução sem alterar a estrutura HTML.

#### 9. Vários estados de carregamento são pouco informativos

- **Ficheiros:** `subjects.html`, `myNotes.html`, `profile.js`, `frontend/js/components/cascade.js`, `frontend/js/components/documentViewer.js`.
- **Evidência:** há alguns placeholders e mensagens de erro, mas falha ao carregar a estrutura académica apenas escreve na consola; a pesquisa não apresenta estado de carregamento próprio nem resultados em tempo real anunciados; os toasts desaparecem após quatro segundos sem opção de os dispensar.
- **Impacto:** o utilizador pode ficar sem saber se a aplicação está a carregar, se falhou ou se não há resultados.
- **Proposta:** padronizar estados `loading`, `empty`, `error` e `success`; tornar os avisos anunciáveis e permitir dispensá-los; apresentar uma mensagem junto do campo/área afetada quando a operação falhar.

#### 10. Página inicial e header escondem navegação sem teste documentado de layouts intermédios

- **Ficheiros:** `frontend/css/style.css` media queries (linhas 454–509); `frontend/js/components/components.js`.
- **Evidência:** a navegação desktop desaparece a 850 px, e os estilos de telemóvel estão repartidos por vários blocos. O botão hamburger é renderizado globalmente e não há regra evidente que o oculte em desktop.
- **Impacto:** a navegação pode ficar redundante ou apertada em larguras intermédias; é difícil manter previsível a mudança desktop/menu lateral.
- **Proposta:** definir pontos de quebra a partir do espaço real dos elementos, tornar explícito quando cada variante de navegação aparece e validar cabeçalho, cartões, formulários e modal nas larguras móveis/intermédias.

### P3 — Organizar CSS e JavaScript mantendo a stack atual

#### 11. CSS global extenso, tokens incompletos e regras sobrepostas

- **Ficheiro:** `frontend/css/style.css` (1.246 linhas).
- **Evidência:** contém tokens, estilos globais, páginas, cartões, breakpoints, extensões posteriores de perfil/modal/acessibilidade e tema escuro. Existem dois blocos `@media (max-width: 520px)` próximos (linhas 476 e 497), cores literais em paralelo com variáveis e `!important` no botão principal. Os comentários de secção incluem blocos vazios ou rótulos de alterações antigas.
- **Impacto:** mudanças visuais podem ter efeitos secundários, regras concorrentes e divergência entre tema claro/escuro.
- **Proposta:** manter um único `style.css` se isso for mais simples, mas organizá-lo por tokens, base, componentes, páginas, estados e responsividade; consolidar breakpoints e substituir cores repetidas por tokens semânticos. Se o ficheiro crescer, separar CSS por página/componente sem alterar a forma de servir os assets pelo Nginx.

#### 12. Lógica de página inline mistura HTML e comportamento

- **Ficheiros:** `login.html`, `register.html`, `subjects.html`, `upload.html`, `contacts.html`, `myNotes.html`.
- **Evidência:** existem blocos `<script>` inline para login, registo, pesquisa, upload, contacto e redirecionamento de páginas protegidas. `subjects.html` também inclui `onclick` dentro de markup criado dinamicamente.
- **Impacto:** responsabilidades duplicam-se, é mais difícil localizar erros e rever a ordem de carregamento; tratamento de respostas HTTP difere por página.
- **Proposta:** mover cada fluxo para um módulo vanilla específico (`pages/login.js`, `pages/register.js`, etc.), carregado pela respetiva página; manter HTML declarativo, `frontend/js/components/components.js` para peças partilhadas e `services/` para chamadas HTTP. Substituir handlers inline por delegação de eventos.

#### 13. Estado de sessão é duplicado entre componentes e não deve ser autoridade de acesso

- **Ficheiros:** `frontend/js/core/auth.js`, `frontend/js/components/components.js`, `profile.js`, `myNotes.html`, `upload.html`, API FastAPI.
- **Evidência:** o nome do utilizador em `localStorage` controla visibilidade de opções e redirecionamentos; o backend é chamado com cookies (`credentials: 'include'`). Há também duas implementações de logout (`frontend/js/core/auth.js` e `frontend/js/components/components.js`) e duas formas de compor a área de autenticação.
- **Impacto:** o estado local pode ficar desatualizado face ao cookie e comportamentos de autenticação podem divergir. `localStorage` é editável pelo utilizador e não deve ser usado para autorizar ações.
- **Proposta:** consolidar a apresentação/autenticação no cliente num módulo único; tratar o estado local como indicação visual apenas e deixar sempre a autorização final à API FastAPI. Uniformizar logout, expiração e respostas 401.

#### 14. Comunicação HTTP e montagem de DOM são inconsistentes

- **Ficheiros:** `frontend/js/services/notesService.js`, `structureService.js`, `profile.js`, `subjects.html`, `login.html`, `register.html`, `upload.html`.
- **Evidência:** a camada `notesService` já encapsula parte da API, mas várias chamadas permanecem nas páginas. A leitura de JSON e extração de erros variam; alguns `fetch` não têm cancelamento; os estados de botões/formulários diferem. As listas usam `innerHTML`, por vezes com escape manual, e traduções também são aplicadas com `innerHTML`.
- **Impacto:** lógica duplicada aumenta o risco de diferenças de UX e de falhas no tratamento de dados/erros.
- **Proposta:** ampliar os serviços vanilla com uma função comum de pedido/erro, usar `textContent` ou criação explícita de nós quando não é necessário markup, e garantir escape/validação de cada valor dinâmico quando a composição HTML for necessária. Não introduzir frontend framework.

#### 15. Preferências de leitura e tema têm chaves e ciclo de inicialização separados

- **Ficheiros:** `frontend/js/core/theme.js`, `frontend/js/core/readingOptions.js`, `frontend/js/components/components.js`.
- **Evidência:** tema e leitura usam chaves próprias por utilizador/visitante. A identidade é lida de `localStorage`; a leitura é aplicada ao `body` após DOM pronto e o cabeçalho é inserido por outro listener `DOMContentLoaded`.
- **Impacto:** mudança de utilizador durante uma sessão ou indisponibilidade de `localStorage` pode causar preferências divergentes/exceções; a ordem de inicialização é implícita.
- **Proposta:** documentar e centralizar a inicialização do estado de UI, validar armazenamento com tratamento de exceções e manter uma política deliberada para preferências de visitante versus utilizador. Preservar as opções atuais de acessibilidade.

#### 16. Marcação e configuração de páginas não são uniformes

- **Ficheiros:** todas as páginas em `frontend/html`, com destaque para `upload.html`, `library.html`, `login.html`, `profile.html`.
- **Evidência:** `upload.html` não tem `<body>` explícito e contém guard de autenticação inline no `<head>`; `login.html` inclui `frontend/js/core/theme.js` duas vezes; títulos, espaçamento e ordem dos scripts variam; `library.html` tem título de placeholder. A navegação e rodapé são injetados depois do carregamento.
- **Impacto:** a estrutura é mais difícil de compreender e pode produzir diferenças inesperadas de renderização e manutenção.
- **Proposta:** uniformizar estrutura de documento, metadados, classe de página, carregamento de dependências e ponto de inicialização. Manter os HTML como documentos estáticos servidos pelo Nginx e as APIs no FastAPI.

## Recomendações de implementação por fases

1. **Concluir fluxos visíveis:** desenhar e ligar a biblioteca; decidir o destino do contacto; garantir que erros não apagam dados preenchidos.
2. **Corrigir acessibilidade funcional:** foco visível, gestão de foco no menu/modal, mensagens de estado e comportamento por teclado.
3. **Consolidar a base visual:** tokens semânticos para tema, cartões, formulários, tipografia e estados; rever a experiência de tema escuro.
4. **Consolidar o JavaScript vanilla:** retirar scripts inline, unificar autenticação visual e pedidos HTTP, manter módulos de página pequenos e serviços reutilizados.
5. **Validar layouts e conteúdos:** testar larguras 320/375/768/1024 px, zoom, teclado, leitor de ecrã, idiomas PT/EN, erros de API, sessão expirada e lista vazia.

## Compatibilidade arquitetural

As propostas mantêm HTML estático em `frontend/html`, CSS em `frontend/css/style.css` (podendo ser organizado em ficheiros estáticos adicionais), JavaScript vanilla em `frontend/js` e chamadas à API REST existente em FastAPI. Não é proposta a adoção de React, Vue, outro framework de frontend ou substituição do backend.
