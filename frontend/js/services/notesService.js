/**
 * NotesService - Service Layer Pattern
 * Responsável exclusiva pela comunicação HTTP com a API.
 */
const notesService = {
    /** Devolve os apontamentos públicos usados no catálogo de exploração. */
    async getPublic(signal){
        const response = await fetch(`${API_BASE_URL}/notes/`, {signal});
        if (!response.ok) throw new Error(`A API respondeu com HTTP ${response.status}.`);
        return response.json();
    },

    /** Envia um apontamento para o endpoint autenticado existente. */
    async upload(formData){
        const response = await fetch(`${API_BASE_URL}/notes/upload`, {
            method: 'POST',
            body: formData,
            credentials: 'include',
        });
        if (!response.ok) {
            let detail = 'Erro no servidor ao enviar ficheiro.';
            try {
                const data = await response.json();
                if (typeof data.detail === 'string') detail = data.detail;
            } catch {
                // Mantém a mensagem de reserva para respostas sem JSON.
            }
            throw new Error(detail);
        }
        return response.json();
    },

    async getStructure(){
        const response = await fetch(`${API_BASE_URL}/notes/structure`);
        if(!response.ok) throw new Error('Não foi possível carregar a estrutura académica.');
        return response.json();
    },

     /**
     * Devolve os apontamentos do utilizador autenticado.
     */
    async getAll(){
        const response = await fetch(`${API_BASE_URL}/notes/me`, { credentials: 'include'});

        if (!response.ok) throw new Error('Não foi possível carregar os teus apontamentos.');
        return response.json();
    },

    /** Devolve os apontamentos de que gostou o utilizador autenticado. */
    async getLiked(signal){
        const response = await fetch(`${API_BASE_URL}/notes/liked`, {
            credentials: 'include',
            signal,
        });

        if (!response.ok) {
            let detail = 'Não foi possível carregar os favoritos.';
            try {
                const payload = await response.json();
                if (typeof payload.detail === 'string') detail = payload.detail;
            } catch {
                // Mantém a mensagem de reserva quando a resposta não contém JSON.
            }
            throw new Error(detail);
        }

        const notes = await response.json();
        if (!Array.isArray(notes)) throw new Error('A API devolveu uma lista de favoritos inválida.');
        return notes;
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

    /** Gera ou reutiliza na cache do backend o áudio Edge TTS do apontamento. */
    async generateAudio(noteId, options = {}, signal){
        const safeNoteId = encodeURIComponent(noteId);
        const response = await fetch(`${API_BASE_URL}/notes/${safeNoteId}/audio`, {
            method: 'POST',
            credentials: 'include',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({audio_type: 'original', ...options}),
            signal
        });

        if (!response.ok) {
            let detail = `A API respondeu com HTTP ${response.status}.`;
            try {
                const payload = await response.json();
                if (typeof payload.detail === 'string') detail = payload.detail;
            } catch {
                // Conserva o código HTTP quando a resposta não contém JSON.
            }
            throw new Error(detail);
        }

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.toLowerCase().includes('audio/mpeg')) {
            throw new Error('A API não devolveu um ficheiro de áudio MP3.');
        }
        const audio = await response.blob();
        if (!audio.size) throw new Error('A API devolveu um ficheiro de áudio vazio.');
        return audio;
    },

     /**
     * Pede à API a versão adaptada do apontamento.
     */
    async adapt(noteId, options = {}, signal){
        const safeNoteId = encodeURIComponent(noteId)
        const response = await fetch(`${API_BASE_URL}/notes/${safeNoteId}/adapt`, {
             method: 'POST',
             credentials: 'include',
             headers: {'Content-Type': 'application/json'},
             body: JSON.stringify(options),
             signal
        });

        if (!response.ok) {
            let detail = `A API respondeu com HTTP ${response.status}.`;
            try {
                const payload = await response.json();
                if (typeof payload.detail === 'string') detail = payload.detail;
            } catch {
                // Mantém o estado HTTP se a resposta não vier em JSON.
            }
            throw new Error(detail);
        }

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.toLowerCase().includes('application/pdf')) {
            throw new Error('A API não devolveu um PDF de resumo adaptado.');
        }
        const pdf = await response.blob();
        if (!pdf.size) throw new Error('A API devolveu um resumo adaptado vazio.');
        return pdf;
    },

    /** Constrói o endereço do áudio já guardado na biblioteca do utilizador. */
    getSavedAudioUrl(artifactId){
        return `${API_BASE_URL}/library/audio/${encodeURIComponent(artifactId)}`;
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
    async saveArtifact(noteId, artifact, legacyVariant){
    const details = typeof artifact === 'string'
        ? {kind: artifact, variant: legacyVariant}
        : artifact;
    const response = await fetch(`${API_BASE_URL}/library/save`, {
        method: 'POST',
        credentials: 'include',
        headers: {'Content-Type': 'application/json' },
        body: JSON.stringify({note_id: noteId, ...details})
    });


    if (!response.ok) {
        let detail = `A API respondeu com HTTP ${response.status}.`;
        try {
            const payload = await response.json();
            if (typeof payload.detail === 'string') detail = payload.detail;
        } catch {
            // Mantém o código HTTP se a resposta não vier em JSON.
        }
        throw new Error(detail);
    }

    return response.json();
},
async getLibrary() {
        const response  = await fetch(`${API_BASE_URL}/library`, {
            credentials: 'include'
        });
        if (!response.ok) throw new Error('Não foi possível obter a biblioteca.');
        return response.json();
}

};

