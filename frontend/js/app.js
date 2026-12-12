// =============================================================================
// exe.cuTIva — aplicação de página única.
//
// Cada ecrã corresponde a um "#nome" no endereço:
//   #inicio  #explorar  #nota-<id>  #biblioteca  #carregar  #conta
//   #entrar  #registar  #contactos
// Assim há só um ficheiro HTML, o botão "Voltar" do browser funciona e cada
// ecrã pode ser guardado nos favoritos.
//
// Inspiração (só estrutura e comportamento, não marca nem imagens):
//   - Samsung: títulos grandes, cartões de categoria com ícone e rótulo,
//     grelha de cartões com imagem; Samsung Notes: grelha/lista e gaveta de
//     pastas (aqui, os separadores da Biblioteca).
//   - NotebookLM: página inicial com título forte e uma ilustração das
//     "transformações"; no apontamento, três painéis lado a lado: fonte
//     (Original), conversa/leitura (Leitura) e Estúdio (resumo, áudio).
// =============================================================================

{
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

    // Escapa texto vindo da API antes de o juntar a HTML.
    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // Estado partilhado entre ecrãs.
    const state = {
        user: null,          // dados de /auth/me, ou null se não houver sessão
        config: null,        // GET /api/config
        structure: null,     // árvore escola > curso > ano > disciplinas
        filters: { school: '', course: '', year: '', subject: '' },
        view: readStore('executiva.view', 'grid'), // grid | list
        libraryTab: 'mine',
    };

    // Perfil de resumo pedido à API, a partir das opções do Resumo (as chaves da API mantêm-se):
    //   blocos curtos (RF15) -> adhd; linguagem simplificada (RF16) -> dyslexia;
    //   as duas -> adhd_dyslexia; nenhuma -> standard.
    const profileFor = (blocks, simple) => (blocks && simple ? 'adhd_dyslexia' : blocks ? 'adhd' : simple ? 'dyslexia' : 'standard');
    const LENGTHS = [['short', 'Curto'], ['medium', 'Médio'], ['detailed', 'Detalhado']];
    const LANGS = [['pt-PT', 'Português'], ['en', 'Inglês']];
    const REASONS = [
        ['inappropriate', 'Conteúdo impróprio'],
        ['copyright', 'Viola direitos de autor'],
        ['incorrect', 'Informação errada'],
        ['other', 'Outro motivo'],
    ];

    function readStore(key, fallback) {
        try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
    }
    function writeStore(key, value) {
        try { localStorage.setItem(key, value); } catch { /* sem armazenamento */ }
    }

    // "Escola Superior de Tecnologia (EST)" -> "EST"
    const shortName = (name) => (String(name).match(/\(([^)]+)\)\s*$/) || [])[1] || String(name).trim();

    function schoolIcon(name) {
        const n = name.toLowerCase();
        if (n.includes('tecnolog')) return Icons.cat.tech;
        if (n.includes('educa')) return Icons.cat.edu;
        if (n.includes('saúde') || n.includes('saude')) return Icons.cat.health;
        if (n.includes('gest') || n.includes('negóc')) return Icons.cat.business;
        return Icons.cat.school;
    }

    // ---------- Avisos curtos ----------
    let toastTimer;
    function toast(message) {
        let el = $('.toast');
        if (!el) {
            el = document.createElement('div');
            el.className = 'toast';
            el.setAttribute('role', 'status');
            document.body.append(el);
        }
        el.textContent = message;
        el.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
    }

    // ---------- Diálogos (substituem alert/confirm, que não são acessíveis) ----------
    function dialog(html, onReady) {
        const dlg = document.createElement('dialog');
        dlg.innerHTML = `<form method="dialog" class="dlg">${html}</form>`;
        document.body.append(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        onReady?.(dlg);
        dlg.showModal();
        return dlg;
    }

    function confirmDialog(title, text, okLabel) {
        return new Promise((resolve) => {
            dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p>
                <div class="dlg-actions"><button class="btn btn-ghost" value="no">Cancelar</button><button class="btn btn-danger" value="yes">${esc(okLabel)}</button></div>`,
            (dlg) => dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes')));
        });
    }

    // ---------- Markdown simples para os resumos (títulos, listas, negrito) ----------
    function markdown(text) {
        const inline = (s) => esc(s)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>');
        const out = [];
        let list = null;
        const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
        for (const raw of String(text).split(/\r?\n/)) {
            const line = raw.trim();
            let m;
            if (!line) { closeList(); continue; }
            if ((m = line.match(/^>\s?(.*)$/))) { closeList(); out.push(`<blockquote><p>${inline(m[1])}</p></blockquote>`); continue; }
            if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { closeList(); const lvl = m[1].length + 1; out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`); continue; }
            if ((m = line.match(/^[-*•]\s+(.*)$/))) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
            if ((m = line.match(/^\d+[.)]\s+(.*)$/))) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
            closeList();
            out.push(`<p>${inline(line)}</p>`);
        }
        closeList();
        return out.join('');
    }

    // ---------- Leitura em voz alta no próprio browser, com a palavra destacada ----------
    // Usa a voz do sistema (Web Speech API). O áudio do Estúdio é outra coisa:
    // é gerado no servidor e pode ser guardado.
    const Speaker = {
        chunks: [], index: 0, words: [], active: null, utterance: null, onEnd: null,
        supported: 'speechSynthesis' in window,

        // Prepara o texto: envolve cada palavra num <span> com a posição no texto.
        wrap(container, text) {
            const parts = [];
            const re = /\S+/g;
            let last = 0;
            let m;
            while ((m = re.exec(text))) {
                parts.push(esc(text.slice(last, m.index)));
                parts.push(`<span class="w" data-at="${m.index}">${esc(m[0])}</span>`);
                last = m.index + m[0].length;
            }
            parts.push(esc(text.slice(last)));
            container.innerHTML = parts.join('');
            this.words = $$('.w', container).map((el) => ({ el, at: Number(el.dataset.at) }));
            this.text = text;
        },

        // Igual a wrap(), mas para texto já formatado (o resumo em Markdown):
        // percorre os nós de texto, envolve cada palavra num <span> sem mexer na
        // formatação, e monta o texto a ler com uma quebra entre parágrafos/itens.
        wrapDom(container) {
            const BLOCK = /^(P|LI|H[1-6]|BLOCKQUOTE|PRE|TD|TH|DIV)$/;
            const blockOf = (node) => { let n = node.parentElement; while (n && n !== container && !BLOCK.test(n.tagName)) n = n.parentElement; return n; };
            const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
            const nodes = [];
            while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) nodes.push(walker.currentNode);
            let text = '';
            let lastBlock = null;
            for (const node of nodes) {
                const block = blockOf(node);
                if (lastBlock && block !== lastBlock) text += '\n';
                else if (text && !/\s$/.test(text) && /^\s/.test(node.nodeValue)) text += ' ';
                lastBlock = block;
                const frag = document.createDocumentFragment();
                const value = node.nodeValue;
                const re = /\S+/g;
                let last = 0;
                let m;
                while ((m = re.exec(value))) {
                    if (m.index > last) frag.append(value.slice(last, m.index));
                    if (text && !/\s$/.test(text) && m.index > last) text += ' ';
                    const span = document.createElement('span');
                    span.className = 'w';
                    span.dataset.at = String(text.length);
                    span.textContent = m[0];
                    frag.append(span);
                    text += m[0];
                    last = m.index + m[0].length;
                }
                if (last < value.length) { frag.append(value.slice(last)); if (!/\s$/.test(text)) text += ' '; }
                node.replaceWith(frag);
            }
            this.words = $$('.w', container).map((el) => ({ el, at: Number(el.dataset.at) }));
            this.text = text;
        },

        // Divide em blocos de ~1200 caracteres (alguns browsers cortam frases muito longas).
        play(rate = 1, from = 0) {
            if (!this.supported || !this.text?.trim()) return false;
            this.utterance = null;
            speechSynthesis.cancel();
            this.chunks = [];
            const text = this.text;
            let start = from;
            while (start < text.length) {
                let end = Math.min(text.length, start + 1200);
                if (end < text.length) {
                    const cut = Math.max(text.lastIndexOf('. ', end), text.lastIndexOf('\n', end));
                    if (cut > start + 200) end = cut + 1;
                }
                this.chunks.push([start, text.slice(start, end)]);
                start = end;
            }
            this.index = 0;
            this.rate = rate;
            this.speakNext();
            return true;
        },

        speakNext() {
            const item = this.chunks[this.index];
            if (!item) { this.highlight(-1); this.onEnd?.(); return; }
            const [base, chunk] = item;
            const u = new SpeechSynthesisUtterance(chunk);
            this.utterance = u;
            u.rate = this.rate;
            const voices = speechSynthesis.getVoices();
            const voice = voices.find((v) => v.lang === 'pt-PT') || voices.find((v) => v.lang?.startsWith('pt'));
            if (voice) u.voice = voice;
            u.lang = voice?.lang || 'pt-PT';
            u.onboundary = (e) => {
                if (this.utterance === u && (e.name === 'word' || e.charIndex !== undefined)) {
                    this.highlight(base + e.charIndex);
                }
            };
            u.onend = () => {
                if (this.utterance !== u) return;
                this.index += 1;
                if (this.index < this.chunks.length) this.speakNext();
                else { this.utterance = null; this.highlight(-1); this.onEnd?.(); }
            };
            u.onerror = () => {
                if (this.utterance !== u) return;
                this.utterance = null;
                this.highlight(-1);
                this.onEnd?.();
            };
            speechSynthesis.speak(u);
        },

        highlight(pos) {
            this.active?.classList.remove('now');
            this.active = null;
            if (pos < 0) return;
            // Procura binária: a última palavra que começa antes de "pos".
            let lo = 0; let hi = this.words.length - 1; let hit = -1;
            while (lo <= hi) { const mid = (lo + hi) >> 1; if (this.words[mid].at <= pos) { hit = mid; lo = mid + 1; } else hi = mid - 1; }
            if (hit < 0) return;
            this.active = this.words[hit].el;
            this.active.classList.add('now');
            this.active.scrollIntoView({ block: 'center', behavior: Prefs.get().movimento ? 'auto' : 'smooth' });
            LineFocus.moveTo(this.active);
        },

        pause() { if (this.supported) speechSynthesis.pause(); },
        resume() { if (this.supported) speechSynthesis.resume(); },
        stop() {
            this.utterance = null;
            if (this.supported) speechSynthesis.cancel();
            this.chunks = [];
            this.highlight(-1);
        },
    };

    // ---------- Foco de linha ----------
    const LineFocus = {
        band: null, box: null,
        attach(box) {
            this.detach();
            this.box = box;
            if (!Prefs.get().foco || !box) return;
            box.classList.add('line-focus');
            this.band = document.createElement('div');
            this.band.className = 'focus-band';
            this.band.setAttribute('aria-hidden', 'true');
            box.prepend(this.band);
            this.band.style.top = '0px';
            box.addEventListener('pointermove', this.onMove);
        },
        onMove: (e) => {
            const self = LineFocus;
            if (!self.band) return;
            const rect = self.box.getBoundingClientRect();
            self.band.style.top = `${e.clientY - rect.top + self.box.scrollTop - self.band.offsetHeight / 2}px`;
        },
        moveTo(el) {
            if (!this.band || !el) return;
            const rect = this.box.getBoundingClientRect();
            const r = el.getBoundingClientRect();
            this.band.style.top = `${r.top - rect.top + this.box.scrollTop + r.height / 2 - this.band.offsetHeight / 2}px`;
        },
        detach() {
            this.band?.remove();
            this.box?.classList.remove('line-focus');
            this.box?.removeEventListener('pointermove', this.onMove);
            this.band = null;
        },
    };
    Prefs.onChange(() => { if (LineFocus.box) LineFocus.attach(LineFocus.box); });

    // =========================================================================
    // Partes comuns: cabeçalho, rodapé, cartões, filtros
    // =========================================================================

    function renderHeader(route) {
        const link = (hash, label) => `<a href="#${hash}" ${route === hash ? 'aria-current="page"' : ''}>${label}</a>`;
        const user = state.user;
        const avatar = user
            ? (user.avatar_data
                ? `<img class="avatar" src="${esc(user.avatar_data)}" alt="">`
                : `<span class="avatar" aria-hidden="true">${esc((user.username || '?').slice(0, 1).toUpperCase())}</span>`)
            : '';
        $('#top').innerHTML = `
            <div class="top-in">
                <a class="brand" href="#inicio"><span class="brand-mark" aria-hidden="true">e.</span><span class="brand-name">exe.cu<b>TI</b>va</span><span class="sr-only">, página inicial</span></a>
                <nav class="nav" id="nav" aria-label="Principal">
                    ${link('inicio', 'Início')}${link('explorar', 'Explorar')}${user ? `${link('biblioteca', 'Biblioteca')}${link('carregar', 'Carregar')}` : ''}
                </nav>
                <div class="top-actions">
                    <button class="icon-btn" type="button" id="open-prefs" aria-haspopup="dialog">${Icons.reading}<span class="label">Leitura</span></button>
                    ${user
                        ? `<a class="icon-btn account-btn" href="#conta" ${route === 'conta' ? 'aria-current="page"' : ''} aria-label="Conta de ${esc(user.username)}">${avatar}<span class="label">${esc(user.username)}</span></a>`
                        : `<a class="btn btn-ghost btn-s top-login" href="#entrar" ${route === 'entrar' ? 'aria-current="page"' : ''}>Entrar</a>
                           <a class="btn btn-primary btn-s" href="#registar" ${route === 'registar' ? 'aria-current="page"' : ''}>Criar conta</a>`}
                    <button class="icon-btn menu-btn" type="button" id="menu-btn" aria-expanded="false" aria-controls="nav" aria-label="Menu">${Icons.menu}</button>
                </div>
            </div>`;
        $('#open-prefs').addEventListener('click', () => Prefs.open());
        $('#menu-btn').addEventListener('click', (e) => {
            const nav = $('#nav');
            const open = nav.classList.toggle('open');
            e.currentTarget.setAttribute('aria-expanded', String(open));
        });
    }

    function renderFooter() {
        $('#foot').innerHTML = `<div class="wrap foot-in">
            <span>exe.cuTIva · partilha e leitura de apontamentos do ensino superior</span>
            <span><a href="#contactos">Contactos e acessibilidade</a></span>
        </div>`;
    }

    // Cores pastel para o fundo das capas. A cor depende da disciplina, para
    // apontamentos da mesma disciplina ficarem com a mesma cor.
    const PASTELS = ['#F9D5CF', '#CDEBDF', '#FBE3C4', '#DCD6F2', '#F6D6E4', '#D4E9C8', '#FFE9B8', '#CFE4EE', '#EAD9F5'];
    function pastelFor(text) {
        let h = 0;
        for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
        return PASTELS[h % PASTELS.length];
    }

    function noteCard(note, { actions = '' } = {}) {
        const thumb = Api.thumbnailUrl(note);
        const liked = note.liked_by_user;
        return `<article class="card">
            <div class="thumb" style="--pastel:${pastelFor(note.subject)}">${thumb
                ? `<img src="${esc(thumb)}" alt="" loading="lazy">`
                : `<span class="ph">${Icons.doc}</span>`}</div>
            <div class="body">
                <h3><a href="#nota-${encodeURIComponent(note.id)}">${esc(note.title)}</a></h3>
                <div class="meta">${esc(note.subject)}</div>
                <div class="tags"><span class="tag">${esc(note.year)}</span><span class="tag">${esc(shortName(note.school))}</span></div>
                <span class="likes">${liked ? Icons.heartFill : Icons.heart}<span>${Number(note.likes) || 0}<span class="sr-only"> gostos</span></span></span>
            </div>
            ${actions ? `<div class="actions">${actions}</div>` : ''}
        </article>`;
    }

    function cardsHtml(notes, opts) {
        return `<div class="cards ${state.view === 'list' ? 'list' : ''}">${notes.map((n) => noteCard(n, opts?.(n))).join('')}</div>`;
    }

    // Esqueletos enquanto os dados chegam.
    const skeletons = (n) => `<div class="cards" aria-hidden="true">${'<div class="skeleton"></div>'.repeat(n)}</div>`;

    // Cartões de escola (ícone + rótulo), como a fila de categorias da referência.
    function schoolCards(selected, { asLinks = false } = {}) {
        const schools = Object.keys(state.structure || {});
        const card = (value, label, sub, icon) => {
            const on = selected === value;
            return asLinks
                ? `<a class="cat" href="#explorar" data-school="${esc(value)}">${icon}<span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>`
                : `<button class="cat ${on ? 'on' : ''}" type="button" aria-pressed="${on}" data-school="${esc(value)}">${icon}<span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`;
        };
        return `<div class="cats" role="group" aria-label="Escolas">
            ${card('', 'Todas', 'as escolas', Icons.cat.all)}
            ${schools.map((s) => {
                const label = shortName(s);
                const long = s.replace(/\s*\([^)]*\)\s*$/, '');
                return card(s, label === s ? s : label, label === s ? '' : long.replace(/^Escola Superior de /, ''), schoolIcon(s));
            }).join('')}
        </div>`;
    }

    // Listas em cascata: só aparecem opções que existem na estrutura.
    function fillCascade(root, values, { allLabel = 'Todos', required = false } = {}) {
        const tree = state.structure || {};
        const school = $('[data-f="school"]', root);
        const course = $('[data-f="course"]', root);
        const year = $('[data-f="year"]', root);
        const subject = $('[data-f="subject"]', root);
        const opts = (list, value, placeholder) =>
            `<option value="">${placeholder}</option>${list.map((v) => `<option ${v === value ? 'selected' : ''} value="${esc(v)}">${esc(v.trim())}</option>`).join('')}`;
        const ph = (word) => (required ? `Escolhe ${word}` : allLabel);

        if (school) school.innerHTML = opts(Object.keys(tree), values.school, required ? 'Escolhe a escola' : 'Todas');
        const courses = values.school ? Object.keys(tree[values.school] || {}) : [];
        course.innerHTML = opts(courses, values.course, ph('o curso'));
        course.disabled = !values.school;
        const years = values.school && values.course ? Object.keys(tree[values.school]?.[values.course] || {}) : [];
        year.innerHTML = opts(years, values.year, ph('o ano'));
        year.disabled = !values.course;
        const subjects = values.school && values.course && values.year ? (tree[values.school]?.[values.course]?.[values.year] || []) : [];
        subject.innerHTML = opts(subjects, values.subject, required ? 'Escolhe a disciplina' : 'Todas');
        subject.disabled = !values.year;
    }

    // ---------- Filtros independentes (Explorar) ----------
    // Cada filtro funciona sozinho: não é preciso escolher a escola primeiro.
    // As opções de cada lista são as que existem em combinação com os outros
    // filtros já escolhidos, para nunca se chegar a uma combinação vazia.
    function structureRows() {
        const rows = [];
        for (const [school, courses] of Object.entries(state.structure || {})) {
            for (const [course, years] of Object.entries(courses)) {
                for (const [year, subjects] of Object.entries(years)) {
                    for (const subject of subjects) rows.push({ school, course, year, subject });
                }
            }
        }
        return rows;
    }

    // Valores possíveis de "field", tendo em conta os restantes filtros.
    function optionsFor(field, values) {
        const others = ['school', 'course', 'year', 'subject'].filter((f) => f !== field && values[f]);
        const set = new Set();
        for (const row of structureRows()) {
            if (others.every((f) => row[f] === values[f])) set.add(row[field]);
        }
        const list = [...set];
        // Anos por ordem (1º, 2º, 3º); o resto por ordem alfabética.
        return field === 'year' ? list.sort((a, b) => parseInt(a, 10) - parseInt(b, 10)) : list.sort((a, b) => a.localeCompare(b, 'pt'));
    }

    // Depois de mudar um filtro, limpa os outros que deixaram de fazer sentido.
    // O filtro acabado de mudar tem prioridade; os outros só ficam se forem
    // compatíveis com ele e com os que já ficaram.
    function independentChange(values, field, value) {
        const kept = { school: '', course: '', year: '', subject: '', [field]: value };
        for (const f of ['school', 'course', 'year', 'subject']) {
            if (f !== field && values[f] && optionsFor(f, kept).includes(values[f])) kept[f] = values[f];
        }
        return kept;
    }

    function fillIndependent(root, values) {
        const labels = { course: 'Todos os cursos', year: 'Todos os anos', subject: 'Todas as disciplinas' };
        for (const field of ['course', 'year', 'subject']) {
            const select = $(`[data-f="${field}"]`, root);
            const opts = optionsFor(field, values);
            select.innerHTML = `<option value="">${labels[field]}</option>${opts.map((v) => `<option ${v === values[field] ? 'selected' : ''} value="${esc(v)}">${esc(v.trim())}</option>`).join('')}`;
            select.disabled = false;
        }
    }

    function readCascade(root) {
        const v = (f) => $(`[data-f="${f}"]`, root)?.value || '';
        return { school: v('school'), course: v('course'), year: v('year'), subject: v('subject') };
    }

    // Quando uma lista muda, limpa as que dependem dela.
    function cascadeChange(values, field, value) {
        const order = ['school', 'course', 'year', 'subject'];
        const next = { ...values, [field]: value };
        order.slice(order.indexOf(field) + 1).forEach((f) => { next[f] = ''; });
        return next;
    }

    // Vantagens de ter conta. Mostradas a quem ainda não entrou, em vez de
    // botões bloqueados: o que precisa de conta simplesmente não aparece.
    const BENEFITS = [
        ['reading', 'Ler o texto à tua maneira', 'O texto do apontamento com a letra, o espaço e as cores que escolheres, e foco de linha.'],
        ['play', 'Ouvir em voz alta', 'O texto lido com a palavra destacada, à velocidade que preferires.'],
        ['sparkle', 'Pedir resumos', 'Em tópicos curtos, em linguagem simples, ou os dois, ao lado do original.'],
        ['library', 'Guardar na tua Biblioteca', 'Resumos, áudios e os apontamentos de que gostaste, sempre à mão.'],
        ['upload', 'Partilhar os teus apontamentos', 'Carrega PDF ou PNG e ajuda os colegas da tua disciplina.'],
    ];
    const benefitsHtml = () => `<ul class="benefits">${BENEFITS.map(([icon, title, text]) =>
        `<li><span class="ic">${Icons[icon]}</span><div><strong>${title}</strong><span>${text}</span></div></li>`).join('')}</ul>`;

    function requireLogin(what) {
        return `<section class="wrap"><div class="page-head"><h1>${esc(what)}</h1></div>
            <div class="empty">${Icons.lock}<strong>Entra na tua conta para continuar</strong>
            <span>Explorar e ver os apontamentos originais não precisa de conta.</span>
            <div class="hero-cta" style="margin:0"><a class="btn btn-primary" href="#entrar">Entrar</a><a class="btn btn-ghost" href="#registar">Criar conta gratuita</a></div></div></section>`;
    }

    // =========================================================================
    // Ecrãs
    // =========================================================================

    // ---------- Início ----------
    async function viewHome(main) {
        main.innerHTML = `
        <section class="hero"><div class="wrap hero-in">
            <div>
                <h1>Apontamentos <span>à tua medida</span></h1>
                <p class="hero-lead">Partilha apontamentos com colegas e lê-os como preferes: letra, espaço e cores ao teu gosto, um resumo ao lado do original ou o texto em voz alta.</p>
                <div class="hero-cta">
                    <a class="btn btn-pill" href="#explorar">Explorar apontamentos</a>
                    <a class="btn btn-ghost" href="${state.user ? '#carregar' : '#registar'}">${state.user ? 'Partilhar um apontamento' : 'Criar conta gratuita'}</a>
                </div>
                <p class="hero-note">Explorar e ver os originais não precisa de conta.</p>
            </div>
            <section class="sample" id="sample" aria-labelledby="sample-title">
                <h2 class="sample-title" id="sample-title">Experimenta aqui</h2>
                <div class="sample-btns" role="group" aria-label="Ajustar o texto de exemplo">
                    <button class="sample-btn" type="button" data-s="big" aria-pressed="false"><span class="sample-ic" aria-hidden="true">A<small>A</small></span>Letra maior</button>
                    <button class="sample-btn" type="button" data-s="space" aria-pressed="false"><span class="sample-ic" aria-hidden="true">${Icons.spacing}</span>Mais espaço</button>
                    <button class="sample-btn" type="button" data-s="color" aria-pressed="false"><span class="sample-ic" aria-hidden="true">${Icons.palette}</span><span data-color-label>Cores: claro</span></button>
                </div>
                <div class="sample-text" data-big="false" data-space="false" data-color="claro" aria-live="polite">
                    <p>No ensino superior, os estudantes partilham resumos, esquemas e resoluções de exercícios. Aqui podes ler esses apontamentos com a letra, o espaço e as cores que te forem mais confortáveis.</p>
                </div>
                <p class="sample-hint">Para usar isto em todo o site, abre <button class="linklike" type="button" data-open-prefs>Leitura</button>.</p>
            </section>
        </div></section>

        <section class="wrap section" aria-labelledby="h-schools">
            <h2 class="section-title" id="h-schools">Procura pela tua escola</h2>
            <p class="section-sub">Os apontamentos estão organizados por escola, curso, ano e disciplina, tal como o teu plano de estudos.</p>
            <div style="margin-top:24px" id="home-schools">${state.structure ? schoolCards('', { asLinks: true }) : skeletons(1)}</div>
        </section>

        <section class="band-soft"><div class="wrap section" aria-labelledby="h-recent">
            <div class="toolbar" style="margin-top:0">
                <h2 class="section-title" id="h-recent">Acabados de partilhar</h2>
                <a class="btn btn-ghost btn-s" href="#explorar">Ver todos</a>
            </div>
            <div id="home-recent">${skeletons(4)}</div>
        </div></section>

        ${state.user ? '' : `<section class="wrap section" aria-labelledby="h-benefits">
            <h2 class="section-title" id="h-benefits">Vantagens de ter conta</h2>
            <p class="section-sub">Explorar e ver os apontamentos originais é livre. Com uma conta gratuita, ganhas mais formas de os ler.</p>
            <div style="margin-top:24px">${benefitsHtml()}</div>
            <div class="hero-cta"><a class="btn btn-primary" href="#registar">Criar conta gratuita</a><a class="btn btn-ghost" href="#entrar">Já tenho conta</a></div>
        </section>`}

        <section class="wrap section" aria-labelledby="h-how">
            <h2 class="section-title" id="h-how">Como funciona</h2>
            <p class="section-sub">Do apontamento a uma versão que te serve. Os resumos e o áudio são gerados automaticamente a partir do documento: confirma sempre o essencial no original.</p>
            <ol class="steps" style="list-style:none;padding:0">
                <li class="step"><span class="n" aria-hidden="true">1</span><h3>Escolhe o apontamento</h3><p>Filtra por escola, curso, ano ou disciplina, os que quiseres. Só aparecem opções que existem.</p></li>
                <li class="step"><span class="n" aria-hidden="true">2</span><h3>Abre e lê</h3><p>O original abre ao lado do texto. Aumenta a letra, muda o tipo de letra, o espaçamento e as cores.</p></li>
                <li class="step"><span class="n" aria-hidden="true">3</span><h3>Pede um resumo ou ouve</h3><p>Escolhe um resumo em tópicos curtos, em linguagem simples, ou os dois. Também podes ouvir o texto em voz alta.</p></li>
                <li class="step"><span class="n" aria-hidden="true">4</span><h3>Guarda e partilha</h3><p>Os resumos e áudios ficam na tua Biblioteca. Partilha também os teus apontamentos com os colegas.</p></li>
            </ol>
        </section>

        <section class="band-soft"><div class="wrap section about" aria-labelledby="h-about">
            <div>
                <h2 class="section-title" id="h-about">Porque existe a exe.cuTIva</h2>
                <p class="lead" style="margin-top:18px">No ensino superior, os estudantes partilham resumos, esquemas e resoluções de exercícios que complementam as aulas. Quando um apontamento chega num formato fixo, pode ser difícil ajustar a letra ou o espaçamento.</p>
                <p>A exe.cuTIva junta a partilha de apontamentos e as opções de leitura na mesma aplicação, sem nunca perder o documento original. As opções estão disponíveis para todos: cada pessoa escolhe os ajustes que prefere.</p>
            </div>
            <div class="pillars">
                <div class="pillar"><span class="ic">${Icons.eye}</span><div><strong>O original está sempre à mão</strong><span>A versão ajustada e o resumo aparecem ao lado do documento original, para comparares.</span></div></div>
                <div class="pillar"><span class="ic">${Icons.sparkle}</span><div><strong>Sabes o que foi gerado</strong><span>Tudo o que é criado automaticamente está identificado como gerado por IA.</span></div></div>
                <div class="pillar"><span class="ic">${Icons.reading}</span><div><strong>Escolhes sem dar explicações</strong><span>Combina as opções de leitura que quiseres. Não te pedimos qualquer informação pessoal para isso.</span></div></div>
                <div class="pillar"><span class="ic">${Icons.layers}</span><div><strong>Organizado como o teu curso</strong><span>Filtra por escola, curso, ano ou disciplina, como no teu plano de estudos.</span></div></div>
            </div>
        </div></section>`;

        // Exemplo de leitura: os botões só mudam o parágrafo de exemplo.
        const sampleText = $('#sample .sample-text');
        const COLORS = [['claro', 'claro'], ['sepia', 'sépia'], ['escuro', 'escuro']];
        $$('#sample [data-s]').forEach((btn) => btn.addEventListener('click', () => {
            const kind = btn.dataset.s;
            if (kind === 'color') {
                const i = COLORS.findIndex(([v]) => v === sampleText.dataset.color);
                const [value, label] = COLORS[(i + 1) % COLORS.length];
                sampleText.dataset.color = value;
                btn.setAttribute('aria-pressed', String(value !== 'claro'));
                $('[data-color-label]', btn).textContent = `Cores: ${label}`;
            } else {
                const on = sampleText.dataset[kind] !== 'true';
                sampleText.dataset[kind] = String(on);
                btn.setAttribute('aria-pressed', String(on));
            }
        }));
        $('#sample [data-open-prefs]').addEventListener('click', () => Prefs.open());

        $('#home-schools').addEventListener('click', (e) => {
            const card = e.target.closest('[data-school]');
            if (!card) return;
            state.filters = { school: card.dataset.school, course: '', year: '', subject: '' };
        });

        // Guarda o elemento antes do pedido: se a pessoa mudar de página entretanto, não dá erro.
        const recent = $('#home-recent');
        try {
            const notes = await Api.listNotes({ limit: 8 });
            recent.innerHTML = notes.length
                ? cardsHtml(notes)
                : `<div class="empty"><strong>Ainda não há apontamentos</strong><span>Sê a primeira pessoa a partilhar.</span><a class="btn btn-primary" href="#carregar">Carregar apontamento</a></div>`;
        } catch (err) {
            recent.innerHTML = `<p class="status err">${esc(err.message)}</p>`;
        }
    }

    // ---------- Explorar ----------
    async function viewExplore(main) {
        main.innerHTML = `<div class="wrap">
            <div class="page-head"><h1>Explorar</h1><p>Encontra apontamentos partilhados por colegas. Usa os filtros que quiseres, pela ordem que quiseres: escola, curso, ano ou disciplina.</p></div>
            <div id="x-schools">${schoolCards(state.filters.school)}</div>
            <div class="filters" id="x-filters">
                <div class="field"><label for="f-course">Curso</label><select id="f-course" data-f="course"></select></div>
                <div class="field"><label for="f-year">Ano</label><select id="f-year" data-f="year"></select></div>
                <div class="field"><label for="f-subject">Disciplina</label><select id="f-subject" data-f="subject"></select></div>
                <button class="btn btn-ghost" type="button" id="f-clear">Limpar filtros</button>
            </div>
            <div class="toolbar">
                <span class="count" id="x-count" aria-live="polite"></span>
                <div class="seg" role="group" aria-label="Vista">
                    <button type="button" data-view="grid" aria-pressed="${state.view === 'grid'}">${Icons.grid}<span>Grelha</span></button>
                    <button type="button" data-view="list" aria-pressed="${state.view === 'list'}">${Icons.list}<span>Lista</span></button>
                </div>
            </div>
            <div id="x-results">${skeletons(8)}</div>
            <div class="more"><button class="btn btn-ghost" type="button" id="x-more" hidden>Mostrar mais</button></div>
        </div>`;

        const PAGE = 24;
        let notes = [];
        let controller;
        const filtersBox = $('#x-filters');
        fillIndependent(filtersBox, state.filters);

        async function load(append = false) {
            controller?.abort();
            controller = new AbortController();
            if (!append) { notes = []; $('#x-results').innerHTML = skeletons(8); }
            try {
                const page = await Api.listNotes({ ...state.filters, limit: PAGE, offset: notes.length }, controller.signal);
                notes = notes.concat(page);
                $('#x-more').hidden = page.length < PAGE;
                $('#x-count').textContent = notes.length === 1 ? '1 apontamento' : `${notes.length}${page.length === PAGE ? '+' : ''} apontamentos`;
                $('#x-results').innerHTML = notes.length
                    ? cardsHtml(notes)
                    : `<div class="empty"><strong>Não há apontamentos com estes filtros</strong><span>Experimenta tirar um filtro, ou partilha o teu.</span><a class="btn btn-primary" href="#carregar">Carregar apontamento</a></div>`;
            } catch (err) {
                if (err.name === 'AbortError') return;
                $('#x-results').innerHTML = `<p class="status err">${esc(err.message)}</p>`;
            }
        }

        $('#x-schools').addEventListener('click', (e) => {
            const btn = e.target.closest('[data-school]');
            if (!btn) return;
            state.filters = independentChange(state.filters, 'school', btn.dataset.school);
            $('#x-schools').innerHTML = schoolCards(state.filters.school);
            fillIndependent(filtersBox, state.filters);
            load();
        });
        filtersBox.addEventListener('change', (e) => {
            const f = e.target.dataset.f;
            if (!f) return;
            state.filters = independentChange(state.filters, f, e.target.value);
            fillIndependent(filtersBox, state.filters);
            $(`[data-f="${f}"]`, filtersBox).focus();
            load();
        });
        $('#f-clear').addEventListener('click', () => {
            state.filters = { school: '', course: '', year: '', subject: '' };
            $('#x-schools').innerHTML = schoolCards('');
            fillIndependent(filtersBox, state.filters);
            load();
        });
        $$('[data-view]').forEach((b) => b.addEventListener('click', () => {
            state.view = b.dataset.view;
            writeStore('executiva.view', state.view);
            $$('[data-view]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            $('.cards', $('#x-results'))?.classList.toggle('list', state.view === 'list');
        }));
        $('#x-more').addEventListener('click', () => load(true));
        load();
    }

    // ---------- Apontamento (três painéis) ----------
    async function viewNote(main, id) {
        main.innerHTML = `<div class="wrap"><div class="note-head"><a class="icon-btn back" href="#explorar" aria-label="Voltar a Explorar">${Icons.back}</a><h1>A abrir…</h1></div>${skeletons(3)}</div>`;
        let note;
        try {
            note = await Api.note(id);
        } catch (err) {
            main.innerHTML = `<div class="wrap"><div class="page-head"><h1>Não encontrámos este apontamento</h1><p>${esc(err.message)}</p></div><a class="btn btn-primary" href="#explorar">Voltar a Explorar</a></div>`;
            return;
        }
        // O detalhe não traz os gostos; vêm da lista, se o apontamento lá estiver.
        let likes = 0;
        let liked = false;
        try {
            const list = await Api.listNotes({ school: note.school, course: note.course, year: note.year, subject: note.subject, limit: 100 });
            const hit = list.find((n) => n.id === note.id);
            if (hit) { likes = hit.likes; liked = hit.liked_by_user; }
        } catch { /* sem contagem: mostra 0 */ }

        const logged = Boolean(state.user);
        const opt = (list, sel) => list.map(([v, l]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${l}</option>`).join('');
        document.title = `${note.title} · exe.cuTIva`;

        main.innerHTML = `<div class="wrap">
            <div class="note-head">
                <a class="icon-btn back" href="#explorar" aria-label="Voltar a Explorar">${Icons.back}</a>
                <h1>${esc(note.title)}</h1>
                <div class="tags"><span class="tag">${esc(shortName(note.school))}</span><span class="tag">${esc(note.course.trim())}</span><span class="tag">${esc(note.year)}</span><span class="tag">${esc(note.subject)}</span></div>
                ${logged ? `<div class="reader-bar">
                    <button class="btn btn-ghost btn-s" type="button" id="n-like" aria-pressed="${liked}">${liked ? Icons.heartFill : Icons.heart}<span id="n-like-count">${likes}</span><span class="sr-only"> gostos</span></button>
                    <button class="btn btn-ghost btn-s" type="button" id="n-download">${Icons.download}<span>Descarregar</span></button>
                    <button class="btn btn-ghost btn-s" type="button" id="n-report">${Icons.flag}<span>Denunciar</span></button>
                </div>` : ''}
            </div>
            ${logged ? '' : `<p class="guest-hint">${Icons.sparkle}<span>Com uma conta gratuita também podes ler este texto à tua maneira, ouvi-lo e pedir um resumo. <a href="#registar">Ver vantagens e criar conta</a></span></p>`}
            ${logged ? `<div class="pane-tabs" role="tablist" aria-label="Painéis">
                <button role="tab" type="button" data-pane="orig" aria-selected="false">Original</button>
                <button role="tab" type="button" data-pane="read" aria-selected="true">Leitura</button>
                <button role="tab" type="button" data-pane="studio" aria-selected="false">Estúdio</button>
            </div>` : ''}
            <div class="panes${logged ? '' : ' solo'}">
                <section class="pane pane-orig${logged ? '' : ' active'}" data-pane-id="orig" aria-labelledby="h-orig">
                    <div class="pane-head"><h2 id="h-orig">Original</h2><span class="meta">tal como foi partilhado</span></div>
                    <div class="pane-body" id="orig-body" tabindex="0" role="group" aria-label="Conteúdo do ficheiro original"><p class="status"><span class="spinner"></span>A abrir o ficheiro…</p></div>
                </section>
                ${logged ? `<section class="pane pane-read active" data-pane-id="read" aria-labelledby="h-read">
                    <div class="pane-head">
                        <h2 id="h-read" class="sr-only">Leitura</h2>
                        <div class="view-switch" role="group" aria-label="O que ler">
                            <button type="button" data-show="text" aria-pressed="true">Texto</button>
                            <button type="button" data-show="summary" aria-pressed="false" hidden>Resumo</button>
                        </div>
                        <button class="btn btn-ghost btn-s" type="button" id="r-steps" aria-pressed="false" hidden>Por etapas</button>
                        <div class="reader-bar">
                            <button class="icon-btn" type="button" id="r-play" aria-label="Ouvir o texto">${Icons.play}</button>
                            <button class="icon-btn" type="button" id="r-stop" aria-label="Parar" hidden>${Icons.stop}</button>
                            <label for="r-rate" class="sr-only">Velocidade da voz</label>
                            <select id="r-rate">${opt([['0.75', '0,75×'], ['1', '1×'], ['1.25', '1,25×'], ['1.5', '1,5×']], String(Prefs.get().voz))}</select>
                            <button class="icon-btn" type="button" id="r-prefs" aria-label="Opções de leitura">${Icons.reading}</button>
                        </div>
                    </div>
                    <div class="pane-body" id="read-body" tabindex="0" aria-label="Texto do apontamento"></div>
                </section>
                <section class="pane pane-studio" data-pane-id="studio" aria-labelledby="h-studio">
                    <div class="pane-head"><h2 id="h-studio">Estúdio</h2><span class="meta">gerado por IA</span></div>
                    <div class="pane-body">
                        <div class="studio">
                            <div class="tile">
                                <div class="tile-head"><span class="ic">${Icons.sparkle}</span><div><strong>Resumo</strong><span>Aparece ao lado do original</span></div></div>
                                <fieldset class="adapt-opts" aria-describedby="s-adapt-hint s-adapt-sum">
                                    <legend>Adaptações</legend>
                                    <p class="hint" id="s-adapt-hint">Liga as que quiseres: várias, uma ou nenhuma.</p>
                                    <div class="switches">
                                        <label class="switch"><span class="switch-txt"><strong>Blocos curtos, por etapas</strong><small>Tópicos curtos, vistos um de cada vez.</small></span><input type="checkbox" role="switch" id="s-blocks" checked><span class="switch-ui" aria-hidden="true"></span></label>
                                        <label class="switch"><span class="switch-txt"><strong>Linguagem simplificada</strong><small>Frases simples e palavras do dia a dia.</small></span><input type="checkbox" role="switch" id="s-simple"><span class="switch-ui" aria-hidden="true"></span></label>
                                        <label class="switch"><span class="switch-txt"><strong>Glossário de termos técnicos</strong><small>Os termos e o que significam, no fim.</small></span><input type="checkbox" role="switch" id="s-glossary"><span class="switch-ui" aria-hidden="true"></span></label>
                                    </div>
                                    <p class="adapt-sum" id="s-adapt-sum" aria-live="polite"></p>
                                </fieldset>
                                <div class="row">
                                    <div class="field"><label for="s-length">Tamanho</label><select id="s-length">${opt(LENGTHS, 'medium')}</select></div>
                                    <div class="field"><label for="s-lang">Idioma</label><select id="s-lang">${opt(LANGS, 'pt-PT')}</select></div>
                                </div>
                                <button class="btn btn-primary" type="button" id="s-go">${Icons.sparkle}Gerar resumo</button>
                                <button class="btn btn-ghost btn-s" type="button" id="s-save" hidden>${Icons.library}Guardar resumo na Biblioteca</button>
                                <button class="btn btn-ghost btn-s" type="button" id="s-pdf">${Icons.download}Resumo em PDF</button>
                                <p class="status" id="s-status" aria-live="polite"></p>
                            </div>
                            <div class="tile">
                                <div class="tile-head"><span class="ic">${Icons.headphones}</span><div><strong>Áudio</strong><span>Voz gerada no servidor, para ouvir ou guardar</span></div></div>
                                <div class="field"><label for="a-type">O que ouvir</label><select id="a-type" aria-describedby="a-type-hint">${opt([['original', 'Texto original'], ['adapted', 'Resumo']], 'original')}</select><span class="hint" id="a-type-hint">Segue o que escolheres em "Texto" ou "Resumo" na leitura.</span></div>
                                <div class="field"><label for="a-language">Idioma da voz</label><select id="a-language">${opt([['auto', 'Detetar automaticamente'], ['pt-PT', 'Português'], ['en', 'Inglês']], 'auto')}</select></div>
                                <button class="btn btn-primary" type="button" id="a-go">${Icons.headphones}Gerar áudio</button>
                                <div id="a-out"></div>
                                <p class="status" id="a-status" aria-live="polite"></p>
                            </div>
                            <div class="tile">
                                <div class="tile-head"><span class="ic">${Icons.library}</span><div><strong>Guardado deste apontamento</strong><span>Na tua Biblioteca</span></div></div>
                                <div class="saved-list" id="saved-list"><p class="meta">A carregar…</p></div>
                            </div>
                        </div>
                    </div>
                </section>` : ''}
            </div>
        </div>`;

        // Separadores (só em ecrãs estreitos).
        $$('.pane-tabs [data-pane]').forEach((tab) => tab.addEventListener('click', () => {
            $$('.pane-tabs [data-pane]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
            $$('.pane').forEach((p) => p.classList.toggle('active', p.dataset.paneId === tab.dataset.pane));
        }));

        // ---- Original ----
        let objectUrl;
        Api.viewFile(note.id).then((blob) => {
            objectUrl = URL.createObjectURL(blob);
            const body = $('#orig-body');
            if (!body) return;
            if (blob.type.startsWith('image/')) {
                body.innerHTML = `<img class="viewer-img" src="${objectUrl}" alt="Imagem original do apontamento ${esc(note.title)}">`;
            } else {
                body.style.padding = '0';
                body.innerHTML = `<iframe class="viewer" src="${objectUrl}" title="Documento original: ${esc(note.title)}"></iframe>`;
            }
        }).catch((err) => { const b = $('#orig-body'); if (b) b.innerHTML = `<p class="status err">${esc(err.message)}</p>`; });

        // Sem sessão, a página tem só o original: o resto nem é desenhado.
        if (!logged) {
            cleanup = () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
            return;
        }

        // ---- Leitura ----
        const readBody = $('#read-body');
        Speaker.stop();
        Speaker.text = '';
        let originalText = '';
        let summaryText = '';
        let summaryCacheKey = null;
        let summaryArtifactId = null;
        let summaryOptionsUsed = null;
        let showing = 'text';
        let audioObjectUrl = null;
        let audioViewActive = true;
        // RF27: avaliação do resumo. Ainda não é guardada no servidor
        // (falta o endpoint), por isso só fica enquanto esta página estiver aberta.
        let rating = null; // null | 'up' | 'down'
        let ratingComment = '';
        let ratingSent = false;
        // O que falta no backend está em ALTERACOES_BACKEND.md (ponto 3).

        function ratingHtml() {
            return `<section class="rate" aria-labelledby="rate-h">
                <h3 id="rate-h">Este resumo foi útil?</h3>
                <div class="rate-btns" role="group" aria-labelledby="rate-h">
                    <button class="btn btn-ghost btn-s" type="button" data-rate="up" aria-pressed="${rating === 'up'}">Sim, foi útil</button>
                    <button class="btn btn-ghost btn-s" type="button" data-rate="down" aria-pressed="${rating === 'down'}">Não muito</button>
                </div>
                ${rating === 'down' ? `<div class="field rate-comment">
                    <label for="rate-text">O que falhou? <span class="meta">(opcional)</span></label>
                    <textarea id="rate-text" rows="3" maxlength="500" aria-describedby="rate-count">${esc(ratingComment)}</textarea>
                    <span class="hint" id="rate-count">${ratingComment.length} de 500 caracteres. Por exemplo: faltam exemplos, tem um erro, é demasiado longo.</span>
                    <button class="btn btn-primary btn-s" type="button" id="rate-send">Enviar</button>
                </div>` : ''}
                <p class="status ok" id="rate-status" aria-live="polite">${ratingSent ? 'Obrigado pela avaliação.' : ''}</p>
            </section>`;
        }

        function bindRating() {
            const box = $('.rate', readBody);
            if (!box) return;
            $$('[data-rate]', box).forEach((b) => b.addEventListener('click', () => {
                rating = b.dataset.rate;
                // "Sim" fica registado logo; "Não muito" espera pelo comentário (ou por Enviar vazio).
                ratingSent = rating === 'up';
                const fresh = document.createElement('div');
                fresh.innerHTML = ratingHtml();
                box.replaceWith(fresh.firstElementChild);
                bindRating();
                if (rating === 'down') $('#rate-text', readBody)?.focus();
                else $('[data-rate="up"]', readBody)?.focus();
            }));
            const text = $('#rate-text', box);
            text?.addEventListener('input', () => {
                ratingComment = text.value;
                $('#rate-count', box).textContent = `${text.value.length} de 500 caracteres. Por exemplo: faltam exemplos, tem um erro, é demasiado longo.`;
            });
            $('#rate-send', box)?.addEventListener('click', () => {
                ratingSent = true;
                $('#rate-status', box).textContent = 'Obrigado pela avaliação.';
            });
        }

        // RF15: o resumo pode ser visto por etapas (um bloco de cada vez).
        let stepMode = false;
        let step = 0;
        const setSteps = (on) => { stepMode = on; step = 0; const b = $('#r-steps'); if (b) b.setAttribute('aria-pressed', String(on)); };

        // Divide o resumo já formatado em blocos: cada título começa um bloco novo.
        // Sem títulos, cada parágrafo ou lista é um bloco.
        function summaryBlocks(html) {
            const box = document.createElement('div');
            box.innerHTML = html;
            const kids = [...box.children];
            const blocks = [];
            for (const el of kids) {
                if (/^H[1-6]$/.test(el.tagName) || !blocks.length) blocks.push([]);
                blocks[blocks.length - 1].push(el.outerHTML);
            }
            if (blocks.length > 1) return blocks.map((b) => b.join(''));
            return kids.map((el) => el.outerHTML);
        }

        function showText() {
            Speaker.stop();
            if (!logged) {
                readBody.innerHTML = `<div class="login-hint">${Icons.lock}<strong>Entra para ler o texto ajustado</strong>
                    <span>Com sessão iniciada, o texto do apontamento aparece aqui com a letra, o espaço e as cores que escolheres, e podes ouvi-lo em voz alta. O original, à esquerda, não precisa de conta.</span>
                    <a class="btn btn-primary btn-s" href="#entrar">Entrar</a></div>`;
                return;
            }
            $('#r-steps').hidden = !(showing === 'summary' && summaryText);
            if (showing === 'summary' && summaryText) {
                const html = markdown(summaryText);
                const blocks = stepMode ? summaryBlocks(html) : [html];
                step = Math.min(step, blocks.length - 1);
                const nav = stepMode ? `<nav class="steps-nav" aria-label="Etapas do resumo">
                        <button class="btn btn-ghost btn-s" type="button" data-step="-1" ${step === 0 ? 'disabled' : ''}>Anterior</button>
                        <span class="steps-count" aria-live="polite">Etapa ${step + 1} de ${blocks.length}</span>
                        <button class="btn btn-primary btn-s" type="button" data-step="1" ${step === blocks.length - 1 ? 'disabled' : ''}>Seguinte</button>
                        <span class="steps-bar" aria-hidden="true"><span style="width:${((step + 1) / blocks.length) * 100}%"></span></span>
                    </nav>` : '';
                readBody.innerHTML = `<div style="text-align:center"><span class="ai-badge">${Icons.sparkle}Resumo gerado por IA</span></div>
                    <p class="ai-note">Pode ter erros ou deixar de fora partes importantes. Confirma o essencial no original.</p>
                    ${nav}<div class="reading md${stepMode ? ' step-block' : ''}" id="reading-text">${blocks[step]}</div>
                    ${step === blocks.length - 1 ? ratingHtml() : ''}`;
                bindRating();
                $$('[data-step]', readBody).forEach((b) => b.addEventListener('click', () => {
                    step += Number(b.dataset.step);
                    showText();
                    setSpeak('idle');
                    // Mantém o foco no mesmo botão (ou no outro, se este ficou desativado).
                    const same = $(`[data-step="${b.dataset.step}"]`, readBody);
                    (same && !same.disabled ? same : $('[data-step]:not([disabled])', readBody))?.focus();
                }));
                // Para a voz, usa o texto do resumo sem marcas de Markdown, com cada palavra destacável.
                Speaker.wrapDom($('#reading-text'));
            } else {
                readBody.innerHTML = '<div class="reading" id="reading-text"></div>';
                Speaker.wrap($('#reading-text'), originalText);
                if (!originalText) {
                    $('#reading-text').textContent = 'Este apontamento não tem texto que se consiga extrair.';
                }
            }
            LineFocus.attach(readBody);
        }

        if (logged) {
            readBody.innerHTML = '<p class="status"><span class="spinner"></span>A preparar o texto… (em imagens e páginas digitalizadas pode demorar um pouco)</p>';
            Api.readNote(note.id).then((data) => { originalText = (data.content || '').trim(); showText(); })
                .catch((err) => { readBody.innerHTML = `<p class="status err">${esc(err.message)}</p>`; });
        } else {
            showText();
        }

        $$('[data-show]').forEach((b) => b.addEventListener('click', () => {
            Speaker.stop();
            showing = b.dataset.show;
            $$('[data-show]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            showText();
            setSpeak('idle');
            syncAudio();
        }));

        // O áudio segue a seleção "Texto"/"Resumo": o botão de ouvir e o áudio do
        // Estúdio leem sempre o que está escolhido. "Resumo" só fica disponível
        // no áudio quando já existe um resumo (tal como o separador).
        function syncAudio() {
            const at = $('#a-type');
            if (!at) return;
            const hasSummary = !$('[data-show="summary"]').hidden;
            at.querySelector('option[value="adapted"]').disabled = !hasSummary;
            at.value = showing === 'summary' && hasSummary ? 'adapted' : 'original';
        }

        $('#r-steps')?.addEventListener('click', () => { setSteps(!stepMode); showText(); setSpeak('idle'); });

        // Voz do browser.
        const playBtn = $('#r-play');
        const stopBtn = $('#r-stop');
        let speaking = 'idle'; // idle | playing | paused
        const setSpeak = (s) => {
            speaking = s;
            playBtn.innerHTML = s === 'playing' ? Icons.pause : Icons.play;
            playBtn.setAttribute('aria-label', s === 'playing' ? 'Pausar' : (showing === 'summary' ? 'Ouvir o resumo' : 'Ouvir o texto'));
            stopBtn.hidden = s === 'idle';
        };
        Speaker.onEnd = () => setSpeak('idle');
        if (!Speaker.supported) playBtn.hidden = true;
        playBtn.addEventListener('click', () => {
            if (!logged) { toast('Entra na tua conta para ouvir o texto.'); return; }
            if (speaking === 'playing') { Speaker.pause(); setSpeak('paused'); }
            else if (speaking === 'paused') { Speaker.resume(); setSpeak('playing'); }
            else if (Speaker.play(Number($('#r-rate').value))) setSpeak('playing');
            else toast('Ainda não há texto disponível para ler.');
        });
        stopBtn.addEventListener('click', () => { Speaker.stop(); setSpeak('idle'); });
        $('#r-rate').addEventListener('change', (e) => {
            Prefs.set({ voz: Number(e.target.value) });
            if (speaking !== 'idle') {
                setSpeak(Speaker.play(Number(e.target.value)) ? 'playing' : 'idle');
            }
        });
        $('#r-prefs').addEventListener('click', () => Prefs.open());
        // Mudar no Estúdio também muda o que aparece na leitura.
        $('#a-type')?.addEventListener('change', (e) => {
            $(`[data-show="${e.target.value === 'adapted' ? 'summary' : 'text'}"]`)?.click();
        });
        syncAudio();

        // ---- Ações do cabeçalho ----
        $('#n-like').addEventListener('click', async (e) => {
            if (!logged) { toast('Entra na tua conta para pôr gosto.'); return; }
            const btn = e.currentTarget;
            const was = btn.getAttribute('aria-pressed') === 'true';
            try {
                const res = was ? await Api.unlike(note.id) : await Api.like(note.id);
                btn.setAttribute('aria-pressed', String(res.liked));
                btn.innerHTML = `${res.liked ? Icons.heartFill : Icons.heart}<span id="n-like-count">${res.likes_count}</span><span class="sr-only"> gostos</span>`;
            } catch (err) { toast(err.message); }
        });

        $('#n-download').addEventListener('click', async () => {
            if (!logged) { toast('Entra na tua conta para descarregar.'); return; }
            try {
                const res = await Api.downloadFile(note.id);
                const blob = await res.blob();
                const name = decodeURIComponent((res.headers.get('Content-Disposition') || '').split("''")[1] || `${note.title}`);
                saveBlob(blob, name);
            } catch (err) { toast(err.message); }
        });

        $('#n-report').addEventListener('click', () => {
            if (!logged) { toast('Entra na tua conta para denunciar.'); return; }
            const dlg = dialog(`<h2>Denunciar apontamento</h2>
                <p class="meta">A equipa de moderação vai analisar. O apontamento só é escondido depois dessa análise.</p>
                <fieldset style="border:0;padding:0;margin:0"><legend class="label" style="font-weight:600;margin-bottom:8px">Motivo</legend>
                <div class="radios">${REASONS.map(([v, l], i) => `<label><input type="radio" name="reason" value="${v}" ${i === 0 ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>
                <div class="field"><label for="rep-details">Detalhes (opcional)</label><textarea id="rep-details" maxlength="2000"></textarea></div>
                <p class="status err" id="rep-err" aria-live="polite"></p>
                <div class="dlg-actions"><button class="btn btn-ghost" value="cancel">Cancelar</button><button class="btn btn-primary" type="button" id="rep-send">Enviar denúncia</button></div>`);
            $('#rep-send', dlg).addEventListener('click', async () => {
                try {
                    await Api.report(note.id, $('input[name="reason"]:checked', dlg).value, $('#rep-details', dlg).value.trim());
                    dlg.close();
                    toast('Denúncia enviada. Obrigado.');
                } catch (err) { $('#rep-err', dlg).textContent = err.message; }
            });
        });

        if (!logged) return;

        // ---- Estúdio ----
        const summaryOptions = () => ({
            profile: profileFor($('#s-blocks').checked, $('#s-simple').checked),
            include_glossary: $('#s-glossary').checked,
            length: $('#s-length').value,
            output_language: $('#s-lang').value,
        });
        const syncSummarySave = () => {
            $('#s-save').hidden = !summaryCacheKey || Boolean(summaryArtifactId);
        };
        const summarySource = () => {
            if (summaryArtifactId) return { summary_artifact_id: summaryArtifactId };
            if (summaryCacheKey && summaryOptionsUsed) {
                return { ...summaryOptionsUsed, summary_cache_key: summaryCacheKey };
            }
            throw new Error('Gera ou escolhe um resumo antes de criar o áudio.');
        };
        const adaptSummary = () => {
            const on = [['#s-blocks', 'blocos curtos'], ['#s-simple', 'linguagem simplificada'], ['#s-glossary', 'glossário']]
                .filter(([id]) => $(id).checked).map(([, label]) => label);
            $('#s-adapt-sum').textContent = on.length
                ? `${on.length} de 3 ligadas: ${on.join(', ')}.`
                : 'Nenhuma ligada: vais receber um resumo normal.';
        };
        $$('.adapt-opts input').forEach((i) => i.addEventListener('change', adaptSummary));
        adaptSummary();
        const busy = (el, msg) => { el.className = 'status'; el.innerHTML = `<span class="spinner"></span>${esc(msg)}`; };
        const done = (el, msg, ok = true) => { el.className = `status ${ok ? 'ok' : 'err'}`; el.textContent = msg; };

        $('#s-go').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            busy($('#s-status'), 'A gerar o resumo… pode demorar até um minuto.');
            try {
                const options = summaryOptions();
                const result = await Api.summaryText(note.id, options);
                summaryText = result.text;
                summaryCacheKey = result.cache_key;
                summaryArtifactId = null;
                summaryOptionsUsed = options;
                syncSummarySave();
                rating = null; ratingComment = ''; ratingSent = false;
                setSteps($('#s-blocks').checked);
                const sw = $('[data-show="summary"]');
                sw.hidden = false;
                sw.click();
                $('.pane-tabs [data-pane="read"]')?.click();
                done($('#s-status'), 'Resumo pronto. Guarda-o na Biblioteca se quiseres.');
            } catch (err) { done($('#s-status'), err.message, false); }
            btn.disabled = false;
        });

        $('#s-save').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            if (!summaryCacheKey || !summaryOptionsUsed || summaryArtifactId) return;
            btn.disabled = true;
            busy($('#s-status'), 'A guardar o resumo…');
            try {
                const saved = await Api.saveToLibrary({
                    note_id: note.id,
                    kind: 'summary',
                    variant: 'adapted',
                    ...summaryOptionsUsed,
                    cache_key: summaryCacheKey,
                });
                if (!Number.isInteger(saved?.id)) {
                    throw new Error('O servidor não confirmou o resumo guardado.');
                }
                summaryArtifactId = saved.id;
                syncSummarySave();
                done($('#s-status'), 'Resumo guardado na tua Biblioteca.');
                loadSaved();
            } catch (err) { done($('#s-status'), err.message, false); }
            finally { btn.disabled = false; }
        });

        $('#s-pdf').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            busy($('#s-status'), 'A preparar o PDF…');
            try {
                saveBlob(await Api.summaryPdf(note.id, summaryOptions()), `Resumo - ${note.title}.pdf`);
                done($('#s-status'), 'PDF pronto.');
            } catch (err) { done($('#s-status'), err.message, false); }
            btn.disabled = false;
        });

        $('#a-go').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            const audioStatus = $('#a-status');
            busy(audioStatus, 'A preparar o áudio no servidor… podes voltar a este apontamento mais tarde.');
            const audioType = $('#a-type').value;
            try {
                const source = audioType === 'adapted' ? summarySource() : {};
                const audioOptions = audioType === 'adapted' && summaryOptionsUsed
                    ? summaryOptionsUsed : summaryOptions();
                let job = await Api.startAudioJob(note.id, {
                    audio_type: audioType, ...audioOptions, ...source,
                    audio_language: $('#a-language').value,
                });
                if (!job?.id) throw new Error('O servidor não identificou a tarefa de áudio.');

                const deadline = Date.now() + 12 * 60_000;
                while (job.status === 'pending' || job.status === 'running') {
                    if (!audioViewActive) return;
                    if (Date.now() >= deadline) {
                        throw new Error('O áudio ainda não está pronto. Volta a este apontamento e clica novamente em Gerar áudio para consultar a mesma tarefa.');
                    }
                    await new Promise((resolve) => setTimeout(resolve, 3000));
                    if (!audioViewActive) return;
                    job = await Api.audioJobStatus(job.id);
                }
                if (!audioViewActive) return;
                if (job.status === 'failed') throw new Error(job.message || 'Não foi possível gerar o áudio.');
                if (job.status !== 'ready') throw new Error('O servidor devolveu um estado de áudio desconhecido.');

                const { blob, cacheKey } = await Api.audioJobFile(job.id);
                if (!audioViewActive) return;
                if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
                audioObjectUrl = URL.createObjectURL(blob);
                $('#a-out').innerHTML = `<audio controls src="${audioObjectUrl}" aria-label="Áudio do apontamento"></audio>
                    <button class="btn btn-ghost btn-s" type="button" id="a-save" style="margin-top:8px">Guardar na Biblioteca</button>`;
                done(audioStatus, 'Áudio pronto. Guarda-o na Biblioteca se quiseres.');
                $('#a-save')?.addEventListener('click', async (ev) => {
                    ev.currentTarget.disabled = true;
                    try {
                        await Api.saveToLibrary({
                            note_id: note.id, kind: 'audio', variant: audioType,
                            cache_key: cacheKey, audio_job_id: job.id,
                            ...audioOptions, ...source,
                        });
                        toast('Áudio guardado na Biblioteca.');
                        loadSaved();
                    } catch (err) { toast(err.message); ev.currentTarget.disabled = false; }
                });
            } catch (err) {
                if (audioViewActive) done(audioStatus, err.message, false);
            } finally {
                btn.disabled = false;
            }
        });

        async function loadSaved() {
            const box = $('#saved-list');
            if (!box) return;
            try {
                const items = (await Api.library()).filter((i) => i.note_id === note.id);
                // O separador "Resumo" só aparece quando existe um resumo deste apontamento.
                const latestSummary = items
                    .filter((i) => i.kind === 'summary' && i.result_text)
                    .sort((a, b) => new Date(b.saved_at) - new Date(a.saved_at))[0];
                if (latestSummary && !summaryText) {
                    summaryText = latestSummary.result_text;
                    summaryCacheKey = null;
                    summaryArtifactId = latestSummary.id;
                    summaryOptionsUsed = null;
                    syncSummarySave();
                    $('[data-show="summary"]').hidden = false;
                    syncAudio();
                }
                box.innerHTML = items.length
                    ? items.map((i) => `<div class="saved-item"><span>${i.kind === 'summary' ? 'Resumo' : `Áudio · ${i.variant === 'original' ? 'texto completo' : 'resumo'}`}</span>
                        ${i.kind === 'summary' ? `<button class="btn btn-ghost btn-s" type="button" data-sum="${i.id}">Ler</button>` : `<audio controls preload="none" src="${esc(Api.libraryAudioUrl(i.id))}" style="max-width:180px"></audio>`}</div>`).join('')
                    : '<p class="meta">Ainda não guardaste nada deste apontamento.</p>';
                $$('[data-sum]', box).forEach((b) => b.addEventListener('click', () => {
                    const selected = items.find((i) => String(i.id) === b.dataset.sum);
                    if (!selected?.result_text) return;
                    summaryText = selected.result_text;
                    summaryCacheKey = null;
                    summaryArtifactId = selected.id;
                    summaryOptionsUsed = null;
                    syncSummarySave();
                    const sw = $('[data-show="summary"]');
                    sw.hidden = false;
                    sw.click();
                    $('.pane-tabs [data-pane="read"]')?.click();
                }));
            } catch (err) { box.innerHTML = `<p class="status err">${esc(err.message)}</p>`; }
        }
        loadSaved();

        cleanup = () => {
            audioViewActive = false;
            Speaker.stop();
            LineFocus.detach();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
        };
    }

    // Descarrega um Blob com um nome de ficheiro.
    function saveBlob(blob, name) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    // ---------- Biblioteca ----------
    async function viewLibrary(main) {
        if (!state.user) { main.innerHTML = requireLogin('Biblioteca'); return; }
        const tabs = [['mine', 'Os meus apontamentos'], ['liked', 'Gostos'], ['saved', 'Resumos e áudios']];
        main.innerHTML = `<div class="wrap">
            <div class="page-head"><h1>Biblioteca</h1><p>O que partilhaste, o que gostaste e os resumos e áudios que guardaste.</p></div>
            <div class="tabs" role="tablist" aria-label="Secções da Biblioteca">
                ${tabs.map(([k, l]) => `<button role="tab" type="button" id="tab-${k}" aria-controls="lib-panel" aria-selected="${state.libraryTab === k}" data-tab="${k}">${l}</button>`).join('')}
            </div>
            <div id="lib-panel" role="tabpanel" aria-labelledby="tab-${state.libraryTab}"></div>
        </div>`;
        $$('[data-tab]').forEach((t) => t.addEventListener('click', () => {
            state.libraryTab = t.dataset.tab;
            $$('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
            $('#lib-panel').setAttribute('aria-labelledby', t.id);
            loadTab();
        }));
        $('.tabs').addEventListener('keydown', (e) => {
            if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            const all = $$('[data-tab]');
            const i = all.indexOf(document.activeElement);
            const next = all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length];
            next.focus();
            next.click();
        });

        async function loadTab() {
            const panel = $('#lib-panel');
            panel.innerHTML = skeletons(4);
            try {
                if (state.libraryTab === 'mine') {
                    const notes = await Api.myNotes();
                    panel.innerHTML = notes.length
                        ? cardsHtml(notes, (n) => ({ actions: `<button class="btn btn-danger btn-s" type="button" data-del="${esc(n.id)}" data-title="${esc(n.title)}">${Icons.trash}Apagar</button>` }))
                        : `<div class="empty"><strong>Ainda não partilhaste apontamentos</strong><a class="btn btn-primary" href="#carregar">Carregar o primeiro</a></div>`;
                    $$('[data-del]', panel).forEach((b) => b.addEventListener('click', async () => {
                        if (!(await confirmDialog('Apagar apontamento?', `"${b.dataset.title}" deixa de estar disponível para todos. Não é possível desfazer.`, 'Apagar'))) return;
                        try { await Api.deleteNote(b.dataset.del); toast('Apontamento apagado.'); loadTab(); } catch (err) { toast(err.message); }
                    }));
                } else if (state.libraryTab === 'liked') {
                    const notes = await Api.likedNotes();
                    panel.innerHTML = notes.length
                        ? cardsHtml(notes)
                        : `<div class="empty"><strong>Ainda não puseste gosto em nenhum apontamento</strong><a class="btn btn-primary" href="#explorar">Explorar</a></div>`;
                } else {
                    const items = await Api.library();
                    panel.innerHTML = items.length
                        ? `<div class="lib-list">${items.map((i) => `<article class="lib-item">
                            <header><div><strong>${esc(i.note_title)}</strong><div class="meta">${i.kind === 'summary' ? 'Resumo' : `Áudio · ${i.variant === 'original' ? 'texto completo' : 'resumo'}`} · ${new Date(i.saved_at).toLocaleDateString('pt-PT')}</div></div>
                            ${i.original_available === false
                                ? '<span class="meta">Original removido</span>'
                                : `<a class="btn btn-ghost btn-s" href="#nota-${encodeURIComponent(i.note_id)}">Abrir apontamento</a>`}</header>
                            ${i.kind === 'summary'
                                ? `<details><summary>Ler resumo</summary><span class="ai-badge" style="margin-top:10px">${Icons.sparkle}Gerado por IA</span><div class="reading md" style="margin:0">${markdown(i.result_text || '')}</div></details>`
                                : `<audio controls preload="none" src="${esc(Api.libraryAudioUrl(i.id))}"></audio>`}
                        </article>`).join('')}</div>`
                        : `<div class="empty"><strong>Ainda não guardaste resumos nem áudios</strong><span>Abre um apontamento e usa o Estúdio.</span><a class="btn btn-primary" href="#explorar">Explorar</a></div>`;
                }
            } catch (err) { panel.innerHTML = `<p class="status err">${esc(err.message)}</p>`; }
        }
        loadTab();
    }

    // ---------- Carregar ----------
    async function viewUpload(main) {
        if (!state.user) { main.innerHTML = requireLogin('Carregar apontamento'); return; }
        const maxMb = Math.round((state.config?.max_upload_size_bytes || 10485760) / 1048576);
        main.innerHTML = `<div class="wrap narrow">
            <div class="page-head"><h1>Carregar apontamento</h1><p>Partilha os teus apontamentos com os colegas. Ficam visíveis para todos na disciplina que escolheres.</p></div>
            <form class="form-card form-wide" id="up-form" novalidate>
                <div class="field"><label for="up-title">Título</label><input type="text" id="up-title" required maxlength="200" autocomplete="off"><span class="hint">Ex.: "Resumo do capítulo 3 — Normalização"</span></div>
                <label class="drop" id="up-drop" for="up-file">${Icons.upload}
                    <strong id="up-file-name">Escolhe um ficheiro ou arrasta-o para aqui</strong>
                    <span class="hint">PDF ou PNG, até ${maxMb} MB</span>
                    <input type="file" id="up-file" accept=".pdf,.png,application/pdf,image/png" required>
                </label>
                <div class="form-grid" id="up-cascade">
                    <div class="field"><label for="up-school">Escola</label><select id="up-school" data-f="school" required></select></div>
                    <div class="field"><label for="up-course">Curso</label><select id="up-course" data-f="course" required></select></div>
                    <div class="field"><label for="up-year">Ano</label><select id="up-year" data-f="year" required></select></div>
                    <div class="field"><label for="up-subject">Disciplina</label><select id="up-subject" data-f="subject" required></select></div>
                </div>
                <div id="up-msg" aria-live="polite"></div>
                <div><button class="btn btn-primary" type="submit" id="up-send">${Icons.upload}Publicar apontamento</button></div>
            </form>
        </div>`;
        let values = { school: '', course: '', year: '', subject: '' };
        const box = $('#up-cascade');
        fillCascade(box, values, { required: true });
        box.addEventListener('change', (e) => {
            const f = e.target.dataset.f;
            values = cascadeChange(readCascade(box), f, e.target.value);
            fillCascade(box, values, { required: true });
            $(`[data-f="${f}"]`, box).focus();
        });

        const fileInput = $('#up-file');
        const drop = $('#up-drop');
        const showName = () => { $('#up-file-name').textContent = fileInput.files[0]?.name || 'Escolhe um ficheiro ou arrasta-o para aqui'; };
        fileInput.addEventListener('change', showName);
        ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
        ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
        drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) { fileInput.files = e.dataTransfer.files; showName(); } });

        $('#up-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const msg = $('#up-msg');
            const title = $('#up-title').value.trim();
            const file = fileInput.files[0];
            values = readCascade(box);
            const problems = [];
            if (!title) problems.push('Escreve um título.');
            if (!file) problems.push('Escolhe um ficheiro.');
            else if (!/\.(pdf|png)$/i.test(file.name)) problems.push('O ficheiro tem de ser PDF ou PNG.');
            else if (file.size > (state.config?.max_upload_size_bytes || 10485760)) problems.push(`O ficheiro tem mais de ${maxMb} MB.`);
            if (!values.school || !values.course || !values.year || !values.subject) problems.push('Escolhe a escola, o curso, o ano e a disciplina.');
            if (problems.length) { msg.innerHTML = `<div class="alert err" role="alert">${problems.map(esc).join('<br>')}</div>`; return; }

            const fd = new FormData();
            fd.append('title', title);
            fd.append('school', values.school);
            fd.append('course', values.course);
            fd.append('year', values.year);
            fd.append('subject', values.subject);
            fd.append('file', file);
            const send = $('#up-send');
            send.disabled = true;
            msg.innerHTML = '<p class="status"><span class="spinner"></span>A enviar…</p>';
            try {
                await Api.upload(fd);
                msg.innerHTML = '<div class="alert ok" role="status">Apontamento publicado. <a href="#biblioteca">Ver os meus apontamentos</a></div>';
                e.target.reset();
                showName();
                values = { school: '', course: '', year: '', subject: '' };
                fillCascade(box, values, { required: true });
            } catch (err) {
                msg.innerHTML = `<div class="alert err" role="alert">${esc(err.message)}</div>`;
            }
            send.disabled = false;
        });
    }

    // ---------- Entrar / Registar ----------
    function authView(main, mode) {
        const isLogin = mode === 'login';
        main.innerHTML = `<div class="wrap auth-layout">
            <div class="side">
                <h1>${isLogin ? 'Bem-vindo<br>de volta' : 'Cria a tua<br>conta'}</h1>
                <p>${isLogin ? 'Explorar e ver os originais não precisa de conta. Com conta, podes também:' : 'É gratuita e só pedimos o necessário: um nome, o email e uma palavra-passe. Com conta, podes:'}</p>
                ${benefitsHtml()}
            </div>
            <form class="form-card" id="auth-form" novalidate>
                ${isLogin ? '' : '<div class="field"><label for="a-name">Nome</label><input type="text" id="a-name" autocomplete="name" required maxlength="80"></div>'}
                <div class="field"><label for="a-email">Email</label><input type="email" id="a-email" autocomplete="email" required></div>
                <div class="field"><label for="a-pass">Palavra-passe</label><input type="password" id="a-pass" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required minlength="${isLogin ? 1 : 8}">
                    ${isLogin ? '' : '<span class="hint">Pelo menos 8 caracteres.</span>'}</div>
                <label class="switch" style="justify-content:flex-start;min-height:32px"><input type="checkbox" id="a-show"><span>Mostrar palavra-passe</span></label>
                <div id="a-msg" aria-live="polite"></div>
                <button class="btn btn-primary" type="submit" id="a-send">${isLogin ? 'Entrar' : 'Criar conta'}</button>
                <p class="meta">${isLogin ? 'Ainda não tens conta? <a href="#registar">Cria uma</a>.' : 'Já tens conta? <a href="#entrar">Entra</a>.'}</p>
            </form>
        </div>`;
        $('#a-show').addEventListener('change', (e) => { $('#a-pass').type = e.target.checked ? 'text' : 'password'; });
        $('#auth-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const msg = $('#a-msg');
            const email = $('#a-email').value.trim();
            const pass = $('#a-pass').value;
            const name = $('#a-name')?.value.trim();
            if (!email || !pass || (!isLogin && !name)) { msg.innerHTML = '<div class="alert err" role="alert">Preenche todos os campos.</div>'; return; }
            if (!isLogin && pass.length < 8) { msg.innerHTML = '<div class="alert err" role="alert">A palavra-passe precisa de pelo menos 8 caracteres.</div>'; return; }
            $('#a-send').disabled = true;
            try {
                const registered = isLogin ? null : await Api.register(name, email, pass);
                await Api.login(email, pass);
                Api.rememberUser(registered?.username || 'Conta', registered?.email || email);
                state.user = await Api.me();
                toast(isLogin ? 'Sessão iniciada.' : 'Conta criada. Bem-vindo!');
                location.hash = sessionStorage.getItem('executiva.after') || '#inicio';
                sessionStorage.removeItem('executiva.after');
            } catch (err) {
                msg.innerHTML = `<div class="alert err" role="alert">${esc(err.message)}</div>`;
                $('#a-send').disabled = false;
            }
        });
    }

    // ---------- Conta ----------
    function viewAccount(main) {
        if (!state.user) { main.innerHTML = requireLogin('A minha conta'); return; }
        const u = state.user;
        main.innerHTML = `<div class="wrap">
            <div class="page-head" style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
                ${u.avatar_data ? `<img class="avatar" style="width:72px;height:72px" src="${esc(u.avatar_data)}" alt="">` : `<span class="avatar" style="width:72px;height:72px;font-size:1.75rem" aria-hidden="true">${esc(u.username.slice(0, 1).toUpperCase())}</span>`}
                <div><h1>${esc(u.username)}</h1><p style="margin-top:4px">${esc(u.email)}</p></div>
            </div>
            <div class="form-grid" style="align-items:start">
                <form class="form-card" id="p-form" novalidate>
                    <h2 style="font-size:1.375rem">Perfil</h2>
                    <div class="field"><label for="p-name">Nome</label><input type="text" id="p-name" value="${esc(u.username)}" maxlength="80"></div>
                    <div class="field"><label for="p-avatar">Fotografia (PNG, JPEG ou WebP, até 1,5 MB)</label><input type="file" id="p-avatar" accept="image/png,image/jpeg,image/webp"></div>
                    <div id="p-msg" aria-live="polite"></div>
                    <button class="btn btn-primary" type="submit">Guardar perfil</button>
                </form>
                <form class="form-card" id="pw-form" novalidate>
                    <h2 style="font-size:1.375rem">Palavra-passe</h2>
                    <div class="field"><label for="pw-cur">Palavra-passe atual</label><input type="password" id="pw-cur" autocomplete="current-password"></div>
                    <div class="field"><label for="pw-new">Nova palavra-passe</label><input type="password" id="pw-new" autocomplete="new-password" minlength="8"><span class="hint">Pelo menos 8 caracteres.</span></div>
                    <div id="pw-msg" aria-live="polite"></div>
                    <button class="btn btn-primary" type="submit">Mudar palavra-passe</button>
                </form>
            </div>
            <div class="section" style="display:flex;gap:12px;flex-wrap:wrap">
                <button class="btn btn-ghost" type="button" id="p-prefs">${Icons.reading}Opções de leitura</button>
                <button class="btn btn-danger" type="button" id="p-logout">Terminar sessão</button>
            </div>
        </div>`;

        const sendProfile = async (fd, msgEl, okText) => {
            try {
                state.user = await Api.updateProfile(fd);
                renderHeader('conta');
                msgEl.innerHTML = `<div class="alert ok" role="status">${esc(okText)}</div>`;
                return true;
            } catch (err) {
                msgEl.innerHTML = `<div class="alert err" role="alert">${esc(err.message)}</div>`;
                return false;
            }
        };
        $('#p-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData();
            const name = $('#p-name').value.trim();
            if (name && name !== u.username) fd.append('username', name);
            const file = $('#p-avatar').files[0];
            if (file) fd.append('avatar', file);
            if (![...fd.keys()].length) { $('#p-msg').innerHTML = '<div class="alert err" role="alert">Não há alterações para guardar.</div>'; return; }
            if (await sendProfile(fd, $('#p-msg'), 'Perfil guardado.')) viewAccount(main);
        });
        $('#pw-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const cur = $('#pw-cur').value;
            const next = $('#pw-new').value;
            if (!cur || next.length < 8) { $('#pw-msg').innerHTML = '<div class="alert err" role="alert">Escreve a palavra-passe atual e uma nova com pelo menos 8 caracteres.</div>'; return; }
            const fd = new FormData();
            fd.append('current_password', cur);
            fd.append('new_password', next);
            if (await sendProfile(fd, $('#pw-msg'), 'Palavra-passe alterada.')) e.target.reset();
        });
        $('#p-prefs').addEventListener('click', () => Prefs.open());
        $('#p-logout').addEventListener('click', async () => {
            try { await Api.logout(); } catch (err) { toast(err.message); return; }
            state.user = null;
            toast('Sessão terminada.');
            location.hash = '#inicio';
        });
    }

    // ---------- Contactos e acessibilidade ----------
    function viewContacts(main) {
        const email = state.config?.contact_email;
        main.innerHTML = `<div class="wrap">
            <div class="page-head"><h1>Contactos e acessibilidade</h1><p>Encontraste um erro, um apontamento problemático ou algo difícil de usar? Diz-nos.</p></div>
            <div class="about" style="padding-bottom:48px">
                <div class="form-card" style="max-width:none">
                    <h2 style="font-size:1.5rem">Escreve-nos</h2>
                    ${email
                        ? `<p>Email: <a href="mailto:${esc(email)}">${esc(email)}</a></p>`
                        : ''}
                    <p class="meta">Para um apontamento em concreto, usa o botão "Denunciar" na página do apontamento.</p>
                </div>
                <div>
                    <h2 style="font-size:1.5rem">Declaração de acessibilidade</h2>
                    <p style="margin-top:12px">A exe.cuTIva tem como meta o nível AA das Diretrizes de Acessibilidade para Conteúdo Web (WCAG 2.2).</p>
                    <ul style="margin-top:12px;padding-left:1.2em;display:grid;gap:6px">
                        <li>Todas as funções se usam com o teclado, e o foco está sempre visível.</li>
                        <li>Podes mudar as cores (claro, sépia, escuro, alto contraste escuro ou claro), o tipo e o tamanho da letra e os espaçamentos, no botão "Leitura".</li>
                        <li>O conteúdo gerado automaticamente está identificado, e o original está sempre disponível.</li>
                        <li>O site respeita a opção do sistema para reduzir animações.</li>
                    </ul>
                    <p style="margin-top:12px" class="meta">Se alguma parte não funcionar bem para ti, conta-nos para a podermos corrigir.</p>
                </div>
            </div>
        </div>`;
    }

    // =========================================================================
    // Encaminhamento por "#nome"
    // =========================================================================
    let cleanup = null;
    const TITLES = { inicio: 'Início', explorar: 'Explorar', biblioteca: 'Biblioteca', carregar: 'Carregar', conta: 'A minha conta', entrar: 'Entrar', registar: 'Criar conta', contactos: 'Contactos' };

    async function route() {
        cleanup?.();
        cleanup = null;
        Prefs.close();
        const hash = decodeURIComponent(location.hash.slice(1)) || 'inicio';
        const main = $('#main');
        let name = hash;
        if (hash.startsWith('nota-')) name = 'nota';
        else if (!TITLES[hash]) name = 'inicio';

        // Guarda para onde voltar depois de entrar.
        if (['biblioteca', 'carregar', 'conta', 'nota'].includes(name)) sessionStorage.setItem('executiva.after', `#${hash}`);
        // Páginas que só existem com sessão iniciada: sem sessão, vai para "Entrar".
        if (!state.user && ['biblioteca', 'carregar', 'conta'].includes(name)) {
            location.replace('#entrar');
            return;
        }
        // Com sessão, "Entrar" e "Criar conta" não fazem sentido.
        if (state.user && ['entrar', 'registar'].includes(name)) {
            location.replace('#conta');
            return;
        }

        renderHeader(name === 'nota' ? 'explorar' : name);
        $('#nav')?.classList.remove('open');
        document.title = `${TITLES[name] || 'Apontamento'} · exe.cuTIva`;

        if (name === 'inicio') await viewHome(main);
        else if (name === 'explorar') await viewExplore(main);
        else if (name === 'nota') await viewNote(main, hash.slice(5));
        else if (name === 'biblioteca') await viewLibrary(main);
        else if (name === 'carregar') await viewUpload(main);
        else if (name === 'conta') viewAccount(main);
        else if (name === 'entrar') authView(main, 'login');
        else if (name === 'registar') authView(main, 'register');
        else if (name === 'contactos') viewContacts(main);

        window.scrollTo(0, 0);
        // Leva o foco para o título do novo ecrã (leitores de ecrã anunciam a mudança).
        const h1 = $('#main h1');
        if (h1 && document.activeElement?.closest('#top') == null) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    }

    // ---------- Arranque ----------
    async function start() {
        renderHeader('inicio');
        renderFooter();
        document.addEventListener('error', (event) => {
            const image = event.target;
            if (!(image instanceof HTMLImageElement) || !image.matches('.card .thumb img')) return;
            const fallback = document.createElement('span');
            fallback.className = 'ph';
            fallback.setAttribute('aria-hidden', 'true');
            fallback.innerHTML = Icons.doc;
            image.replaceWith(fallback);
        }, true);
        window.addEventListener('scroll', () => $('#top').classList.toggle('scrolled', window.scrollY > 4), { passive: true });
        const [config, structure, user] = await Promise.all([
            Api.config(),
            Api.structure().catch(() => ({})),
            Api.me().catch(() => null),
        ]);
        state.config = config;
        state.structure = structure;
        state.user = user;
        window.addEventListener('hashchange', route);
        route();
    }

    start();
}
