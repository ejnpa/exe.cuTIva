function escapedHtml(value){
    return String(value ?? '').replace(/[&<>'"]/g, character=>({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
    }[character]));
}
window.escapedHtml = escapedHtml
/**
 * Gera o cabeçalho e drawer partilhados com o visual mais recente do dashboard.
 */
function renderHeader() {
    return renderDashboardChrome();
}

function renderDashboardChrome() {
    return `
<!-- Top Navigation Header -->
<header class="site-header home-header dashboard-inline-001"><div class="container header-container dashboard-inline-002"><div class="header-left dashboard-inline-003"><a aria-label="exe.cuTIva, página inicial" class="home-brand brand-logo dashboard-inline-006" href="dashboard.html"><span aria-hidden="true" class="brand-mark dashboard-inline-007">e.</span><span class="brand-name dashboard-inline-008">exe.cu<span class="brand-highlight dashboard-inline-009">TI</span>va</span></a></div><nav aria-label="Navegação principal" class="home-nav dashboard-inline-010"><a class="header-nav-link dashboard-inline-011" href="subjects.html" data-i18n="menu-explorar">Explorar</a><a class="header-nav-link dashboard-inline-011" href="dashboard.html#como-funciona" data-i18n="menu-como-funciona">Como funciona</a><a class="header-nav-link dashboard-inline-011" href="contacts.html" data-i18n="menu-contactos">Contactos</a></nav><div class="header-right header-actions dashboard-inline-012"><div class="language-picker dashboard-inline-013"><button aria-controls="language-menu" aria-expanded="false" class="language-toggle dashboard-inline-014" id="language-toggle" type="button"><span aria-hidden="true" class="dashboard-inline-015">🌐</span><span id="selected-language">PT</span><span aria-hidden="true" class="dashboard-inline-016">▼</span></button><div class="language-menu dashboard-inline-017" id="language-menu" role="menu"><button class="language-option dashboard-inline-018" data-label="PT" data-language="pt-PT" role="menuitem" type="button">Português</button><button class="language-option dashboard-inline-019" data-label="EN" data-language="en" role="menuitem" type="button">English</button></div></div><button aria-label="Abrir menu do perfil" aria-controls="side-menu" aria-expanded="false" class="header-avatar-toggle" id="header-avatar-toggle" type="button"><span class="header-avatar-fallback" aria-hidden="true">e.</span></button><div class="home-auth dashboard-inline-020"><a class="home-login dashboard-inline-021" href="/html/login.html" data-i18n="btn-entrar">Entrar</a><a class="home-signup dashboard-inline-022" href="/html/register.html" data-i18n="btn-criar-conta">Criar conta</a></div></div></div></header>
<!-- Drawer Lateral: Navegação, Avatar, Acessibilidade e Seletor de 3 Temas (Claro, Escuro, Daltónico) -->
<div aria-hidden="true" class="drawer-overlay" id="drawer-overlay"></div>
<aside aria-hidden="true" aria-label="Menu principal e definições" class="drawer-menu" id="side-menu" data-shared-component="chrome">
<div class="drawer-header">
<span class="drawer-section-title dashboard-inline-023">Painel do Estudante</span>
<button aria-label="Fechar menu" class="drawer-close" id="btn-close-menu">✕</button>
</div>
<!-- Avatar & Identificação do Perfil -->
<div class="drawer-user-profile"><div class="dashboard-inline-024"><div aria-label="Avatar do utilizador" class="user-avatar-circle dashboard-inline-025">e.</div><div class="user-meta dashboard-inline-026"><h4 class="dashboard-inline-027">Estudante exe.cuTIva</h4><p class="dashboard-inline-028"></p></div></div><a aria-label="Configurações de conta" class="dashboard-inline-029" href="myAccount.html#definicoes-conta" title="Configurações de conta"><svg aria-hidden="true" fill="none" height="19" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewbox="0 0 24 24" width="19"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg></a></div>
<!-- Links Principais de Navegação -->
<nav aria-label="Navegação do site" class="drawer-nav"><a aria-current="page" class="active dashboard-inline-030" href="dashboard.html"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg><span data-i18n="menu-lateral-inicio">Página Inicial</span></a>
<a href="subjects.html"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line></svg><span data-i18n="menu-lateral-explorar">Explorar Materiais</span></a>
<a class="dashboard-inline-031" href="upload.html"><svg fill="none" stroke="#F26E5E" viewbox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" x2="12" y1="3" y2="15"></line></svg><span data-i18n="menu-lateral-partilhar">Partilhar Apontamento</span><span class="dashboard-inline-032">+ Novo</span></a>
<div class="dashboard-inline-033">A Minha Biblioteca</div>
<a href="library.html"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"></path><path d="M4 5.5v16M8 7h8M8 11h8"></path></svg><span data-i18n="menu-lateral-biblioteca">A Minha Biblioteca</span></a>
<a class="dashboard-inline-034" href="myAccount.html#apontamentos"><div class="dashboard-inline-035"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" x2="8" y1="13" y2="13"></line><line x1="16" x2="8" y1="17" y2="17"></line></svg><span data-i18n="menu-lateral-meus">Os Meus Apontamentos</span></div><span aria-live="polite" class="dashboard-inline-036" id="shared-note-count" hidden></span></a>
<a href="myNotes.html#guardados"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg><span>Guardados / Favoritos</span></a>
<a href="myNotes.html#historico"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg><span>Histórico de Leitura</span></a>
<a href="myNotes.html#colecoes"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg><span>Coleções de Estudo</span></a>
<a href="myNotes.html#offline"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" x2="12" y1="15" y2="3"></line></svg><span>Downloads Offline</span></a>
<div class="dashboard-inline-033">Comunidade &amp; Conta</div>
<a href="../html/myAccount.html"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg><span>O Meu Perfil</span></a>
<a href="contacts.html"><svg fill="none" stroke="currentColor" viewbox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg><span>Fala Connosco</span></a></nav>
<!-- Acessibilidade e Leitura (Inclusão Neurodivergente) -->
<div class="drawer-section-title">Acessibilidade e Leitura</div>
<div class="drawer-accessibility">
<div class="toggle-group">
<label class="control-pill" for="chk-dyslexic">
<span>Fonte OpenDyslexic</span>
<input aria-label="Ativar fonte neuroinclusiva OpenDyslexic" id="chk-dyslexic" type="checkbox"/>
</label>
<label class="control-pill" for="chk-large-text">
<span>Texto aumentado</span>
<input aria-label="Aumentar tamanho do texto" id="chk-large-text" type="checkbox"/>
</label>
<label class="control-pill" for="chk-line-spacing">
<span>Espaçamento relaxado</span>
<input aria-label="Aumentar espaçamento e respiração entre linhas" id="chk-line-spacing" type="checkbox"/>
</label>
</div>
</div>
<!-- Modo de Visualização e Tema: 3 Estados (Claro, Escuro, Daltónico) -->
<div class="drawer-section-title">Aparência do Tema</div>
<div class="drawer-theme"><div class="theme-slider-container dashboard-inline-037"><div class="dashboard-inline-038"><span class="dashboard-inline-039">Tema ativo:</span><span class="dashboard-inline-040" id="theme-current-label">☀️ Claro</span></div><div class="dashboard-inline-041"><input aria-label="Selecionar tema: Claro, Escuro ou Daltónico" class="dashboard-inline-042" id="theme-range-slider" max="2" min="0" step="1" type="range" value="0"/><div class="dashboard-inline-043"><span class="dashboard-inline-044"></span><span class="dashboard-inline-044"></span><span class="dashboard-inline-044"></span></div></div><div class="theme-slider-labels dashboard-inline-045"><button class="dashboard-inline-046" id="btn-label-light" type="button"><span class="dashboard-inline-047">☀️</span><span>Claro</span></button><button class="dashboard-inline-048" id="btn-label-dark" type="button"><span class="dashboard-inline-047">🌙</span><span>Escuro</span></button><button class="dashboard-inline-048" id="btn-label-colorblind" type="button"><span class="dashboard-inline-047">👁️</span><span>Daltónico</span></button></div></div></div>
</aside>
    `;
}

/**
 * Gera o HTML partilhado do rodapé.
 */
function renderFooter() {
    return `
    <footer class="app-footer">
        <div class="app-footer-inner">
            <div class="app-footer-main">
                <a class="app-brand" href="dashboard.html" aria-label="exe.cuTIva — página inicial"><span aria-hidden="true">e.</span>exe.cuTIva</a>
                <p data-i18n="footer-description">Repositório colaborativo de apontamentos e recursos académicos para estudantes do ensino superior em Portugal.</p>
            </div>
            <nav class="app-footer-links" aria-labelledby="footer-platform-heading">
                <h2 id="footer-platform-heading" data-i18n="footer-platform">Plataforma</h2>
                <a href="dashboard.html" data-i18n="menu-lateral-inicio">Página Inicial</a>
                <a href="subjects.html" data-i18n="menu-lateral-explorar">Explorar Materiais</a>
                <a href="upload.html" data-i18n="menu-lateral-partilhar">Partilhar Apontamento</a>
                <a href="library.html" data-i18n="menu-lateral-biblioteca">A Minha Biblioteca</a>
            </nav>
            <nav class="app-footer-links" aria-labelledby="footer-account-heading">
                <h2 id="footer-account-heading" data-i18n="footer-account">Conta e apoio</h2>
                <a href="myAccount.html#apontamentos" data-i18n="footer-my-notes">Os Meus Apontamentos</a>
                <a href="myAccount.html#definicoes-conta" data-i18n="footer-account-settings">Definições de conta</a>
                <a href="contacts.html" data-i18n="menu-contactos">Contactos</a>
            </nav>
        </div>
        <div class="app-footer-bottom"><small>© 2026 exe.cuTIva</small><span data-i18n="footer-slogan">Estudar melhor começa por partilhar.</span></div>
    </footer>
    `;
}

function initializeSharedDrawer() {
    const avatarToggle = document.getElementById('header-avatar-toggle');
    const closeButton = document.getElementById('btn-close-menu');
    const drawer = document.getElementById('side-menu');
    const backdrop = document.getElementById('drawer-overlay');
    if (!avatarToggle || !closeButton || !drawer || !backdrop) return;

    const focusableSelector = 'a[href]:not([hidden]), button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), [tabindex="0"]:not([hidden])';
    const activeTrigger = avatarToggle;

    function setOpen(open) {
        drawer.classList.toggle('active', open);
        backdrop.classList.toggle('active', open);
        drawer.setAttribute('aria-hidden', String(!open));
        backdrop.setAttribute('aria-hidden', String(!open));
        drawer.inert = !open;
        avatarToggle.setAttribute('aria-expanded', String(open));
        document.body.classList.toggle('menu-open', open);
        document.body.style.overflow = open ? 'hidden' : '';
        if (open) closeButton.focus();
        else activeTrigger?.focus();
    }

    drawer.inert = true;
    avatarToggle.setAttribute('aria-controls', drawer.id);
    avatarToggle.setAttribute('aria-expanded', 'false');
    avatarToggle.addEventListener('click', () => setOpen(true));
    closeButton.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));
    drawer.querySelectorAll('.drawer-nav a[href]').forEach(link => {
        link.addEventListener('click', () => setOpen(false));
    });

    document.addEventListener('keydown', event => {
        if (!drawer.classList.contains('active')) return;
        if (event.key === 'Escape') {
            setOpen(false);
            return;
        }
        if (event.key !== 'Tab') return;

        const focusable = [...drawer.querySelectorAll(focusableSelector)];
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });
}

function initializeSharedThemes() {
    const slider = document.getElementById('theme-range-slider');
    const currentLabel = document.getElementById('theme-current-label');
    const buttons = [
        document.getElementById('btn-label-light'),
        document.getElementById('btn-label-dark'),
        document.getElementById('btn-label-colorblind'),
    ];
    if (!slider || !currentLabel || buttons.some(button => !button)) return;

    const themes = [
        { mode: 'light', label: '☀️ Claro' },
        { mode: 'dark', label: '🌙 Escuro' },
        { mode: 'colorblind', label: '👁️ Daltónico' },
    ];
    function renderTheme(theme) {
        const index = themes.findIndex(item => item.mode === theme);
        if (index < 0) return;
        slider.value = String(index);
        currentLabel.textContent = themes[index].label;
        buttons.forEach((button, buttonIndex) => {
            const active = buttonIndex === index;
            button.setAttribute('aria-pressed', String(active));
            button.style.color = active ? 'var(--app-coral)' : 'var(--app-muted)';
            button.style.fontWeight = active ? '700' : '500';
            button.style.background = active ? 'var(--app-coral-soft)' : 'transparent';
        });
    }
    function selectTheme(index) {
        const selected = themes[index];
        if (selected) window.AppTheme?.setTheme(selected.mode);
    }
    slider.addEventListener('input', () => selectTheme(Number(slider.value)));
    buttons.forEach((button, index) => button.addEventListener('click', () => selectTheme(index)));
    document.addEventListener('app:theme-change', event => renderTheme(event.detail?.theme));
    renderTheme(window.AppTheme?.getTheme() || 'light');
}

async function initializeSharedAccount() {
    const authArea = document.querySelector('.header-right .home-auth');
    const drawerProfile = document.querySelector('.drawer-user-profile');
    if (!authArea || !drawerProfile || typeof API_BASE_URL === 'undefined') return;

    try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, { credentials: 'include' });
        if (response.status === 401) {
            setSharedGuestIdentity(drawerProfile);
            return;
        }
        if (!response.ok) throw new Error('Não foi possível verificar a sessão.');

        const user = await response.json();
        setSharedUserIdentity(drawerProfile, user);
        authArea.remove();
        initializeSharedLogout();
        if (!window.location.pathname.endsWith('/myAccount.html')) {
            void updateSharedNoteCount();
        }
    } catch (error) {
        console.error('Erro ao verificar a sessão:', error);
    }
}

async function updateSharedNoteCount() {
    const badge = document.getElementById('shared-note-count');
    if (!badge || typeof notesService === 'undefined') return;
    try {
        const notes = await notesService.getAll();
        const count = Array.isArray(notes) ? notes.length : 0;
        badge.textContent = String(count);
        badge.setAttribute('aria-label', `${count} apontamentos`);
        badge.hidden = false;
    } catch {
        badge.hidden = true;
    }
}

function setSharedNoteCount(count) {
    const badge = document.getElementById('shared-note-count');
    if (!badge || !Number.isFinite(Number(count))) return;
    const safeCount = Math.max(0, Number(count));
    badge.textContent = String(safeCount);
    badge.setAttribute('aria-label', `${safeCount} apontamentos`);
    badge.hidden = false;
}

document.addEventListener('app:notes-count-change', event => {
    setSharedNoteCount(event.detail?.count);
});

function setSharedUserIdentity(profile, user) {
    const name = typeof user.username === 'string' && user.username.trim()
        ? user.username.trim()
        : 'Estudante';
    const heading = profile.querySelector('.user-meta h4');
    const emailLine = profile.querySelector('.user-meta p');
    const avatar = profile.querySelector('.user-avatar-circle');
    const accountLink = profile.querySelector('a');
    const headerAvatar = document.getElementById('header-avatar-toggle');
    let avatarSource = user.avatar_data;
    if (!avatarSource) {
        try { avatarSource = localStorage.getItem('user_avatar'); } catch { avatarSource = null; }
    }

    if (heading) heading.textContent = name;
    if (emailLine) emailLine.textContent = typeof user.email === 'string' ? user.email : '';
    if (accountLink) accountLink.href = 'myAccount.html#definicoes-conta';
    if (headerAvatar) {
        headerAvatar.setAttribute('aria-label', `Abrir menu do perfil de ${name}`);
        headerAvatar.replaceChildren();
        if (typeof avatarSource === 'string' && avatarSource.startsWith('data:image/')) {
            const headerImage = document.createElement('img');
            headerImage.className = 'header-avatar-image';
            headerImage.src = avatarSource;
            headerImage.alt = '';
            headerImage.setAttribute('aria-hidden', 'true');
            headerAvatar.append(headerImage);
        } else {
            const fallback = document.createElement('span');
            fallback.className = 'header-avatar-fallback';
            fallback.setAttribute('aria-hidden', 'true');
            fallback.textContent = name.charAt(0).toLocaleUpperCase('pt-PT');
            headerAvatar.append(fallback);
        }
        headerAvatar.hidden = false;
    }

    if (avatar && typeof avatarSource === 'string' && avatarSource.startsWith('data:image/')) {
        const image = document.createElement('img');
        image.className = 'user-avatar-circle user-avatar-image';
        image.src = avatarSource;
        image.alt = `Fotografia de perfil de ${name}`;
        avatar.replaceWith(image);
    } else if (avatar) {
        avatar.textContent = name.charAt(0).toLocaleUpperCase('pt-PT');
        avatar.setAttribute('role', 'img');
        avatar.setAttribute('aria-label', `Avatar de ${name}`);
    }
}

function setSharedGuestIdentity(profile) {
    const headerAvatar = document.getElementById('header-avatar-toggle');
    if (headerAvatar) {
        headerAvatar.setAttribute('aria-label', 'Abrir menu do perfil');
        headerAvatar.replaceChildren();
        const fallback = document.createElement('span');
        fallback.className = 'header-avatar-fallback';
        fallback.setAttribute('aria-hidden', 'true');
        fallback.textContent = 'e.';
        headerAvatar.append(fallback);
    }
    const heading = profile.querySelector('.user-meta h4');
    const emailLine = profile.querySelector('.user-meta p');
    const avatar = profile.querySelector('.user-avatar-circle');
    if (heading) heading.textContent = 'Estudante exe.cuTIva';
    if (emailLine) emailLine.textContent = '';
    if (avatar) {
        avatar.textContent = 'e.';
        avatar.setAttribute('role', 'img');
        avatar.setAttribute('aria-label', 'Avatar exe.cuTIva');
    }
}

function initializeSharedLogout() {
    const drawerNav = document.querySelector('.drawer-nav');
    if (!drawerNav || drawerNav.querySelector('.drawer-logout')) return;

    const button = document.createElement('button');
    button.className = 'drawer-logout';
    button.type = 'button';
    button.dataset.i18n = 'btn-sair';
    const translatedLabel = window.AppLanguage?.get('btn-sair');
    button.textContent = translatedLabel && translatedLabel !== 'btn-sair'
        ? translatedLabel
        : 'Terminar sessão';
    drawerNav.append(button);

    button.addEventListener('click', async () => {
        button.disabled = true;
        try {
            const response = await fetch(`${API_BASE_URL}/auth/logout`, {
                method: 'POST',
                credentials: 'include',
            });
            if (!response.ok) throw new Error('Não foi possível terminar a sessão.');
            localStorage.removeItem('user');
            localStorage.removeItem('user_avatar');
            window.location.href = 'login.html';
        } catch (error) {
            console.error('Erro ao terminar a sessão:', error);
            button.disabled = false;
        }
    });
}

/** Garante o rodapé partilhado mesmo que outra inicialização da página falhe. */
function ensureSharedFooter() {
    if (!document.body || document.querySelector('.site-footer, .app-footer')) return;
    document.body.insertAdjacentHTML('beforeend', renderFooter());
}

/**
 * Insere o cabeçalho e o rodapé depois de o documento estar pronto.
 */
document.addEventListener('DOMContentLoaded', () => {
    // O mesmo cabeçalho e drawer são usados em todas as páginas. O link de
    // salto permanece antes do cabeçalho quando a página o fornece.
    if (!document.querySelector('body > .site-header')) {
        const skipLink = document.querySelector('.skip-to-content');
        if (skipLink) skipLink.insertAdjacentHTML('afterend', renderHeader());
        else document.body.insertAdjacentHTML('afterbegin', renderHeader());
    }
    document.dispatchEvent(new CustomEvent('shared:components-ready'));
    const currentPage = window.location.pathname.split('/').pop();
    document.querySelectorAll('.drawer-nav a[href]').forEach(link => {
        const href = link.getAttribute('href');
        const targetPage = href?.split('#')[0];
        const active = targetPage === currentPage && !href?.includes('#');
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });
    initializeSharedDrawer();
    initializeSharedThemes();
    void initializeSharedAccount();
    ensureSharedFooter();

    const profileToggle = document.getElementById('profile-toggle');
    const profileDropdown = document.getElementById('profile-dropdown');

    profileToggle?.addEventListener('click', () => {
        const isExpanded = profileToggle.getAttribute('aria-expanded') === 'true';
        profileToggle.setAttribute('aria-expanded', String(!isExpanded));
        profileDropdown.hidden = isExpanded;
        profileToggle.closest('.user-profile')?.classList.toggle('is-open', !isExpanded);
    });

    // Liga o botão de terminar sessão, se estiver visível.
    const logoutButton = document.getElementById('btn-logout');

    if (logoutButton) {
        logoutButton.addEventListener('click', logout);
    }

    const languagePicker = document.querySelector('.header-actions .language-picker');
    const languageToggle = languagePicker?.querySelector('.language-toggle');
    const languageMenu = languagePicker?.querySelector('.language-menu');
    const selectedLanguage = document.getElementById('selected-language');

    function setLanguageMenuOpen(isOpen) {
        languagePicker?.classList.toggle('is-open', isOpen);
        languageMenu?.classList.toggle('active', isOpen);
        // O dashboard tem display:none numa regra extraída do antigo style inline.
        if (languageMenu) languageMenu.style.display = isOpen ? 'block' : 'none';
        languageToggle?.setAttribute('aria-expanded', String(isOpen));
    }

    languageToggle?.addEventListener('click', () => {
        const isOpen = languageToggle.getAttribute('aria-expanded') !== 'true';
        setLanguageMenuOpen(isOpen);
    });

    languagePicker?.querySelectorAll('.language-option[data-language], [data-language]').forEach(button => {
        button.addEventListener('click', async () => {
            const language = button.dataset.language;
            if (language && window.AppLanguage){
                await window.AppLanguage.setLanguage(language);
                if (selectedLanguage) selectedLanguage.textContent = button.dataset.label || (language === 'en' ? 'EN' : 'PT');
                languagePicker.querySelectorAll('.language-option[data-language]').forEach(option => {
                    const isSelected = option.dataset.language === language;
                    option.classList.toggle('is-active', isSelected);
                    option.setAttribute('aria-pressed', String(isSelected));
                });
            }
            setLanguageMenuOpen(false);
        });
    });

    if (languagePicker && languageToggle && languageMenu) {
        document.addEventListener('click', event => {
            if (!languagePicker.contains(event.target)) setLanguageMenuOpen(false);
        });
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || languageToggle.getAttribute('aria-expanded') !== 'true') return;
            setLanguageMenuOpen(false);
            languageToggle.focus();
        });
        const currentLanguage = window.AppLanguage?.currentLang;
        if (currentLanguage) {
            const currentOption = languagePicker.querySelector(`[data-language="${currentLanguage}"]`);
            if (currentOption && selectedLanguage) {
                selectedLanguage.textContent = currentOption.dataset.label || (currentLanguage === 'en' ? 'EN' : 'PT');
            }
            languagePicker.querySelectorAll('.language-option[data-language]').forEach(option => {
                option.setAttribute('aria-pressed', String(option === currentOption));
                option.classList.toggle('is-active', option === currentOption);
            });
        }
    }

    const userProfile = profileToggle?.closest('.user-profile');
    document.addEventListener('click', event => {
        if (userProfile && !userProfile.contains(event.target)) {
            userProfile.classList.remove('is-open');
            profileDropdown.hidden = true;
            profileToggle.setAttribute('aria-expanded', 'false');
        }
    });

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (userProfile?.classList.contains('is-open')) {
            userProfile.classList.remove('is-open');
            profileDropdown.hidden = true;
            profileToggle.setAttribute('aria-expanded', 'false');
            profileToggle.focus();
        }
    });

    const themeToggle = document.getElementById('theme-toggle');

    function syncThemeToggle(){
        const isDark = window.AppTheme?.getTheme() === 'dark';
        themeToggle?.setAttribute('aria-checked', String(isDark));
    }
    syncThemeToggle();

    themeToggle?.addEventListener('click', () => {
        const nextTheme = window.AppTheme.getTheme() === 'dark' ? 'light' : 'dark';
        window.AppTheme.setTheme(nextTheme);
        syncThemeToggle()
    });




    // Aplica traduções ao cabeçalho e rodapé recém-inseridos.
    if (window.AppLanguage){
        window.AppLanguage.applyToHTML();
    }
});

// Mantém a montagem do footer independente do restante chrome partilhado.
document.addEventListener('DOMContentLoaded', ensureSharedFooter);
