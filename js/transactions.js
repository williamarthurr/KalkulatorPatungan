        // ===== Transaksi (hitungan) per pengguna, bertanggal =====
        function formatTxDateOnly(ts) {
            const d = new Date(ts);
            if (isNaN(d.getTime())) return '-';
            return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        }

        function toDateInputValue(ts) {
            const d = new Date(ts);
            if (isNaN(d.getTime())) return '';
            const pad = n => String(n).padStart(2, '0');
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        }

        function getPatunganTs() {
            if (state.patunganDate) return state.patunganDate;
            const tx = transactions.find(t => t.id === activeTxId);
            return tx ? (tx.patunganDate || tx.createdAt) : Date.now();
        }

        // Tanggal yang sedang dilihat di Track Bayar (default: hari ini)
        let trackDate = toDateInputValue(Date.now());
        let fromHistory = false;

        function trackMatches() {
            return transactions
                .filter(tx => toDateInputValue(tx.patunganDate || tx.createdAt) === trackDate)
                .sort((a, b) => b.createdAt - a.createdAt);
        }

        // Kalau ada patungan di tanggal terpilih, jadikan itu transaksi aktif di Track
        function resolveTrackDate() {
            const matches = trackMatches();
            if (!matches.length || matches[0].id === activeTxId) return;
            saveUserData();
            activateTransaction(matches[0]);
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
        }

        // Buka Hitung Split Bill selalu di konteks hari ini: hitungan hari ini yang
        // terbaru, atau form kosong kalau hari ini belum ada. Hitungan tanggal
        // sebelumnya tidak dimuat otomatis — hanya lewat Riwayat/Beranda.
        function resolveCalcToday() {
            saveUserData();
            const today = toDateInputValue(Date.now());
            trackDate = today;
            const matches = transactions
                .filter(tx => toDateInputValue(tx.patunganDate || tx.createdAt) === today)
                .sort((a, b) => b.createdAt - a.createdAt);
            if (matches.length) {
                if (matches[0].id !== activeTxId) activateTransaction(matches[0]);
            } else {
                const curTx = transactions.find(t => t.id === activeTxId);
                const curDate = curTx ? toDateInputValue(curTx.patunganDate || curTx.createdAt) : toDateInputValue(state.patunganDate || Date.now());
                // Jaga draft kosong hari ini yang belum jadi transaksi (belum disimpan / tamu)
                if (curTx || curDate !== today) {
                    activeTxId = null;
                    state = blankWorkingState();
                    nextId = 3;
                }
            }
            fromHistory = false;
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            renderTxList();
        }

        // Ganti tanggal yang dilihat di Track Bayar
        function setTrackDate(value) {
            if (!value) return;
            trackDate = value;
            resolveTrackDate();
            renderTrackList();
            renderTxList();
        }

        // Buat hitungan baru tepat di tanggal yang sedang dipilih di Track
        function createPatunganOnTrackDate() {
            saveUserData();
            const parts = trackDate.split('-').map(Number);
            const ts = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
            const tx = makeTransaction({ ...blankTransactionData(), patunganDate: ts });
            transactions.push(tx);
            activateTransaction(tx);
            fromHistory = false;
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            renderTxList();
            switchView('calc', true);
            showToast('Hitungan baru dibuat');
        }

        // Pastikan transaksi aktif ada; dari state kerja kosong kalau belum ada sama sekali
        function ensureActiveTx() {
            const tx = transactions.find(t => t.id === activeTxId);
            if (tx) return tx;
            const created = makeTransaction({
                discount: state.discount,
                fees: state.fees,
                people: state.people,
                patunganDate: state.patunganDate
            });
            transactions.push(created);
            activeTxId = created.id;
            return created;
        }

        // Simpan hitungan di hari itu: kunci form sampai tombol Edit diklik lagi
        function saveCalculation() {
            if (guestMode) { showToast('Mode tamu tidak bisa menyimpan. Daftar dulu buat simpan hitungan.'); return; }
            ensureActiveTx();
            state.locked = true;
            state.savedAt = new Date().toISOString();
            saveUserData();
            renderPeopleList();
            calculateAndRender();
            renderTxList();
            showToast(`Hitungan disimpan • ${formatTxDateOnly(getPatunganTs())}`);
        }

        // Edit butuh konfirmasi ketik "edit" dulu biar tidak kepencet tidak sengaja
        function requestEdit() {
            if (!state.locked && !fromHistory) return;
            const modal = document.getElementById('edit-confirm-modal');
            const input = document.getElementById('edit-confirm-input');
            if (!modal || !input) return;
            input.value = '';
            syncEditConfirmBtn('');
            showMotionModal(modal);
            input.focus();
        }

        function syncEditConfirmBtn(value) {
            const btn = document.getElementById('btn-confirm-edit');
            if (btn) btn.disabled = String(value || '').trim().toLowerCase() !== 'edit';
        }

        function closeEditConfirm() {
            const modal = document.getElementById('edit-confirm-modal');
            if (!modal) return;
            hideMotionModal(modal);
            const input = document.getElementById('edit-confirm-input');
            if (input) input.value = '';
            syncEditConfirmBtn('');
        }

        function confirmEdit() {
            const input = document.getElementById('edit-confirm-input');
            if (!input || input.value.trim().toLowerCase() !== 'edit') return;
            closeEditConfirm();
            state.locked = false;
            fromHistory = false;
            saveUserData();
            renderPeopleList();
            calculateAndRender();
            showToast('Mode edit aktif');
        }

        function setCalcDate(value) {
            const parts = String(value).split('-').map(Number);
            if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return;
            state.patunganDate = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
            trackDate = value;
            saveUserData();
            renderTxList();
            renderPeopleList();
        }

        function formatTxDate(ts) {
            const d = new Date(ts);
            if (isNaN(d.getTime())) return '-';
            return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ' • ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
        }

        function makeTransaction(data = {}) {
            const people = Array.isArray(data.people) && data.people.length
                ? data.people.map((p, i) => {
                    const items = Array.isArray(p.items) && p.items.length
                        ? p.items.map((it, j) => ({ id: Number(it.id) || j + 1, name: String(it.name || ''), price: Math.max(0, parseFloat(it.price) || 0) }))
                        : [{ id: 1, name: '', price: Math.max(0, parseFloat(p.price) || 0) }];
                    return {
                        id: Number(p.id) || i + 1,
                        name: String(p.name || ''),
                        price: items.reduce((sum, it) => sum + it.price, 0),
                        items,
                        paid: !!p.paid,
                        paidAt: p.paidAt || null
                    };
                })
                : [{ id: 1, name: '', price: 0, items: [{ id: 1, name: '', price: 0 }], paid: false, paidAt: null }];
            return {
                id: (typeof data.id === 'string' && data.id) ? data.id : 'tx-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
                createdAt: Number(data.createdAt) || Number(data.patunganDate) || Date.now(),
                patunganDate: Number(data.patunganDate) || Number(data.createdAt) || Date.now(),
                locked: !!data.locked,
                savedAt: data.savedAt || null,
                discount: Math.max(0, parseFloat(data.discount) || 0),
                fees: Math.max(0, parseFloat(data.fees) || 0),
                people
            };
        }

        function activateTransaction(tx) {
            // Selesaikan dulu penghapusan baris yang masih animasi di transaksi lama
            if (typeof flushPendingRemovals === 'function') flushPendingRemovals();
            activeTxId = tx.id;
            state = { discount: tx.discount || 0, fees: tx.fees || 0, people: tx.people, patunganDate: tx.patunganDate || tx.createdAt || Date.now(), locked: !!tx.locked, savedAt: tx.savedAt || null };
            nextId = state.people.reduce((max, p) => Math.max(max, p.id), 0) + 1;
        }

        function syncActiveTx() {
            const tx = transactions.find(t => t.id === activeTxId);
            if (!tx) return;
            tx.discount = state.discount;
            tx.fees = state.fees;
            tx.people = state.people;
            if (state.patunganDate) tx.patunganDate = state.patunganDate;
            tx.locked = !!state.locked;
            tx.savedAt = state.savedAt || tx.savedAt || null;
        }

        function blankTransactionData() {
            return {
                discount: 0,
                fees: 0,
                people: [
                    { id: 1, name: '', price: 0, items: [{ id: 1, name: '', price: 0 }], paid: false, paidAt: null },
                    { id: 2, name: '', price: 0, items: [{ id: 1, name: '', price: 0 }], paid: false, paidAt: null }
                ]
            };
        }

        // State kerja kosong untuk akun baru (belum jadi transaksi sampai disimpan)
        function blankWorkingState() {
            return {
                discount: 0,
                fees: 0,
                patunganDate: Date.now(),
                locked: false,
                savedAt: null,
                people: [
                    { id: 1, name: '', price: 0, items: [{ id: 1, name: '', price: 0 }], paid: false, paidAt: null },
                    { id: 2, name: '', price: 0, items: [{ id: 1, name: '', price: 0 }], paid: false, paidAt: null }
                ]
            };
        }

        // Daftar riwayat di modul Riwayat, terbaru di atas
        function renderTxList(containerId) {
            const container = document.getElementById(containerId || 'tx-list');
            if (!container) return;
            const sorted = [...transactions].sort((a, b) => b.createdAt - a.createdAt);
            container.innerHTML = '';
            // Satu listener delegasi: id transaksi masuk lewat dataset, bukan disisipkan ke string onclick.
            container.onclick = (e) => {
                const openBtn = e.target.closest('[data-tx-open]');
                if (openBtn) { openTransaction(openBtn.dataset.txOpen); return; }
                const delBtn = e.target.closest('[data-tx-del]');
                if (delBtn) { deleteTransaction(delBtn.dataset.txDel); }
            };
            if (!sorted.length) {
                container.innerHTML = '<p class="px-2 py-1 text-sm text-slate-400">Belum ada hitungan.</p>';
                return;
            }
            sorted.forEach(tx => {
                const count = tx.people.length || 1;
                const discPer = (tx.discount || 0) / count;
                const feePer = (tx.fees || 0) / count;
                let grand = 0;
                let paidCount = 0;
                tx.people.forEach(p => {
                    grand += Math.max(0, personTotal(p) - discPer + feePer);
                    if (p.paid) paidCount++;
                });
                const isActive = tx.id === activeTxId;
                const item = document.createElement('div');
                item.className = 'flex items-start gap-1 rounded-lg px-3 py-2.5 transition ' + (isActive ? 'bg-emerald-50' : 'hover:bg-slate-50');
                item.innerHTML = `
                    <button type="button" data-tx-open="${escapeHtml(tx.id)}" class="flex-1 min-w-0 text-left">
                        <span class="block text-sm font-semibold truncate ${isActive ? 'text-emerald-900' : 'text-slate-700'}">${formatTxDateOnly(tx.patunganDate || tx.createdAt)}</span>
                        <span class="block text-xs text-slate-400 tabular-nums mt-0.5">${formatRupiah(grand)} • ${paidCount}/${tx.people.length} lunas</span>
                    </button>
                    <button type="button" data-tx-del="${escapeHtml(tx.id)}" title="Hapus hitungan" class="p-1.5 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                `;
                container.appendChild(item);
            });
        }

        function newTransaction() {
            saveUserData();
            const tx = makeTransaction(blankTransactionData());
            transactions.push(tx);
            activateTransaction(tx);
            fromHistory = false;
            trackDate = toDateInputValue(tx.patunganDate || tx.createdAt);
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            renderTxList();
            switchView('calc', true);
            showToast('Hitungan baru dibuat');
        }

        function openTransaction(id) {
            if (id === activeTxId) { fromHistory = true; syncLockUI(); switchView('calc', true); return; }
            saveUserData();
            const tx = transactions.find(t => t.id === id);
            if (!tx) return;
            activateTransaction(tx);
            fromHistory = true;
            trackDate = toDateInputValue(tx.patunganDate || tx.createdAt);
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            renderTxList();
            switchView('calc', true);
        }

        function deleteTransaction(id) {
            const tx = transactions.find(t => t.id === id);
            if (!tx) return;
            if (!window.confirm(`Hapus hitungan ${formatTxDateOnly(tx.patunganDate || tx.createdAt)}?`)) return;
            const wasActive = id === activeTxId;
            transactions = transactions.filter(t => t.id !== id);
            if (typeof apiDeleteTransaction === 'function') apiDeleteTransaction(id).catch(() => {});
            if (wasActive) {
                if (transactions.length) {
                    const next = [...transactions].sort((a, b) => b.createdAt - a.createdAt)[0];
                    activateTransaction(next);
                    fromHistory = false;
                    trackDate = toDateInputValue(next.patunganDate || next.createdAt);
                } else {
                    // Transaksi terakhir dihapus: kembali ke state kosong, tanpa membuat hitungan baru
                    fromHistory = false;
                    transactions = [];
                    activeTxId = null;
                    state = blankWorkingState();
                    nextId = 3;
                }
                syncGlobalInputs();
                renderPeopleList();
                calculateAndRender();
            } else {
                saveUserData();
            }
            renderTxList();
            showToast('Hitungan dihapus');
        }
