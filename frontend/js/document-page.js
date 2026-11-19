(() => {
  const playButton = document.getElementById('audio-play-btn');
  const playIcon = document.getElementById('audio-play-icon');
  if (playButton && playIcon) {
    playButton.setAttribute('aria-pressed', 'false');
    playButton.addEventListener('click', () => {
      const playing = playButton.getAttribute('aria-pressed') === 'true';
      playButton.setAttribute('aria-pressed', String(!playing));
      playIcon.textContent = playing ? 'play_arrow' : 'pause';
    });
  }

  const canvas = document.getElementById('reading-canvas');
  const dyslexicButton = document.getElementById('btn-font-dyslexic');
  const standardButton = document.getElementById('btn-font-standard');
  if (!canvas || !dyslexicButton || !standardButton) return;

  const preferenceToggle = () => document.getElementById('chk-dyslexic');
  const syncFont = () => {
    const enabled = document.body.dataset.readingFont === 'opendyslexic';
    dyslexicButton.setAttribute('aria-pressed', String(enabled));
    standardButton.setAttribute('aria-pressed', String(!enabled));
    canvas.classList.toggle('reading-canvas--dyslexic', enabled);
  };
  const setFont = enabled => {
    const toggle = preferenceToggle();
    if (toggle) {
      toggle.checked = enabled;
      toggle.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      document.body.dataset.readingFont = enabled ? 'opendyslexic' : 'default';
      document.body.classList.toggle('font-dyslexic', enabled);
    }
    syncFont();
  };
  document.addEventListener('shared:components-ready', syncFont);
  dyslexicButton.addEventListener('click', () => setFont(true));
  standardButton.addEventListener('click', () => setFont(false));
  syncFont();
})();
