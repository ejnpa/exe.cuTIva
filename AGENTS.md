# Instruções do agente — Projeto exe.cuTIva

Estas regras aplicam-se a alterações futuras neste repositório. A arquitetura acordada é **HTML estático + CSS + JavaScript vanilla + API REST FastAPI**, entregue pelo Nginx. Não substituir essa arquitetura sem aprovação explícita do utilizador.

Antes de implementar uma alteração no frontend, consultar também `docs/DESIGN_SYSTEM.md`, `docs/UX_GUIDELINES.md` e `docs/COMPONENTS.md`. Distinguir sempre o que existe de propostas ainda não aprovadas. Nesta fase foram criados apenas documentos; o frontend não foi alterado.

## Arquitetura obrigatória

- Manter páginas HTML em `frontend/html/`, estilos em `frontend/css/`, scripts vanilla em `frontend/js/`, traduções em `frontend/locales/` e a API no backend FastAPI existente.
- O Nginx continua a servir os ficheiros estáticos e a encaminhar `/api/` para FastAPI. Não mover regras de negócio, autenticação ou persistência para o cliente.
- Não introduzir React, Vue, Angular, frameworks de frontend, compiladores, gestores de estado, CSS frameworks ou uma nova cadeia de build sem aprovação explícita.
- Novos scripts, estilos e recursos devem ser servidos como ficheiros estáticos pelo Nginx e seguir a organização do repositório.
- A autorização efetiva é sempre validada pelo FastAPI. Um valor em `localStorage`, uma rota escondida ou um controlo desativado nunca concede acesso.

## HTML obrigatório

- Cada página deve ser um documento HTML5 completo, com `lang`, codificação UTF-8, viewport, título específico e landmarks semânticos (`header`, `nav`, `main`, `footer`, conforme aplicável).
- Usar hierarquia de títulos coerente, um título principal claro por página, rótulos associados aos controlos e elementos nativos adequados para ações, navegação, pesquisa e formulários.
- Manter conteúdo, marcação e comportamento separados: não adicionar `onclick`/outros handlers inline nem blocos de lógica JavaScript no HTML. Colocar o comportamento em ficheiro vanilla específico da página.
- Evitar IDs duplicados, elementos interativos aninhados, links sem destino e texto dependente apenas de placeholders.
- Novas cadeias de interface devem usar `data-i18n` e existir em todos os idiomas ativos (`frontend/locales/pt-PT.json` e `en.json`), salvo se o conteúdo for deliberadamente não traduzível.

## CSS obrigatório

- Preservar `frontend/css/style.css` como base atual. Se uma divisão em folhas adicionais vier a ser proposta, continuar a servir CSS estático e documentar a ordem de carregamento; não adicionar processo de build sem aprovação.
- Usar os tokens existentes (`--app-ink`, `--app-paper`, `--app-surface`, `--app-muted`, `--app-coral`, `--app-line`, entre outros) em vez de repetir valores literais. Criar tokens semânticos para novos papéis visuais, não variantes ad hoc por página.
- Estilos novos devem ter escopo previsível, reutilizar classes de componentes e cobrir estados normal, hover, focus-visible, disabled, loading, erro e sucesso que se apliquem.
- Não remover outline sem um indicador de foco visível equivalente. Não usar `!important` para contornar uma cascata que possa ser organizada por especificidade e ordem.
- Manter suporte ao tema claro/escuro e a `prefers-reduced-motion`; não depender apenas de cor ou movimento para comunicar estado.
- Usar layouts fluidos e breakpoints justificados pelo conteúdo. Evitar larguras mínimas que provoquem scroll horizontal em 320 px/zoom elevado.

## JavaScript obrigatório

- Usar JavaScript vanilla, sem handlers inline. Colocar lógica por página em ficheiros próprios e comportamento transversal em módulos compartilhados existentes, como `components.js`, `UI.js`, `readingOptions.js` e `services/`.
- Cada módulo de página deve inicializar apenas quando o elemento-alvo existir. Evitar dependências implícitas em globals e manter explícita a ordem/carregamento dos scripts.
- Centralizar chamadas HTTP nos serviços de `frontend/js/services/` ou em serviço comum aprovado; tratar erros HTTP, sessão expirada, estados de carregamento e resposta inesperada de forma consistente.
- Escapar/validar dados externos antes de os inserir no DOM. Preferir `textContent`, `createElement` e propriedades seguras; limitar `innerHTML` a markup controlado e dados escapados.
- Tratar `localStorage` apenas como preferência/cache visual, com validação e proteção contra indisponibilidade. Nunca o usar como controlo de segurança.
- Remover listeners/URLs temporários e gerir foco/estado em diálogos e componentes que abrem/fecham.

## UX e acessibilidade obrigatórias

- Preservar e aplicar as preferências existentes: tema, tamanho e espaçamento do texto, alinhamento e fonte OpenDyslexic.
- Operações assíncronas devem comunicar carregamento, resultado vazio, sucesso e erro; preservar os dados do formulário quando uma operação falha.
- Toda a funcionalidade deve ser operável por teclado. Usar HTML nativo primeiro; ARIA apenas para semântica adicional correta, não para substituir comportamento nativo.
- Assegurar foco visível, nomes acessíveis, associação de labels, anúncios de estado apropriados, contraste suficiente e alternativa textual para conteúdo visual informativo.
- Menus, dropdowns e modais devem atualizar o estado acessível, fechar com Escape quando apropriado, gerir/devolver foco e impedir foco em conteúdo temporariamente indisponível.
- Interfaces devem adaptar-se a ecrãs pequenos, zoom e texto aumentado sem perda de conteúdo ou de função.
- Usar linguagem direta, previsível e consistente com PT-PT/EN. Não indicar sucesso antes da confirmação da API.

## Reutilização de componentes obrigatória

- Antes de criar uma peça de UI, verificar `docs/COMPONENTS.md` e reutilizar o componente/estilo partilhado existente quando servir o mesmo propósito.
- Cabeçalho, rodapé, cartões, formulários, botões, alertas, pesquisa e visualizador devem manter estrutura e estados consistentes entre páginas.
- Uma alteração transversal deve ser implementada no ponto partilhado, sem copiar a mesma lógica para várias páginas.
- Não transformar automaticamente qualquer grupo visual em novo componente genérico: abstrair quando houver repetição real ou necessidade clara de consistência; manter exceções específicas da página explícitas.

## Testes e verificação

- Alterações de comportamento devem vir acompanhadas de testes focados quando exista uma forma razoável de testar o comportamento afetado; manter os testes backend existentes quando o contrato FastAPI for envolvido.
- Para alterações de interface, verificar pelo menos navegação por teclado, estados de erro/carregamento/vazio e larguras relevantes; quando solicitado, executar a suite apropriada e reportar exatamente o que foi validado.
- Não adicionar nem executar testes em tarefas apenas documentais ou de auditoria. Não afirmar que um comportamento foi verificado se apenas foi lido estaticamente.
- Alterações a contratos de API exigem validação de compatibilidade entre cliente e FastAPI e testes backend relevantes quando a tarefa inclui testes.

## Aprovação explícita necessária

Pedir aprovação antes de: mudar a arquitetura/stack; adicionar dependências ou cadeia de build; alterar autenticação/sessão, contratos ou persistência do FastAPI; introduzir recolha/envio de dados externos; mudar comportamento de negócio; decidir como a biblioteca deve obter/organizar itens; ativar envio real de contactos; ou fazer uma alteração visual ampla que mude substancialmente a identidade do produto.

Melhorias de acessibilidade, correções de bugs e organização interna que respeitem estas regras não exigem aprovação prévia quando forem pedidas pelo utilizador. Se uma proposta depender de uma decisão de produto, preparar primeiro a análise e pedir apenas essa decisão.
