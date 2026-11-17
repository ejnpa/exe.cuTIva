(() => {
    const preferences = localStorage.getItem('user')?.trim().toLowerCase() || 'guest';

    const storageKey = `exe-them:${encodeURIComponent(preferences)}` ;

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

                font: ['default', 'opendyslexic'].includes(saved.font)
                    ? saved.font : defaults.font,
            };
        }catch {
            return {...defaults};
        }
    }

    function saveOptions(options){
        localStorage.setItem(storageKey, JSON.stringify(options));
    }

    // Mantém um único estado em memória para todos os controlos e páginas.
    let options = loadOptions();

    function applyOptions(options) {
        // Aplica a preferência guardada à página atual.
        document.body.dataset.readingSize = options.size;
        document.body.dataset.readingSpacing = options.spacing;
        document.body.dataset.readingAlign = options.alignLeft ? 'left' : 'default';
        document.body.dataset.readingFont = options.font;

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
        if (fontButton) options.font = fontButton.dataset.readingFont;

        saveOptions(options);
        applyOptions(options);
    });

    // A checkbox nativa continua responsável pelo estado e pela acessibilidade.
    document.addEventListener('change', event => {
        const checkbox = event.target;
        if (!(checkbox instanceof HTMLInputElement) || checkbox.id !== 'reading-align-left') return;

        options.alignLeft = checkbox.checked;
        saveOptions(options);
        applyOptions(options);
    });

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
