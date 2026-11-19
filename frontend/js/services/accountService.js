const accountService = {
    async getProfile() {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            credentials: 'include',
        });
        const data = await readAccountResponse(response, 'Não foi possível carregar a conta.');
        return data;
    },

    async updateProfile(formData) {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            method: 'PATCH',
            credentials: 'include',
            body: formData,
        });
        return readAccountResponse(response, 'Não foi possível guardar as alterações.');
    },
};

async function readAccountResponse(response, fallbackMessage) {
    let data = {};
    try {
        data = await response.json();
    } catch {
        // Algumas respostas de erro não incluem JSON.
    }

    if (response.status === 401) {
        const error = new Error('A sessão expirou. Inicia sessão novamente.');
        error.status = 401;
        throw error;
    }
    if (!response.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : fallbackMessage);
    }
    return data;
}
