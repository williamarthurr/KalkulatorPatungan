        function loadUsers() {
            try { return JSON.parse(localStorage.getItem(USERS_KEY)) || {}; } catch (e) { return {}; }
        }
        function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
        function userDataKey(id) { return 'kp_data_v2_' + id.toLowerCase(); }

        async function hashPassword(password) {
            try {
                const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
                return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
            } catch (e) {
                let h = 0;
                for (let i = 0; i < password.length; i++) h = (h * 31 + password.charCodeAt(i)) >>> 0;
                return 'x' + h.toString(16);
            }
        }

        function saveUserData() {
            if (!currentUser) return;
            syncActiveTx();
            try { localStorage.setItem(userDataKey(currentUser), JSON.stringify({ transactions, activeId: activeTxId })); } catch (e) {}
            try { localStorage.setItem('kp_active_v1_' + currentUser.toLowerCase(), activeTxId || ''); } catch (e) {}
            if (typeof scheduleServerSave === 'function') scheduleServerSave();
        }

        function loadUserData(id) {
            // Format baru (v2): banyak transaksi bertanggal per user
            try {
                const rawV2 = localStorage.getItem(userDataKey(id));
                if (rawV2) {
                    const saved = JSON.parse(rawV2);
                    if (saved && Array.isArray(saved.transactions) && saved.transactions.length) {
                        transactions = saved.transactions.map(tx => makeTransaction(tx));
                        const active = transactions.find(t => t.id === saved.activeId) || transactions[0];
                        activateTransaction(active);
                        return true;
                    }
                }
            } catch (e) {}

            // Migrasi data lama (v1: satu hitungan tanpa tanggal)
            try {
                const rawV1 = localStorage.getItem('kp_data_v1_' + id.toLowerCase());
                if (rawV1) {
                    const saved = JSON.parse(rawV1);
                    if (saved && Array.isArray(saved.people) && saved.people.length) {
                        const tx = makeTransaction(saved);
                        transactions = [tx];
                        activateTransaction(tx);
                        return true;
                    }
                }
            } catch (e) {}
            return false;
        }
