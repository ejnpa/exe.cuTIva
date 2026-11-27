document.addEventListener('DOMContentLoaded', () => {
    initializeLoginForm();
    initializePasswordVisibility();
});

function initializeLoginForm() {
    const form = document.getElementById('form-login');
    if (!form) return;

    const email = document.getElementById('email');
    const password = document.getElementById('password');
    const error = document.getElementById('mensagem-erro');
    const errorText = document.getElementById('mensagem-erro-texto');
    const submitButton = document.getElementById('btn-submit');
    const submitText = document.getElementById('btn-submit-text');
    if (!email || !password || !error || !submitButton || !submitText) return;

    const defaultText = submitText.textContent;
    const showError = message => {
        if (errorText) errorText.textContent = message;
        else error.textContent = message;
        error.hidden = false;
        error.classList.add('visible');
        email.setAttribute('aria-describedby', errorText?.id || error.id);
        password.setAttribute('aria-describedby', errorText?.id || error.id);
    };

    form.addEventListener('submit', async event => {
        event.preventDefault();
        error.hidden = true;
        error.classList.remove('visible');
        if (errorText) errorText.textContent = '';
        email.removeAttribute('aria-describedby');
        password.removeAttribute('aria-describedby');
        if (!form.reportValidity()) return;

        submitButton.disabled = true;
        submitText.textContent = 'A validar acesso…';
        form.setAttribute('aria-busy', 'true');

        const formData = new URLSearchParams({
            username: email.value.trim(),
            password: password.value,
        });

        try {
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
                method: 'POST',
                body: formData,
                credentials: 'include',
            });

            let data = {};
            try {
                data = await response.json();
            } catch {
                // A resposta pode não conter JSON; nesse caso usa-se a mensagem abaixo.
            }

            if (!response.ok) {
                throw new Error(typeof data.detail === 'string'
                    ? data.detail
                    : 'Email ou palavra-passe incorretos.');
            }

            localStorage.setItem('user', data.username || email.value.trim());
            window.location.href = 'dashboard.html';
        } catch (requestError) {
            showError(requestError instanceof Error
                ? requestError.message
                : 'Ocorreu um erro ao tentar entrar. Tenta novamente.');
            submitButton.disabled = false;
            submitText.textContent = defaultText;
            form.removeAttribute('aria-busy');
        }
    });
}

function initializePasswordVisibility() {
    const button = document.getElementById('toggle-password-btn');
    const input = document.getElementById('password');
    const icon = document.getElementById('eye-icon');
    if (!button || !input || !icon) return;

    button.addEventListener('click', () => {
        const reveal = input.type === 'password';
        input.type = reveal ? 'text' : 'password';
        button.setAttribute('aria-label', reveal
            ? 'Ocultar palavra-passe'
            : 'Mostrar palavra-passe em texto simples');
        button.setAttribute('aria-pressed', String(reveal));
        icon.innerHTML = reveal
            ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>'
            : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
    });
}

