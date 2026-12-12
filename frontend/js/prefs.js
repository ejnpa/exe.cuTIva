// =============================================================================
// Preferências de leitura e aspeto.
//
// Ficam guardadas neste navegador (localStorage), porque a API ainda não tem
// um sítio para as guardar na conta. Aplicam-se a todo o site (tema, tamanho
// da interface) e ao texto de leitura (letra, tamanho, espaçamentos,
// alinhamento). O painel abre-se no botão "Leitura" do cabeçalho.
//
// Os nomes mostrados descrevem a função de cada opção e nunca falam de
// condições ou diagnósticos de quem lê.
// =============================================================================

(() => {
    const KEY = 'executiva.prefs.v1';

    const DEFAULTS = {
        tema: 'sistema',      // sistema | claro | sepia | escuro | contraste | contraste-claro
        escala: 1,            // tamanho de toda a interface (1 = 100%)
        fonte: 'padrao',      // padrao | arial | verdana
        tamanho: 18,          // tamanho do texto de leitura, em px
        entrelinha: 1.7,
        letras: 0,            // espaço entre letras, em em
        palavras: 0,          // espaço entre palavras, em em
        alinhamento: 'left',  // left | justify
        foco: false,          // foco de linha
        movimento: false,     // true = reduzir animações
        voz: 1,               // velocidade da leitura em voz alta
    };

    const FONTS = {
        padrao: 'var(--font-ui)',
        arial: 'Arial, "Helvetica Neue", Helvetica, sans-serif',
        verdana: 'Verdana, Geneva, "DejaVu Sans", sans-serif',
    };

    let prefs = load();
    const listeners = new Set();

    function load() {
        try {
            const saved = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY)) || {}) };
            // Se a letra guardada já não existe nas opções, volta à letra padrão.
            if (!(saved.fonte in FONTS)) saved.fonte = 'padrao';
            return saved;
        } catch {
            return { ...DEFAULTS };
        }
    }

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* sem armazenamento: só nesta visita */ }
    }

    // Passa as preferências para atributos e variáveis CSS na raiz do documento.
    function apply() {
        const root = document.documentElement;
        root.dataset.tema = prefs.tema;
        // O tipo de letra vale para todo o site (não só para o texto de leitura).
        root.dataset.fonte = prefs.fonte;
        root.classList.toggle('no-motion', prefs.movimento);
        root.style.setProperty('--ui-scale', prefs.escala);
        root.style.setProperty('--read-font', FONTS[prefs.fonte] || FONTS.padrao);
        root.style.setProperty('--read-size', `${prefs.tamanho / 16}rem`);
        root.style.setProperty('--read-line', prefs.entrelinha);
        root.style.setProperty('--read-letter', `${prefs.letras}em`);
        root.style.setProperty('--read-word', `${prefs.palavras}em`);
        root.style.setProperty('--read-align', prefs.alinhamento);
        listeners.forEach((fn) => fn(prefs));
    }

    function set(changes) {
        prefs = { ...prefs, ...changes };
        save();
        apply();
    }

    // ---------- Painel lateral ----------
    const THEMES = [
        ['sistema', 'Do sistema', 'linear-gradient(135deg,#fff 50%,#121418 50%)'],
        ['claro', 'Claro', '#ffffff'],
        ['sepia', 'Sépia', '#f6efe1'],
        ['escuro', 'Escuro', '#121418'],
        ['contraste', 'Alto contraste escuro', 'linear-gradient(135deg,#000 50%,#ffd400 50%)'],
        ['contraste-claro', 'Alto contraste claro', 'linear-gradient(135deg,#fff 50%,#000 50%)'],
    ];

    function choice(name, value, label, checked, extra = '') {
        return `<label class="choice"><input type="radio" name="${name}" value="${value}" ${checked ? 'checked' : ''}><span>${extra}${label}</span></label>`;
    }

    function range(id, label, min, max, step, value, format) {
        return `<div class="range-row">
            <label for="${id}">${label}</label><output id="${id}-out" for="${id}">${format(value)}</output>
            <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}">
        </div>`;
    }

    const fmt = {
        px: (v) => `${v} px`,
        pct: (v) => `${Math.round(v * 100)}%`,
        x: (v) => `${Number(v).toFixed(1)}×`,
        em: (v) => (Number(v) === 0 ? 'normal' : `+${Number(v).toFixed(2)}`),
    };

    let lastFocus = null;

    function open() {
        close();
        lastFocus = document.activeElement;
        const bg = document.createElement('div');
        bg.className = 'drawer-bg';
        bg.dataset.drawer = '';
        const panel = document.createElement('aside');
        panel.className = 'drawer';
        panel.dataset.drawer = '';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-labelledby', 'drawer-title');
        panel.innerHTML = `
            <div class="drawer-head">
                <h2 id="drawer-title">Leitura e aspeto</h2>
                <button class="icon-btn" type="button" data-close aria-label="Fechar">${Icons.close}</button>
            </div>
            <div class="drawer-body">
                <p class="meta">Escolhe o que te ajuda a ler melhor. Fica guardado neste navegador e vale para todo o site.</p>
                <div class="preview-box"><p class="reading" style="padding:0;white-space:normal">Os apontamentos ficam mais fáceis de ler quando a letra, o espaço e as cores estão ao teu gosto.</p></div>
                <fieldset><legend>Cores</legend><div class="choices">
                    ${THEMES.map(([v, l, c]) => choice('tema', v, l, prefs.tema === v, `<i class="swatch" style="background:${c}" aria-hidden="true"></i>`)).join('')}
                </div></fieldset>
                <fieldset><legend>Tipo de letra</legend><div class="choices">
                    ${choice('fonte', 'padrao', 'Padrão', prefs.fonte === 'padrao')}
                    ${choice('fonte', 'arial', '<span style="font-family:Arial,sans-serif">Arial</span>', prefs.fonte === 'arial')}
                    ${choice('fonte', 'verdana', '<span style="font-family:Verdana,sans-serif">Verdana</span>', prefs.fonte === 'verdana')}
                </div></fieldset>
                <fieldset><legend>Tamanho e espaço</legend>
                    ${range('p-tamanho', 'Tamanho do texto', 14, 32, 1, prefs.tamanho, fmt.px)}
                    ${range('p-entrelinha', 'Espaço entre linhas', 1.3, 2.4, 0.1, prefs.entrelinha, fmt.x)}
                    ${range('p-letras', 'Espaço entre letras', 0, 0.2, 0.02, prefs.letras, fmt.em)}
                    ${range('p-palavras', 'Espaço entre palavras', 0, 0.5, 0.05, prefs.palavras, fmt.em)}
                    ${range('p-escala', 'Tamanho de todo o site', 1, 1.5, 0.125, prefs.escala, fmt.pct)}
                </fieldset>
                <fieldset><legend>Alinhamento</legend><div class="choices">
                    ${choice('alinhamento', 'left', 'À esquerda', prefs.alinhamento === 'left')}
                    ${choice('alinhamento', 'justify', 'Justificado', prefs.alinhamento === 'justify')}
                </div></fieldset>
                <fieldset><legend>Foco</legend>
                    <label class="switch"><span>Foco de linha<br><small class="meta">Escurece o texto à volta da linha que estás a ler.</small></span><input type="checkbox" id="p-foco" ${prefs.foco ? 'checked' : ''}></label>
                    <label class="switch"><span>Reduzir animações</span><input type="checkbox" id="p-movimento" ${prefs.movimento ? 'checked' : ''}></label>
                </fieldset>
                <p class="drawer-reset"><button class="linklike quiet" type="button" data-reset>Repor valores iniciais</button></p>
            </div>`;
        document.body.append(bg, panel);

        panel.addEventListener('change', onChange);
        panel.addEventListener('input', onChange);
        bg.addEventListener('click', close);
        panel.querySelector('[data-close]').addEventListener('click', close);
        panel.querySelector('[data-reset]').addEventListener('click', () => { prefs = { ...DEFAULTS }; save(); apply(); open(); });
        panel.addEventListener('keydown', trapKeys);
        panel.querySelector('[data-close]').focus();
    }

    function onChange(event) {
        const t = event.target;
        if (t.name === 'tema' || t.name === 'fonte' || t.name === 'alinhamento') set({ [t.name]: t.value });
        const map = { 'p-tamanho': ['tamanho', fmt.px], 'p-entrelinha': ['entrelinha', fmt.x], 'p-letras': ['letras', fmt.em], 'p-palavras': ['palavras', fmt.em], 'p-escala': ['escala', fmt.pct] };
        if (map[t.id]) {
            const [key, f] = map[t.id];
            set({ [key]: Number(t.value) });
            const out = document.getElementById(`${t.id}-out`);
            if (out) out.textContent = f(t.value);
        }
        if (t.id === 'p-foco') set({ foco: t.checked });
        if (t.id === 'p-movimento') set({ movimento: t.checked });
    }

    // Mantém o Tab dentro do painel e fecha com Escape.
    function trapKeys(event) {
        if (event.key === 'Escape') { close(); return; }
        if (event.key !== 'Tab') return;
        const items = [...event.currentTarget.querySelectorAll('button, input, select, [tabindex="0"]')].filter((el) => !el.disabled);
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }

    function close() {
        const had = document.querySelector('[data-drawer]');
        document.querySelectorAll('[data-drawer]').forEach((el) => el.remove());
        if (had && lastFocus && document.contains(lastFocus)) lastFocus.focus();
    }

    apply();

    window.Prefs = {
        get: () => ({ ...prefs }),
        set,
        open,
        close,
        onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    };
})();
