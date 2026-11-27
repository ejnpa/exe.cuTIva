// Compatibilidade com páginas antigas: a implementação única do visualizador
// passou para documentViewer.js.
(() => {
  const currentScript = document.currentScript;
  const canonicalUrl = new URL('./components/documentViewer.js', currentScript?.src || window.location.href).href;
  const canonicalPath = new URL(canonicalUrl).pathname;
  const alreadyLoaded = [...document.scripts].some(script =>
    script.src && new URL(script.src, window.location.href).pathname === canonicalPath
  );
  if (alreadyLoaded) return;

  const script = document.createElement('script');
  script.src = canonicalUrl;
  document.head.append(script);
})();
