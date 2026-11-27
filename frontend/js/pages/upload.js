(() => {
    const form = document.getElementById('form-upload');
    if (!form) return;

    const button = document.getElementById('btn-submeter');
    const buttonText = button?.querySelector('span');
    const message = document.getElementById('mensagem-upload');
    if (!button || !buttonText || !message) return;

    let sessionVerified = false;
    let sessionCheckComplete = false;
    const defaultButtonText = buttonText.textContent;
    const translatedText = (key, fallback) => {
        const value = window.AppLanguage?.get(key);
        return value && value !== key ? value : fallback;
    };
    const setMessage = (text, type) => {
        message.textContent = text;
        message.hidden = false;
        message.dataset.state = type;
        message.setAttribute('role', type === 'error' ? 'alert' : 'status');
    };

    async function verifySession() {
        try {
            const response = await fetch(`${API_BASE_URL}/auth/me`, { credentials: 'include' });
            sessionCheckComplete = true;
            if (response.status === 401) {
                window.location.replace('/html/login.html');
                return;
            }
            if (!response.ok) throw new Error('Não foi possível confirmar a sessão. Tenta novamente.');
            sessionVerified = true;
        } catch (error) {
            sessionCheckComplete = true;
            setMessage(error instanceof Error ? error.message : 'Não foi possível confirmar a sessão.', 'error');
        }
    }

    void verifySession();

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!sessionVerified) {
            setMessage(
                sessionCheckComplete
                    ? 'Não foi possível confirmar a sessão. Atualiza a página e tenta novamente.'
                    : 'A confirmar a sessão. Tenta novamente dentro de instantes.',
                'error'
            );
            return;
        }
        message.hidden = true;
        if (!form.reportValidity()) return;

        const formData = new FormData();
        formData.append('title', document.getElementById('titulo').value);
        formData.append('school', document.getElementById('escola').value);
        formData.append('course', document.getElementById('curso').value);
        formData.append('year', document.getElementById('ano').value);
        formData.append('subject', document.getElementById('disciplina').value);
        formData.append('file', document.getElementById('ficheiro_pdf').files[0]);

        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        buttonText.textContent = translatedText('upload-sending', 'A enviar…');

        try {
            await notesService.upload(formData);
            const success = translatedText('upload-success', 'Apontamento partilhado com sucesso!');
            setMessage(success, 'success');
            window.showAlerts?.(success, 'sucesso');
            window.setTimeout(() => { window.location.href = '/html/myAccount.html#apontamentos'; }, 1500);
        } catch (error) {
            const failure = error instanceof Error ? error.message : 'Não foi possível enviar o apontamento.';
            setMessage(failure, 'error');
            window.showAlerts?.(failure, 'erro');
        } finally {
            button.disabled = false;
            button.removeAttribute('aria-busy');
            buttonText.textContent = translatedText('btn-submeter', defaultButtonText);
        }
    });
})();
