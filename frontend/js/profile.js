document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('profile-form');
    const message = document.getElementById('profile-message');
    const avatarInput = document.getElementById('avatar');
    const avatarPreview = document.getElementById('avatar-preview');
    let currentAvatarUrl = null;

    const fallbackAvatar = `data:image/svg+xml,${encodeURIComponent(`
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="32" fill="#e8e4de"/>
            <circle cx="32" cy="24" r="12" fill="#8b918e"/>
            <path d="M10 60c2-14 10-22 22-22s20 8 22 22" fill="#8b918e"/>
        </svg>
    `)}`;

    function showMessage(text, type = 'erro') {
        message.textContent = text;
        message.className = `form-message profile-message-${type}`;
    }

    async function loadProfile() {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            credentials: 'include'
        });

        if (response.status === 401) {
            localStorage.removeItem('user');
            window.location.href = 'login.html';
            return;
        }
        if (!response.ok) throw new Error('Não foi possível carregar o perfil.');

        const user = await response.json();
        document.getElementById('username').value = user.username || '';
        document.getElementById('email').value = user.email || '';
        avatarPreview.src = user.avatar_data || fallbackAvatar;

        // Mantém o avatar em cache local para o cabeçalho partilhado.
        if (user.avatar_data) localStorage.setItem('user_avatar', user.avatar_data);
        else localStorage.removeItem('user_avatar');
    }

    avatarInput.addEventListener('change', () => {
        const file = avatarInput.files[0];
        if (!file) return;
        if (file.size > 1_500_000) {
            avatarInput.value = '';
            showMessage('A imagem não pode exceder 1,5 MB.');
            return;
        }
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
            avatarInput.value = '';
            showMessage('Escolhe uma imagem PNG, JPEG ou WebP.');
            return;
        }
        if (currentAvatarUrl) URL.revokeObjectURL(currentAvatarUrl);
        currentAvatarUrl = URL.createObjectURL(file);
        avatarPreview.src = currentAvatarUrl;
        showMessage('', '');
    });

    form.addEventListener('submit', async event => {
        event.preventDefault();
        message.textContent = '';

        const newPassword = document.getElementById('new-password').value;
        const confirmPassword = document.getElementById('confirm-password').value;
        if (newPassword !== confirmPassword) {
            showMessage('A confirmação da nova palavra-passe não coincide.');
            return;
        }

        const data = new FormData();
        data.append('username', document.getElementById('username').value.trim());
        data.append('current_password', document.getElementById('current-password').value);
        data.append('new_password', newPassword);
        if (avatarInput.files[0]) data.append('avatar', avatarInput.files[0]);

        const submitButton = document.getElementById('save-profile');
        submitButton.disabled = true;

        try {
            const response = await fetch(`${API_BASE_URL}/auth/me`, {
                method: 'PATCH',
                credentials: 'include',
                body: data
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.detail || 'Não foi possível guardar as alterações.');

            localStorage.setItem('user', result.email);
            if (result.avatar_data) localStorage.setItem('user_avatar', result.avatar_data);
            document.getElementById('current-password').value = '';
            document.getElementById('new-password').value = '';
            document.getElementById('confirm-password').value = '';
            avatarInput.value = '';
            showMessage('Perfil actualizado com sucesso.', 'success');
        } catch (error) {
            showMessage(error.message);
        } finally {
            submitButton.disabled = false;
        }
    });

    loadProfile().catch(error => {
        showMessage(error.message);
    });
});
