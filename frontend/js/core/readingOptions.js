(() => {
    let preferences = 'guest';
    try {
        preferences = localStorage.getItem('user')?.trim().toLowerCase() || 'guest';
    } catch {
        // Usa preferências de visitante quando o armazenamento não está acessível.
    }

    const storageKey = `exe-them:${encodeURIComponent(preferences)}` ;

    const supportedFonts = ['default', 'arial', 'verdana', 'helvetica', 'courier', 'cmu-serif', 'opendyslexic'];
    const defaults = {
        size: 'normal',
        spacing: 'normal',
        alignLeft: false,
        font: 'default'
    }

    function loadOptions(){
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey));
            return {
                size: ['normal', 'large'].includes(saved.size)
                    ?saved.size : defaults.size,
                spacing: ['normal', 'wide'].includes(saved.spacing)
                    ?saved.spacing : defaults.spacing,
                alignLeft: saved.alignLeft === true,

                font: supportedFonts.includes(saved.font)
                    ? saved.font : defaults.font,
            };
        }catch {
            return {...defaults};
        }
    }

    function saveOptions(options){
        try {
            localStorage.setItem(storageKey, JSON.stringify(options));
        } catch {
            // A preferência continua aplicada até a página ser fechada.
        }
    }

    // Mantém um único estado em memória para todos os controlos e páginas.
    let options = loadOptions();

    function applyOptions(options) {
        // Aplica a preferência guardada à página atual.
        document.body.dataset.readingSize = options.size;
        document.body.dataset.readingSpacing = options.spacing;
        document.body.dataset.readingAlign = options.alignLeft ? 'left' : 'default';
        document.body.dataset.readingFont = options.font;
        document.body.classList.toggle('text-large', options.size === 'large');
        document.body.classList.toggle('spacing-wide', options.spacing === 'wide');
        document.body.classList.toggle('font-dyslexic', options.font === 'opendyslexic');

        const dyslexicToggle = document.getElementById('chk-dyslexic');
        const largeTextToggle = document.getElementById('chk-large-text');
        const spacingToggle = document.getElementById('chk-line-spacing');
        if (dyslexicToggle) dyslexicToggle.checked = options.font === 'opendyslexic';
        if (largeTextToggle) largeTextToggle.checked = options.size === 'large';
        if (spacingToggle) spacingToggle.checked = options.spacing === 'wide';

        // Sincroniza o estado visual dos controlos, quando estão nesta página.
        document.querySelectorAll('[data-reading-size]').forEach(button => {
            button.setAttribute(
                'aria-pressed',
                String(button.dataset.readingSize === options.size)
            );
        });

        document.querySelectorAll('[data-reading-spacing]').forEach(button => {
            button.setAttribute(
                'aria-pressed',
                String(button.dataset.readingSpacing === options.spacing)
            );
        });

        document.querySelectorAll('[data-reading-font]').forEach(button =>{
            button.setAttribute(
                'aria-pressed',
                String(button.dataset.readingFont === options.font)
            );
        });

        document.querySelectorAll('[data-reading-font-select]').forEach(select => {
            select.value = options.font;
        });

        const alignCheckBox = document.getElementById('reading-align-left');
        if (alignCheckBox){
            alignCheckBox.checked = options.alignLeft;
        }
    }

    function initReadingOptions() {
        // Restaura as escolhas guardadas quando a página é carregada.
        applyOptions(options);
    }

    // Os listeners são delegados no documento, logo também funcionam se o
    // cabeçalho/menu partilhado for inserido depois de este ficheiro carregar.
    document.addEventListener('click', event => {
        const clickedElement = event.target;
        if (!(clickedElement instanceof Element)) return;

        const sizeButton = clickedElement.closest('[data-reading-size]');
        const spacingButton = clickedElement.closest('[data-reading-spacing]');
        const fontButton = clickedElement.closest('[data-reading-font]');

        if (!sizeButton && !spacingButton && !fontButton) return;

        if (sizeButton) options.size = sizeButton.dataset.readingSize;
        if (spacingButton) options.spacing = spacingButton.dataset.readingSpacing;
        if (fontButton && supportedFonts.includes(fontButton.dataset.readingFont)) options.font = fontButton.dataset.readingFont;

        saveOptions(options);
        applyOptions(options);
    });

    // Mantém os controlos booleanos existentes para tamanho, espaçamento e alinhamento.
    document.addEventListener('change', event => {
        const checkbox = event.target;
        if (!(checkbox instanceof HTMLInputElement)) return;
        if (checkbox.id === 'reading-align-left') {
            options.alignLeft = checkbox.checked;
        } else if (checkbox.id === 'chk-large-text') {
            options.size = checkbox.checked ? 'large' : 'normal';
        } else if (checkbox.id === 'chk-line-spacing') {
            options.spacing = checkbox.checked ? 'wide' : 'normal';
        } else {
            return;
        }
        saveOptions(options);
        applyOptions(options);
    });

    document.addEventListener('change', event => {
        const select = event.target;
        if (!(select instanceof HTMLSelectElement) || !select.matches('[data-reading-font-select]')) return;
        if (!supportedFonts.includes(select.value)) return;
        options.font = select.value;
        saveOptions(options);
        applyOptions(options);
    });

    window.ReadingOptions = {
        get: () => ({ ...options }),
        setFont(font) {
            if (!supportedFonts.includes(font)) return;
            options.font = font;
            saveOptions(options);
            applyOptions(options);
        },
        sync: () => applyOptions(options),
    };

    document.addEventListener('shared:components-ready', initReadingOptions);

    // Executa depois de o DOM estar pronto; as preferências guardadas
    // são aplicadas em todas as páginas, mas só se editam no perfil.
    if (document.readyState === 'loading'){
        document.addEventListener('DOMContentLoaded', initReadingOptions, {
            once: true,
        });
    }else{
        initReadingOptions();
    }
})();
