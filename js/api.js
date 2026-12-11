        // ===== Client API Cloudflare (Pages Functions + D1) =====
        // Kalau API tidak terhubung (mis. dibuka lewat static server biasa),
        // aplikasi otomatis fallback ke mode lokal localStorage.
        let serverMode = false;
        let serverSaveTimer = null;
        const TOKEN_KEY = 'kp_token_v1';

        function getToken() {
            try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
        }
        function setToken(token) {
            try {
                if (token) localStorage.setItem(TOKEN_KEY, token);
                else localStorage.removeItem(TOKEN_KEY);
            } catch (e) {}
        }

        async function apiFetch(path, options = {}) {
            let res;
            try {
                res = await fetch(path, {
                    ...options,
                    headers: {
                        'Content-Type': 'application/json',
                        ...(getToken() ? { Authorization: 'Bearer ' + getToken() } : {}),
                        ...(options.headers || {})
                    }
                });
            } catch (e) {
                const err = new Error('API tidak terhubung');
                err.code = 'API_UNAVAILABLE';
                throw err;
            }
            let data = null;
            try { data = await res.json(); } catch (e) {}
            if (!res.ok) {
                const err = new Error((data && data.error) || ('Request gagal (' + res.status + ')'));
                err.status = res.status;
                if (res.status === 404 && !data) err.code = 'API_UNAVAILABLE';
                throw err;
            }
            if (!data && res.status !== 204) {
                const err = new Error('API tidak terhubung');
                err.code = 'API_UNAVAILABLE';
                throw err;
            }
            return data;
        }

        function apiRegister(id, password) {
            return apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify({ id, password }) });
        }
        function apiLogin(id, password) {
            return apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ id, password }) });
        }
        function apiLogout() {
            return apiFetch('/api/auth/logout', { method: 'POST', body: '{}' });
        }
        function apiListTransactions() {
            return apiFetch('/api/transactions');
        }
        function apiUpsertTransaction(tx) {
            return apiFetch('/api/transactions', { method: 'POST', body: JSON.stringify({ transaction: tx }) });
        }
        function apiDeleteTransaction(id) {
            if (!serverMode) return Promise.resolve();
            return apiFetch('/api/transactions/' + encodeURIComponent(id), { method: 'DELETE' });
        }

        // Simpan transaksi aktif ke server (debounce, dipanggil dari saveUserData)
        function scheduleServerSave() {
            if (!serverMode || !currentUser) return;
            clearTimeout(serverSaveTimer);
            serverSaveTimer = setTimeout(async () => {
                const tx = transactions.find(t => t.id === activeTxId);
                if (!tx) return;
                try {
                    await apiUpsertTransaction({
                        id: tx.id,
                        createdAt: tx.createdAt,
                        patunganDate: tx.patunganDate,
                        locked: !!tx.locked,
                        savedAt: tx.savedAt || null,
                        discount: tx.discount || 0,
                        fees: tx.fees || 0,
                        people: tx.people || []
                    });
                } catch (e) {
                    console.warn('Gagal simpan ke server, data tetap aman di cache lokal:', e);
                }
            }, 800);
        }
