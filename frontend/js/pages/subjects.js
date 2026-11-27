(() => {
    const grid = document.getElementById('resource-grid');
    const query = document.getElementById('resource-query');
    const count = document.getElementById('resource-count');
    const statusSection = document.getElementById('resource-status-section');
    if (!grid || !query || !count || !statusSection) return;

    const stateViews = {
        loading: document.getElementById('state-loading-view'),
        results: document.getElementById('state-results-view'),
        noResults: document.getElementById('state-no-results-view'),
        error: document.getElementById('state-error-view'),
        empty: document.getElementById('state-empty-view'),
    };
    let notes = [];
    const escape = value => window.escapedHtml(String(value ?? ''));
    const translate = (key, fallback) => {
        const value = window.AppLanguage?.get(key);
        return value && value !== key ? value : fallback;
    };

    function showState(name) {
        for (const [stateName, view] of Object.entries(stateViews)) {
            if (view) view.classList.toggle('hidden', stateName !== name);
        }
    }

    function renderNotes() {
        const term = query.value.trim().toLocaleLowerCase();
        const filtered = notes.filter(note => [note.title, note.subject, note.course, note.school]
            .join(' ')
            .toLocaleLowerCase()
            .includes(term));

        count.textContent = window.AppLanguage?.currentLang === 'en'
            ? `${filtered.length} materials found`
            : `A mostrar ${filtered.length} ${filtered.length === 1 ? 'material encontrado' : 'materiais encontrados'}`;

        if (!notes.length) {
            showState('empty');
            return;
        }
        if (!filtered.length) {
            showState('noResults');
            return;
        }

        showState('results');
        const viewLabel = escape(translate('btn-ver-ficheiro', 'Ver material'));
        const likeLabel = escape(translate('subjects-like', 'Gostos'));
        const signInLabel = escape(translate('subjects-like-login', 'Inicia sessão para gostar'));

        grid.innerHTML = filtered.map(note => {
            const noteId = escape(note.id);
            const title = escape(note.title);
            const subject = escape(note.subject || 'Apontamento');
            const course = escape(note.course || 'Material de estudo');
            const school = escape(note.school || 'Escola');
            const year = note.year ? ` — ${escape(note.year)}º ano` : '';
            const likes = Number(note.likes) || 0;
            const likeAction = getCurrentUser()
                ? `<button type="button" class="btn-like ${note.liked_by_user ? 'is-liked' : ''}" data-note-id="${noteId}" aria-pressed="${Boolean(note.liked_by_user)}" aria-label="${likeLabel}: ${likes}"><span class="material-symbols-outlined like-icon" aria-hidden="true">${note.liked_by_user ? 'thumb_up' : 'thumb_up_off_alt'}</span><span class="like-count">${likes}</span></button>`
                : `<a href="/html/login.html" aria-label="${signInLabel}">${signInLabel}</a>`;

            return `<article class="resource-card">
                <div class="resource-file"><span>PDF</span><b>${subject}</b></div>
                <div class="resource-info"><p class="resource-meta">${course}</p><h2>${title}</h2><p>${school}${year}</p>
                    <div class="resource-card__actions">${likeAction}
                        <button class="document-modal-trigger" type="button" data-document-id="${noteId}" data-document-title="${title}" data-document-subject="${subject}" data-document-course="${course}" data-document-year="${escape(note.year || '')}" data-document-school="${school}">${viewLabel}<span aria-hidden="true"> →</span></button>
                    </div>
                </div>
            </article>`;
        }).join('');
    }

    async function loadNotes() {
        const previousController = loadNotes.controller;
        previousController?.abort();

        const controller = new AbortController();
        loadNotes.controller = controller;
        const loadingTimeout = window.setTimeout(() => controller.abort(), 20000);
        statusSection.setAttribute('aria-busy', 'true');
        grid.setAttribute('aria-busy', 'true');
        count.textContent = translate('subjects-loading', 'A carregar materiais…');
        showState('loading');

        try {
            const data = await notesService.getPublic(controller.signal);
            if (controller.signal.aborted || loadNotes.controller !== controller) return;
            if (!Array.isArray(data)) throw new Error('A API devolveu uma resposta inesperada.');

            notes = data;
            statusSection.setAttribute('aria-busy', 'false');
            grid.setAttribute('aria-busy', 'false');
            renderNotes();
        } catch (error) {
            if (loadNotes.controller !== controller) return;
            console.error('Erro ao carregar os materiais:', error);
            statusSection.setAttribute('aria-busy', 'false');
            grid.setAttribute('aria-busy', 'false');
            count.textContent = '';
            const message = error?.name === 'AbortError'
                ? translate('subjects-loading-timeout', 'A API demorou demasiado tempo a responder. Tenta novamente.')
                : translate('subjects-loading-error', 'Não foi possível carregar os materiais.');
            document.getElementById('state-error-message').textContent = message;
            showState('error');
        } finally {
            window.clearTimeout(loadingTimeout);
        }
    }

    grid.addEventListener('click', event => {
        const likeButton = event.target instanceof Element
            ? event.target.closest('.btn-like[data-note-id]')
            : null;
        if (likeButton) window.toggleLike?.(likeButton, likeButton.dataset.noteId);
    });
    query.addEventListener('input', renderNotes);
    query.form?.addEventListener('submit', event => { event.preventDefault(); renderNotes(); });
    const clearSearch = () => {
        query.value = '';
        query.focus();
        renderNotes();
    };
    document.getElementById('clear-resource-search')?.addEventListener('click', clearSearch);
    query.parentElement?.querySelector('button[title]')?.addEventListener('click', clearSearch);
    document.getElementById('retry-resource-load')?.addEventListener('click', loadNotes);
    query.value = new URLSearchParams(window.location.search).get('q') || '';

    loadNotes();
})();
