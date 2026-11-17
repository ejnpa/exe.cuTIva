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
 * Gera o HTML partilhado do cabeçalho.
 * Mostra as opções de entrada/criação de conta ou as opções do utilizador autenticado.
 */
function renderHeader() {
    const user = localStorage.getItem('user');

    const languagePickerMarkup = `
    <div class="language-picker">
        <button class="language-toggle" id="language-toggle" type="button" aria-expanded="false" aria-controls="language-menu">
            <span class="language-globe" aria-hidden="true">🌐</span>
            <span id="selected-language">PT</span>
            <span class="language-chevron" aria-hidden="true">▾</span>
        </button>

        <div class="language-menu" id="language-menu" role="menu">
            <button class="language-option" type="button" data-language="pt-PT" data-label="PT" role="menuitem">
                🇵🇹 Português
            </button>
            <button class="language-option" type="button" data-language="en" data-label="EN" role="menuitem">
                🇬🇧 English
            </button>
        </div>
    </div>
`;

    const authLinks = user
        ? `
        <div class="profile-menu">
            <button
                class="profile-avatar"
                id="profile-toggle"
                type="button"
                aria-label="Abrir opções da conta"
                aria-expanded="false"
                aria-controls="profile-dropdown"
            >
                ${localStorage.getItem('user_avatar')
                    ? `<img class="profile-avatar-image" src="${escapedHtml(localStorage.getItem('user_avatar'))}" alt="">`
                    : `<svg class="profile-avatar-image" viewBox="0 0 64 64" aria-hidden="true">
                        <circle cx="32" cy="32" r="32" fill="#e8e4de"/>
                        <circle cx="32" cy="24" r="12" fill="#8b918e"/>
                        <path d="M10 60c2-14 10-22 22-22s20 8 22 22" fill="#8b918e"/>
                      </svg>`}
            </button>

            <div class="profile-dropdown" id="profile-dropdown" hidden>
                <p class="profile-email">${escapedHtml(user)}</p>
                <a href="profile.html">Definições de conta</a>
                <button id="btn-logout" type="button">Terminar sessão</button>
        
            </div>
        </div>
      `
    : `
        <div class="home-auth">
            <a class="home-login" href="../html/login.html">Entrar</a>
            <a class="home-signup" href="../html/register.html">Criar conta</a>
        </div>
      `;

        return `
         <header class="home-header">
        <div class="header-start">
            <button
                class="hamburger-button"
                id="hamburger-button"
                type="button"
                aria-label="Abrir menu"
                aria-expanded="false"
                aria-controls="side-menu"
            >
                <span></span>
                <span></span>
                <span></span>
            </button>

            <a class="home-brand" href="index.html" aria-label="exe.cuTIva, página inicial">
                <span class="brand-mark">e.</span>
                <span>exe.cuTIva</span>
            </a>
        </div>

        <nav class="home-nav" aria-label="Navegação principal">
            <a href="subjects.html">Explorar</a>
            <a href="index.html#como-funciona">Como funciona</a>
            <a href="contacts.html">Contactos</a>
        </nav>

        <div class="header-actions">
    ${languagePickerMarkup}
    ${authLinks}
</div>
    </header>

    <div class="menu-backdrop" id="menu-backdrop"></div>

    <aside class="side-menu" id="side-menu" aria-label="Menu principal">
    <div class="side-menu-top">
        <span class="side-menu-title">Menu</span>
        <button
            class="close-menu"
            id="close-menu"
            type="button"
            aria-label="Fechar menu"
        >
            ✕
        </button>
    </div>

    <nav class="side-menu-links">
        <a href="index.html">Página inicial</a>
        <a href="subjects.html">Explorar materiais</a>
        <a href="upload.html">Partilhar apontamentos</a>
        <a href="myNotes.html">Os meus apontamentos</a>
        <a href="contacts.html">Contactos</a>
    </nav>

    <!-- As preferências são comuns a visitantes e utilizadores autenticados. -->
    <section class="side-menu-settings" aria-label="Acessibilidade e leitura">
    <h2 data-i18n="reading-title">Acessibilidade e leitura</h2>
    <p class="side-menu-settings-description" data-i18n="reading-description">
        Personaliza a apresentação do texto nas páginas da plataforma.
    </p>

    <div class="profile-theme-setting">
        <span id="theme-label" data-i18n="theme-dark-mode">Modo escuro</span>
        <button
            class="theme-switch"
            id="theme-toggle"
            type="button"
            role="switch"
            aria-checked="false"
            aria-labelledby="theme-label"
        >
            <span class="theme-switch-thumb" aria-hidden="true"></span>
        </button>
    </div>

    <div class="reading-options">
        <div class="reading-option-group">
            <span data-i18n="reading-size">Tamanho do texto</span>
            <button type="button" data-reading-size="normal" data-i18n="reading-normal">
                Normal
            </button>
            <button type="button" data-reading-size="large" data-i18n="reading-large">
                Grande
            </button>
        </div>

        <div class="reading-option-group">
            <span data-i18n="reading-spacing">Espaçamento</span>
            <button type="button" data-reading-spacing="normal" data-i18n="reading-normal">
                Normal
            </button>
            <button type="button" data-reading-spacing="wide" data-i18n="reading-wide">
                Amplo
            </button>
        </div>

        <div class="reading-option-group">
            <span data-i18n="reading-font">Fonte do texto</span>
            <button type="button" data-reading-font="default" data-i18n="reading-font-default">
                Predefinida
            </button>
            <button type="button" data-reading-font="opendyslexic" data-i18n="reading-font-open">
                OpenDyslexic
            </button>
        </div>

        <label class="reading-option-align" for="reading-align-left">
            <input id="reading-align-left" type="checkbox">
            <span data-i18n="reading-align-left">Alinhar texto à esquerda</span>
        </label>
    </div>
</section>
</aside>
`;





}

/**
 * Gera o HTML partilhado do rodapé.
 */
function renderFooter() {
    return `
    <footer class="app-footer">
        <a class="app-brand" href="../html/index.html"><span>e.</span>exe.cuTIva</a>
        <p data-i18n="footer-slogan">Estudar melhor começa por partilhar.</p>
        <small>© 2026 exe.cuTIva</small>
    </footer>
    `;
}

/**
 * Insere o cabeçalho e o rodapé depois de o documento estar pronto.
 */
document.addEventListener('DOMContentLoaded', () => {
    document.body.insertAdjacentHTML('afterbegin', renderHeader());
    document.body.insertAdjacentHTML('beforeend', renderFooter());

    const profileToggle = document.getElementById('profile-toggle');
    const profileDropdown = document.getElementById('profile-dropdown');

    profileToggle?.addEventListener('click', () => {
        const isExpanded = profileToggle.getAttribute('aria-expanded') === 'true';
        profileToggle.setAttribute('aria-expanded', String(!isExpanded));
        profileDropdown.hidden = isExpanded;
    });

    // Liga o botão de terminar sessão, se estiver visível.
    const logoutButton = document.getElementById('btn-logout');

    if (logoutButton) {
        logoutButton.addEventListener('click', async() => {
            try{
                await fetch(`${API_BASE_URL}/auth/logout`, {
                    method: 'POST',
                    credentials: 'include'
                });
            }finally {
                localStorage.removeItem('user');
                window.location.href = '../html/index.html';
            }
        });
    }

    const languagePicker = document.querySelector('.header-actions .language-picker');
    const languageToggle = languagePicker?.querySelector('.language-toggle');
    const selectedLanguage = document.getElementById('selected-language');

    languageToggle?.addEventListener('click', () => {
            const isOPen = languagePicker.classList.toggle('is-open');
            languageToggle.setAttribute('aria-expanded', String(isOPen));
    });

    document.querySelectorAll('.language-option, [data-language]').forEach(button => {
        button.addEventListener('click', async () => {
            const language = button.dataset.language;
            if (language && window.AppLanguage){
                await window.AppLanguage.setLanguage(language);
                selectedLanguage.textContent = button.dataset.label;
            }
            languagePicker?.classList.remove('is-open');
            languageToggle?.setAttribute('aria-expanded', 'false');
            });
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
