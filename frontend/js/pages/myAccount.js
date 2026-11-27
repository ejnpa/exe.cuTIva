const myAccountState = {
    profile: null,
    notes: [],
    noteTemplate: null,
    pendingDeleteId: null,
    activeModal: null,
    previousFocus: null,
    avatarPreviewUrl: null,
    toastTimer: null,
};

document.addEventListener('DOMContentLoaded', () => {
    const notesContainer = document.getElementById('notesListContainer');
    myAccountState.noteTemplate = notesContainer?.querySelector('article[id^="note-item-"]')?.cloneNode(true) || null;
    initializeDrawer();
    initializeTabs();
    if (window.location.hash === '#definicoes-conta') {
        switchAccountTab('profile');
        requestAnimationFrame(() => {
            document.getElementById('definicoes-conta')?.scrollIntoView({ block: 'start' });
        });
    }
    initializeThemeControls();
    initializeReadingControls();
    initializeAccountForms();
    initializeNoteActions();
    initializeModals();
    initializeLogout();
    document.addEventListener('shared:note-uploaded', () => { void loadAccountNotes(); });
    void loadAccount();
});

function initializeDrawer() {
    const trigger = document.getElementById('hamburger-button');
    const triggers = document.querySelectorAll('[data-account-action="drawer-open"]');
    const drawer = document.getElementById('sideDrawer');
    const backdrop = document.getElementById('drawerBackdrop');
    const closeButton = drawer?.querySelector('button[aria-label="Fechar menu"]');
    if (!trigger || !drawer || !backdrop || !closeButton) return;

    function setOpen(open) {
        drawer.classList.toggle('-translate-x-full', !open);
        backdrop.classList.toggle('opacity-0', !open);
        backdrop.classList.toggle('pointer-events-none', !open);
        backdrop.classList.toggle('opacity-100', open);
        drawer.setAttribute('aria-hidden', String(!open));
        backdrop.setAttribute('aria-hidden', String(!open));
        drawer.inert = !open;
        trigger.setAttribute('aria-expanded', String(open));
        document.body.style.overflow = open ? 'hidden' : '';
        if (open) closeButton.focus();
        else trigger.focus();
    }

    drawer.inert = true;
    trigger.setAttribute('aria-controls', 'sideDrawer');
    trigger.setAttribute('aria-expanded', 'false');
    drawer.setAttribute('aria-hidden', 'true');
    triggers.forEach(button => button.addEventListener('click', () => setOpen(true)));
    closeButton.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));
    document.addEventListener('keydown', event => {
        if (!drawer.classList.contains('-translate-x-full') && event.key === 'Escape') setOpen(false);
    });
}

function initializeTabs() {
    document.querySelectorAll('[data-tab]').forEach(button => {
        button.addEventListener('click', () => {
            switchAccountTab(button.dataset.tab);
            closeDrawerIfOpen();
        });
    });
}

function switchAccountTab(selectedKey) {
    const states = [
        ['notes', document.getElementById('tabBtnNotes'), document.getElementById('tabContentNotes')],
        ['profile', document.getElementById('tabBtnProfile'), document.getElementById('tabContentProfile')],
    ];
    for (const [key, button, panel] of states) {
        if (!button || !panel) continue;
        const selected = key === selectedKey;
        button.setAttribute('aria-selected', String(selected));
        button.classList.toggle('font-semibold', selected);
        button.classList.toggle('bg-surface-container-lowest', selected);
        button.classList.toggle('text-on-surface', selected);
        button.classList.toggle('shadow-xs', selected);
        button.classList.toggle('text-on-surface-variant', !selected);
        button.classList.toggle('hover:bg-surface-container', !selected);
        panel.classList.toggle('hidden', !selected);
    }
}

function initializeThemeControls() {
    const themes = {
        light: document.getElementById('themeBtnLight'),
        dark: document.getElementById('themeBtnDark'),
        colorblind: document.getElementById('themeBtnColorblind'),
    };
    if (!Object.values(themes).some(Boolean)) return;
    for (const [theme, button] of Object.entries(themes)) {
        button?.addEventListener('click', () => window.AppTheme?.setTheme(theme));
    }
    document.querySelectorAll('a[data-account-theme]').forEach(link => {
        link.addEventListener('click', event => {
            event.preventDefault();
            window.AppTheme?.setTheme(link.dataset.accountTheme);
        });
    });
    const renderTheme = theme => {
        for (const [name, button] of Object.entries(themes)) {
            button?.classList.toggle('active', name === theme);
            button?.setAttribute('aria-pressed', String(name === theme));
        }
    };
    document.addEventListener('app:theme-change', event => renderTheme(event.detail?.theme));
    renderTheme(window.AppTheme?.getTheme() || 'light');
}

function setAccountTheme(theme) {
    window.AppTheme?.setTheme(theme);
}

function initializeReadingControls() {
    const dyslexicButton = document.getElementById('btnDyslexicToggle');
    const sizeButton = document.getElementById('btnTextSizeToggle');
    const dyslexicBadge = document.getElementById('dyslexicStateBadge');
    const sizeBadge = document.getElementById('textSizeBadge');
    let dyslexic = document.body.dataset.readingFont === 'opendyslexic';
    let largeText = document.body.dataset.readingSize === 'large';

    if (dyslexicButton) dyslexicButton.dataset.readingFont = dyslexic ? 'opendyslexic' : 'default';
    if (sizeButton) sizeButton.dataset.readingSize = largeText ? 'large' : 'normal';
    document.body.classList.toggle('font-dyslexic', dyslexic);
    document.documentElement.classList.toggle('my-account-text-large', largeText);
    if (dyslexicBadge) dyslexicBadge.textContent = dyslexic ? 'Ligado' : 'Desligado';
    if (sizeBadge) sizeBadge.textContent = largeText ? '112%' : '100%';

    dyslexicButton?.addEventListener('click', () => {
        dyslexic = !dyslexic;
        document.body.classList.toggle('font-dyslexic', dyslexic);
        dyslexicButton.dataset.readingFont = dyslexic ? 'opendyslexic' : 'default';
        if (dyslexicBadge) dyslexicBadge.textContent = dyslexic ? 'Ligado' : 'Desligado';
        dyslexicButton.setAttribute('aria-pressed', String(dyslexic));
    });
    sizeButton?.addEventListener('click', () => {
        largeText = !largeText;
        document.documentElement.classList.toggle('my-account-text-large', largeText);
        sizeButton.dataset.readingSize = largeText ? 'large' : 'normal';
        if (sizeBadge) sizeBadge.textContent = largeText ? '112%' : '100%';
        sizeButton.setAttribute('aria-pressed', String(largeText));
    });
}

function initializeAccountForms() {
    const profileForm = document.getElementById('profileDetailsForm');
    const passwordForm = document.getElementById('passwordForm');
    const avatarInput = document.getElementById('avatarUploadInput');

    profileForm?.addEventListener('submit', saveAccountProfile);
    passwordForm?.addEventListener('submit', saveAccountPassword);
    avatarInput?.addEventListener('change', previewAvatarSelection);
}

async function loadAccount() {
    clearDemoProfile();
    setNotesLoading();
    try {
        const profile = await accountService.getProfile();
        myAccountState.profile = profile;
        applyAccountProfile(profile);
    } catch (error) {
        if (handleExpiredSession(error)) return;
        showToast(error.message || 'Não foi possível carregar a conta.', true);
        renderNotesError('Não foi possível carregar os apontamentos.');
        return;
    }
    await loadAccountNotes();
}

function clearDemoProfile() {
    const nameInput = document.getElementById('inputFullName');
    const emailInput = document.getElementById('inputEmail');
    if (nameInput) nameInput.value = '';
    if (emailInput) emailInput.value = '';
    const displayName = document.getElementById('headerDisplayName');
    if (displayName) displayName.textContent = '';
    const avatar = document.getElementById('avatarImage');
    if (avatar) avatar.removeAttribute('src');
    const headerAvatar = document.querySelector('[data-account-action="drawer-open"] img');
    if (headerAvatar) headerAvatar.removeAttribute('src');
    const headerTrigger = document.querySelector('[data-account-action="drawer-open"]:not(#hamburger-button)');
    headerTrigger?.removeAttribute('title');
    const drawerIdentity = document.querySelectorAll('#sideDrawer .min-w-0.flex-1 p');
    if (drawerIdentity[0]) drawerIdentity[0].textContent = '';
    if (drawerIdentity[1]) drawerIdentity[1].textContent = '';
    document.querySelectorAll('#sideDrawer > .bg-surface-container-low img').forEach(image => {
        image.removeAttribute('src');
        image.alt = 'Avatar da conta';
    });
    const emailDisplay = document.getElementById('accountEmailDisplay');
    if (emailDisplay) emailDisplay.textContent = '';
    const statsImpact = document.getElementById('statsImpactCount');
    if (statsImpact) statsImpact.textContent = '0';
}

function applyAccountProfile(profile) {
    const name = profile.username || '';
    const email = profile.email || '';
    const nameInput = document.getElementById('inputFullName');
    const emailInput = document.getElementById('inputEmail');
    const displayName = document.getElementById('headerDisplayName');
    if (nameInput) nameInput.value = name;
    if (emailInput) emailInput.value = email;
    if (displayName) displayName.textContent = name;
    const emailDisplay = document.getElementById('accountEmailDisplay');
    if (emailDisplay) emailDisplay.textContent = email;

    const avatarSource = profile.avatar_data || createFallbackAvatar();
    const avatar = document.getElementById('avatarImage');
    if (avatar) {
        avatar.src = avatarSource;
        avatar.alt = name ? `Fotografia de perfil de ${name}` : 'Fotografia de perfil';
    }
    const drawer = document.getElementById('sideDrawer');
    const userInfo = drawer?.querySelector('.min-w-0.flex-1');
    const identity = userInfo?.querySelectorAll('p');
    if (identity?.[0]) identity[0].textContent = name;
    if (identity?.[1]) identity[1].textContent = email;
    drawer?.querySelectorAll(':scope > .bg-surface-container-low img').forEach(image => {
        image.src = avatarSource;
        image.alt = name ? `Fotografia de perfil de ${name}` : 'Fotografia de perfil';
    });
    const headerAvatar = document.querySelector('[data-account-action="drawer-open"] img');
    if (headerAvatar) {
        headerAvatar.src = avatarSource;
        headerAvatar.alt = name ? `Avatar de ${name}` : 'Avatar da conta';
    }
    const headerTrigger = document.querySelector('[data-account-action="drawer-open"]:not(#hamburger-button)');
    if (headerTrigger) headerTrigger.title = name ? `Abrir menu da conta de ${name}` : 'Abrir menu da conta';

    try {
        localStorage.setItem('user', email);
        if (profile.avatar_data) localStorage.setItem('user_avatar', profile.avatar_data);
        else localStorage.removeItem('user_avatar');
    } catch {
        // O cookie HTTP-only continua a ser a fonte de autenticação.
    }
}

function createFallbackAvatar() {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#e8e4de"/><circle cx="32" cy="24" r="12" fill="#8b918e"/><path d="M10 60c2-14 10-22 22-22s20 8 22 22" fill="#8b918e"/></svg>';
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function previewAvatarSelection(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    const feedback = document.getElementById('avatarValidationFeedback');
    const feedbackText = document.getElementById('avatarStatusText');
    const feedbackIcon = document.getElementById('avatarStatusIcon');
    if (!file || !feedback || !feedbackText || !feedbackIcon) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        input.value = '';
        setAvatarFeedback('Formato inválido. Apenas são aceites ficheiros PNG, JPEG ou WebP.', true);
        return;
    }
    if (file.size > 1_500_000) {
        input.value = '';
        setAvatarFeedback('A imagem não pode exceder 1,5 MB.', true);
        return;
    }

    if (myAccountState.avatarPreviewUrl) URL.revokeObjectURL(myAccountState.avatarPreviewUrl);
    myAccountState.avatarPreviewUrl = URL.createObjectURL(file);
    const avatar = document.getElementById('avatarImage');
    if (avatar) avatar.src = myAccountState.avatarPreviewUrl;
    setAvatarFeedback('Fotografia selecionada. Guarda as alterações para a aplicar à conta.', false);
}

function setAvatarFeedback(message, isError) {
    const feedback = document.getElementById('avatarValidationFeedback');
    const feedbackText = document.getElementById('avatarStatusText');
    const feedbackIcon = document.getElementById('avatarStatusIcon');
    if (!feedback || !feedbackText || !feedbackIcon) return;
    feedback.classList.remove('hidden');
    feedbackText.textContent = message;
    feedbackIcon.textContent = isError ? 'warning' : 'check_circle';
}

async function saveAccountProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const nameInput = document.getElementById('inputFullName');
    const avatarInput = document.getElementById('avatarUploadInput');
    const button = document.getElementById('saveProfileBtn');
    if (!nameInput || !button) return;
    if (!nameInput.value.trim()) {
        nameInput.focus();
        showToast('O nome não pode ficar vazio.', true);
        return;
    }

    const originalContent = button.innerHTML;
    const data = new FormData();
    data.append('username', nameInput.value.trim());
    if (avatarInput?.files?.[0]) data.append('avatar', avatarInput.files[0]);
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'A guardar…';
    try {
        const result = await accountService.updateProfile(data);
        myAccountState.profile = result;
        applyAccountProfile(result);
        if (avatarInput) avatarInput.value = '';
        setAvatarFeedback('', false);
        showToast('Dados de perfil guardados.');
    } catch (error) {
        if (handleExpiredSession(error)) return;
        showToast(error.message || 'Não foi possível guardar as alterações.', true);
    } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.innerHTML = originalContent;
    }
}

async function saveAccountPassword(event) {
    event.preventDefault();
    const current = document.getElementById('currentPassword');
    const next = document.getElementById('newPassword');
    const confirm = document.getElementById('confirmPassword');
    const button = document.getElementById('savePasswordBtn');
    const alert = document.getElementById('passwordErrorAlert');
    const alertText = document.getElementById('passwordErrorText');
    if (!current || !next || !confirm || !button || !alert || !alertText) return;

    alert.classList.add('hidden');
    if (!current.value) return showPasswordError('A palavra-passe atual é obrigatória.', current);
    if (next.value.length < 8) return showPasswordError('A nova palavra-passe deve ter pelo menos 8 caracteres.', next);
    if (next.value !== confirm.value) return showPasswordError('As novas palavras-passe não coincidem.', confirm);

    const originalContent = button.innerHTML;
    const data = new FormData();
    data.append('current_password', current.value);
    data.append('new_password', next.value);
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'A atualizar…';
    try {
        await accountService.updateProfile(data);
        current.value = '';
        next.value = '';
        confirm.value = '';
        showToast('Palavra-passe atualizada.');
    } catch (error) {
        if (handleExpiredSession(error)) return;
        showPasswordError(error.message || 'Não foi possível atualizar a palavra-passe.');
    } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.innerHTML = originalContent;
    }
}

function showPasswordError(message, field) {
    const alert = document.getElementById('passwordErrorAlert');
    const text = document.getElementById('passwordErrorText');
    if (text) text.textContent = message;
    alert?.classList.remove('hidden');
    if (field) field.focus();
}

async function loadAccountNotes() {
    try {
        const notes = await notesService.getAll();
        myAccountState.notes = Array.isArray(notes) ? notes : [];
        renderAccountNotes();
    } catch (error) {
        if (handleExpiredSession(error)) return;
        renderNotesError(error.message || 'Não foi possível carregar os apontamentos.');
    }
}

function setNotesLoading() {
    const container = document.getElementById('notesListContainer');
    if (!container) return;
    container.replaceChildren();
    const status = document.createElement('p');
    status.className = 'text-sm text-on-surface-variant';
    status.setAttribute('role', 'status');
    status.textContent = 'A carregar os teus apontamentos…';
    container.append(status);
}

function renderNotesError(message) {
    const container = document.getElementById('notesListContainer');
    if (!container) return;
    container.replaceChildren();
    const status = document.createElement('p');
    status.className = 'text-sm text-error';
    status.setAttribute('role', 'alert');
    status.textContent = message;
    container.append(status);
    updateAccountNoteCounters(0);
}

function renderAccountNotes() {
    const container = document.getElementById('notesListContainer');
    const emptyState = document.getElementById('notesEmptyState');
    if (!container || !emptyState) return;
    const template = myAccountState.noteTemplate;
    container.replaceChildren();

    if (!myAccountState.notes.length) {
        container.classList.add('hidden');
        emptyState.classList.remove('hidden');
        emptyState.classList.add('flex');
        updateAccountNoteCounters(0);
        return;
    }

    container.classList.remove('hidden');
    emptyState.classList.add('hidden');
    emptyState.classList.remove('flex');
    for (const [index, note] of myAccountState.notes.entries()) {
        const card = template?.cloneNode(true);
        if (!card) continue;
        card.removeAttribute('id');
        card.dataset.noteId = String(note.id);
        card.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));

        const content = [...card.querySelectorAll('div')].find(element => element.classList.contains('space-y-1.5'));
        const title = content?.querySelector('h2');
        if (title) title.textContent = note.title || 'Apontamento';
        const documentLabel = card.querySelector('.font-mono');
        if (documentLabel) documentLabel.textContent = 'Documento';

        const metadata = content?.firstElementChild;
        const badges = metadata ? [...metadata.children] : [];
        const badgeValues = [note.subject, note.year ? `${note.year}º ano` : '', note.course || note.school || ''];
        badges.forEach((badge, badgeIndex) => {
            badge.textContent = badgeValues[badgeIndex] || '';
            badge.classList.toggle('hidden', !badgeValues[badgeIndex]);
        });

        const description = content?.querySelector('p.line-clamp-1');
        description?.remove();
        const metrics = [...(content?.children || [])].find(element => element.classList.contains('pt-1'));
        if (metrics) {
            metrics.replaceChildren();
            const likes = document.createElement('span');
            likes.className = 'flex items-center gap-1 font-semibold text-primary';
            const icon = document.createElement('span');
            icon.className = 'material-symbols-outlined text-[16px]';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = 'thumb_up';
            const count = document.createElement('span');
            count.className = 'account-note-likes-count';
            count.textContent = String(Number(note.likes) || 0);
            likes.append(icon, count, document.createTextNode(' gostos'));
            metrics.append(likes);
        }

        const buttons = [...card.querySelectorAll('button')];
        const previewButton = buttons[0];
        const likeButton = buttons[1];
        const deleteButton = buttons[2];
        if (previewButton) {
            previewButton.dataset.noteAction = 'preview';
            previewButton.dataset.noteId = String(note.id);
            previewButton.dataset.noteTitle = note.title || 'Apontamento';
        }
        if (likeButton) {
            likeButton.dataset.noteAction = 'like';
            likeButton.dataset.noteId = String(note.id);
            likeButton.setAttribute('aria-pressed', String(Boolean(note.liked_by_user)));
            likeButton.setAttribute('aria-label', `Gostar de ${note.title || 'apontamento'}`);
            likeButton.querySelector('.material-symbols-outlined').textContent = note.liked_by_user ? 'thumb_up' : 'thumb_up_off_alt';
            likeButton.classList.toggle('text-primary', Boolean(note.liked_by_user));
        }
        if (deleteButton) {
            deleteButton.dataset.noteAction = 'delete';
            deleteButton.dataset.noteId = String(note.id);
            deleteButton.dataset.noteTitle = note.title || 'Apontamento';
        }
        container.append(card);
    }
    updateAccountNoteCounters(myAccountState.notes.length);
}

function updateAccountNoteCounters(count) {
    for (const id of ['tabCountBadge', 'statsDocCount']) {
        const counter = document.getElementById(id);
        if (counter) counter.textContent = String(count);
    }
    document.dispatchEvent(new CustomEvent('app:notes-count-change', { detail: { count } }));
    const impact = document.getElementById('statsImpactCount');
    if (impact) impact.textContent = String(myAccountState.notes.reduce((total, note) => total + (Number(note.likes) || 0), 0));
}

function initializeNoteActions() {
    const container = document.getElementById('notesListContainer');
    container?.addEventListener('click', event => {
        const button = event.target.closest('button[data-note-action]');
        if (!button) return;
        if (button.dataset.noteAction === 'like') void toggleAccountNoteLike(button);
        if (button.dataset.noteAction === 'delete') openAccountDeleteModal(button.dataset.noteId, button.dataset.noteTitle);
        if (button.dataset.noteAction === 'preview') void openAccountDocumentPreview(button.dataset.noteId, button.dataset.noteTitle, button);
    });
}

async function toggleAccountNoteLike(button) {
    const noteId = button.dataset.noteId;
    const note = myAccountState.notes.find(item => String(item.id) === String(noteId));
    if (!note || button.disabled) return;
    button.disabled = true;
    try {
        const result = await notesService.setLike(noteId, !Boolean(note.liked_by_user));
        note.liked_by_user = Boolean(result.liked);
        note.likes = Number(result.likes_count) || 0;
        button.setAttribute('aria-pressed', String(note.liked_by_user));
        button.setAttribute('aria-label', `${note.liked_by_user ? 'Remover gosto de' : 'Gostar de'} ${note.title || 'apontamento'}`);
        button.classList.toggle('text-primary', note.liked_by_user);
        button.querySelector('.material-symbols-outlined').textContent = note.liked_by_user ? 'thumb_up' : 'thumb_up_off_alt';
        const count = button.closest('article')?.querySelector('.account-note-likes-count');
        if (count) count.textContent = String(note.likes);
    } catch (error) {
        if (handleExpiredSession(error)) return;
        showToast(error.message || 'Não foi possível atualizar o gosto.', true);
    } finally {
        button.disabled = false;
    }
}

function openAccountDeleteModal(noteId, title) {
    const modal = document.getElementById('deleteModal');
    const titleTarget = document.getElementById('deleteModalDocTitle');
    if (!modal || !noteId) return;
    myAccountState.pendingDeleteId = noteId;
    myAccountState.previousFocus = document.activeElement;
    if (titleTarget) titleTarget.textContent = title || 'Apontamento';
    setModalOpen(modal, true);
    modal.querySelector('button[data-action="confirm-delete"]')?.focus();
}

async function confirmAccountDelete() {
    const noteId = myAccountState.pendingDeleteId;
    const button = document.querySelector('#deleteModal button[data-action="confirm-delete"]');
    if (!noteId || !button) return;
    const original = button.innerHTML;
    button.disabled = true;
    button.textContent = 'A apagar…';
    try {
        await notesService.delete(noteId);
        myAccountState.notes = myAccountState.notes.filter(note => String(note.id) !== String(noteId));
        renderAccountNotes();
        closeAccountDeleteModal();
        showToast('Apontamento apagado.');
    } catch (error) {
        if (handleExpiredSession(error)) return;
        showToast(error.message || 'Não foi possível apagar o apontamento.', true);
    } finally {
        button.disabled = false;
        button.innerHTML = original;
    }
}

function closeAccountDeleteModal() {
    const modal = document.getElementById('deleteModal');
    if (modal) setModalOpen(modal, false);
    myAccountState.pendingDeleteId = null;
    restoreModalFocus();
}

async function openAccountDocumentPreview(noteId, title, opener) {
    const modal = document.getElementById('previewModal');
    const titleTarget = document.getElementById('previewDocTitle');
    const content = modal?.querySelector('.flex-1.overflow-y-auto');
    if (!modal || !content || !noteId) return;

    myAccountState.currentPreviewId = noteId;
    myAccountState.previousFocus = opener || document.activeElement;
    if (titleTarget) titleTarget.textContent = title || 'Apontamento';
    content.replaceChildren();
    const status = document.createElement('p');
    status.className = 'text-sm text-on-surface-variant';
    status.setAttribute('role', 'status');
    status.textContent = 'A carregar documento…';
    content.append(status);
    setModalOpen(modal, true);

    try {
        const note = await notesService.getById(noteId);
        const documentUrl = new URL(note.file_url, window.location.origin);
        if (documentUrl.origin !== window.location.origin) throw new Error('O endereço do documento não é válido.');
        const frame = document.createElement('iframe');
        frame.className = 'w-full h-full min-h-[60vh] border-0 bg-white';
        frame.title = `Pré-visualização: ${title || 'apontamento'}`;
        frame.src = documentUrl.href;
        content.replaceChildren(frame);
        modal.dataset.noteId = String(noteId);
        modal.querySelectorAll('[data-action="download-document"]').forEach(button => {
            button.dataset.noteId = String(noteId);
        });
        modal.querySelector('button[aria-label="Fechar pré-visualização"]')?.focus();
    } catch (error) {
        if (handleExpiredSession(error)) return;
        content.replaceChildren();
        const message = document.createElement('p');
        message.className = 'text-sm text-error';
        message.setAttribute('role', 'alert');
        message.textContent = error.message || 'Não foi possível abrir o documento.';
        content.append(message);
    }
}

function closeAccountDocumentPreview() {
    const modal = document.getElementById('previewModal');
    const content = modal?.querySelector('.flex-1.overflow-y-auto');
    if (content) content.replaceChildren();
    if (modal) setModalOpen(modal, false);
    myAccountState.currentPreviewId = null;
    restoreModalFocus();
}

function initializeModals() {
    document.querySelectorAll('#deleteModal [data-action="cancel-delete"], #previewModal [data-action="close-preview"]').forEach(button => {
        button.addEventListener('click', () => {
            if (button.dataset.action === 'cancel-delete') closeAccountDeleteModal();
            else closeAccountDocumentPreview();
        });
    });
    document.querySelector('#deleteModal [data-action="confirm-delete"]')?.addEventListener('click', () => void confirmAccountDelete());
    document.querySelector('#previewModal [data-action="download-document"]')?.addEventListener('click', event => {
        const noteId = event.currentTarget.dataset.noteId || myAccountState.currentPreviewId;
        if (!noteId) return;
        const link = document.createElement('a');
        link.href = `${API_BASE_URL}/notes/${encodeURIComponent(noteId)}/download`;
        link.hidden = true;
        document.body.append(link);
        link.click();
        link.remove();
    });

    for (const id of ['deleteModal', 'previewModal']) {
        const modal = document.getElementById(id);
        modal?.addEventListener('click', event => {
            if (event.target === modal) {
                if (id === 'deleteModal') closeAccountDeleteModal();
                else closeAccountDocumentPreview();
            }
        });
    }
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        const deleteModal = document.getElementById('deleteModal');
        const previewModal = document.getElementById('previewModal');
        if (deleteModal && !deleteModal.classList.contains('hidden')) closeAccountDeleteModal();
        else if (previewModal && !previewModal.classList.contains('hidden')) closeAccountDocumentPreview();
    });
}

function setModalOpen(modal, open) {
    modal.classList.toggle('hidden', !open);
    modal.classList.toggle('flex', open);
    modal.setAttribute('aria-hidden', String(!open));
    if (open) document.body.style.overflow = 'hidden';
    else if ([...document.querySelectorAll('[aria-modal="true"]')].every(item => item.classList.contains('hidden'))) {
        document.body.style.overflow = '';
    }
}

function restoreModalFocus() {
    if (myAccountState.previousFocus instanceof HTMLElement) myAccountState.previousFocus.focus();
    myAccountState.previousFocus = null;
}

function initializeLogout() {
    document.querySelector('[data-action="logout"]')?.addEventListener('click', () => {
        if (typeof logout === 'function') void logout();
    });
}

function closeDrawerIfOpen() {
    const trigger = document.getElementById('hamburger-button');
    const drawer = document.getElementById('sideDrawer');
    const backdrop = document.getElementById('drawerBackdrop');
    if (!trigger || !drawer || !backdrop || drawer.classList.contains('-translate-x-full')) return;
    drawer.classList.add('-translate-x-full');
    drawer.inert = true;
    drawer.setAttribute('aria-hidden', 'true');
    backdrop.classList.add('opacity-0', 'pointer-events-none');
    backdrop.classList.remove('opacity-100');
    backdrop.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    trigger.focus();
}

function showToast(message, isError = false) {
    const toast = document.getElementById('toastNotification');
    const messageElement = document.getElementById('toastMessage');
    const icon = document.getElementById('toastIcon');
    if (!toast || !messageElement || !icon) return;
    messageElement.textContent = message;
    icon.textContent = isError ? 'error' : 'check_circle';
    icon.classList.toggle('text-error', isError);
    icon.classList.toggle('text-secondary', !isError);
    toast.classList.remove('translate-y-24', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');
    window.clearTimeout(myAccountState.toastTimer);
    myAccountState.toastTimer = window.setTimeout(() => {
        toast.classList.add('translate-y-24', 'opacity-0');
        toast.classList.remove('translate-y-0', 'opacity-100');
    }, 3200);
}

function handleExpiredSession(error) {
    if (error?.status !== 401) return false;
    window.location.replace('/html/login.html');
    return true;
}
