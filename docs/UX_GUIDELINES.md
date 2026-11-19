# Diretrizes de UX — exe.cuTIva

Estas diretrizes servem para alterações futuras ao frontend HTML/CSS/JavaScript e à respetiva integração com FastAPI. O relatório de auditoria em `docs/FRONTEND_AUDIT.md` contém os achados e prioridades originais.

## Estado atual observado

- O produto permite explorar materiais, pesquisar, criar conta/iniciar sessão, partilhar PDFs, gerir apontamentos, alterar o perfil e abrir documentos num modal.
- O cabeçalho injeta navegação, conta/idioma e preferências de leitura; o rodapé também é partilhado.
- Há traduções PT-PT/EN, tema claro/escuro e opções de leitura (tamanho, espaçamento, alinhamento, OpenDyslexic).
- Algumas páginas apresentam estados de carregamento/erro/vazio, mas o tratamento não é uniforme.
- O formulário de contactos não envia; apresenta uma mensagem de indisponibilidade e limpa os campos.
- A biblioteca apresenta apontamentos do próprio utilizador e resumos/áudios associados à biblioteca. Vídeos, transcrições, coleções, progresso de estudo e métricas de armazenamento ainda não têm suporte nos endpoints existentes.
- Os menus e o modal não gerem completamente o foco por teclado. Alguns campos de pesquisa removem o outline sem estado `focus-visible` equivalente.
- A experiência responsiva tem breakpoints existentes, mas a grelha com mínimo de 320 px pode exceder ecrãs estreitos.

## Regras obrigatórias para UX

### Navegação e previsibilidade

- Usar rótulos que descrevam o destino ou a ação; manter os nomes consistentes entre cabeçalho, menu lateral e páginas.
- Mostrar claramente em que página/área o utilizador está quando esse contexto não for óbvio.
- Em formulários com passos dependentes, explicar a ordem e manter campos seguintes desativados até terem dados válidos.
- Para ações destrutivas, explicar a consequência e pedir confirmação no momento apropriado; não pedir confirmação para ações comuns reversíveis sem razão.

### Formulários e conteúdo

- Cada campo tem label persistente e instruções quando necessárias; placeholders são exemplos, não substitutos do label.
- Identificar requisitos, formatos e limites antes de o utilizador selecionar/enviar ficheiros.
- Desativar o botão durante submissão e indicar progresso; devolver feedback de sucesso apenas após confirmação da API.
- Se uma operação falhar, preservar os valores preenchidos e associar o erro à operação/campo; evitar limpar o formulário.
- Resultados de pesquisa distinguem carregamento, resultados, ausência de resultados e erro. Não usar a mesma mensagem para erro e lista vazia.

### Responsividade e leitura

- Conteúdo, grelhas, cabeçalho, menus, formulários e modais devem funcionar sem scroll horizontal a 320 px e com zoom de texto.
- Os controlos devem continuar visíveis e utilizáveis com texto aumentado, espaçamento amplo e OpenDyslexic.
- O layout deve reordenar-se quando o conteúdo já não cabe; não ocultar uma ação essencial apenas para caber.
- O modal deve caber no viewport móvel, permitir percorrer o documento e manter controlos utilizáveis.

### Acessibilidade

- Garantir operação por teclado com foco visível e ordem lógica; mover/devolver foco em menus e diálogos.
- Usar elementos nativos (botão, link, input, select, form) e landmarks antes de criar widgets ARIA.
- Dar nome acessível a controlos só com ícone e fornecer texto alternativo para imagens informativas; imagens decorativas usam alternativa vazia.
- Comunicar estados dinâmicos com `role="status"`/`aria-live` quando adequado, sem anunciar cada alteração de forma intrusiva.
- Não depender só de cor, posição, hover, som ou animação para comunicar estado.
- Respeitar `prefers-reduced-motion` e garantir contraste suficiente entre texto, fundo, bordas e foco.

### Idioma e feedback

- Manter PT-PT e EN em todas as cadeias visíveis, incluindo erros, ações, confirmações, estados do modal e conteúdo gerado dinamicamente.
- Usar frases curtas, acionáveis e não culpabilizantes. Descrever o que aconteceu e o próximo passo disponível.
- Alertas temporários não devem ser a única forma de comunicar uma falha importante; permitir tempo para leitura e fornecer anúncio acessível.

## Propostas pendentes que exigem decisão/aprovação

| Proposta | Decisão necessária |
|---|---|
| Ampliar a biblioteca para vídeos, transcrições, coleções, progresso ou gestão de armazenamento | Definir os tipos e ações pretendidos e os contratos FastAPI necessários. A página atual limita-se a apontamentos, resumos e áudio já suportados. |
| Ativar contactos | Confirmar se deve ser criado um endpoint FastAPI e qual destino/processo recebe as mensagens. Até decisão, não fingir que o envio foi concluído. |
| Estado de autenticação partilhado | Confirmar se `localStorage` permanece apenas como indicação visual ou se se pretende uma revisão do fluxo de sessão/cookie; qualquer mudança de contrato exige decisão. |
| Mensagens/estados de acessibilidade | Não exige aprovação para correções de foco e anúncios consistentes, desde que não alterem fluxos de negócio. |
| Redesign ou alteração de marca | Aprovação necessária antes de mudar paleta, tipografia, identidade ou navegação global de forma substancial. |

## Validação recomendada para futuras alterações

Quando a tarefa pedir verificação, validar teclado, foco, idioma PT/EN, tema claro/escuro, carregamento/erro/vazio e larguras móveis/intermédias. Incluir a sessão expirada e respostas de erro da API nos fluxos que dependem de autenticação. Registar limitações e não afirmar que houve teste visual ou assistivo sem o ter realizado.
