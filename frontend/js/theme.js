// Estado de tema partilhado por todas as páginas. Executa no <head> para evitar flash de tema.
(() => {
    const root = document.documentElement;
    const validThemes = ['light', 'dark', 'colorblind'];
    let storedTheme = null;
    try {
        storedTheme = localStorage.getItem('theme_executiva')
            || localStorage.getItem('theme');
        if (!validThemes.includes(storedTheme)) {
            const owner = localStorage.getItem('user')?.trim().toLowerCase() || 'guest';
            const legacyTheme = localStorage.getItem(`exe-theme:${encodeURIComponent(owner)}`);
            storedTheme = validThemes.includes(legacyTheme) ? legacyTheme : null;
        }
    } catch {
        storedTheme = null;
    }

    function apply(theme, persist) {
        if (!validThemes.includes(theme)) return;
        root.dataset.theme = theme;
        root.classList.toggle('dark', theme === 'dark');
        root.classList.remove('light');
        if (persist) {
            try {
                localStorage.setItem('theme_executiva', theme);
                localStorage.setItem('theme', theme);
            } catch { /* O tema permanece aplicado nesta página. */ }
        }
        document.dispatchEvent(new CustomEvent('app:theme-change', { detail: { theme } }));
    }

    apply(storedTheme || 'light', false);
    window.AppTheme = {
        getTheme: () => root.dataset.theme || 'light',
        setTheme: theme => apply(theme, true),
    };
})();
