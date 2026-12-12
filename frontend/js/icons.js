// =============================================================================
// Ícones de traço simples (SVG em linha). Todos usam currentColor e são
// decorativos (aria-hidden): o texto ao lado ou o aria-label do botão é que
// diz o que fazem.
// =============================================================================

(() => {
    const svg = (paths, extra = '') =>
        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ${extra}>${paths}</svg>`;
    const big = (paths) =>
        `<svg viewBox="0 0 56 56" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

    window.Icons = {
        close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
        menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
        user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
        reading: svg('<path d="M3 19l5-14 5 14M5 14h6"/><path d="M15 19v-5.5a2.5 2.5 0 0 1 5 0V19M15 16h5"/>'),
        upload: svg('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
        download: svg('<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/>'),
        heart: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
        heartFill: svg('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor"/>'),
        flag: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
        back: svg('<path d="M15 5l-7 7 7 7"/>'),
        grid: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
        list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
        doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
        sparkle: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>'),
        headphones: svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>'),
        play: svg('<path d="M7 4l13 8-13 8z"/>'),
        pause: svg('<path d="M8 5v14M16 5v14"/>'),
        stop: svg('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
        library: svg('<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="M16.5 4.8l3.8-1 3.2 15.6-3.8 1z" transform="translate(-2 0)"/>'),
        trash: svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
        check: svg('<path d="M5 12l5 5 9-10"/>'),
        layers: svg('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
        eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
        scan: svg('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>'),
        lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),

        spacing: svg('<path d="M4 6h16M4 12h16M4 18h16"/><path d="M2 4v4M22 4v4"/>'),
        palette: svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-1-.8-1.4-.8-2.4 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4c0-4.6-4-8.4-9-8.4z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>'),

        // Ícones grandes dos cartões de categoria (estilo "ícone + rótulo").
        cat: {
            all: big('<path d="M28 8l5.6 12 13 1.4-9.7 8.8 2.8 12.8L28 36.4 16.3 43l2.8-12.8-9.7-8.8 13-1.4z"/>'),
            tech: big('<rect x="14" y="14" width="28" height="28" rx="4"/><rect x="21" y="21" width="14" height="14" rx="2"/><path d="M21 8v6M28 8v6M35 8v6M21 42v6M28 42v6M35 42v6M8 21h6M8 28h6M8 35h6M42 21h6M42 28h6M42 35h6"/>'),
            edu: big('<path d="M28 16c-5-4-12-5-20-4v30c8-1 15 0 20 4 5-4 12-5 20-4V12c-8-1-15 0-20 4z"/><path d="M28 16v30"/>'),
            health: big('<path d="M28 46S10 35 10 22a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 13-18 24-18 24z"/><path d="M14 28h8l3-6 5 12 3-6h9"/>'),
            business: big('<rect x="8" y="18" width="40" height="28" rx="4"/><path d="M21 18v-5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5M8 30h40"/>'),
            school: big('<path d="M6 22L28 10l22 12-22 12z"/><path d="M14 27v11c4 4 9 6 14 6s10-2 14-6V27M50 22v14"/>'),
            laptop: big('<rect x="12" y="12" width="32" height="22" rx="2"/><path d="M6 42h44"/>'),
            media: big('<rect x="8" y="12" width="40" height="28" rx="4"/><path d="M24 20v12l10-6z"/><path d="M18 46h20"/>'),
            book: big('<path d="M12 10h26a6 6 0 0 1 6 6v30H18a6 6 0 0 1-6-6z"/><path d="M12 40a6 6 0 0 1 6-6h26M20 18h16M20 24h12"/>'),
            year: big('<rect x="10" y="12" width="36" height="34" rx="4"/><path d="M10 22h36M19 8v8M37 8v8"/>'),
        },
    };
})();
