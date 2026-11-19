function getCurrentUser() {
    return localStorage.getItem('user');
}

async function logout() {
    try {
        await fetch(`${API_BASE_URL}/auth/logout`, { method: 'POST', credentials: 'include' });
    } finally {
        localStorage.removeItem('user');
        window.location.href = 'index.html';
    }
}

