const myNotesState = {
    notes: []
};

// Mantém a proteção de navegação que existia no HTML, sem JavaScript inline.
if (!localStorage.getItem('user')) {
    window.location.replace('/html/login.html');
}

/**
 * Inicia os eventos da página e carrega os apontamentos do utilizador.
 */
document.addEventListener('DOMContentLoaded', () => {
    const grid =  document.getElementById('grelha-meus-apontamentos');
    // Permite incluir este ficheiro noutras páginas sem causar erros.
    if (!grid) return;

     // Os gostos e a eliminação são tratados por delegação na grelha.
    grid.addEventListener('click', handleCardAction);
    void loadMyNotes(grid);
});

/**
 * Obtém os apontamentos do utilizador e apresenta-os na página.
 *
 * @param {HTMLElement} grid Elemento onde os cartões serão apresentados.
 */

async function loadMyNotes(grid){
    try{
        myNotesState.notes = await notesService.getAll();
        renderMyNotes(grid);
    }catch(error){
        console.error('Erro ao carregar apontamentos:', error);
        grid.innerHTML = `
            <p class="loading-state error-state">
                Não foi possível carregar os teus apontamentos.
            </p>
        `;
    }

}
/**
 * Cria os cartões dos apontamentos, incluindo gostos e opção para apagar.
 *
 * @param {HTMLElement} grid Elemento onde os cartões serão apresentados.
 */
function renderMyNotes(grid){
    if (myNotesState.notes.length === 0) {
        const emptyMessage = window.AppLanguage ? window.AppLanguage.get('pesquisa-vazia'):'Ainda nã tenns apontamentos partilhados' ;
        const uploadLabel = window.AppLanguage ? window.AppLanguage.get('upload-primeiro'):'Partilhar o primeiro →';

        grid.innerHTML =
            `
            <div class="mensagem-vazia">
                <p>${window.escapedHtml(emptyMessage)}</p>
                <a href="upload.html">${window.escapedHtml(uploadLabel)}</a>
            </div>
        `;
        return;
    }
    const deleteLabel = window.AppLanguage ? window.AppLanguage.get('btn-apagar'):'Eliminar';
    grid.innerHTML = myNotesState.notes.map(note => {
        const id = escapedHtml(note.id);
        const title = escapedHtml(note.title);
        const subject = escapedHtml(note.subject || 'Apontamento');
        const thumbnail = escapedHtml(
            note.thumbnail_url || '../images/pdf-placeholder.png');
        const likes = Number(note.likes || 0);
        const liked = Boolean(note.liked_by_user);
        const likedClass = liked ? 'liked' : '';


        return `
            <article class="card-estudo" data-id="${id}">
               <button
                    class="capa document-modal-trigger"
                    type="button"
                    data-document-id="${id}"
                    data-document-title="${title}"
                    aria-label="Abrir ${title}"
               >
               <img src="${thumbnail}" alt="">
               </button>

                <div class="info">
                    <span class="tag">${subject}</span>
                    <h2>
                        <button
                            class="document-title-trigger"
                            type="button"
                            data-document-id="${id}"
                            data-document-title="${title}"
                        >${title}</button>
                    </h2>

                    <div class="card-acoes-secundarias">
                        <button
                            type="button"
                            data-action="like"
                            data-note-id="${id}"
                            class="btn-like ${likedClass}"
                            aria-pressed="${liked}"
                            aria-label="Gostos: ${likes}. Alterar gosto."
                        >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                            </svg>
                            <span class="like-count">${likes}</span>
                        </button>

                        <button
                            type="button"
                            data-action="delete"
                            data-note-id="${id}"
                            class="btn-apagar-nota"
                        >
                            <span class="icone-lixo" aria-hidden="true">🗑️</span>
                            ${window.escapedHtml(deleteLabel)}
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

/**
 * Encaminha os cliques nos botões de gosto e apagar.
 *
 * @param {MouseEvent} event Clique ocorrido dentro da grelha.
 */
async function handleCardAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const noteId = button.dataset.noteId;
    if (!noteId) return;

    if (button.dataset.action === 'like') {
        await toggleNoteLike(button, noteId);
    } else if (button.dataset.action === 'delete') {
        await deleteMyNote(noteId);
    }
}

/**
 * Alterna o gosto do utilizador e actualiza a contagem apresentada.
 *
 * A função pressupõe que a API devolve:
 * { "liked": true/false, "likes_count": número }
 *
 * @param {HTMLButtonElement} button Botão de gosto clicado.
 * @param {string} noteId Identificador do apontamento.
 */
async function toggleNoteLike(button, noteId){
    const note = myNotesState.notes.find(item => String(item.id) === String(noteId));

    if (!note || button.disabled) return;

    button.disabled = true;

    try{
        const result = await notesService.setLike(noteId, !Boolean(note.liked_by_user));

        note.liked_by_user = Boolean(result.liked);
        note.likes = Number(result.likes_count);

        button.classList.toggle('is-liked', note.liked_by_user);
        button.setAttribute('aria-pressed', String(note.liked_by_user));
        button.setAttribute('aria-label', `Gostos: ${note.likes}. Alterar gosto`);

        const count = button.querySelector('.like-count');
        if (count) count.textContent = String(note.likes);


    }catch (error){
        console.error('Erro ao atualizar gosto:', error);
        window.showAlerts?.('Não foi possível atualizar o gosto.', 'erro');
    }finally{
        button.disabled = false;
    }
}

/**
 * Pede confirmação, apaga o apontamento na API e actualiza a lista.
 *
 * @param {string} noteId Identificador do apontamento a apagar.
 */
async function deleteMyNote(noteId){
    const confirmed = window.confirm('Tem certeza que deseja apagar essa nota?');
    if (!confirmed) return;
    try{
        await notesService.delete(noteId);
        myNotesState.notes = myNotesState.notes.filter(note => String(note.id) !== String(noteId));
        const grid = document.getElementById('grelha-meus-apontamentos');
        if (grid) renderMyNotes(grid);
        window.showAlerts?.('Apontamento apagado com sucesso.', 'sucesso');
    }catch (error){
        console.error('Erro ao apagar nota:', error);
        window.showAlerts?.('Não foi possível apagar apontamento.', 'erro');
    }
}
