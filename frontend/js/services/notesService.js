/**
 * NotesService - Service Layer Pattern
 * Responsável exclusiva pela comunicação HTTP com a API.
 */
const notesService = {
     /**
     * Devolve os apontamentos do utilizador autenticado.
     */
    async getAll(){
        const response = await fetch(`${API_BASE_URL}/notes/me`, { credentials: 'include'});

        if (!response.ok) throw new Error('Não foi possível carregar os teus apontamentos.');
        return response.json();
    },

     /**
     * Devolve um apontamento pelo seu identificador.
     */
    async getById(noteId){
        const safeNoteId = encodeURIComponent(noteId)
        const response = await fetch(`${API_BASE_URL}/notes/${safeNoteId}`, { credentials: 'include'});

        if (!response.ok) throw new Error('Não foi possível carregar o teu apontamento.');
        return response.json();
    },

     /**
     * Pede à API a versão adaptada do apontamento.
     */
    async adapt(noteId, signal){
        const safeNoteId = encodeURIComponent(noteId)
        const response = await fetch(`${API_BASE_URL}/notes/${safeNoteId}/adapt`, {
             method: 'GET', 
             credentials: 'include',
             signal
        });

        if (!response.ok) throw new Error('Não foi possível gerar a resumo adaptado.');
        return response.blob();
    },

      /**
     * Constrói o endereço para obter o áudio do apontamento.
     */
    getAudioUrl(noteId, type = 'original'){
        const safeNoteId = encodeURIComponent(noteId)
        const params = new URLSearchParams({audio_type: type})
        return `${API_BASE_URL}/notes/${encodeURIComponent(safeNoteId)}/audio?${params}`;
    },

    /**
     * Regista ou remove o gosto do utilizador.
     */
    async setLike(noteId, liked){
        const safeNoteId = encodeURIComponent(noteId)
        const response = await fetch(`${API_BASE_URL}/notes/${safeNoteId}/like`, {
            method: liked?'POST':'DELETE',
            credentials: 'include'
        });


        if (!response.ok) throw new Error('Erro ao registar o gosto.');
        return response.json();
    },

     /**
     * Apaga um apontamento.
     */
    async delete(noteId){
        const safeNoteId = encodeURIComponent(noteId)
        const response = await fetch(`${API_BASE_URL}/notes/${safeNoteId}`, {
            method: 'DELETE',
            credentials: 'include'
        });

        if (!response.ok) throw new Error('Não foi possível apagar o apontamento.');
        return true;
    },

    /**
     * Guarda um artefacto na biblioteca do utilizador.
     */
    async saveArtifact(noteId, kind, variant ){
    const response = await fetch(`${API_BASE_URL}/library/save`, {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json' },
        body: JSON.stringify({note_id: noteId, kind, variant})
    });

    if (!response.ok) throw new Error('Não foi possível guardar na biblioteca.');

    return response.json();
}   

};

