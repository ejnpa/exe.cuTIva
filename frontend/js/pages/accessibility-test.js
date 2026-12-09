(() => {
  const preview = document.querySelector('[data-accessibility-preview]');
  if (!preview) return;

  const choices = [...preview.querySelectorAll('[data-palette-choice]')];
  const announcement = preview.querySelector('[data-palette-announcement]');

  choices.forEach(button => {
    button.addEventListener('click', () => {
      const palette = button.dataset.paletteChoice;
      if (!['current', 'accessible'].includes(palette)) return;

      preview.dataset.palette = palette;
      choices.forEach(choice => {
        const selected = choice === button;
        choice.setAttribute('aria-pressed', String(selected));
        choice.classList.toggle('is-active', selected);
      });
      const messageKey = palette === 'accessible'
        ? 'a11y-test-accessible-announcement'
        : 'a11y-test-current-announcement';
      const fallback = palette === 'accessible'
        ? 'A mostrar a proposta de alto contraste.'
        : 'A mostrar a paleta atual.';
      announcement.textContent = window.AppLanguage?.get(messageKey) || fallback;
    });
  });

  document.addEventListener('app:language-ready', () => {
    if (!announcement) return;
    const key = preview.dataset.palette === 'accessible'
      ? 'a11y-test-accessible-announcement'
      : 'a11y-test-current-announcement';
    announcement.textContent = window.AppLanguage?.get(key) || announcement.textContent;
  });

  const form = preview.querySelector('[data-demo-form]');
  const email = form?.querySelector('#demo-email');
  const error = form?.querySelector('[data-field-error]');
  const success = form?.querySelector('[data-field-success]');
  const help = form?.querySelector('#demo-email-help');

  form?.addEventListener('submit', event => {
    event.preventDefault();
    const valid = email.validity.valid && email.value.trim().length > 0;
    email.setAttribute('aria-invalid', String(!valid));
    error.hidden = valid;
    success.hidden = !valid;
    email.setAttribute(
      'aria-describedby',
      valid ? help.id : help.id + ' ' + error.id,
    );
    if (!valid) email.focus();
  });
})();
