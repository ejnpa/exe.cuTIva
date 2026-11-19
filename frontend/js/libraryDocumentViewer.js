(() => {
  document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('library-main') || typeof notesService === 'undefined') return;

    document.body.insertAdjacentHTML('beforeend', `
      <section class="library-viewer" id="library-document-modal" role="dialog" aria-modal="true" aria-labelledby="viewer-title" hidden>
        <div class="viewer-panel">
          <header class="viewer-header">
            <div class="viewer-brand" aria-hidden="true"><span class="viewer-mark">e.</span><span class="viewer-brand-name">exe.<b>cuTIva</b><small>leitor adaptado</small></span></div>
            <div class="viewer-heading">
              <h2 id="viewer-title" data-i18n="library-viewer-title">Visualizador do documento</h2>
              <p id="viewer-metadata"></p>
            </div>
            <div class="viewer-header-actions">
              <div class="viewer-font-options" role="group" aria-label="Tipo de letra do visualizador"><button class="viewer-font-toggle is-active" id="viewer-font-standard" type="button" aria-pressed="true" data-i18n="library-viewer-font-standard">Padrão</button><button class="viewer-font-toggle" id="viewer-font-dyslexic" type="button" aria-pressed="false">OpenDyslexic</button></div>
              <a class="viewer-download" id="viewer-download" href="#" download><span aria-hidden="true">download</span><span data-i18n="library-viewer-download">Descarregar Original</span></a>
              <button class="viewer-close" id="viewer-close" type="button" aria-label="Fechar visualizador"><span aria-hidden="true">close</span></button>
            </div>
          </header>
          <div class="viewer-layout">
            <section class="viewer-reading-area" aria-label="Leitura do documento">
              <div class="viewer-toolbar" aria-label="Controlos de leitura">
              <div class="viewer-page-controls" aria-label="Navegação de páginas indisponível para este formato">
                  <button type="button" disabled aria-label="Página anterior">chevron_left</button><span data-i18n="library-viewer-original">Documento original</span><button type="button" disabled aria-label="Página seguinte">chevron_right</button>
                </div>
                <div class="viewer-tools" aria-label="Controlos de visualização indisponíveis">
                  <button type="button" disabled aria-label="Diminuir zoom">remove</button><span>100%</span><button type="button" disabled aria-label="Aumentar zoom">add</button>
                </div>
              </div>
              <p class="viewer-status" id="viewer-status" role="status" aria-live="polite">A abrir o documento…</p>
              <div class="viewer-reading-canvas" id="viewer-reading-canvas" aria-live="polite" aria-busy="true"></div>
              <iframe class="viewer-document-frame" id="viewer-summary-frame" title="Resumo adaptado" hidden></iframe>
            </section>
            <aside class="viewer-assistance" aria-label="Assistência adaptada">
              <div class="viewer-assistance-heading"><div><span aria-hidden="true">neurology</span><h3 data-i18n="library-viewer-assistance">Assistência Adaptada</h3></div><span class="viewer-ai-badge">exe.IA</span></div>
              <div class="viewer-assistance-content">
                <section class="viewer-card" aria-labelledby="viewer-summary-title">
                  <div class="viewer-card-heading"><h4 id="viewer-summary-title"><span aria-hidden="true">auto_stories</span><span data-i18n="library-viewer-summary">Resumo Adaptado</span></h4><span class="viewer-state" id="viewer-summary-state" data-i18n="library-viewer-on-demand">Disponível por pedido</span></div>
                  <p data-i18n="library-viewer-summary-description">Gera uma versão adaptada do apontamento através da funcionalidade existente.</p>
                  <div class="viewer-card-actions"><button class="viewer-primary-action" id="viewer-summary-button" type="button"><span aria-hidden="true">auto_stories</span><span data-i18n="library-viewer-generate-summary">Gerar resumo</span></button><a class="viewer-icon-action" id="viewer-summary-download" href="#" download hidden aria-label="Descarregar resumo">file_download</a></div>
                </section>
                <section class="viewer-card" aria-labelledby="viewer-audio-title">
                  <div class="viewer-card-heading"><h4 id="viewer-audio-title"><span aria-hidden="true">record_voice_over</span><span data-i18n="library-viewer-audio">Leitura em Voz Alta</span></h4><span class="viewer-language-badge">PT-PT</span></div>
                  <p data-i18n="library-viewer-audio-description">Prepara o áudio do apontamento para reprodução.</p>
                  <button class="viewer-primary-action" id="viewer-audio-button" type="button"><span aria-hidden="true">play_arrow</span><span data-i18n="library-viewer-prepare-audio">Preparar áudio</span></button>
                  <audio class="viewer-audio-player" id="viewer-audio-player" controls preload="none" hidden aria-label="Leitura em voz alta do apontamento"></audio>
                </section>
                <button class="viewer-save-action" id="viewer-save-button" type="button" disabled><span aria-hidden="true">bookmark_add</span><span data-i18n="library-viewer-save">Adicionar artefacto à biblioteca</span></button>
                <div class="viewer-note"><span aria-hidden="true">verified_user</span><p data-i18n="library-viewer-note">As ações disponíveis dependem do acesso autorizado pela plataforma.</p></div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    `);
    window.AppLanguage?.applyToHTML();

    const modal = document.getElementById('library-document-modal');
    const readingCanvas = document.getElementById('viewer-reading-canvas');
    const summaryFrame = document.getElementById('viewer-summary-frame');
    const title = document.getElementById('viewer-title');
    const metadata = document.getElementById('viewer-metadata');
    const status = document.getElementById('viewer-status');
    const summaryButton = document.getElementById('viewer-summary-button');
    const summaryState = document.getElementById('viewer-summary-state');
    const summaryDownload = document.getElementById('viewer-summary-download');
    const audioButton = document.getElementById('viewer-audio-button');
    const audioPlayer = document.getElementById('viewer-audio-player');
    const saveButton = document.getElementById('viewer-save-button');
    const download = document.getElementById('viewer-download');
    const closeButton = document.getElementById('viewer-close');
    const standardFontButton = document.getElementById('viewer-font-standard');
    const dyslexicFontButton = document.getElementById('viewer-font-dyslexic');
    const state = { noteId: null, variant: 'original', artifact: null, summaryUrl: null, audioUrl: null, audioController: null, previousFocus: null, inertSiblings: [] };

    function open(noteId, noteTitle, trigger) {
      state.noteId = String(noteId);
      state.variant = 'original';
      state.artifact = null;
      state.previousFocus = trigger;
      title.textContent = noteTitle || 'Visualizador do documento';
      metadata.textContent = '';
      status.textContent = viewerText('library-viewer-loading', 'A abrir o documento…');
      summaryState.textContent = viewerText('library-viewer-on-demand', 'Disponível por pedido');
      summaryButton.disabled = false;
      summaryDownload.hidden = true;
      saveButton.disabled = true;
      state.audioController?.abort();
      state.audioController = null;
      if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
      state.audioUrl = null;
      audioPlayer.pause();
      audioPlayer.removeAttribute('src');
      audioPlayer.load();
      audioPlayer.hidden = true;
      download.href = `${API_BASE_URL}/notes/${encodeURIComponent(state.noteId)}/download`;
      readingCanvas.replaceChildren();
      readingCanvas.setAttribute('aria-busy', 'true');
      readingCanvas.hidden = false;
      summaryFrame.hidden = true;
      summaryFrame.src = 'about:blank';
      if (state.summaryUrl) URL.revokeObjectURL(state.summaryUrl);
      state.summaryUrl = null;
      setDyslexicFont(document.body.dataset.readingFont === 'opendyslexic' || document.body.classList.contains('font-dyslexic'));
      state.inertSiblings = [...document.body.children].filter(element => element !== modal).map(element => [element, element.inert]);
      state.inertSiblings.forEach(([element]) => { element.inert = true; });
      modal.hidden = false;
      document.body.classList.add('modal-open');
      closeButton.focus();
      loadReadableContent(state.noteId, noteTitle);
    }

    async function loadReadableContent(noteId, fallbackTitle) {
      const requestedId = String(noteId);
      try {
        const note = await notesService.read(requestedId);
        if (state.noteId !== requestedId) return;
        title.textContent = note.title || fallbackTitle || viewerText('library-viewer-title', 'Visualizador do documento');
        metadata.textContent = [note.subject, note.course, note.school].filter(Boolean).join(' · ');
        const hasText = renderReadablePages(note, fallbackTitle);
        if (hasText) status.textContent = '';
        else showOriginalFile(viewerText('library-viewer-original-fallback', 'Não foi possível extrair o texto. A mostrar o documento original.'));
      } catch (error) {
        if (state.noteId !== requestedId) return;
        console.error('Erro ao carregar o texto do apontamento:', error);
        showOriginalFile(viewerText('library-viewer-original-fallback', 'Não foi possível extrair o texto. A mostrar o documento original.'));
      }
    }

    function showOriginalFile(message) {
      readingCanvas.setAttribute('aria-busy', 'false');
      readingCanvas.hidden = true;
      summaryFrame.title = title.textContent || viewerText('library-viewer-title', 'Visualizador do documento');
      summaryFrame.hidden = false;
      summaryFrame.src = `${API_BASE_URL}/notes/${encodeURIComponent(state.noteId)}/view`;
      status.textContent = message;
      state.variant = 'original';
    }

    function renderReadablePages(note, fallbackTitle) {
      const content = typeof note.content === 'string' ? note.content.trim() : '';
      readingCanvas.replaceChildren();
      if (!content) {
        readingCanvas.setAttribute('aria-busy', 'false');
        return false;
      }
      const paragraphs = content.split(/\n+/).map(part => part.trim()).filter(Boolean);
      const chunks = [];
      for (let index = 0; index < paragraphs.length; index += 5) chunks.push(paragraphs.slice(index, index + 5));
      chunks.forEach((chunk, index) => {
        const page = document.createElement('article');
        page.className = 'viewer-paper';
        const pageHeader = document.createElement('div');
        pageHeader.className = 'viewer-paper-meta';
        const subject = document.createElement('span');
        subject.textContent = [note.school, note.course, note.subject].filter(Boolean).join(' · ') || viewerText('library-viewer-note-label', 'Apontamento');
        const pageNumber = document.createElement('span');
        pageNumber.textContent = `${index + 1} / ${chunks.length}`;
        pageHeader.append(subject, pageNumber);
        page.append(pageHeader);
        if (index === 0) {
          const heading = document.createElement('h3');
          heading.textContent = note.title || fallbackTitle || '';
          page.append(heading);
          const accent = document.createElement('span');
          accent.className = 'viewer-paper-accent';
          accent.setAttribute('aria-hidden', 'true');
          page.append(accent);
        }
        chunk.forEach(text => {
          const paragraph = document.createElement('p');
          paragraph.textContent = text;
          page.append(paragraph);
        });
        readingCanvas.append(page);
      });
      readingCanvas.setAttribute('aria-busy', 'false');
      return true;
    }

    function close() {
      modal.hidden = true;
      summaryFrame.src = 'about:blank';
      state.audioController?.abort();
      state.audioController = null;
      audioPlayer.pause();
      audioPlayer.removeAttribute('src');
      audioPlayer.load();
      if (state.summaryUrl) URL.revokeObjectURL(state.summaryUrl);
      if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
      state.summaryUrl = null;
      state.audioUrl = null;
      state.inertSiblings.forEach(([element, inert]) => { element.inert = inert; });
      state.inertSiblings = [];
      document.body.classList.remove('modal-open');
      state.noteId = null;
      state.artifact = null;
      if (state.previousFocus instanceof HTMLElement) state.previousFocus.focus();
    }

    async function generateSummary() {
      if (!state.noteId) return;
      summaryButton.disabled = true;
      summaryState.textContent = 'A gerar…';
      status.textContent = viewerText('library-viewer-generating', 'A gerar o resumo adaptado…');
      try {
        const blob = await notesService.adapt(state.noteId);
        if (state.summaryUrl) URL.revokeObjectURL(state.summaryUrl);
        state.summaryUrl = URL.createObjectURL(blob);
        state.variant = 'adapted';
        state.artifact = { kind: 'summary', variant: 'adapted' };
        readingCanvas.hidden = true;
        summaryFrame.hidden = false;
        summaryFrame.src = state.summaryUrl;
        summaryDownload.href = state.summaryUrl;
        summaryDownload.hidden = false;
        summaryState.textContent = viewerText('library-viewer-complete', 'Concluído');
        saveButton.disabled = false;
        status.textContent = viewerText('library-viewer-summary-ready', 'Resumo adaptado pronto.');
      } catch (error) {
        console.error('Erro ao gerar resumo adaptado:', error);
        summaryState.textContent = viewerText('library-viewer-failed', 'Não foi possível gerar');
        const detail = error instanceof Error ? error.message : '';
        status.textContent = [viewerText('library-viewer-summary-error', 'Não foi possível gerar o resumo adaptado.'), detail].filter(Boolean).join(' ');
        if (typeof window.showAlerts === 'function') {
          window.showAlerts(status.textContent, 'erro');
        }
      } finally {
        summaryButton.disabled = false;
      }
    }

    async function prepareAudio() {
      if (!state.noteId) return;
      const noteId = state.noteId;
      state.audioController?.abort();
      const controller = new AbortController();
      state.audioController = controller;
      audioButton.disabled = true;
      status.textContent = viewerText('library-viewer-audio-generating', 'A gerar o áudio adaptado…');
      try {
        // O percurso adaptado usa o texto selecionável do PDF e não depende do OCR.
        const audioBlob = await notesService.getAudio(noteId, 'adapted', controller.signal);
        if (state.noteId !== noteId || controller.signal.aborted) return;
        if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
        state.audioUrl = URL.createObjectURL(audioBlob);
        audioPlayer.src = state.audioUrl;
        audioPlayer.hidden = false;
        audioPlayer.load();
        state.variant = 'adapted';
        state.artifact = { kind: 'audio', variant: 'adapted' };
        saveButton.disabled = false;
        status.textContent = viewerText('library-viewer-audio-ready', 'Áudio pronto. Usa os controlos para o ouvir.');
      } catch (error) {
        if (error?.name === 'AbortError') return;
        console.error('Erro ao gerar áudio:', error);
        const detail = error instanceof Error ? error.message : '';
        status.textContent = [viewerText('library-viewer-audio-error', 'Não foi possível gerar o áudio.'), detail].filter(Boolean).join(' ');
        if (typeof window.showAlerts === 'function') window.showAlerts(status.textContent, 'erro');
      } finally {
        if (state.audioController === controller) state.audioController = null;
        audioButton.disabled = false;
      }
    }

    async function saveArtifact() {
      if (!state.noteId || !state.artifact) return;
      saveButton.disabled = true;
      status.textContent = viewerText('library-viewer-saving', 'A adicionar à biblioteca…');
      try {
        await notesService.saveArtifact(state.noteId, state.artifact.kind, state.artifact.variant);
        status.textContent = viewerText('library-viewer-saved', 'Artefacto adicionado à biblioteca.');
        if (typeof window.showAlerts === 'function') window.showAlerts(viewerText('library-viewer-saved-toast', 'Adicionado à biblioteca.'), 'sucesso');
        document.dispatchEvent(new CustomEvent('library:artifact-saved', { detail: { ...state.artifact } }));
      } catch (error) {
        console.error('Erro ao guardar artefacto:', error);
        const detail = error instanceof Error ? error.message : '';
        status.textContent = [viewerText('library-viewer-save-error', 'Não foi possível adicionar o artefacto à biblioteca.'), detail].filter(Boolean).join(' ');
        if (typeof window.showAlerts === 'function') window.showAlerts(status.textContent, 'erro');
      } finally {
        saveButton.disabled = false;
      }
    }

    function setDyslexicFont(enabled) {
      const preference = document.getElementById('chk-dyslexic');
      if (preference) {
        preference.checked = enabled;
        preference.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        document.body.dataset.readingFont = enabled ? 'opendyslexic' : 'default';
        document.body.classList.toggle('font-dyslexic', enabled);
      }
      dyslexicFontButton.setAttribute('aria-pressed', String(enabled));
      standardFontButton.setAttribute('aria-pressed', String(!enabled));
      dyslexicFontButton.classList.toggle('is-active', enabled);
      standardFontButton.classList.toggle('is-active', !enabled);
    }

    closeButton.addEventListener('click', close);
    summaryButton.addEventListener('click', generateSummary);
    audioButton.addEventListener('click', prepareAudio);
    saveButton.addEventListener('click', saveArtifact);
    standardFontButton.addEventListener('click', () => setDyslexicFont(false));
    dyslexicFontButton.addEventListener('click', () => setDyslexicFont(true));
    document.addEventListener('click', event => {
      const trigger = event.target.closest('[data-document-id]');
      if (!trigger) return;
      event.preventDefault();
      open(trigger.dataset.documentId, trigger.dataset.documentTitle, trigger);
    });
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    document.addEventListener('keydown', event => {
      if (modal.hidden) return;
      if (event.key === 'Escape') { close(); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...modal.querySelectorAll('button:not([disabled]), a[href]:not([hidden]), audio[controls]:not([hidden])')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  });
})();

function viewerText(key, fallback) {
  const value = window.AppLanguage?.get(key);
  return value && value !== key ? value : fallback;
}
