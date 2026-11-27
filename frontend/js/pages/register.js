document.addEventListener('DOMContentLoaded', () => {
    initializeRegisterForm();
    initializeRegisterDrawer();
    initializeRegisterThemes();
    initializePasswordToggles();
});

function initializeRegisterForm() {
    const form = document.getElementById('form-register');
    if (!form) return;

    const username = document.getElementById('nome');
    const email = document.getElementById('email');
    const password = document.getElementById('password');
    const confirmation = document.getElementById('confirm_password');
    const terms = document.getElementById('aceito-termos');
    const error = document.getElementById('mensagem-erro');
    const submit = document.getElementById('btn-submit');
    if (!username || !email || !password || !confirmation || !terms || !error || !submit) return;

    function clearError() {
        error.textContent = '';
        for (const field of [username, email, password, confirmation, terms]) {
            field.removeAttribute('aria-describedby');
        }
    }

    function showError(message, field) {
        error.textContent = message;
        error.setAttribute('role', 'alert');
        error.setAttribute('aria-live', 'assertive');
        if (field) {
            field.setAttribute('aria-describedby', error.id);
            field.focus();
        }
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        clearError();

        if (!username.value.trim()) {
            showError('Por favor, insere o teu nome.', username);
            return;
        }
        if (!email.value.trim() || !email.checkValidity()) {
            showError('Por favor, introduz um endereço de email válido.', email);
            return;
        }
        if (password.value.length < 8) {
            showError('A palavra-passe deve conter pelo menos 8 caracteres.', password);
            return;
        }
        if (password.value !== confirmation.value) {
            showError('As palavras-passe não coincidem. Verifica e tenta novamente.', confirmation);
            return;
        }
        if (!terms.checked) {
            showError('Tens de concordar com os Termos de Utilização.', terms);
            return;
        }

        const originalMarkup = submit.innerHTML;
        submit.disabled = true;
        submit.setAttribute('aria-busy', 'true');
        submit.innerHTML = '<span>A criar conta…</span>';

        try {
            const response = await fetch(`${API_BASE_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: username.value.trim(),
                    email: email.value.trim(),
                    password: password.value,
                }),
            });

            let data = {};
            try {
                data = await response.json();
            } catch {
                // Mantém uma mensagem útil se a API não responder com JSON.
            }

            if (!response.ok) {
                throw new Error(typeof data.detail === 'string'
                    ? data.detail
                    : 'Não foi possível criar a conta. Tenta novamente.');
            }

            window.location.href = '/html/login.html';
        } catch (requestError) {
            showError(requestError instanceof Error
                ? requestError.message
                : 'Não foi possível criar a conta. Tenta novamente.');
            submit.disabled = false;
            submit.removeAttribute('aria-busy');
            submit.innerHTML = originalMarkup;
        }
    });
}

function initializeRegisterDrawer() {
    const trigger = document.getElementById('hamburger-button');
    const drawer = document.getElementById('menuDrawer');
    const backdrop = document.getElementById('menuBackdrop');
    const closeButton = drawer?.querySelector('.drawer-header button[aria-label="Fechar menu"]');
    if (!trigger || !drawer || !backdrop || !closeButton) return;

    const focusableSelector = 'a[href]:not([hidden]), button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), [tabindex="0"]:not([hidden])';

    function setOpen(open) {
        document.body.classList.toggle('menu-open', open);
        trigger.setAttribute('aria-expanded', String(open));
        drawer.setAttribute('aria-hidden', String(!open));
        backdrop.setAttribute('aria-hidden', String(!open));
        drawer.inert = !open;
        if (open) closeButton.focus();
        else trigger.focus();
    }

    drawer.inert = true;
    trigger.setAttribute('aria-expanded', 'false');
    drawer.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('aria-hidden', 'true');
    trigger.addEventListener('click', () => setOpen(true));
    closeButton.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));

    document.addEventListener('keydown', event => {
        if (!document.body.classList.contains('menu-open')) return;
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

function initializeRegisterThemes() {
    const buttons = {
        light: document.getElementById('btn-light'),
        dark: document.getElementById('btn-dark'),
        colorblind: document.getElementById('btn-colorblind'),
    };
    if (!Object.values(buttons).every(Boolean)) return;
    function renderTheme(theme) {
        for (const [name, button] of Object.entries(buttons)) {
            const selected = name === theme;
            button.classList.toggle('active', selected);
            button.setAttribute('aria-pressed', String(selected));
        }
    }
    for (const [theme, button] of Object.entries(buttons)) {
        button.addEventListener('click', () => window.AppTheme?.setTheme(theme));
    }
    document.querySelectorAll('a[data-register-theme]').forEach(link => {
        link.addEventListener('click', event => {
            event.preventDefault();
            window.AppTheme?.setTheme(link.dataset.registerTheme);
        });
    });
    document.addEventListener('app:theme-change', event => renderTheme(event.detail?.theme));
    renderTheme(window.AppTheme?.getTheme() || 'light');
}

function initializePasswordToggles() {
    document.querySelectorAll('[data-password-target]').forEach(button => {
        const input = document.getElementById(button.dataset.passwordTarget);
        if (!input) return;

        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => {
            const visible = input.type === 'password';
            input.type = visible ? 'text' : 'password';
            button.setAttribute('aria-pressed', String(visible));
            button.setAttribute('aria-label', visible
                ? 'Ocultar palavra-passe'
                : input.id === 'confirm_password'
                    ? 'Mostrar confirmação de palavra-passe'
                    : 'Mostrar palavra-passe');
            button.innerHTML = visible
                ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>'
                : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
        });
    });
}
