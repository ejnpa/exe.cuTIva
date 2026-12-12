// =============================================================================
// Cliente da API da exe.cuTIva.
//
// Todas as chamadas ao backend passam por aqui. Os caminhos e os corpos dos
// pedidos seguem as rotas em src/executiva/*/router.py.
//
// A API está sempre no mesmo servidor que serve as páginas, em /api (o Nginx
// encaminha esse caminho para o FastAPI). O login usa um cookie HTTP-only,
// por isso todos os pedidos levam credentials: 'include'.
// =============================================================================

(() => {
    const BASE = `${window.location.origin}/api`;
    // Erro com o código HTTP, para as páginas poderem reagir (ex.: 401 = pedir login).
    class ApiError extends Error {
        constructor(message, status) {
            super(message);
            this.status = status;
        }
    }

    // Lê a mensagem de erro que o FastAPI devolve em {"detail": ...}.
    async function errorFrom(response, fallback) {
        let detail = '';
        try {
            const data = await response.json();
            if (typeof data.detail === 'string') detail = data.detail;
            // Erros de validação (422) vêm como lista; mostramos só uma frase simples.
            else if (Array.isArray(data.detail)) detail = 'Há campos por preencher ou com valores inválidos.';
        } catch {
            // A resposta pode não trazer JSON; fica a mensagem por omissão.
        }
        if (response.status === 401 && !detail) detail = 'Precisas de iniciar sessão.';
        return new ApiError(detail || fallback, response.status);
    }

    // Pedido genérico. "as" diz como ler a resposta: json, blob ou raw (a própria Response).
    async function request(path, { method = 'GET', body, json, as = 'json', fallback = 'Não foi possível contactar o servidor.', signal } = {}) {
        const options = { method, credentials: 'include', signal, headers: {} };
        if (json !== undefined) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(json);
        } else if (body !== undefined) {
            options.body = body; // FormData ou URLSearchParams: o browser define o Content-Type.
        }
        let response;
        try {
            response = await fetch(`${BASE}${path}`, options);
        } catch (err) {
            if (err.name === 'AbortError') throw err;
            throw new ApiError('Sem ligação ao servidor. Verifica a ligação e tenta de novo.', 0);
        }
        if (!response.ok) throw await errorFrom(response, fallback);
        if (as === 'raw') return response;
        if (as === 'blob') return response.blob();
        if (response.status === 204) return null;
        return response.json();
    }

    // Constrói ?a=1&b=2 só com os valores preenchidos.
    function query(params) {
        const q = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== null && value !== '') q.set(key, value);
        }
        const text = q.toString();
        return text ? `?${text}` : '';
    }

    const Api = {
        ApiError,

        // Endereço de um recurso usado diretamente em <img>/<audio>.
        mediaUrl(path) {
            return `${BASE}${path}`;
        },

        // ---------- Configuração pública (config/executiva.toml, secção [frontend]) ----------
        async config() {
            const defaults = { contact_email: '', default_language: 'pt-PT', max_upload_size_bytes: 10 * 1024 * 1024 };
            try {
                return { ...defaults, ...(await request('/config')) };
            } catch {
                return defaults;
            }
        },

        // ---------- Conta ----------
        async me() {
            const user = await request('/auth/me', {
                fallback: 'Não foi possível obter os dados da conta.',
            });
            if (!user || typeof user.username !== 'string' || !user.username.trim() || typeof user.email !== 'string') {
                throw new ApiError('O servidor devolveu dados incompletos da conta.', 502);
            }
            return user;
        },
        rememberUser() {},
        login: (email, password) => request('/auth/login', {
            method: 'POST',
            // O backend recebe "username", mas procura a conta pelo email.
            body: new URLSearchParams({ username: email, password }),
            fallback: 'Email ou palavra-passe incorretos.',
        }),
        register: (username, email, password) => request('/auth/register', {
            method: 'POST', json: { username, email, password }, fallback: 'Não foi possível criar a conta.',
        }),
        logout: () => request('/auth/logout', { method: 'POST' }),
        updateProfile: (formData) => request('/auth/me', {
            method: 'PATCH', body: formData, fallback: 'Não foi possível guardar as alterações.',
        }),

        // ---------- Estrutura académica (escola > curso > ano > disciplinas) ----------
        structure: () => request('/notes/structure'),

        // ---------- Apontamentos ----------
        listNotes: ({ school, course, year, subject, limit = 24, offset = 0 } = {}, signal) =>
            request(`/notes/${query({ school, course, year, subject, limit, offset })}`, { signal }),
        myNotes: (limit = 100, offset = 0) => request(`/notes/me${query({ limit, offset })}`),
        likedNotes: (limit = 100, offset = 0) => request(`/notes/liked${query({ limit, offset })}`),
        note: (id) => request(`/notes/${encodeURIComponent(id)}`, { fallback: 'Apontamento não encontrado.' }),
        // Texto extraído do ficheiro (exige sessão iniciada).
        readNote: (id) => request(`/notes/${encodeURIComponent(id)}/read`, {
            fallback: 'Não foi possível obter o texto deste apontamento.',
        }),
        // Ficheiro original (PDF ou PNG) como Blob, para mostrar no painel "Original".
        viewFile: (id) => request(`/notes/${encodeURIComponent(id)}/view`, { as: 'blob', fallback: 'Não foi possível abrir o ficheiro.' }),
        downloadFile: (id) => request(`/notes/${encodeURIComponent(id)}/download`, { as: 'raw', fallback: 'Não foi possível descarregar o ficheiro.' }),
        thumbnailUrl: (note) => (note.thumbnail_url ? Api.mediaUrl(`/notes/${encodeURIComponent(note.id)}/thumbnail`) : null),
        upload: (formData) => request('/notes/upload', { method: 'POST', body: formData, fallback: 'Não foi possível carregar o ficheiro.' }),
        deleteNote: (id) => request(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE', fallback: 'Não foi possível apagar.' }),
        like: (id) => request(`/notes/${encodeURIComponent(id)}/like`, { method: 'POST' }),
        unlike: (id) => request(`/notes/${encodeURIComponent(id)}/like`, { method: 'DELETE' }),
        report: (id, reason, details) => request(`/notes/${encodeURIComponent(id)}/reports`, {
            method: 'POST', json: { reason, details: details || null }, fallback: 'Não foi possível enviar a denúncia.',
        }),

        // ---------- Resumo e áudio gerados ----------
        // Resumo em PDF (para descarregar). options = {profile, output_language, length}.
        summaryPdf: (id, options) => request(`/notes/${encodeURIComponent(id)}/adapt`, {
            method: 'POST', json: options, as: 'blob', fallback: 'Não foi possível gerar o resumo.',
        }),
        // A geração decorre no worker; estes pedidos apenas iniciam e acompanham a tarefa.
        startAudioJob: (id, options) => request(`/notes/${encodeURIComponent(id)}/audio/jobs`, {
            method: 'POST', json: options, fallback: 'Não foi possível iniciar a geração do áudio.',
        }),
        audioJobStatus: (jobId) => request(`/audio/jobs/${encodeURIComponent(jobId)}`, {
            fallback: 'Não foi possível consultar a geração do áudio.',
        }),
        async audioJobFile(jobId) {
            const response = await request(`/audio/jobs/${encodeURIComponent(jobId)}/file`, {
                as: 'raw', fallback: 'Não foi possível obter o áudio.',
            });
            const cacheKey = response.headers.get('X-Artifact-Cache-Key');
            if (!cacheKey) throw new ApiError('O servidor não identificou o áudio gerado.', 502);
            return { blob: await response.blob(), cacheKey };
        },

        // ---------- Biblioteca (resumos e áudios guardados) ----------
        library: () => request('/library'),
        saveToLibrary: (payload) => request('/library/save', {
            method: 'POST', json: payload, fallback: 'Não foi possível guardar na Biblioteca.',
        }),
        libraryAudioUrl: (artifactId) => Api.mediaUrl(`/library/audio/${encodeURIComponent(artifactId)}`),

        // Gera ou reutiliza o resumo na cache, sem o guardar na Biblioteca.
        async summaryText(id, options) {
            const result = await request(`/notes/${encodeURIComponent(id)}/summary`, {
                method: 'POST', json: options, fallback: 'Não foi possível gerar o resumo.',
            });
            if (typeof result?.text !== 'string' || !result.text.trim()
                || !/^[a-f0-9]{64}$/i.test(result.cache_key || '')) {
                throw new ApiError('O servidor devolveu um resumo incompleto.', 502);
            }
            return result;
        },
    };

    window.Api = Api;
})();
