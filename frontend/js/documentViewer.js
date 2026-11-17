document.addEventListener('DOMContentLoaded', () => {
    document.body.insertAdjacentHTML('beforeend', `
        <section
            id="document-modal"
            class="document-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-modal-title"
            hidden
        >
            <div class="document-modal__panel">
                <header class="document-modal__header">
                    <h2 id="document-modal-title">Documento</h2>
                    <button
                        class="document-modal__close"
                        type="button"
                        aria-label="Fechar documento"
                    >×</button>
                 </header>  
                  <nav id="document-modal-actions" class="document-modal__toolbar" hidden>
    <button id="document-show-original" type="button">
        Ver original
    </button>

    <button id="document-generate-summary" type="button">
        Gerar resumo
    </button>

    <button id="document-generate-audio" type="button">
        Gerar áudio
    </button>

    <button id="document-save-library" type="button" disabled>
        Adicionar à biblioteca
    </button>
</nav>

<p id="document-modal-status" role="status" aria-live="polite"></p>

<div id="document-audio-container" hidden>
    <audio id="document-audio-player" controls></audio>
</div>

                

                <iframe
                    id="document-modal-frame"
                    title="Visualizador do documento"
                ></iframe>
            </div>
        </section>
    `);

    const modal = document.getElementById('document-modal');
    const title = document.getElementById('document-modal-title');
    const frame = document.getElementById('document-modal-frame');
    const actions = document.getElementById('document-modal-actions');
    const status = document.getElementById('document-modal-status');
    const audioContainer = document.getElementById('document-audio-container');
    const audioPlayer = document.getElementById('document-audio-player');

    const closeButton = document.querySelector('.document-modal__close');
    const originalButton = document.getElementById('document-show-original');
    const summaryButton = document.getElementById('document-generate-summary');
    const audioButton = document.getElementById('document-generate-audio');
    const saveButton = document.getElementById('document-save-library');

    const viewerState = {
        noteId: null,
        variant: 'original',
        summaryUrl: null,
        artifact: null,
        previousFocus: null,
    };

    function isAuthenticated() {
        return typeof getCurrentUser === 'function'
            && Boolean(getCurrentUser());
    }

    function showMessage(message, type = 'sucesso') {
        if (typeof window.showAlerts === 'function') {
            window.showAlerts(message, type);
        } else {
            window.alert(message);
        }
    }

    function showOriginalDocument() {
        if (!viewerState.noteId) return;

        viewerState.variant = 'original';
        frame.src = `${API_BASE_URL}/notes/${encodeURIComponent(viewerState.noteId)}/view`;
        audioPlayer.pause();
        audioPlayer.removeAttribute('src');
        audioPlayer.load();
        audioContainer.hidden = true;
        status.textContent = '';
    }

    function openDocumentModal(noteId, noteTitle, opener) {
        viewerState.noteId = String(noteId);
        viewerState.variant = 'original';
        viewerState.artifact = null;
        viewerState.previousFocus = opener || document.activeElement;

        title.textContent = noteTitle || 'Documento';
        status.textContent = '';
        saveButton.disabled = true;

        actions.hidden = !isAuthenticated();

        audioPlayer.pause();
        audioPlayer.removeAttribute('src');
        audioPlayer.load();
        audioContainer.hidden = true;

        if (viewerState.summaryUrl) {
            URL.revokeObjectURL(viewerState.summaryUrl);
            viewerState.summaryUrl = null;
        }
        showOriginalDocument();

        modal.hidden = false;
        document.body.classList.add('modal-open');
        closeButton.focus();
    }

    function closeDocumentModal() {
        modal.hidden = true;
        document.body.classList.remove('modal-open');
        frame.src = 'about:blank';

        audioPlayer.pause();
        audioPlayer.removeAttribute('src');
        audioPlayer.load();
        audioContainer.hidden = true;

        if (viewerState.summaryUrl) {
            URL.revokeObjectURL(viewerState.summaryUrl);
            viewerState.summaryUrl = null;
        }

        viewerState.noteId = null;
        viewerState.artifact = null;
        status.textContent = '';

        if (viewerState.previousFocus instanceof HTMLElement) {
            viewerState.previousFocus.focus();
        }
    }

    async function generateSummary() {
        if (!viewerState.noteId || !isAuthenticated()) return;

        summaryButton.disabled = true;
        status.textContent = 'A gerar o resumo...';

        try {
            const summaryBlob = await notesService.adapt(viewerState.noteId);

            if (viewerState.summaryUrl) {
                URL.revokeObjectURL(viewerState.summaryUrl);
            }
            viewerState.summaryUrl = URL.createObjectURL(summaryBlob);
            viewerState.variant = 'adapted';
            frame.src = viewerState.summaryUrl;

            viewerState.artifact = {
                kind: 'summary',
                variant: 'adapted'
            };

            saveButton.disabled = false;
            status.textContent = 'Resumo gerado';
        } catch (error) {
            console.error('Erro ao gerar o resumo:', error);
            status.textContent = 'Não foi possível gerar o resumo.';
            showMessage('Não foi possível gerar o resumo.', 'erro');
        } finally {
            summaryButton.disabled = false;
        }
    }


    function generateTTS() {
        if (!viewerState.noteId || !isAuthenticated()) return;

        // Se estiver a ser mostrado o resumo, o áudio será da versão adaptada.
        audioPlayer.src = notesService.getAudioUrl(
            viewerState.noteId,
            viewerState.variant
        );

        audioPlayer.load();
        audioContainer.hidden = false;

        viewerState.artifact = {
            kind: 'audio',
            variant: viewerState.variant
        };
        saveButton.disabled = false;
        status.textContent = 'Áudio preparado. Usa os controlos para o ouvir.';
    }

    async function saveArtifact() {
        if (!viewerState.noteId || !viewerState.artifact || !isAuthenticated()) return;

        const artifactName = viewerState.artifact.kind === 'summary'
            ? 'resumo'
            : 'audio';

        const confirmed = window.confirm(
            `Queres adicionar este ${artifactName} à biblioteca?`
        );
        if (!confirmed) return;

        saveButton.disabled = true;
        status.textContent = 'A adicionar à biblioteca...';

        try {
            await notesService.saveArtifact(
                viewerState.noteId,
                viewerState.artifact.kind,
                viewerState.artifact.variant
            );
            status.textContent = 'Adicionado à biblioteca.';
            showMessage('Adicionado à biblioteca.', 'sucesso');
        } catch (error) {
            console.error('Erro ao guardar na biblioteca:', error);
            status.textContent = 'Não foi possível guardar na biblioteca.';
            showMessage('Não foi possível guardar na biblioteca.', 'erro');
        } finally {
            saveButton.disabled = false
        }
    }

    // Os botões do modal são ligados aqui, evitando handlers inline no HTML.
    closeButton.addEventListener('click', closeDocumentModal);
    originalButton.addEventListener('click', showOriginalDocument);
    summaryButton.addEventListener('click', generateSummary);
    audioButton.addEventListener('click', generateTTS);
    saveButton.addEventListener('click', saveArtifact);


    // Delegação: funciona com cartões existentes e criados dinamicamente.
    document.addEventListener('click', event => {
        const trigger = event.target.closest('[data-document-id]');
        if (!trigger)return;

        event.preventDefault();
        openDocumentModal(
            trigger.dataset.documentId,
            trigger.dataset.documentTitle,
            trigger
        );
    });
     // Clicar no fundo escuro também fecha o modal.

    modal.addEventListener('click', event => {
        if (event.target === modal) closeDocumentModal();
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !modal.hidden)closeDocumentModal();
    });
});