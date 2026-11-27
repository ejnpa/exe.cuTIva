(() => {
  const SUMMARY_CACHE_TTL_MS = 30 * 60 * 1000;
  const summaryCache = new Map();
  const generatedAudioCache = new Map();

  const initializeDocumentViewer = () => {
    const isLibraryPage = Boolean(document.getElementById('library-main'));
    const isSubjectsPage = Boolean(document.querySelector('.subjects-page'));
    const isStandaloneViewerPage = document.body.hasAttribute('data-document-viewer-page');
    if ((!isLibraryPage && !isSubjectsPage && !isStandaloneViewerPage) || typeof notesService === 'undefined') return;

    document.body.insertAdjacentHTML('beforeend', `
      <section class="library-viewer" id="library-document-modal" role="dialog" aria-modal="true" aria-labelledby="viewer-title" hidden>
        <div class="viewer-panel viewer-panel-stitch">
          <header class="viewer-header">
            <div class="viewer-brand"><span class="viewer-mark" aria-hidden="true">e.</span><span class="viewer-brand-name">exe.<b>cuTIva</b><small data-i18n="library-viewer-brand-caption">Leitor adaptado</small></span></div>
            <div class="viewer-heading">
              <div class="viewer-title-row"><h1 id="viewer-title" data-i18n="library-viewer-title">Visualizador do documento</h1><span class="viewer-file-type">PDF</span></div>
              <p id="viewer-metadata" aria-label="Metadados do ficheiro"></p>
            </div>
            <div class="viewer-header-actions">
              <div class="viewer-font-options" role="group" aria-label="Tipo de letra do visualizador">
                <button class="viewer-font-toggle is-active" id="viewer-font-standard" type="button" aria-pressed="true" data-i18n="library-viewer-font-standard">Padrão</button>
                <button class="viewer-font-toggle" id="viewer-font-dyslexic" type="button" aria-pressed="false">OpenDyslexic</button>
              </div>
              <a class="viewer-download" id="viewer-download" href="#" download><span aria-hidden="true">download</span><span data-i18n="library-viewer-download">Descarregar original</span></a>
              <button class="viewer-close" id="viewer-close" type="button" aria-label="Fechar visualizador"><span aria-hidden="true">close</span></button>
            </div>
          </header>

          <div class="viewer-layout viewer-layout-stitch">
            <section class="viewer-reading-area" aria-label="Área de leitura do documento">
              <div class="viewer-tabs-row">
                <div class="viewer-tabs" role="tablist" aria-label="Visualização do documento">
                  <button class="viewer-tab is-active" id="viewer-tab-original" type="button" role="tab" aria-selected="true" aria-controls="viewer-panel-original" tabindex="0"><span aria-hidden="true">description</span><span data-i18n="library-viewer-tab-document">Documento original</span></button>
                  <button class="viewer-tab" id="viewer-tab-summary" type="button" role="tab" aria-selected="false" aria-controls="viewer-panel-summary" tabindex="-1" hidden><span aria-hidden="true">auto_stories</span><span data-i18n="library-viewer-tab-summary">Resumo</span><span class="viewer-tab-badge" id="viewer-summary-badge" data-i18n="library-viewer-ready-badge">Disponível</span></button>
                </div>
                <div class="viewer-toolbar" aria-label="Controlos de leitura"><span data-i18n="library-viewer-controls-unavailable">Controlos do PDF</span><button type="button" disabled aria-label="Página anterior">chevron_left</button><button type="button" disabled aria-label="Página seguinte">chevron_right</button><button type="button" disabled aria-label="Diminuir zoom">remove</button><span>100%</span><button type="button" disabled aria-label="Aumentar zoom">add</button></div>
              </div>
              <p class="viewer-status" id="viewer-status" role="status" aria-live="polite"></p>
              <div class="viewer-tab-panel viewer-document-panel" id="viewer-panel-original" role="tabpanel" aria-labelledby="viewer-tab-original" tabindex="0"><iframe class="viewer-document-frame" id="viewer-original-frame" title="Documento original" hidden></iframe></div>
              <div class="viewer-tab-panel viewer-summary-panel" id="viewer-panel-summary" role="tabpanel" aria-labelledby="viewer-tab-summary" tabindex="0" hidden>
                <div class="viewer-summary-result" id="viewer-summary-result" hidden><span class="viewer-summary-result-icon" aria-hidden="true">check</span><div class="viewer-summary-result-copy"><p data-i18n="library-viewer-summary-generated">Resumo gerado</p><span id="viewer-summary-result-options"></span></div></div>
                <p class="viewer-ai-warning" id="viewer-summary-ai-warning" data-i18n="library-viewer-summary-ai-warning" hidden>Este resumo foi gerado por IA. Confirma a informação com o apontamento original e fontes oficiais.</p>
                <div class="viewer-summary-empty" id="viewer-summary-empty"><span class="viewer-empty-icon" aria-hidden="true">auto_stories</span><h3 data-i18n="library-viewer-empty-title">Ainda não há um resumo</h3><p data-i18n="library-viewer-empty-description">Escolhe as opções e gera um resumo. Podes voltar ao original sem perder o resultado.</p><button class="viewer-primary-action" type="button" data-action="generate-summary"><span aria-hidden="true">auto_stories</span><span data-i18n="library-viewer-generate-summary">Gerar resumo</span></button></div>
                <div class="viewer-summary-progress" id="viewer-summary-progress" hidden><div class="viewer-summary-progress-header"><span class="viewer-spinner" aria-hidden="true"></span><div><h3 data-i18n="library-viewer-generating">A gerar o resumo…</h3><p data-i18n="library-viewer-generating-help">A analisar o apontamento. Podes voltar ao original enquanto o pedido termina.</p></div></div><div class="viewer-summary-progress-track" aria-hidden="true"><span></span></div></div>
                <iframe class="viewer-document-frame" id="viewer-summary-frame" title="Resumo" hidden></iframe><div class="viewer-summary-text" id="viewer-summary-text" hidden></div>
                <div class="viewer-summary-actions" id="viewer-summary-actions" hidden><a class="viewer-secondary-action" id="viewer-summary-download" href="#" download><span aria-hidden="true">download</span><span data-i18n="library-viewer-download-summary">Descarregar resumo</span></a><button class="viewer-primary-action" id="viewer-summary-save" type="button" disabled><span aria-hidden="true">bookmark_add</span><span data-i18n="library-viewer-save-summary">Guardar resumo na biblioteca</span></button></div>
              </div>
            </section>

            <aside class="viewer-assistance" aria-label="Assistência adaptada">
              <div class="viewer-assistance-heading"><div><span aria-hidden="true">neurology</span><h2 data-i18n="library-viewer-assistance">Assistência adaptada</h2></div><span class="viewer-ai-badge">exe.IA</span></div>
              <div class="viewer-assistance-content">
                <section class="viewer-card" aria-labelledby="viewer-summary-options-title"><div class="viewer-card-heading"><h3 id="viewer-summary-options-title"><span aria-hidden="true">tune</span><span data-i18n="library-viewer-summary-config-title">Configuração do resumo</span></h3><span class="viewer-state" id="viewer-summary-state" data-i18n="library-viewer-on-demand">Disponível por pedido</span></div><p data-i18n="library-viewer-summary-description">Escolhe as opções e gera um resumo do apontamento.</p>
                  <fieldset class="viewer-summary-options"><label for="summary-profile" data-i18n="summary-profile-label">Tipo de resumo</label><select id="summary-profile"><option value="standard" data-i18n="summary-profile-standard">Geral</option><option value="adhd" data-i18n="summary-profile-adhd">Adaptado a PHDA</option><option value="dyslexia" data-i18n="summary-profile-dyslexia">Adaptado a dislexia</option><option value="adhd_dyslexia" data-i18n="summary-profile-both">PHDA e dislexia</option></select><div class="viewer-option-pair"><div class="viewer-option-group"><label for="summary-language" data-i18n="summary-language-label">Idioma do resumo</label><select id="summary-language"><option value="pt-PT">Português (Portugal)</option><option value="en">English</option></select></div><div class="viewer-option-group"><label for="summary-length" data-i18n="summary-length-label">Extensão</label><select id="summary-length"><option value="short" data-i18n="summary-length-short">Curto</option><option value="medium" data-i18n="summary-length-medium">Médio</option><option value="detailed" data-i18n="summary-length-detailed">Detalhado</option></select></div></div><label class="viewer-check-option" for="summary-visual-descriptions"><input id="summary-visual-descriptions" type="checkbox"><span data-i18n="summary-include-visuals">Incluir descrição de gráficos e imagens</span></label><label class="viewer-check-option" for="summary-external-ocr"><input id="summary-external-ocr" type="checkbox" aria-describedby="summary-external-ocr-help"><span data-i18n="summary-external-ocr-label">Quando o OCR for necessário, autorizo o envio das páginas à Google Cloud.</span></label><p class="viewer-field-help" id="summary-external-ocr-help" data-i18n="summary-external-ocr-help">Sem esta autorização, o OCR usa apenas o serviço local disponível.</p></fieldset>
                  <button class="viewer-primary-action viewer-generate-action" id="viewer-summary-button" type="button" aria-busy="false"><span class="viewer-summary-button-icon" id="viewer-summary-button-icon" aria-hidden="true">auto_stories</span><span id="viewer-summary-button-label" data-i18n="library-viewer-generate-summary">Gerar resumo</span><span class="viewer-button-spinner" id="viewer-summary-button-spinner" aria-hidden="true" hidden></span></button>
                </section>
                <section class="viewer-card" aria-labelledby="viewer-audio-title"><div class="viewer-card-heading"><h3 id="viewer-audio-title"><span aria-hidden="true">record_voice_over</span><span data-i18n="library-viewer-audio">Leitura em voz alta</span></h3></div><p data-i18n="library-viewer-audio-description">O Edge TTS gera o áudio e mantém-no em cache. Não é guardado na biblioteca.</p><button class="viewer-primary-action viewer-read-action" id="viewer-read-note" type="button" aria-pressed="false"><span aria-hidden="true">volume_up</span><span data-i18n="library-viewer-read-note">Ler apontamento</span></button><audio class="viewer-audio-player" id="viewer-read-audio" controls controlslist="nodownload" preload="none" aria-label="Áudio de leitura do apontamento" hidden></audio><p class="viewer-read-status" id="viewer-read-status" role="status" aria-live="polite"></p></section>
                <p class="viewer-note"><span aria-hidden="true">verified_user</span><span data-i18n="library-viewer-note">As ações disponíveis dependem do acesso autorizado pela plataforma.</span></p>
              </div>
            </aside>
          </div>
          <footer class="viewer-footer"><span data-i18n="library-viewer-keyboard-help">Navegação por teclado: Tab, Espaço e Escape</span><span data-i18n="library-viewer-footer-caption">exe.cuTIva · Leitor adaptado</span></footer>
        </div>
      </section>
    `);
    window.AppLanguage?.applyToHTML();

    const modal = document.getElementById('library-document-modal');
    const title = document.getElementById('viewer-title');
    const metadata = document.getElementById('viewer-metadata');
    const status = document.getElementById('viewer-status');
    const assistance = modal.querySelector('.viewer-assistance');
    const originalFrame = document.getElementById('viewer-original-frame');
    const summaryFrame = document.getElementById('viewer-summary-frame');
    const summaryText = document.getElementById('viewer-summary-text');
    const originalTab = document.getElementById('viewer-tab-original');
    const summaryTab = document.getElementById('viewer-tab-summary');
    const originalPanel = document.getElementById('viewer-panel-original');
    const summaryPanel = document.getElementById('viewer-panel-summary');
    const summaryBadge = document.getElementById('viewer-summary-badge');
    const summaryEmpty = document.getElementById('viewer-summary-empty');
    const summaryProgress = document.getElementById('viewer-summary-progress');
    const summaryResult = document.getElementById('viewer-summary-result');
    const summaryResultOptions = document.getElementById('viewer-summary-result-options');
    const summaryAiWarning = document.getElementById('viewer-summary-ai-warning');
    const summaryActions = document.getElementById('viewer-summary-actions');
    const summaryState = document.getElementById('viewer-summary-state');
    const summaryButton = document.getElementById('viewer-summary-button');
    const summaryButtonIcon = document.getElementById('viewer-summary-button-icon');
    const summaryButtonLabel = document.getElementById('viewer-summary-button-label');
    const summaryButtonSpinner = document.getElementById('viewer-summary-button-spinner');
    const summarySaveButton = document.getElementById('viewer-summary-save');
    const summaryDownload = document.getElementById('viewer-summary-download');
    const summaryProfile = document.getElementById('summary-profile');
    const summaryLanguage = document.getElementById('summary-language');
    const summaryLength = document.getElementById('summary-length');
    const summaryVisualDescriptions = document.getElementById('summary-visual-descriptions');
    const externalOcrConsent = document.getElementById('summary-external-ocr');
    const optionControls = [summaryProfile, summaryLanguage, summaryLength, summaryVisualDescriptions, externalOcrConsent];
    const readButton = document.getElementById('viewer-read-note');
    const readButtonLabel = readButton.querySelector('[data-i18n]');
    const readStatus = document.getElementById('viewer-read-status');
    const readAudio = document.getElementById('viewer-read-audio');
    readAudio.setAttribute('aria-label', viewerText('library-viewer-audio-player', 'Áudio de leitura do apontamento'));
    document.addEventListener('app:language-ready', () => {
      readAudio.setAttribute('aria-label', viewerText('library-viewer-audio-player', 'Áudio de leitura do apontamento'));
      setSummaryButtonLoading(summaryButton.disabled);
    });
    const download = document.getElementById('viewer-download');
    const closeButton = document.getElementById('viewer-close');
    const standardFontButton = document.getElementById('viewer-font-standard');
    const dyslexicFontButton = document.getElementById('viewer-font-dyslexic');
    const state = { noteId: null, summary: null, summaryUrl: null, summaryController: null, audioController: null, audioSession: 0, audioUrl: null, authenticated: false, previousFocus: null, inertSiblings: [], activeTab: 'original', sessionId: 0 };

    const isAuthenticated = () => {
      try { return typeof window.getCurrentUser === 'function' && Boolean(window.getCurrentUser()); }
      catch { return false; }
    };

    const optionsFromForm = () => ({
      profile: summaryProfile.value,
      output_language: summaryLanguage.value,
      length: summaryLength.value,
      include_visual_descriptions: summaryVisualDescriptions.checked,
      allow_external_ocr: externalOcrConsent.checked,
    });

    const cacheKey = (noteId, options) => JSON.stringify([noteId, options.profile, options.output_language, options.length, options.include_visual_descriptions, options.allow_external_ocr]);

    function setLabel(button, key, fallback) {
      const label = button?.querySelector('[data-label]') || button?.querySelector('span:last-child');
      if (label) label.textContent = viewerText(key, fallback);
    }

    function updateSummaryAvailability(ready) {
      summaryBadge.textContent = viewerText(ready ? 'library-viewer-ready-badge' : 'library-viewer-not-generated', ready ? 'Disponível' : 'Por gerar');
      summaryBadge.classList.toggle('is-ready', ready);
      summaryBadge.classList.remove('is-generating');
      summaryTab.hidden = !state.authenticated || !ready;
      summaryTab.setAttribute('aria-label', `${viewerText('library-viewer-tab-summary', 'Resumo')}: ${summaryBadge.textContent}`);
    }

    function setSummaryButtonLoading(loading) {
      summaryButton.disabled = loading;
      summaryButton.setAttribute('aria-busy', String(loading));
      summaryButton.classList.toggle('is-loading', loading);
      summaryButtonIcon.hidden = loading;
      summaryButtonSpinner.hidden = !loading;
      summaryButtonLabel.textContent = viewerText(
        loading ? 'library-viewer-summary-generating-button' : 'library-viewer-generate-summary',
        loading ? 'A gerar resumo…' : 'Gerar resumo'
      );
    }

    function setSummaryRecord(record) {
      if (state.summaryUrl) URL.revokeObjectURL(state.summaryUrl);
      state.summary = record;
      const hasPdf = record.blob instanceof Blob;
      summaryText.replaceChildren();
      if (hasPdf) {
        state.summaryUrl = URL.createObjectURL(record.blob);
        summaryFrame.src = state.summaryUrl;
        summaryFrame.hidden = false;
        summaryText.hidden = true;
        summaryDownload.href = state.summaryUrl;
        summaryDownload.hidden = false;
        summaryActions.hidden = false;
      } else {
        state.summaryUrl = null;
        summaryFrame.src = 'about:blank';
        summaryFrame.hidden = true;
        const paragraphs = String(record.text || '').split(/\n\s*\n/).filter(Boolean);
        for (const paragraphText of paragraphs) {
          const paragraph = document.createElement('p');
          paragraph.textContent = paragraphText;
          summaryText.append(paragraph);
        }
        summaryText.hidden = false;
        summaryDownload.removeAttribute('href');
        summaryDownload.hidden = true;
        summaryActions.hidden = true;
      }
      summaryEmpty.hidden = true;
      summaryProgress.hidden = true;
      summaryResult.hidden = false;
      summaryAiWarning.hidden = false;
      summaryResult.querySelector('.viewer-summary-result-copy p').textContent = viewerText(
        record.saved ? 'library-viewer-saved-summary-label' : 'library-viewer-summary-generated',
        record.saved ? 'Resumo guardado na biblioteca' : 'Resumo gerado'
      );
      summaryResultOptions.textContent = record.saved && !record.blob
        ? viewerText('library-viewer-saved-badge', 'Guardado na biblioteca')
        : [summaryProfile.selectedOptions[0]?.textContent, summaryLanguage.selectedOptions[0]?.textContent].filter(Boolean).join(' · ');
      summarySaveButton.disabled = Boolean(record.saved);
      setLabel(summarySaveButton, record.saved ? 'library-viewer-saved-summary-label' : 'library-viewer-save-summary', record.saved ? 'Resumo guardado' : 'Guardar resumo na biblioteca');
      updateSummaryAvailability(true);
      summaryState.textContent = viewerText(record.saved ? 'library-viewer-saved-badge' : 'library-viewer-complete', record.saved ? 'Guardado' : 'Concluído');
    }

    function setReadButtonState(key, fallback, pressed) {
      readButtonLabel.textContent = viewerText(key, fallback);
      readButton.setAttribute('aria-pressed', String(pressed));
    }

    function releaseReadAudio() {
      state.audioSession += 1;
      state.audioController?.abort();
      state.audioController = null;
      readAudio.pause();
      readAudio.removeAttribute('src');
      readAudio.load();
      if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
      state.audioUrl = null;
      readAudio.hidden = true;
      readButton.disabled = false;
      readButton.removeAttribute('aria-busy');
      setReadButtonState('library-viewer-read-note', 'Ler apontamento', false);
      readStatus.textContent = '';
    }

    async function playCachedAudio(blob, session) {
      if (session !== state.audioSession) return;
      if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
      state.audioUrl = URL.createObjectURL(blob);
      readAudio.src = state.audioUrl;
      readAudio.hidden = false;
      readAudio.load();
      try {
        await readAudio.play();
      } catch (error) {
        if (session !== state.audioSession) return;
        setReadButtonState('library-viewer-audio-replay', 'Reproduzir áudio', false);
        readStatus.textContent = error?.name === 'NotAllowedError'
          ? viewerText('library-viewer-audio-ready', 'Áudio pronto. Usa os controlos do leitor para começar a reprodução.')
          : viewerText('library-viewer-audio-playback-error', 'O áudio foi gerado, mas não foi possível reproduzi-lo. Usa os controlos do leitor.');
      }
    }

    async function toggleReadAloud() {
      if (state.audioController) {
        const controller = state.audioController;
        state.audioSession += 1;
        state.audioController = null;
        controller.abort();
        readButton.removeAttribute('aria-busy');
        setReadButtonState('library-viewer-read-note', 'Ler apontamento', false);
        readStatus.textContent = viewerText('library-viewer-audio-cancelled', 'Geração de áudio cancelada.');
        return;
      }

      if (readAudio.src) {
        if (!readAudio.paused) {
          readAudio.pause();
          return;
        }
        if (readAudio.ended) readAudio.currentTime = 0;
        try {
          await readAudio.play();
        } catch {
          readStatus.textContent = viewerText('library-viewer-audio-playback-error', 'Não foi possível iniciar a reprodução. Usa os controlos do leitor.');
        }
        return;
      }

      if (!state.noteId) return;
      const noteId = state.noteId;
      const session = ++state.audioSession;
      const cachedAudio = generatedAudioCache.get(noteId);
      if (cachedAudio) {
        await playCachedAudio(cachedAudio, session);
        return;
      }

      const controller = new AbortController();
      state.audioController = controller;
      readButton.setAttribute('aria-busy', 'true');
      setReadButtonState('library-viewer-audio-cancel-action', 'Cancelar geração', true);
      readStatus.textContent = viewerText('library-viewer-audio-generating-status', 'A gerar a voz. O áudio será mantido apenas em cache e não será guardado na biblioteca.');

      try {
        const audioBlob = await notesService.generateAudio(noteId, {audio_type: 'original'}, controller.signal);
        if (session !== state.audioSession || state.noteId !== noteId || controller.signal.aborted) return;
        generatedAudioCache.set(noteId, audioBlob);
        while (generatedAudioCache.size > 3) {
          generatedAudioCache.delete(generatedAudioCache.keys().next().value);
        }
        readStatus.textContent = '';
        await playCachedAudio(audioBlob, session);
      } catch (error) {
        if (session !== state.audioSession || error?.name === 'AbortError') return;
        setReadButtonState('library-viewer-read-note', 'Ler apontamento', false);
        readStatus.textContent = error instanceof Error
          ? error.message
          : viewerText('library-viewer-audio-error', 'Não foi possível gerar o áudio. Tenta novamente.');
      } finally {
        if (session === state.audioSession) {
          state.audioController = null;
          readButton.removeAttribute('aria-busy');
        }
      }
    }
    function switchTab(target, focusTab = false) {
      if (target === 'summary' && summaryTab.hidden) return;
      if (target === 'summary' && !state.summary && !summaryProgress.hidden) {
        // Keep the summary tab available while the request runs.
      }
      state.activeTab = target;
      const showSummary = target === 'summary';
      originalTab.setAttribute('aria-selected', String(!showSummary));
      originalTab.tabIndex = showSummary ? -1 : 0;
      summaryTab.setAttribute('aria-selected', String(showSummary));
      summaryTab.tabIndex = showSummary ? 0 : -1;
      originalTab.classList.toggle('is-active', !showSummary);
      summaryTab.classList.toggle('is-active', showSummary);
      originalPanel.hidden = showSummary;
      summaryPanel.hidden = !showSummary;
      if (focusTab) (showSummary ? summaryTab : originalTab).focus();
    }

    function isVisible(element) {
      return !element.closest('[hidden]') && element.getClientRects().length > 0;
    }

    function open(noteId, noteTitle, trigger, { savedSummary = null, initialTab = 'original' } = {}) {
      releaseReadAudio();
      state.summaryController?.abort();
      state.sessionId += 1;
      state.noteId = String(noteId);
      state.authenticated = isAuthenticated();
      state.previousFocus = trigger?.hidden
        ? document.getElementById('document-page-status')
        : trigger;
      title.textContent = noteTitle || viewerText('library-viewer-title', 'Visualizador do documento');
      metadata.textContent = [
        trigger?.dataset.documentSubject,
        trigger?.dataset.documentCourse,
        trigger?.dataset.documentYear,
        trigger?.dataset.documentSchool,
      ].filter(Boolean).join(' · ');
      status.textContent = '';
      summaryProfile.value = 'adhd';
      summaryLanguage.value = window.AppLanguage?.currentLang || 'pt-PT';
      summaryLength.value = 'medium';
      summaryVisualDescriptions.checked = false;
      externalOcrConsent.checked = false;
      optionControls.forEach(control => { control.disabled = false; });
      summaryEmpty.hidden = false;
      summaryProgress.hidden = true;
      summaryActions.hidden = true;
      summaryPanel.setAttribute('aria-busy', 'false');
      summaryResult.hidden = true;
      summaryAiWarning.hidden = true;
      summaryFrame.hidden = true;
      summaryFrame.src = 'about:blank';
      summaryText.hidden = true;
      summaryText.replaceChildren();
      summaryDownload.hidden = true;
      summarySaveButton.disabled = true;
      setLabel(summarySaveButton, 'library-viewer-save-summary', 'Guardar resumo na biblioteca');
      updateSummaryAvailability(false);
      summaryState.textContent = viewerText('library-viewer-on-demand', 'Disponível por pedido');
      setSummaryButtonLoading(false);
      const authenticated = state.authenticated;
      assistance.hidden = !authenticated;
      download.hidden = !authenticated;
      download.href = `${API_BASE_URL}/notes/${encodeURIComponent(state.noteId)}/download`;
      originalFrame.src = `${API_BASE_URL}/notes/${encodeURIComponent(state.noteId)}/view`;
      originalFrame.hidden = false;
      readStatus.textContent = '';

      const cached = [...summaryCache.entries()].reverse().find(([key, record]) => {
        if (Date.now() - record.timestamp > SUMMARY_CACHE_TTL_MS) { summaryCache.delete(key); return false; }
        return record.noteId === state.noteId;
      });
      if (cached) {
        const record = cached[1];
        summaryProfile.value = record.options.profile;
        summaryLanguage.value = record.options.output_language;
        summaryLength.value = record.options.length;
        summaryVisualDescriptions.checked = record.options.include_visual_descriptions;
        externalOcrConsent.checked = record.options.allow_external_ocr;
        setSummaryRecord(record);
      } else {
        if (state.summaryUrl) URL.revokeObjectURL(state.summaryUrl);
        state.summaryUrl = null;
        state.summary = null;
      }
      if (savedSummary?.result_text) {
        setSummaryRecord({ noteId: state.noteId, text: savedSummary.result_text, timestamp: Date.now(), saved: true });
      }
      setDyslexicFont(document.body.dataset.readingFont === 'opendyslexic' || document.body.classList.contains('font-dyslexic'));
      state.inertSiblings = [...document.body.children].filter(element => element !== modal).map(element => [element, element.inert]);
      state.inertSiblings.forEach(([element]) => { element.inert = true; });
      modal.hidden = false;
      document.body.classList.add('modal-open');
      switchTab(initialTab === 'summary' && state.summary ? 'summary' : 'original');
      closeButton.focus();
    }

    function close() {
      releaseReadAudio();
      state.sessionId += 1;
      state.summaryController?.abort();
      state.summaryController = null;
      modal.hidden = true;
      originalFrame.src = 'about:blank';
      summaryFrame.src = 'about:blank';
      if (state.summaryUrl) URL.revokeObjectURL(state.summaryUrl);
      state.summaryUrl = null;
      state.summary = null;
      state.inertSiblings.forEach(([element, inert]) => { element.inert = inert; });
      state.inertSiblings = [];
      document.body.classList.remove('modal-open');
      state.noteId = null;
      if (state.previousFocus instanceof HTMLElement) state.previousFocus.focus();
    }

    async function generateSummary() {
      if (!state.noteId || summaryButton.disabled) return;
      const noteId = state.noteId;
      const sessionId = state.sessionId;
      const options = optionsFromForm();
      const key = cacheKey(noteId, options);
      const cached = summaryCache.get(key);
      if (cached && Date.now() - cached.timestamp <= SUMMARY_CACHE_TTL_MS) {
        setSummaryRecord(cached);
        switchTab('summary');
        return;
      }

      const controller = new AbortController();
      state.summaryController?.abort();
      state.summaryController = controller;
      setSummaryButtonLoading(true);
      optionControls.forEach(control => { control.disabled = true; });
      summaryEmpty.hidden = true;
      summaryProgress.hidden = false;
      summaryActions.hidden = true;
      summaryResult.hidden = true;
      summaryAiWarning.hidden = true;
      summaryFrame.hidden = true;
      summaryPanel.setAttribute('aria-busy', 'true');
      summaryState.textContent = viewerText('library-viewer-generating', 'A gerar…');
      status.textContent = '';
      try {
        const blob = await notesService.adapt(noteId, options, controller.signal);
        if (state.noteId !== noteId || state.sessionId !== sessionId || controller.signal.aborted) return;
        const record = { noteId, blob, options, timestamp: Date.now(), saved: false };
        summaryCache.set(key, record);
        setSummaryRecord(record);
        summaryPanel.setAttribute('aria-busy', 'false');
        switchTab('summary');
      } catch (error) {
        if (error?.name === 'AbortError') return;
        console.error('Erro ao gerar resumo:', error);
        if (state.noteId !== noteId || state.sessionId !== sessionId) return;
        const previousSummary = state.summary;
        summaryProgress.hidden = true;
        if (previousSummary) setSummaryRecord(previousSummary);
        else summaryEmpty.hidden = false;
        summaryPanel.setAttribute('aria-busy', 'false');
        summaryState.textContent = viewerText('library-viewer-failed', 'Não foi possível gerar');
        updateSummaryAvailability(false);
        const detail = error instanceof Error ? error.message : '';
        status.textContent = [viewerText('library-viewer-summary-error', 'Não foi possível gerar o resumo.'), detail].filter(Boolean).join(' ');
      } finally {
        if (state.noteId === noteId && state.sessionId === sessionId && !controller.signal.aborted) summaryPanel.setAttribute('aria-busy', 'false');
        if (state.summaryController === controller) state.summaryController = null;
        if (state.noteId === noteId && state.sessionId === sessionId) {
          setSummaryButtonLoading(false);
          optionControls.forEach(control => { control.disabled = false; });
        }
      }
    }

    async function saveArtifact(artifact, button, labelKey, fallbackLabel, savedKey, savedLabel, record) {
      if (!state.noteId || !artifact || button.disabled) return;
      const noteId = state.noteId;
      const sessionId = state.sessionId;
      button.disabled = true;
      setLabel(button, 'library-viewer-saving', 'A guardar na biblioteca…');
      status.textContent = viewerText('library-viewer-saving', 'A guardar na biblioteca…');
      try {
        await notesService.saveArtifact(noteId, artifact);
        if (record) record.saved = true;
        if (state.noteId === noteId && state.sessionId === sessionId) {
          setLabel(button, savedKey, savedLabel);
          status.textContent = viewerText('library-viewer-saved', 'Guardado na biblioteca.');
          if (typeof window.showAlerts === 'function') window.showAlerts(status.textContent, 'sucesso');
        }
        document.dispatchEvent(new CustomEvent('library:artifact-saved', { detail: { ...artifact } }));
      } catch (error) {
        console.error('Erro ao guardar artefacto:', error);
        if (state.noteId !== noteId || state.sessionId !== sessionId) return;
        const detail = error instanceof Error ? error.message : '';
        status.textContent = [viewerText('library-viewer-save-error', 'Não foi possível guardar na biblioteca.'), detail].filter(Boolean).join(' ');
        if (typeof window.showAlerts === 'function') window.showAlerts(status.textContent, 'erro');
        setLabel(button, labelKey, fallbackLabel);
        button.disabled = false;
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
    originalTab.addEventListener('click', () => switchTab('original'));
    summaryTab.addEventListener('click', () => switchTab('summary'));
    [originalTab, summaryTab].forEach((tab, index, tabs) => tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
      switchTab(nextIndex === 0 ? 'original' : 'summary', true);
    }));
    summaryButton.addEventListener('click', generateSummary);
    summaryEmpty.querySelector('[data-action="generate-summary"]').addEventListener('click', generateSummary);
    summarySaveButton.addEventListener('click', () => {
      if (!state.summary) return;
      const artifact = { kind: 'summary', variant: 'adapted', ...state.summary.options };
      void saveArtifact(artifact, summarySaveButton, 'library-viewer-save-summary', 'Guardar resumo na biblioteca', 'library-viewer-saved-summary-label', 'Resumo guardado', state.summary);
    });
    readButton.addEventListener('click', toggleReadAloud);
    readAudio.addEventListener('play', () => {
      setReadButtonState('library-viewer-audio-pause', 'Pausar leitura', true);
      readStatus.textContent = viewerText('library-viewer-audio-playing', 'A reproduzir o áudio do apontamento.');
    });
    readAudio.addEventListener('pause', () => {
      if (!readAudio.src || readAudio.ended || readAudio.currentTime === 0) return;
      setReadButtonState('library-viewer-audio-resume', 'Retomar leitura', false);
      readStatus.textContent = viewerText('library-viewer-audio-paused', 'Leitura pausada.');
    });
    readAudio.addEventListener('ended', () => {
      setReadButtonState('library-viewer-audio-replay', 'Reproduzir novamente', false);
      readStatus.textContent = viewerText('library-viewer-audio-complete', 'Leitura concluída.');
    });
    readAudio.addEventListener('error', () => {
      if (!readAudio.src) return;
      setReadButtonState('library-viewer-audio-replay', 'Tentar reproduzir novamente', false);
      readStatus.textContent = viewerText('library-viewer-audio-playback-error', 'Não foi possível reproduzir o áudio.');
    });
    standardFontButton.addEventListener('click', () => setDyslexicFont(false));
    dyslexicFontButton.addEventListener('click', () => setDyslexicFont(true));
    document.addEventListener('click', event => {
      const trigger = event.target.closest('[data-document-id]');
      if (!trigger) return;
      event.preventDefault();
      open(trigger.dataset.documentId, trigger.dataset.documentTitle, trigger);
    });
    document.addEventListener('document-viewer:open-saved-summary', event => {
      const { note, artifact, trigger } = event.detail || {};
      if (!note?.id || !artifact?.result_text || !trigger) return;
      open(note.id, note.title || artifact.note_title, trigger, { savedSummary: artifact, initialTab: 'summary' });
    });

    if (isStandaloneViewerPage) {
      const query = new URLSearchParams(window.location.search);
      const requestedNoteId = query.get('id') || query.get('note_id');
      const routeStatus = document.getElementById('document-page-status');
      if (!requestedNoteId) {
        if (routeStatus) routeStatus.textContent = viewerText(
          'document-route-missing-id',
          'Não foi indicado um ficheiro para visualizar. Abre um apontamento pela Biblioteca ou por Explorar Materiais.'
        );
      } else {
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.hidden = true;
        trigger.dataset.documentId = requestedNoteId;
        trigger.dataset.documentTitle = viewerText('library-viewer-title', 'Visualizador do documento');
        document.body.append(trigger);
        trigger.click();
        trigger.remove();

        notesService.getById(requestedNoteId).then(note => {
          if (state.noteId !== requestedNoteId) return;
          title.textContent = note.title || viewerText('library-viewer-title', 'Visualizador do documento');
          metadata.textContent = [note.subject, note.course, note.year, note.school].filter(Boolean).join(' · ');
        }).catch(error => {
          console.warn('Não foi possível carregar os metadados do apontamento:', error);
        });
      }
    }
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    document.addEventListener('keydown', event => {
      if (modal.hidden) return;
      if (event.key === 'Escape') { close(); return; }
      if (event.key !== 'Tab') return;
      const focusable = [...modal.querySelectorAll('button:not([disabled]), a[href]:not([hidden]), select:not([disabled]), input:not([disabled]), iframe:not([hidden])')].filter(isVisible);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeDocumentViewer, { once: true });
  else initializeDocumentViewer();
})();

function viewerText(key, fallback) {
  const value = window.AppLanguage?.get(key);
  return value && value !== key ? value : fallback;
}
