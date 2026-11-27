# Sistema de design — exe.cuTIva

Este documento separa o sistema visual existente de uma proposta de direção visual. A proposta ainda não foi aplicada ao código e só deve ser implementada após aprovação do utilizador.

## Base visual existente

### Identidade e tipografia

- Marca: `exe.cuTIva`, com o monograma circular coral `e.`.
- Texto corrente: DM Sans, com Arial/Helvetica como fallback.
- Títulos de destaque: Playfair Display, com Georgia como fallback.
- OpenDyslexic está incluída em `frontend/fonts/` e pode ser selecionada na preferência de leitura.
- A página inicial usa texto editorial de grande dimensão, cartões de áreas coloridos e ilustração geométrica do documento.

### Cores e tokens CSS

Os tokens estão no início de `frontend/css/style.css`.

| Token existente | Claro | Escuro |
|---|---|---|
| `--app-ink` | `#17211f` | `#e7efea` |
| `--app-paper` | `#f8f6f1` | `#101613` |
| `--app-surface` | `#ffffff` | `#19211d` |
| `--app-surface-alt` | `#fbfaf7` | `#202a25` |
| `--app-muted` | `#66716e` | `#aeb9b2` |
| `--app-line` | `#dfded8` | `#38443e` |
| `--app-coral` | `#f26e5e` | `#f26e5e` |
| `--app-coral-hover` | `#d95749` | `#d95749` |
| `--app-yellow` | `#fcc067` | `#fcc067` |
| `--app-footer-background` | `#17211f` | `#202a25` |
| `--app-footer-text` | `#e8ebe7` | `#f4f7f4` |
| `--app-footer-muted` | `#aeb8b1` | `#c3cec7` |

O tema é aplicado por `frontend/js/core/theme.js` no atributo `data-theme` do elemento raiz. Existem cores adicionais em seletores e componentes que ainda não estão totalmente representadas por tokens.

### Formas e composição

- Superfícies de formulário/cartão usam fundos claros, contornos discretos, cantos arredondados e sombras suaves.
- Ações principais usam coral; texto escuro e espaços em papel quente equilibram a paleta.
- Cartões de área da página inicial usam coral, lilás, amarelo e azul/verde.
- A navegação principal é complementada por um painel lateral com tema e preferências de leitura.
- A grelha de recursos e cartões pessoais partilha algumas regras, incluindo hover e bordas.

## Proposta de direção visual — para aprovação

### Intenção

Evoluir a interface para uma sensação suave e acolhedora, com azuis moderados, fundos claros, cartões arredondados e uma hierarquia visual calma. A interface deve continuar a parecer uma plataforma de estudo próxima e confiável, sem ficar fria, corporativa ou excessivamente decorada.

Esta proposta orienta novas páginas e a revisão das existentes. Não altera agora o CSS, os HTML, os componentes nem a identidade implementada.

### Paleta candidata

Os valores abaixo são uma primeira proposta de tokens; devem ser revistos e validados em contexto, incluindo contraste, antes da implementação. Não substituem os tokens atuais até aprovação.

| Papel visual proposto | Claro | Escuro | Utilização prevista |
|---|---|---|---|
| `--proposal-ink` | `#273746` | `#E8EEF3` | Títulos e texto principal |
| `--proposal-paper` | `#F4F7FA` | `#111A23` | Fundo geral, com tom frio muito subtil |
| `--proposal-surface` | `#FFFFFF` | `#1A2733` | Cartões, formulários e painéis |
| `--proposal-surface-alt` | `#EAF0F5` | `#223342` | Áreas secundárias e estados discretos |
| `--proposal-muted` | `#5F7080` | `#B5C2CD` | Metadados e texto secundário |
| `--proposal-line` | `#D9E2EA` | `#354655` | Bordas e separadores |
| `--proposal-primary` | `#4F7191` | `#8FB4D4` | Ação principal, links e seleção |
| `--proposal-primary-hover` | `#3F607F` | `#A3C4DF` | Hover/foco reforçado da ação principal |
| `--proposal-warm-accent` | `#D87668` | `#E59A8E` | Pequenos apontamentos calorosos e ilustração |

O azul principal deve ser moderado e suficientemente escuro no tema claro para manter legibilidade com texto claro. Os valores são candidatos, não alegações de conformidade: o contraste precisa de ser medido antes de os aprovar.

### Hierarquia, cartões e espaçamento

- Usar o fundo geral claro para dar espaço ao conteúdo; reservar o branco para cartões e formulários.
- Fazer dos cartões o padrão principal para materiais, perfil e biblioteca, com raio candidato de 16 px, borda subtil e sombra curta e discreta.
- Usar raios candidatos de 10 px em botões e campos; manter controlos com altura confortável e foco visível.
- Manter separação clara entre título, descrição, conteúdo e ações. Evitar muitos elementos com o mesmo peso visual e limitar cores fortes por ecrã.
- Preservar DM Sans para leitura corrente e Playfair Display apenas nos títulos de destaque. Manter OpenDyslexic como opção escolhida pelo utilizador.
- Usar uma escala de espaçamento consistente baseada em múltiplos de 4 px (4, 8, 12, 16, 24, 32 e 48 px), ajustada com unidades fluidas quando necessário.
- Usar o coral atual como possível acento quente secundário, em pequenas áreas. A sua passagem de cor primária para secundária é uma decisão de identidade que requer aprovação.
- Evitar sombras pesadas, gradientes decorativos extensos, animações desnecessárias e cartões com várias cores concorrentes.

### Aplicação aos componentes existentes

| Componente | Direção proposta |
|---|---|
| Cabeçalho e menu lateral | Superfícies claras e calmas, separadores subtis e azul reservado a navegação ativa/ações. |
| Botões e links principais | Azul primário consistente, estados hover/foco/disabled claros e texto legível. |
| Pesquisa e formulários | Cartões/superfícies brancas, bordas azul-acinzentadas e foco azul visível. |
| Cartões de recursos e pessoais | Fundo branco, títulos escuros, metadados discretos e ação principal em azul. |
| Página inicial | Manter a composição editorial atual, reduzir a concorrência das cores das quatro categorias e usar azul como fio visual comum. |
| Biblioteca e estados vazios | Usar cartão branco, ilustração simples e texto acolhedor, sem inventar ações ou conteúdo antes da definição do fluxo. |
| Tema escuro | Aplicar superfícies azul-ardósia, texto claro e azul claro para ações; validar contraste e estados selecionados. |

## Regras de design para trabalho futuro

### Componentes visuais disponíveis

Ver o inventário e os ficheiros associados em `docs/COMPONENTS.md`. As classes principais incluem `.app-primary-button`, `.auth-card`, `.app-form`, `.resource-card`, `.card-estudo`, `.app-footer`, `.side-menu`, `.document-modal` e `.alerta`.

## Regras de design para trabalho futuro

1. Usar tokens semânticos antes de declarar uma cor literal nova.
2. Manter pares de cores coerentes nos temas claro e escuro.
3. Preservar tipografia, identidade e contraste da marca; evitar criar uma segunda linguagem visual por página.
4. Reutilizar as formas e espaçamentos dos cartões/formulários existentes quando o papel visual for equivalente.
5. Incluir foco visível, disabled e feedback; hover nunca deve ser a única indicação de interação.
6. Respeitar tamanhos de texto aumentados, alinhamento e espaçamento definidos pelo utilizador.
7. Reduzir ou remover animação quando `prefers-reduced-motion: reduce` estiver ativo.

## Estado atual e propostas pendentes

| Tema | Estado atual observado | Proposta | Aprovação necessária? |
|---|---|---|---|
| Paleta base | Tokens de marca existentes; vários valores fixos adicionais | Consolidar valores repetidos em tokens semânticos | Não para organização interna; discutir nomes/novos papéis se alterarem a identidade |
| Direção visual | Coral como ação primária e papel quente como fundo | Adotar azul moderado, fundos claros frios, cartões arredondados e hierarquia calma conforme a proposta acima | **Sim — aprovar a proposta antes de alterar código ou substituir o coral primário** |
| Tema escuro | Tokens existem; algumas superfícies continuam fixas em claro | Completar tokens e estados escuros página a página | Não para correção de consistência sem alteração de marca |
| Tipografia | DM Sans, Playfair Display e OpenDyslexic | Preservar; tornar a utilização mais consistente | Não |
| Cores dos cartões de categoria | Classes `.coral`, `.lilac`, `.yellow`, `.blue` | Definir tokens semânticos de categoria e testar contraste | Sim, se as cores visuais forem alteradas |
| Sistema de espaçamento | Valores e `clamp()` estão distribuídos no CSS | Documentar escalas de espaçamento e raios quando houver refatoração | Não para documentar; sim se implicar redesign abrangente |
| Componentes e CSS | Um ficheiro principal de 1.246 linhas, com secções de página/componente | Consolidar regras e, se necessário, separar CSS estático por responsabilidade | Sim antes de criar uma nova estrutura de ficheiros/carga |

## Fora do âmbito desta fase

Não foi feita medição de contraste, inspeção visual de todas as páginas/dispositivos nem alteração CSS. A paleta existente representa os tokens CSS centrais e não todas as cores utilizadas no projeto. A paleta azul é apenas candidata e aguarda aprovação; não foi aplicada ao código.
