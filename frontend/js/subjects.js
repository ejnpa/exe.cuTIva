(() => {
    const grid = document.getElementById('resource-grid');
    const query = document.getElementById('resource-query');
    const count = document.getElementById('resource-count');
    if (!grid || !query || !count) return;

    let notes = [];
    const escape = value => window.escapedHtml(String(value ?? ''));
    const translate = (key, fallback) => {
        const value = window.AppLanguage?.get(key);
        return value && value !== key ? value : fallback;
    };

    function renderNotes() {
        const term = query.value.trim().toLocaleLowerCase();
        const filtered = notes.filter(note => [note.title, note.subject, note.course, note.school]
            .join(' ')
            .toLocaleLowerCase()
            .includes(term));

        count.textContent = filtered.length ? String(filtered.length) : '';

        if (!filtered.length) {
            const message = notes.length
                ? translate('pesquisa-vazia', 'Não encontrámos materiais.')
                : translate('subjects-empty', 'Ainda não existem materiais partilhados.');
            const suggestion = translate('pesquisa-sugestao', 'Tenta outra pesquisa ou partilha o primeiro apontamento.');
            const action = !notes.length
                ? getCurrentUser()
                    ? `<a href="/html/upload.html">${escape(translate('upload-titulo', 'Partilhar apontamento'))}</a>`
                    : `<a href="/html/login.html">${escape(translate('btn-entrar', 'Iniciar sessão'))}</a>`
                : '';

            grid.innerHTML = `<div class="empty-state"><b>${escape(message)}</b><p>${escape(suggestion)}</p>${action}</div>`;
            return;
        }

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
                ? `<button type="button" class="btn-like ${note.liked_by_user ? 'is-liked' : ''}" data-note-id="${noteId}" aria-pressed="${Boolean(note.liked_by_user)}" aria-label="${likeLabel}: ${likes}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg><span class="like-count">${likes}</span></button>`
                : `<a href="/html/login.html" aria-label="${signInLabel}">${signInLabel}</a>`;

            return `<article class="resource-card">
                <div class="resource-file"><span>PDF</span><b>${subject}</b></div>
                <div class="resource-info"><p class="resource-meta">${course}</p><h2>${title}</h2><p>${school}${year}</p>
                    <div class="resource-card__actions">${likeAction}
                        <button class="document-modal-trigger" type="button" data-document-id="${noteId}" data-document-title="${title}">${viewLabel}<span aria-hidden="true"> →</span></button>
                    </div>
                </div>
            </article>`;
        }).join('');
    }

    grid.addEventListener('click', event => {
        const likeButton = event.target instanceof Element
            ? event.target.closest('.btn-like[data-note-id]')
            : null;
        if (likeButton) window.toggleLike?.(likeButton, likeButton.dataset.noteId);
    });
    query.addEventListener('input', renderNotes);
    query.form?.addEventListener('submit', event => { event.preventDefault(); renderNotes(); });
    const clearButton = query.parentElement?.querySelector('button[title]');
    clearButton?.addEventListener('click', () => {
        query.value = '';
        query.focus();
        renderNotes();
    });
    query.value = new URLSearchParams(window.location.search).get('q') || '';

    grid.setAttribute('aria-busy', 'true');
    notesService.getPublic()
        .then(data => {
            notes = Array.isArray(data) ? data : [];
            grid.setAttribute('aria-busy', 'false');
            renderNotes();
        })
        .catch(error => {
            console.error('Erro ao carregar os materiais:', error);
            grid.setAttribute('aria-busy', 'false');
            grid.innerHTML = `<p class="loading-state error-state">${escape(translate('subjects-loading-error', 'Não foi possível carregar os materiais.'))}</p>`;
        });
})();
