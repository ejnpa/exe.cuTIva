// Define o tema antes de o navegador apresentar a página.
(()=>{
    const preferenceOwner =
    localStorage.getItem('user')?.trim().toLowerCase() || 'guest';
    const storageKey = `exe-theme:${encodeURIComponent(preferenceOwner)}`;
    const root = document.documentElement;
    const savedTheme = localStorage.getItem(storageKey);
    const systemPrefersDark = window.matchMedia
        && window.matchMedia('(prefers-color-scheme: dark)').matches;

    // Aplica o tema logo no carregamento da página.
    root.dataset.theme = savedTheme || (systemPrefersDark ? 'dark' : 'light');

    window.AppTheme = {
        getTheme() {
            return root.dataset.theme;
        },

        setTheme(theme){
            if (theme !== 'dark' && theme !== 'light') return;

            root.dataset.theme = theme;
            localStorage.setItem(storageKey, theme);
        },
    }
})();