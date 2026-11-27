document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('resources-grid');
    if (!grid || typeof notesService === 'undefined') return;

    const page = {
        notes: [],
        artifacts: [],
        cards: [],
        favorites: [],
        favoritesLoaded: false,
        favoritesLoading: false,
        favoritesFailed: false,
        view: 'all',
        filter: 'all',
        course: 'all',
        query: '',
        sort: 'recent',
        loading: true,
        loadFailed: false,
    };

    const search = document.getElementById('search-input');
    const courseSelect = document.getElementById('course-select');
    const sortSelect = document.getElementById('sort-select');
    const resultsCount = document.getElementById('results-count');
    const emptyState = document.getElementById('empty-state');
    const resultsMessage = document.getElementById('library-status');
    const favoritesPanel = document.getElementById('view-favoritos');
    const favoritesGrid = document.getElementById('favorites-grid');
    const favoritesStatus = document.getElementById('favorites-status');
    const favoritesRetry = document.getElementById('favorites-retry');
    const favoritesCount = document.querySelector('[data-favorites-count]');
    const formatPillsRow = document.getElementById('format-pills-row');

    grid.setAttribute('aria-live', 'polite');
    grid.setAttribute('aria-busy', 'true');
    grid.replaceChildren();
    if (resultsMessage) resultsMessage.textContent = libraryText('library-loading', 'A carregar a biblioteca…');

    grid.addEventListener('click', event => {
        const cardElement = event.target.closest('.library-item-card[data-summary-preview="true"]');
        if (!cardElement) return;
        const card = page.cards.find(item => String(item.artifact?.id) === cardElement.dataset.artifactId);
        if (!card) return;
        const note = card.note || page.notes.find(item => String(item.id) === String(card.artifact?.note_id)) || {
            id: card.artifact?.note_id,
            title: card.artifact?.note_title || card.title,
        };
        if (!note.id || !card.artifact?.result_text) return;
        cardElement.dataset.documentTitle = note.title || card.title || '';
        cardElement.dataset.documentSubject = note.subject || '';
        cardElement.dataset.documentCourse = note.course || '';
        cardElement.dataset.documentYear = note.year || '';
        cardElement.dataset.documentSchool = note.school || '';
        document.dispatchEvent(new CustomEvent('document-viewer:open-saved-summary', {
            detail: { note, artifact: card.artifact, trigger: cardElement },
        }));
    });
    grid.addEventListener('keydown', event => {
        const card = event.target.closest('.library-item-card[role="button"]');
        if (!card || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        card.click();
    });

    const handleFavoriteAction = event => {
        const button = event.target instanceof Element
            ? event.target.closest('.btn-like[data-note-id]')
            : null;
        if (button) {
            event.preventDefault();
            event.stopPropagation();
            void toggleFavorite(button);
        }
    };
    grid.addEventListener('click', handleFavoriteAction);
    favoritesGrid?.addEventListener('click', handleFavoriteAction);

    document.querySelectorAll('#main-view-tabs .main-tab[data-view]').forEach(button => {
        button.addEventListener('click', () => {
            const requestedView = button.dataset.view;
            if (!['all', 'favoritos'].includes(requestedView)) return;
            setMainView(requestedView);
        });
    });

    favoritesRetry?.addEventListener('click', () => {
        void loadFavorites(true);
    });

    document.querySelectorAll('.filter-tab').forEach(button => {
        button.addEventListener('click', () => {
            page.filter = button.dataset.filter || 'all';
            document.querySelectorAll('.filter-tab').forEach(tab => {
                const active = tab === button;
                tab.setAttribute('aria-pressed', String(active));
                tab.setAttribute('aria-selected', String(active));
                tab.classList.toggle('is-active', active);
                tab.classList.toggle('bg-primary', active);
                tab.classList.toggle('text-on-primary', active);
                tab.classList.toggle('bg-surface-container-lowest', !active);
                tab.classList.toggle('text-on-surface', !active);
                const badge = tab.querySelector('[data-filter-count]')?.parentElement;
                badge?.classList.toggle('bg-surface-container-lowest', active);
                badge?.classList.toggle('text-primary', active);
                badge?.classList.toggle('bg-surface-container-high', !active);
                badge?.classList.toggle('text-on-surface-variant', !active);
            });
            renderVisibleCards();
        });
    });

    search?.addEventListener('input', () => {
        page.query = search.value.trim().toLocaleLowerCase('pt-PT');
        renderVisibleCards();
    });

    courseSelect?.addEventListener('change', () => {
        page.course = courseSelect.value;
        renderVisibleCards();
    });

    sortSelect?.addEventListener('change', () => {
        page.sort = sortSelect.value;
        renderVisibleCards();
    });

    document.getElementById('reset-filters-btn')?.addEventListener('click', () => {
        if (search) search.value = '';
        if (courseSelect) courseSelect.value = 'all';
        if (sortSelect) sortSelect.value = 'alphabetical';
        page.filter = 'all';
        page.course = 'all';
        page.query = '';
        page.sort = 'alphabetical';
        const allTab = document.querySelector('.filter-tab[data-filter="all"]');
        if (allTab) allTab.click();
        else renderVisibleCards();
        search?.focus();
    });

    initializeViewToggle(grid, favoritesGrid);
    initializeReadingShortcut();
    document.addEventListener('library:artifact-saved', () => { void loadLibrary(); });
    document.addEventListener('shared:note-uploaded', () => { void loadLibrary(); });
    if (favoritesPanel) {
        favoritesPanel.hidden = true;
        favoritesPanel.classList.add('hidden');
    }
    void loadLibrary();

    async function loadLibrary() {
        const [notesResult, artifactsResult] = await Promise.allSettled([
            notesService.getAll(),
            notesService.getLibrary(),
        ]);

        if (notesResult.status === 'fulfilled') page.notes = Array.isArray(notesResult.value) ? notesResult.value : [];
        if (artifactsResult.status === 'fulfilled') page.artifacts = Array.isArray(artifactsResult.value) ? artifactsResult.value : [];

        const failures = [];
        if (notesResult.status === 'rejected') failures.push(libraryText('library-notes-error', 'Não foi possível carregar os apontamentos.'));
        if (artifactsResult.status === 'rejected') failures.push(libraryText('library-artifacts-error', 'Não foi possível carregar os itens guardados.'));
        page.loadFailed = failures.length === 2;
        page.loading = false;

        page.cards = [
            ...page.notes.map(note => ({ type: 'pdf', note, title: note.title || '' })),
            ...page.artifacts.map(artifact => ({
                type: artifact.kind === 'audio' ? 'audio' : 'resumo',
                artifact,
                note: page.notes.find(note => String(note.id) === String(artifact.note_id)),
                title: artifact.note_title || '',
            })),
        ];

        grid.setAttribute('aria-busy', 'false');
        if (resultsMessage) {
            resultsMessage.textContent = failures.length
                ? failures.join(' ')
                : '';
            resultsMessage.hidden = failures.length === 0;
            resultsMessage.dataset.state = failures.length ? 'error' : 'ready';
            resultsMessage.setAttribute('role', failures.length ? 'alert' : 'status');
        }

        populateCourseFilter();
        updateSummaryCounts();
        renderVisibleCards();
    }

    function populateCourseFilter() {
        if (!courseSelect) return;
        const selectedValue = page.course;
        const courses = [...new Set([...page.notes, ...page.favorites].map(note => note.course).filter(value => typeof value === 'string' && value.trim()))]
            .sort((a, b) => a.localeCompare(b, 'pt-PT'));
        courseSelect.replaceChildren(new Option(libraryText('library-all-courses', 'Todas as disciplinas'), 'all'));
        courses.forEach(course => courseSelect.add(new Option(course, course)));
        page.course = courses.includes(selectedValue) ? selectedValue : 'all';
        courseSelect.value = page.course;
    }

    function updateSummaryCounts() {
        const counts = {
            all: page.cards.length,
            pdf: page.cards.filter(card => card.type === 'pdf').length,
            audio: page.cards.filter(card => card.type === 'audio').length,
            video: 0,
            resumo: page.cards.filter(card => card.type === 'resumo').length,
        };

        document.querySelectorAll('.filter-tab[data-filter]').forEach(tab => {
            const count = tab.querySelector('[data-filter-count]');
            if (count) count.textContent = String(counts[tab.dataset.filter] ?? 0);
        });

        setText('stats-total', counts.all);
        setText('stats-notes', counts.pdf);
        setText('stats-audio', counts.audio);
        setText('stats-video', counts.video);
        setText('stats-summary', counts.resumo);
        setText('total-resource-count', counts.all);
        const allCount = document.querySelector('[data-library-count]');
        if (allCount) allCount.textContent = String(counts.all);
    }

    function renderVisibleCards() {
        if (page.loading) return;
        if (page.view === 'favoritos') {
            grid.hidden = true;
            if (emptyState) {
                emptyState.hidden = true;
                emptyState.classList.add('hidden');
            }
            renderFavoriteCards();
            return;
        }
        grid.hidden = false;
        let cards = page.cards.filter(card => {
            const note = card.note || {};
            const artifact = card.artifact || {};
            const searchable = [card.title, note.subject, note.course, note.school, note.year, artifact.result_text]
                .filter(Boolean).join(' ').toLocaleLowerCase('pt-PT');
            const course = note.course || '';
            return (page.filter === 'all' || page.filter === card.type)
                && (page.course === 'all' || course === page.course)
                && (!page.query || searchable.includes(page.query));
        });

        if (page.sort === 'alphabetical') {
            cards = cards.sort((a, b) => a.title.localeCompare(b.title, 'pt-PT'));
        } else {
            cards = cards.sort((a, b) => getSavedTime(b) - getSavedTime(a));
        }

        grid.replaceChildren(...cards.map(renderCard));
        if (resultsCount) resultsCount.textContent = String(cards.length);
        if (page.loadFailed) {
            grid.hidden = true;
            if (emptyState) {
                emptyState.hidden = true;
                emptyState.classList.add('hidden');
            }
            return;
        }
        if (emptyState) {
            emptyState.hidden = cards.length > 0;
            emptyState.classList.toggle('hidden', cards.length > 0);
        }
        grid.hidden = cards.length === 0;
    }

    function setMainView(view) {
        page.view = view;
        document.querySelectorAll('#main-view-tabs .main-tab[data-view]').forEach(tab => {
            const active = tab.dataset.view === view;
            tab.setAttribute('aria-selected', String(active));
            tab.classList.toggle('bg-primary', active);
            tab.classList.toggle('text-on-primary', active);
            tab.classList.toggle('bg-surface-container-lowest', !active);
            tab.classList.toggle('text-on-surface', !active);
        });

        const showingFavorites = view === 'favoritos';
        grid.hidden = showingFavorites;
        if (emptyState) {
            emptyState.hidden = showingFavorites;
            emptyState.classList.toggle('hidden', showingFavorites);
        }
        if (favoritesPanel) {
            favoritesPanel.hidden = !showingFavorites;
            favoritesPanel.classList.toggle('hidden', !showingFavorites);
        }
        if (formatPillsRow) formatPillsRow.hidden = showingFavorites;
        if (sortSelect) sortSelect.disabled = showingFavorites;

        if (showingFavorites) {
            if (!page.favoritesLoaded && !page.favoritesLoading) void loadFavorites();
            else renderFavoriteCards();
        } else {
            renderVisibleCards();
        }
    }

    async function loadFavorites(force = false) {
        if (!favoritesGrid || page.favoritesLoading || (page.favoritesLoaded && !force)) return;
        page.favoritesLoading = true;
        page.favoritesFailed = false;
        favoritesGrid.setAttribute('aria-busy', 'true');
        favoritesGrid.replaceChildren();
        if (favoritesStatus) {
            favoritesStatus.hidden = false;
            favoritesStatus.dataset.state = 'loading';
            favoritesStatus.setAttribute('role', 'status');
            favoritesStatus.textContent = libraryText('library-favorites-loading', 'A carregar os favoritos…');
        }
        if (favoritesRetry) favoritesRetry.hidden = true;

        try {
            page.favorites = await notesService.getLiked();
            page.favoritesLoaded = true;
            page.favoritesFailed = false;
            page.favorites.forEach(note => { note.liked_by_user = true; });
            if (favoritesCount) favoritesCount.textContent = String(page.favorites.length);
            populateCourseFilter();
            page.favoritesLoading = false;
            renderFavoriteCards();
        } catch (error) {
            console.error('Erro ao carregar favoritos:', error);
            page.favoritesFailed = true;
            if (favoritesStatus) {
                favoritesStatus.hidden = false;
                favoritesStatus.dataset.state = 'error';
                favoritesStatus.setAttribute('role', 'alert');
                favoritesStatus.textContent = libraryText('library-favorites-error', 'Não foi possível carregar os favoritos. Inicia sessão novamente ou tenta mais tarde.');
            }
            if (favoritesRetry) favoritesRetry.hidden = false;
            favoritesGrid.replaceChildren();
        } finally {
            page.favoritesLoading = false;
            favoritesGrid.setAttribute('aria-busy', 'false');
        }
    }

    function renderFavoriteCards() {
        if (!favoritesGrid || page.favoritesLoading) return;
        if (page.favoritesFailed) return;

        const filtered = page.favorites.filter(note => {
            const searchable = [note.title, note.subject, note.course, note.school, note.year]
                .filter(Boolean).join(' ').toLocaleLowerCase('pt-PT');
            return (!page.query || searchable.includes(page.query))
                && (page.course === 'all' || note.course === page.course);
        }).sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-PT'));

        favoritesGrid.replaceChildren(...filtered.map(note => renderNoteCard(note)));
        if (resultsCount) resultsCount.textContent = String(filtered.length);
        if (favoritesStatus) {
            favoritesStatus.hidden = filtered.length > 0;
            favoritesStatus.dataset.state = filtered.length ? 'ready' : 'empty';
            favoritesStatus.setAttribute('role', 'status');
            favoritesStatus.textContent = filtered.length
                ? ''
                : page.favorites.length
                    ? libraryText('library-favorites-no-match', 'Nenhum favorito corresponde à pesquisa ou disciplina selecionada.')
                    : libraryText('library-favorites-empty', 'Ainda não tens apontamentos favoritos. Usa o coração num apontamento para o adicionar aqui.');
        }
        favoritesGrid.hidden = filtered.length === 0;
    }

    async function toggleFavorite(button) {
        const noteId = button.dataset.noteId;
        const note = [...page.notes, ...page.favorites].find(item => String(item.id) === String(noteId));
        if (!note || button.disabled) return;

        const nextLiked = button.getAttribute('aria-pressed') !== 'true';
        button.disabled = true;
        try {
            const result = await notesService.setLike(noteId, nextLiked);
            note.liked_by_user = Boolean(result.liked);
            note.likes = Number(result.likes_count) || 0;

            const favoriteIndex = page.favorites.findIndex(item => String(item.id) === String(noteId));
            if (note.liked_by_user && favoriteIndex < 0) page.favorites.push(note);
            if (!note.liked_by_user && favoriteIndex >= 0) page.favorites.splice(favoriteIndex, 1);
            if (page.favoritesLoaded) {
                if (favoritesCount) favoritesCount.textContent = String(page.favorites.length);
            }

            if (page.view === 'favoritos') renderFavoriteCards();
            else renderVisibleCards();
        } catch (error) {
            console.error('Erro ao atualizar favorito:', error);
            window.showAlerts?.(libraryText('library-favorite-error', 'Não foi possível atualizar o favorito.'), 'erro');
            button.disabled = false;
        }
    }

    function renderCard(card) {
        if (card.type === 'pdf') return renderNoteCard(card.note);

        const article = document.createElement('article');
        article.className = 'resource-card library-item-card';
        article.dataset.type = card.type;
        article.dataset.course = card.note?.course || '';
        article.dataset.title = card.title;
        if (card.type === 'resumo') {
            article.dataset.summaryPreview = 'true';
            article.dataset.artifactId = String(card.artifact.id);
            makeCardKeyboardOpenable(article, libraryText('library-open-summary', 'Abrir resumo'));
        }

        const typeLabel = card.type === 'pdf'
            ? libraryText('library-type-pdf', 'Apontamento PDF')
            : card.type === 'audio'
                ? libraryText('library-type-audio', 'Áudio guardado')
                : libraryText('library-type-summary', 'Resumo guardado');
        const type = document.createElement('p');
        type.className = 'library-item-type';
        type.textContent = typeLabel;

        const title = document.createElement('h2');
        title.className = 'library-item-title';
        title.textContent = card.title || libraryText('library-untitled', 'Material sem título');

        const metadata = document.createElement('p');
        metadata.className = 'library-item-meta';
        metadata.textContent = [card.note?.subject, card.note?.course, card.note?.year]
            .filter(Boolean).join(' · ');

        article.append(type, title);
        if (metadata.textContent) article.append(metadata);

        if (card.type === 'audio') {
            const audio = document.createElement('audio');
            audio.className = 'library-item-audio';
            audio.controls = true;
            audio.preload = 'none';
            audio.setAttribute('aria-label', `${libraryText('library-type-audio', 'Áudio')}: ${card.title}`);
            const source = document.createElement('source');
            source.src = notesService.getSavedAudioUrl(card.artifact.id);
            source.type = 'audio/mpeg';
            audio.append(source);
            article.append(audio);
        } else {
            const summary = document.createElement('p');
            summary.className = 'library-item-summary';
            summary.textContent = card.artifact.result_text || libraryText('library-summary-empty', 'Resumo sem texto disponível.');
            if (card.note) {
                const likeStat = document.createElement('span');
                likeStat.className = 'library-item-like-stat';
                likeStat.setAttribute('aria-label', `${libraryText('library-likes-count', 'Gostos')}: ${Number(card.note.likes) || 0}`);
                const likeIcon = document.createElement('span');
                likeIcon.className = 'material-symbols-outlined';
                likeIcon.setAttribute('aria-hidden', 'true');
                likeIcon.textContent = 'thumb_up';
                const likeCount = document.createElement('span');
                likeCount.textContent = String(Number(card.note.likes) || 0);
                likeStat.append(likeIcon, likeCount);
                article.append(likeStat);
            }
            article.append(summary, createOpenHint());
        }
        return article;
    }

    function renderNoteCard(note) {
        const article = document.createElement('article');
        article.className = 'resource-card library-resource-card';

        const file = document.createElement('div');
        file.className = 'resource-file';
        const fileType = document.createElement('span');
        fileType.textContent = 'PDF';
        const subject = document.createElement('b');
        subject.textContent = note.subject || libraryText('library-type-pdf', 'Apontamento PDF');
        file.append(fileType, subject);

        const info = document.createElement('div');
        info.className = 'resource-info';
        const course = document.createElement('p');
        course.className = 'resource-meta';
        course.textContent = note.course || libraryText('library-course-unknown', 'Curso não indicado');
        const title = document.createElement('h2');
        title.textContent = note.title || libraryText('library-untitled', 'Material sem título');
        const metadata = document.createElement('p');
        metadata.textContent = [note.school, note.year ? `${note.year}º ano` : ''].filter(Boolean).join(' · ');

        const actions = document.createElement('div');
        actions.className = 'resource-card__actions';

        const liked = Boolean(note.liked_by_user);
        const favorite = document.createElement('button');
        favorite.type = 'button';
        favorite.className = `btn-like${liked ? ' is-liked' : ''}`;
        favorite.dataset.noteId = String(note.id);
        favorite.setAttribute('aria-pressed', String(liked));
        favorite.setAttribute('aria-label', libraryText(
            liked ? 'library-favorite-remove' : 'library-favorite-add',
            liked ? 'Remover dos favoritos' : 'Adicionar aos favoritos',
        ));
        const heart = document.createElement('span');
        heart.className = 'material-symbols-outlined like-icon';
        heart.setAttribute('aria-hidden', 'true');
        heart.textContent = liked ? 'favorite' : 'favorite_border';
        const likeCount = document.createElement('span');
        likeCount.className = 'like-count';
        likeCount.textContent = String(Number(note.likes) || 0);
        favorite.append(heart, likeCount);

        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'document-modal-trigger';
        open.dataset.documentId = String(note.id);
        open.dataset.documentTitle = note.title || '';
        open.dataset.documentSubject = note.subject || '';
        open.dataset.documentCourse = note.course || '';
        open.dataset.documentYear = note.year || '';
        open.dataset.documentSchool = note.school || '';
        open.textContent = libraryText('library-open-pdf', 'Abrir apontamento');
        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = ' →';
        open.append(arrow);

        actions.append(favorite, open);
        info.append(course, title);
        if (metadata.textContent) info.append(metadata);
        info.append(actions);
        article.append(file, info);
        return article;
    }

    function makeCardKeyboardOpenable(article, actionLabel) {
        article.setAttribute('role', 'button');
        article.setAttribute('tabindex', '0');
        article.setAttribute('aria-label', `${actionLabel}: ${article.dataset.title}`);
    }

    function createOpenHint() {
        const hint = document.createElement('p');
        hint.className = 'library-item-open-hint';
        hint.textContent = libraryText('library-card-open-hint', 'Seleciona para visualizar');
        return hint;
    }

    function getSavedTime(card) {
        const date = card.artifact?.saved_at;
        const parsed = date ? Date.parse(date) : 0;
        return Number.isFinite(parsed) ? parsed : 0;
    }

    function setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = String(value);
    }
});

function initializeViewToggle(grid, favoritesGrid) {
    const gridButton = document.getElementById('view-grid-btn');
    const listButton = document.getElementById('view-list-btn');
    if (!gridButton || !listButton) return;

    function setView(list) {
        grid.classList.toggle('library-list-view', list);
        favoritesGrid?.classList.toggle('library-list-view', list);
        gridButton.setAttribute('aria-pressed', String(!list));
        listButton.setAttribute('aria-pressed', String(list));
        gridButton.classList.toggle('is-active', !list);
        listButton.classList.toggle('is-active', list);
        gridButton.classList.toggle('text-primary-container', !list);
        gridButton.classList.toggle('text-on-surface-variant', list);
        gridButton.classList.toggle('bg-surface-container-lowest', !list);
        gridButton.classList.toggle('shadow-xs', !list);
        listButton.classList.toggle('text-primary-container', list);
        listButton.classList.toggle('text-on-surface-variant', !list);
        listButton.classList.toggle('bg-surface-container-lowest', list);
        listButton.classList.toggle('shadow-xs', list);
    }
    gridButton.addEventListener('click', () => setView(false));
    listButton.addEventListener('click', () => setView(true));
    setView(false);
}

function initializeReadingShortcut() {
    const button = document.getElementById('btn-reading-options');
    if (!button) return;
    button.addEventListener('click', () => {
        const avatarToggle = document.getElementById('header-avatar-toggle');
        const fontSelect = document.getElementById('reading-font-select');
        if (!avatarToggle || !fontSelect) return;
        if (avatarToggle.getAttribute('aria-expanded') !== 'true') avatarToggle.click();
        requestAnimationFrame(() => fontSelect.focus());
    });
}

function libraryText(key, fallback) {
    const translated = window.AppLanguage?.get(key);
    return translated && translated !== key ? translated : fallback;
}
