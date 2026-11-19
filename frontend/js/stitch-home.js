document.addEventListener('DOMContentLoaded', () => {
    initializeDrawer();
    initializeLanguagePicker();
    initializeThemeControls();
    initializeAccountArea();
    initializeReadingControls();
    initializeCategoryLinks();
    initializeFeaturedCarousel();
});

function initializeDrawer() {
    const trigger = document.getElementById('btn-toggle-menu');
    const closeButton = document.getElementById('btn-close-menu');
    const drawer = document.getElementById('drawer-navigation');
    const overlay = document.getElementById('drawer-overlay');
    if (!trigger || !closeButton || !drawer || !overlay) return;

    const focusableSelector = 'a[href]:not([hidden]), button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), [tabindex="0"]:not([hidden])';

    function setOpen(open) {
        drawer.classList.toggle('active', open);
        overlay.classList.toggle('active', open);
        document.body.classList.toggle('menu-open', open);
        drawer.setAttribute('aria-hidden', String(!open));
        drawer.inert = !open;
        trigger.setAttribute('aria-expanded', String(open));

        if (open) {
            closeButton.focus();
        } else {
            trigger.focus();
        }
    }

    drawer.inert = true;
    trigger.addEventListener('click', () => setOpen(true));
    closeButton.addEventListener('click', () => setOpen(false));
    overlay.addEventListener('click', () => setOpen(false));

    document.addEventListener('keydown', event => {
        if (!drawer.classList.contains('active')) return;
        if (event.key === 'Escape') {
            setOpen(false);
            return;
        }
        if (event.key !== 'Tab') return;

        const items = [...drawer.querySelectorAll(focusableSelector)];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });
}

function initializeLanguagePicker() {
    const buttons = [...document.querySelectorAll('.lang-btn')];
    buttons.forEach(button => {
        button.addEventListener('click', async () => {
            const language = button.textContent.trim() === 'EN' ? 'en' : 'pt-PT';
            await window.AppLanguage?.setLanguage(language);
            document.documentElement.lang = language;
            buttons.forEach(option => {
                const selected = option === button;
                option.classList.toggle('active', selected);
                option.setAttribute('aria-pressed', String(selected));
            });
        });
    });

    const current = window.AppLanguage?.currentLang || 'pt-PT';
    document.documentElement.lang = current;
    buttons.forEach(button => {
        const selected = (button.textContent.trim() === 'EN') === (current === 'en');
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
    });
}

function initializeThemeControls() {
    const slider = document.getElementById('theme-range-slider');
    const light = document.getElementById('btn-label-light');
    const dark = document.getElementById('btn-label-dark');
    const label = document.getElementById('theme-current-label');

    // A aplicação suporta os temas claro e escuro através de theme.js.
    function selectTheme(theme) {
        window.AppTheme?.setTheme(theme);
        const darkMode = theme === 'dark';
        if (slider) slider.value = darkMode ? '1' : '0';
        if (label) label.textContent = darkMode ? '🌙 Escuro' : '☀️ Claro';
        [light, dark].forEach(button => {
            if (!button) return;
            const selected = button === (darkMode ? dark : light);
            button.setAttribute('aria-pressed', String(selected));
            button.classList.toggle('active', selected);
        });
    }

    light?.addEventListener('click', () => selectTheme('light'));
    dark?.addEventListener('click', () => selectTheme('dark'));
    slider?.addEventListener('input', () => {
        if (slider.value === '0' || slider.value === '1') {
            selectTheme(slider.value === '1' ? 'dark' : 'light');
        }
    });
    selectTheme(window.AppTheme?.getTheme() === 'dark' ? 'dark' : 'light');
}

function initializeAccountArea() {
    const userEmail = localStorage.getItem('user');
    const drawer = document.getElementById('drawer-navigation');
    const profile = drawer?.querySelector('.drawer-user-profile');
    const nav = drawer?.querySelector('.drawer-nav');
    if (!drawer || !profile || !nav) return;

    const heading = profile.querySelector('.user-meta h4');
    const email = profile.querySelector('.user-meta p');
    const avatar = profile.querySelector('.user-avatar-circle');
    const settingsLink = profile.querySelector('a[href*="profile.html"]');

    if (userEmail) {
        if (heading) heading.textContent = userEmail.split('@')[0];
        if (email) email.textContent = userEmail;
        if (avatar) {
            avatar.textContent = userEmail.trim().charAt(0).toUpperCase();
            avatar.setAttribute('aria-label', `Avatar de ${userEmail}`);
        }
        const logoutButton = document.createElement('button');
        logoutButton.type = 'button';
        logoutButton.className = 'drawer-logout';
        logoutButton.textContent = 'Terminar sessão';
        logoutButton.dataset.i18n = 'btn-sair';
        logoutButton.addEventListener('click', () => window.logout?.());
        nav.append(logoutButton);
        window.AppLanguage?.applyToHTML();
        return;
    }

    if (heading) heading.dataset.i18n = 'home-eyebrow1';
    if (email) email.dataset.i18n = 'login-desc';
    if (avatar) avatar.textContent = 'e.';
    if (settingsLink) settingsLink.hidden = true;

    const authLinks = document.createElement('div');
    authLinks.className = 'drawer-auth-links';
    authLinks.innerHTML = '<a href="/html/login.html" data-i18n="btn-entrar">Entrar</a><a href="/html/register.html" data-i18n="btn-criar-conta">Criar conta</a>';
    profile.insertAdjacentElement('afterend', authLinks);
    window.AppLanguage?.applyToHTML();
}

function initializeReadingControls() {
    const controls = [
        ['chk-dyslexic', 'data-reading-font', 'opendyslexic', 'default'],
        ['chk-large-text', 'data-reading-size', 'large', 'normal'],
        ['chk-line-spacing', 'data-reading-spacing', 'wide', 'normal'],
    ];

    controls.forEach(([id, attribute, enabledValue, disabledValue]) => {
        const checkbox = document.getElementById(id);
        if (!checkbox) return;

        const resetButton = document.createElement('button');
        resetButton.type = 'button';
        resetButton.hidden = true;
        resetButton.setAttribute(attribute, disabledValue);
        document.body.append(resetButton);

        checkbox.addEventListener('change', () => {
            if (!checkbox.checked) resetButton.click();
        });

        const bodySuffix = attribute
            .slice('data-reading-'.length)
            .replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        const currentValue = document.body.dataset[`reading${bodySuffix[0].toUpperCase()}${bodySuffix.slice(1)}`];
        checkbox.checked = currentValue === enabledValue;
    });
}

function initializeCategoryLinks() {
    const terms = ['Saúde', 'Gestão', 'Tecnologia', 'Direito'];
    document.querySelectorAll('.subject-card').forEach((link, index) => {
        if (!terms[index]) return;
        link.href = `subjects.html?q=${encodeURIComponent(terms[index])}`;
    });
}

function initializeFeaturedCarousel() {
    const track = document.getElementById('featured-track');
    const previous = document.getElementById('btn-carousel-prev');
    const next = document.getElementById('btn-carousel-next');
    if (!track || !previous || !next) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scrollTrack = direction => track.scrollBy({
        left: direction * 330,
        behavior: reducedMotion ? 'auto' : 'smooth',
    });

    previous.addEventListener('click', () => scrollTrack(-1));
    next.addEventListener('click', () => scrollTrack(1));
}
