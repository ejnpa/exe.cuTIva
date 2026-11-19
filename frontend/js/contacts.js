document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-contacto');
    const nameInput = document.getElementById('nome-contacto');
    if (!form || !nameInput) return;

    const user = getCurrentUser();
    if (user) nameInput.value = user;

    form.addEventListener('submit', event => {
        event.preventDefault();
        const unavailable = window.AppLanguage?.get('contact-send-unavailable');
        window.showAlerts?.(
            unavailable && unavailable !== 'contact-send-unavailable'
                ? unavailable
                : 'O envio de mensagens ainda não está disponível. Contacta a equipa por outro canal.',
            'erro'
        );
        form.reset();
        if (user) nameInput.value = user;
    });
});
