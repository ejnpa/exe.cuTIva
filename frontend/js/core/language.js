class LanguageManager {
    constructor() {
        if (LanguageManager.instance) {
            return LanguageManager.instance;
        }

        const supportedLang = ["pt-PT", "en"];
        const pathLang = window.location.pathname.match(
            /^\/(pt-PT|en)(?:\/|$)/
        )?.[1];
        const savedLang = localStorage.getItem('preferred_language');
        this.currentLang = pathLang || (supportedLang.includes(savedLang) ? savedLang : 'pt-PT');

        localStorage.setItem('preferred_language', this.currentLang);
        document.documentElement.lang = this.currentLang;


        this.dictionary = { };
        LanguageManager.instance = this;

    }

    async loadDictionary(){
        try{
            const response = await fetch(
                `/locales/${encodeURIComponent(this.currentLang)}.json?v=20261125-8`
            );

            if (!response.ok) throw new Error(`Erro ao carregar ficheiro de idioma: ${response.status}`);

            this.dictionary = await response.json();
            this.applyToHTML();
            document.dispatchEvent(new CustomEvent('app:language-ready'));
        }catch(error){
            console.error("Erro ao carregar ficheiro de idioma:", error)
        }
    };

    async setLanguage(lang) {
        if (!["pt-PT", "en"].includes(lang)) return;
        this.currentLang = lang;
        localStorage.setItem('preferred_language', lang);
        document.documentElement.lang = lang;
        // O Nginx do servidor serve as páginas no caminho /html/; não alterar
        // o URL para /pt-PT/ ou /en/, que atualmente redireciona para o início.
        await this.loadDictionary();
        
    }

    get(key) {
        return this.dictionary[key] || key;
    }

    applyToHTML() {
        document.querySelectorAll('[data-i18n]').forEach(element => {
            const key = element.getAttribute('data-i18n');
            const translation = this.get(key);

            if (
                element.tagName === 'INPUT' ||
                element.tagName === 'TEXTAREA'
            ){
                element.placeholder = translation;
            } else {
                element.innerHTML = translation;
            }
        });
    }
}

window.AppLanguage = new LanguageManager();
void window.AppLanguage.loadDictionary();
