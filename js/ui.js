        // Render daftar status bayar di view Track (terpisah dari kalkulator)
        function renderTrackList() {
            const container = document.getElementById('track-list');
            if (!container) return;

            const paidResults = lastCalculatedResults.filter(r => r.paid);
            const paidTotal = paidResults.reduce((sum, r) => sum + r.finalTotal, 0);
            const grandTotal = lastCalculatedResults.reduce((sum, r) => sum + r.finalTotal, 0);

            const countEl = document.getElementById('track-stat-count');
            const paidEl = document.getElementById('track-stat-paid');
            const unpaidEl = document.getElementById('track-stat-unpaid');
            const progressEl = document.getElementById('track-progress');
            if (countEl) countEl.textContent = `${paidResults.length}/${state.people.length}`;
            // Nominal terkumpul & progress digerakkan spring saat Track terlihat;
            // saat tersembunyi (mis. sedang mengetik di Hitung) langsung set nilai.
            const trackVisible = !document.getElementById('view-track').classList.contains('hidden');
            if (paidEl) {
                const prevPaid = parseFloat(paidEl.dataset.displayed ?? paidEl.dataset.value ?? '0') || 0;
                paidEl.dataset.value = String(paidTotal);
                if (trackVisible) {
                    animateProp(paidEl, prevPaid, paidTotal, 'settle', (v) => {
                        paidEl.dataset.displayed = String(v);
                        paidEl.textContent = formatRupiah(Math.round(v));
                    }, () => { paidEl.dataset.displayed = String(paidTotal); paidEl.textContent = formatRupiah(paidTotal); });
                } else {
                    paidEl.dataset.displayed = String(paidTotal);
                    paidEl.textContent = formatRupiah(paidTotal);
                }
            }
            if (unpaidEl) unpaidEl.textContent = formatRupiah(Math.max(0, grandTotal - paidTotal));
            if (progressEl) {
                const pct = grandTotal > 0 ? (paidTotal / grandTotal) * 100 : 0;
                const prevPct = parseFloat(progressEl.dataset.displayed ?? progressEl.dataset.value ?? '0') || 0;
                progressEl.dataset.value = String(pct);
                if (trackVisible) {
                    animateProp(progressEl, prevPct, pct, 'settle', (v) => {
                        progressEl.dataset.displayed = String(v);
                        progressEl.style.width = `${Math.max(0, Math.min(100, v))}%`;
                    }, () => { progressEl.dataset.displayed = String(pct); progressEl.style.width = `${pct}%`; });
                } else {
                    progressEl.dataset.displayed = String(pct);
                    progressEl.style.width = `${pct}%`;
                }
            }
            const dateInput = document.getElementById('track-date');
            if (dateInput) dateInput.value = trackDate;

            // Kalau belum ada split bill di tanggal terpilih, tampilkan pesan kosong
            const matches = trackMatches();
            const statsEl = document.getElementById('track-stats');
            const progressWrapEl = document.getElementById('track-progress-wrap');
            const emptyEl = document.getElementById('track-empty');
            const emptyTitleEl = document.getElementById('track-empty-title');
            const multiNoteEl = document.getElementById('track-multi-note');
            const setTrackVisible = (show) => {
                [statsEl, progressWrapEl, container].forEach(el => { if (el) el.classList.toggle('hidden', !show); });
                if (emptyEl) emptyEl.classList.toggle('hidden', show);
            };
            if (!matches.length) {
                const badge = document.getElementById('track-badge');
                if (badge) badge.textContent = '0/0';
                const isToday = trackDate === toDateInputValue(Date.now());
                if (emptyTitleEl) emptyTitleEl.textContent = isToday ? 'Gaada split bill yang dilakukan di hari ini' : 'Gaada split bill yang dilakukan di tanggal ini';
                if (multiNoteEl) multiNoteEl.classList.add('hidden');
                setTrackVisible(false);
                return;
            }
            setTrackVisible(true);
            if (multiNoteEl) {
                multiNoteEl.textContent = matches.length > 1 ? `Ada ${matches.length} split bill di tanggal ini — yang terbaru ditampilkan.` : '';
                multiNoteEl.classList.toggle('hidden', matches.length <= 1);
            }
            const badge = document.getElementById('track-badge');
            if (badge) badge.textContent = `${paidResults.length}/${state.people.length}`;

            container.innerHTML = '';
            state.people.forEach((person, idx) => {
                const result = lastCalculatedResults[idx];
                const amount = result ? result.finalTotal : 0;
                const name = person.name.trim() || `Orang ${idx + 1}`;
                const row = document.createElement('div');
                row.className = 'flex items-center justify-between gap-3 py-4 border-b border-slate-100';
                row.innerHTML = `
                    <div class="flex items-center gap-3 min-w-0">
                        <span data-track-avatar="${person.id}" class="w-9 h-9 rounded-full ${person.paid ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'} text-sm font-bold flex items-center justify-center shrink-0">${person.paid ? '✓' : escapeHtml(name.charAt(0).toUpperCase())}</span>
                        <div class="min-w-0">
                            <p class="font-semibold text-slate-800 truncate">${escapeHtml(name)}</p>
                            <p class="text-xs text-slate-400 tabular-nums">Bayar ${formatRupiah(amount)} • ${result && result.itemCount ? result.itemCount + ' item • ' : ''}${person.paid ? 'lunas' + (person.paidAt ? ' • ' + formatTxDate(new Date(person.paidAt).getTime()) : '') : 'belum bayar'}</p>
                        </div>
                    </div>
                    <button onclick="togglePaid(${person.id})" type="button" title="${person.paid ? 'Klik untuk batalkan' : 'Tandai sudah bayar'}"
                        class="shrink-0 px-3 py-2 text-xs sm:text-sm font-semibold rounded-full transition active:scale-[0.97] ${person.paid ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'border border-slate-300 text-slate-600 hover:border-emerald-500 hover:text-emerald-700'}">
                        ${person.paid ? '✓ Lunas' : 'Tandai Lunas'}
                    </button>
                `;
                container.appendChild(row);
            });
        }

        // Buka/tutup sidebar di mobile (di desktop sidebar selalu tampil).
        // Gerakan digerakkan spring soft lewat JS; CSS tidak lagi men-transition transform.
        function toggleSidebar(open) {
            const sidebar = document.getElementById('app-sidebar');
            const backdrop = document.getElementById('sidebar-backdrop');
            if (!sidebar || !backdrop) return;
            const willOpen = typeof open === 'boolean' ? open : !sidebar.classList.contains('open');
            sidebar.classList.toggle('open', willOpen);
            backdrop.classList.toggle('hidden', !willOpen);
            if (!window.matchMedia('(max-width: 1023.5px)').matches) { sidebar.style.transform = ''; return; }
            animateProp(sidebar, willOpen ? 0 : 1, willOpen ? 1 : 0, 'soft', (v) => {
                sidebar.style.transform = `translateX(${(v - 1) * 105}%)`;
            }, () => { if (!willOpen) sidebar.style.transform = ''; });
        }

        // Sliding pill: indikator aktif (sidebar & tab auth) meluncur spring ke tombol aktif.
        // Posisi/ukuran terakhir disimpan di dataset supaya perpindahan selalu dari titik saat ini.
        function animatePillTo(pill, target) {
            if (!pill || !target.width) return;
            const from = {
                top: parseFloat(pill.dataset.top ?? target.top),
                left: parseFloat(pill.dataset.left ?? target.left),
                width: parseFloat(pill.dataset.width ?? target.width),
                height: parseFloat(pill.dataset.height ?? target.height)
            };
            animateProp(pill, 0, 1, 'soft', (v) => {
                const cur = {
                    top: from.top + (target.top - from.top) * v,
                    left: from.left + (target.left - from.left) * v,
                    width: Math.max(0, from.width + (target.width - from.width) * v),
                    height: Math.max(0, from.height + (target.height - from.height) * v)
                };
                pill.dataset.top = cur.top;
                pill.dataset.left = cur.left;
                pill.dataset.width = cur.width;
                pill.dataset.height = cur.height;
                pill.style.transform = `translate(${cur.left}px, ${cur.top}px)`;
                pill.style.width = `${cur.width}px`;
                pill.style.height = `${cur.height}px`;
            }, () => {
                pill.dataset.top = target.top;
                pill.dataset.left = target.left;
                pill.dataset.width = target.width;
                pill.dataset.height = target.height;
                pill.style.transform = `translate(${target.left}px, ${target.top}px)`;
                pill.style.width = `${target.width}px`;
                pill.style.height = `${target.height}px`;
            });
        }

        function pillTargetFor(btn) {
            return btn ? { top: btn.offsetTop, left: btn.offsetLeft, width: btn.offsetWidth, height: btn.offsetHeight } : null;
        }

        // Pasang ulang pill ke tombol aktif (dipanggil saat resize/load)
        function snapNavPills() {
            const navPill = document.getElementById('nav-pill');
            const activeNavBtn = document.querySelector('#app-sidebar nav button.text-emerald-900');
            if (navPill && activeNavBtn) animatePillTo(navPill, pillTargetFor(activeNavBtn));
            const authPill = document.getElementById('auth-pill');
            const activeAuthBtn = document.querySelector('#auth-tab-login.text-slate-900, #auth-tab-register.text-slate-900');
            if (authPill && activeAuthBtn) animatePillTo(authPill, pillTargetFor(activeAuthBtn));
        }

        // Pindah antara modul Beranda, Hitung Split Bill, Track Bayar & Riwayat.
        // Tanpa keepCurrent, Hitung dibuka di konteks hari ini (resolveCalcToday).
        // keepCurrent=true buat jalur eksplisit (buka dari Riwayat/Beranda, hitungan baru)
        // supaya transaksi yang memang dipilih tetap tampil apa adanya.
        function switchView(view, keepCurrent = false) {
            if (view === 'history' && guestMode) { showToast('Mode tamu tidak punya riwayat. Daftar dulu yuk.'); return; }
            const isHome = view === 'home';
            const isTrack = view === 'track';
            const isHistory = view === 'history';
            const isCalc = !isHome && !isTrack && !isHistory;
            if (isCalc && !keepCurrent) resolveCalcToday();
            document.getElementById('app-main').classList.toggle('hidden', isHome || isTrack || isHistory);
            document.getElementById('view-home').classList.toggle('hidden', !isHome);
            document.getElementById('view-track').classList.toggle('hidden', !isTrack);
            document.getElementById('view-history').classList.toggle('hidden', !isHistory);
            const active = 'relative flex w-full items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold text-emerald-900 transition';
            const inactive = 'relative flex w-full items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition';
            const tabHome = document.getElementById('tab-home');
            const tabCalc = document.getElementById('tab-calc');
            const tabTrack = document.getElementById('tab-track');
            const tabHistory = document.getElementById('tab-history');
            if (tabHome) tabHome.className = isHome ? active : inactive;
            if (tabCalc) tabCalc.className = isCalc ? active : inactive;
            if (tabTrack) tabTrack.className = isTrack ? active : inactive;
            if (tabHistory) tabHistory.className = isHistory ? active : inactive;
            const activeNavBtn = isHome ? tabHome : isTrack ? tabTrack : isHistory ? tabHistory : tabCalc;
            animatePillTo(document.getElementById('nav-pill'), pillTargetFor(activeNavBtn));
            if (isHome) renderHome();
            if (isTrack) { resolveTrackDate(); renderTrackList(); }
            if (isHistory) renderTxList();
            toggleSidebar(false);
            window.scrollTo(0, 0);
            // Panel yang masuk fade + geser 6px (preset fade) supaya perpindahan konteks terasa halus
            const incoming = document.getElementById(isHome ? 'view-home' : isTrack ? 'view-track' : isHistory ? 'view-history' : 'app-main');
            if (incoming) {
                animateProp(incoming, 0, 1, 'fade', (v) => {
                    incoming.style.opacity = clamp01(v);
                    incoming.style.transform = `translateY(${(1 - v) * 6}px)`;
                }, () => { incoming.style.opacity = ''; incoming.style.transform = ''; });
            }
        }

        // Beranda: sapaan, statistik akun ini, split bill hari ini & akses cepat riwayat
        function renderHome() {
            const greet = document.getElementById('home-greeting');
            if (greet) greet.textContent = `Halo, @${currentUser || ''}`;
            const dateLine = document.getElementById('home-date-line');
            if (dateLine) dateLine.textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

            const now = new Date();
            let monthCount = 0;
            let outstanding = 0;
            let unpaidTxCount = 0;
            transactions.forEach(tx => {
                const d = new Date(tx.patunganDate || tx.createdAt);
                if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) monthCount++;
                const n = tx.people.length || 1;
                const discPer = (tx.discount || 0) / n;
                const feePer = (tx.fees || 0) / n;
                let hasUnpaid = false;
                tx.people.forEach(p => {
                    if (!p.paid) {
                        outstanding += Math.max(0, personTotal(p) - discPer + feePer);
                        hasUnpaid = true;
                    }
                });
                if (hasUnpaid) unpaidTxCount++;
            });

            const totalEl = document.getElementById('home-stat-total');
            const monthEl = document.getElementById('home-stat-month');
            const outEl = document.getElementById('home-stat-outstanding');
            const outNoteEl = document.getElementById('home-stat-outstanding-note');
            if (totalEl) totalEl.textContent = String(transactions.length);
            if (monthEl) monthEl.textContent = String(monthCount);
            if (outEl) outEl.textContent = formatRupiah(outstanding);
            if (outNoteEl) outNoteEl.textContent = unpaidTxCount ? `${unpaidTxCount} hitungan` : '';

            const todayStr = toDateInputValue(Date.now());
            const todayTxs = transactions
                .filter(tx => toDateInputValue(tx.patunganDate || tx.createdAt) === todayStr)
                .sort((a, b) => b.createdAt - a.createdAt);
            const todayList = document.getElementById('home-today-list');
            const todayEmpty = document.getElementById('home-today-empty');
            if (todayList) {
                todayList.innerHTML = '';
                todayList.onclick = (e) => {
                    const openBtn = e.target.closest('[data-tx-open]');
                    if (openBtn) openTransaction(openBtn.dataset.txOpen);
                };
                todayTxs.forEach(tx => {
                    const n = tx.people.length || 1;
                    const grand = tx.people.reduce((sum, p) => sum + Math.max(0, personTotal(p) - (tx.discount || 0) / n + (tx.fees || 0) / n), 0);
                    const paidCount = tx.people.filter(p => p.paid).length;
                    const row = document.createElement('div');
                    row.className = 'flex items-start gap-1 rounded-lg px-3 py-2.5 hover:bg-slate-50 transition ' + (tx.id === activeTxId ? 'bg-emerald-50' : '');
                    row.innerHTML = `
                        <button type="button" data-tx-open="${escapeHtml(tx.id)}" class="flex-1 min-w-0 text-left">
                            <span class="block text-sm font-semibold truncate ${tx.id === activeTxId ? 'text-emerald-900' : 'text-slate-700'}">${formatTxDateOnly(tx.patunganDate || tx.createdAt)}</span>
                            <span class="block text-xs text-slate-400 tabular-nums mt-0.5">${formatRupiah(grand)} • ${paidCount}/${tx.people.length} lunas</span>
                        </button>
                    `;
                    todayList.appendChild(row);
                });
                todayList.classList.toggle('hidden', !todayTxs.length);
            }
            if (todayEmpty) todayEmpty.classList.toggle('hidden', todayTxs.length > 0);

        }

        // Kunci/buka form hitungan sesuai status simpan transaksi aktif
        function syncLockUI() {
            const locked = !!state.locked;
            const disc = document.getElementById('input-discount');
            if (disc) disc.disabled = locked;
            const fees = document.getElementById('input-fees');
            if (fees) fees.disabled = locked;
            const calcDate = document.getElementById('calc-date');
            if (calcDate) {
                calcDate.disabled = locked;
                if (document.activeElement !== calcDate) calcDate.value = toDateInputValue(getPatunganTs());
            }
            document.querySelectorAll('#people-list input').forEach(el => { el.disabled = locked; });
            document.querySelectorAll('#people-list button').forEach(el => {
                el.disabled = locked;
                el.classList.toggle('opacity-40', locked);
                el.classList.toggle('pointer-events-none', locked);
            });
            const hideAdd = locked || fromHistory;
            const addBtn = document.getElementById('btn-add-person');
            if (addBtn) {
                addBtn.disabled = locked;
                addBtn.classList.toggle('hidden', hideAdd);
            }
            document.querySelectorAll('.btn-add-item').forEach(el => {
                el.disabled = locked;
                el.classList.toggle('hidden', hideAdd);
            });
            const newBtn = document.getElementById('btn-new-tx');
            if (newBtn) newBtn.classList.toggle('hidden', fromHistory);
            const saveBtn = document.getElementById('btn-save');
            if (saveBtn) {
                const wasLocked = saveBtn.dataset.locked === '1';
                saveBtn.disabled = locked;
                saveBtn.classList.toggle('opacity-40', locked);
                saveBtn.classList.toggle('pointer-events-none', locked);
                saveBtn.textContent = locked ? '✓ Tersimpan' : 'Simpan';
                saveBtn.dataset.locked = locked ? '1' : '0';
                if (locked && !wasLocked) animatePop(saveBtn);
            }
            const editBtn = document.getElementById('btn-edit');
            if (editBtn) editBtn.classList.toggle('hidden', !(locked || fromHistory));
            const lockedNotice = document.getElementById('locked-notice');
            if (lockedNotice) {
                const wasHidden = lockedNotice.classList.contains('hidden');
                lockedNotice.classList.toggle('hidden', !locked);
                if (locked && wasHidden) {
                    animateProp(lockedNotice, 0, 1, 'fade', (v) => {
                        lockedNotice.style.opacity = clamp01(v);
                        lockedNotice.style.transform = `translateY(${(1 - v) * 4}px)`;
                    }, () => { lockedNotice.style.opacity = ''; lockedNotice.style.transform = ''; });
                }
            }
            const status = document.getElementById('save-status');
            if (status) {
                status.textContent = guestMode ? 'Mode tamu' : (locked ? `Tersimpan • ${formatTxDateOnly(getPatunganTs())}` : 'Belum disimpan');
                status.className = 'px-2.5 py-1 rounded-full text-xs font-semibold ' + (locked ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500');
            }
        }

        // Baris masuk: fade + geser 6px (preset fade). Hanya untuk baris yang baru ditambah.
        function animateRowIn(el) {
            if (!el || prefersReducedMotion()) return;
            animateProp(el, 0, 1, 'fade', (v) => {
                el.style.opacity = clamp01(v);
                el.style.transform = `translateY(${(1 - v) * 6}px)`;
            }, () => { el.style.opacity = ''; el.style.transform = ''; });
        }

        // Baris keluar: fade lalu commit penghapusan. Render ulang di tengah jalan
        // akan me-flush commit lebih dulu (lihat renderPeopleList), jadi data selalu konsisten.
        const pendingRemovals = new Map();
        function animateRowOut(el, key, commit) {
            if (!el || prefersReducedMotion()) { commit(false); return; }
            if (pendingRemovals.has(key)) return;
            pendingRemovals.set(key, { el, commit });
            el.style.pointerEvents = 'none';
            animateProp(el, 1, 0, 'fade', (v) => {
                el.style.opacity = clamp01(v);
                el.style.transform = `translateY(${(1 - v) * -4}px)`;
            }, () => {
                pendingRemovals.delete(key);
                el.style.pointerEvents = '';
                commit(false);
            });
        }

        function flushPendingRemovals() {
            if (!pendingRemovals.size) return;
            for (const [key, entry] of [...pendingRemovals.entries()]) {
                pendingRemovals.delete(key);
                if (springCancels.has(entry.el)) springCancels.get(entry.el)();
                entry.commit(true);
            }
        }

        // Render ulang baris daftar orang (tiap orang bisa punya banyak item)
        function renderPeopleList() {
            const container = document.getElementById('people-list');
            if (!container) return;
            flushPendingRemovals();
            container.innerHTML = '';

            state.people.forEach((person, index) => {
                const items = ensureItems(person);
                const card = document.createElement('div');
                card.className = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm';
                card.dataset.personCard = person.id;

                const itemsHtml = items.map((item, itemIdx) => `
                    <div data-item-row="${person.id}-${item.id}" class="flex items-center gap-2">
                        <span class="w-14 shrink-0 text-sm text-slate-500">Item ${itemIdx + 1}</span>
                        <div class="relative flex-1 max-w-[190px]">
                            <span class="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 text-xs font-semibold pointer-events-none">Rp</span>
                            <input type="text" inputmode="numeric" autocomplete="off"
                                id="item-price-input-${person.id}-${item.id}"
                                value="${item.price || ''}"
                                placeholder="0"
                                oninput="updatePersonField(${person.id}, 'itemPrice', this.value, ${item.id})"
                                class="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm tabular-nums text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20">
                        </div>
                        <button onclick="removeItem(${person.id}, ${item.id})" type="button" title="Hapus item"
                            class="p-2.5 sm:p-2 text-lg leading-none text-slate-300 hover:text-rose-600 transition shrink-0">×</button>
                    </div>
                `).join('');

                card.innerHTML = `
                    <div class="flex flex-col gap-3">
                        <div class="flex items-center gap-2.5">
                            <span class="w-6 shrink-0 text-sm text-right ${person.paid ? 'font-bold text-emerald-600' : 'tabular-nums text-slate-300'}">
                                ${person.paid ? '✓' : index + 1}
                            </span>
                            <input type="text"
                                id="name-input-${person.id}"
                                value="${person.name.replace(/"/g, '&quot;')}"
                                placeholder="Nama sahabat..."
                                oninput="updatePersonField(${person.id}, 'name', this.value)"
                                class="flex-1 min-w-0 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20">
                            <button onclick="removePerson(${person.id})" type="button" title="Hapus orang"
                                class="p-2.5 sm:p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                            </button>
                        </div>

                        <div class="pl-[34px] space-y-2">
                            ${itemsHtml}
                            <button onclick="addItem(${person.id})" type="button" class="btn-add-item px-2 py-1.5 -ml-2 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg transition">
                                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" /></svg>
                                Tambah Item
                            </button>
                        </div>
                    </div>

                    <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div id="breakdown-${person.id}" class="text-xs text-slate-500 min-w-0"></div>
                        <div class="flex items-center gap-1.5 ml-auto">
                            ${person.paid ? '<span class="text-xs font-semibold text-emerald-600">✓ Lunas</span>' : '<span class="text-xs text-slate-400">Belum bayar</span>'}
                            <span class="text-xs text-slate-500 font-medium">Bayar:</span>
                            <span id="total-person-${person.id}" class="font-display font-bold text-base sm:text-lg tabular-nums text-slate-900">Rp 0</span>
                        </div>
                    </div>
                `;
                container.appendChild(card);
            });
            syncLockUI();
        }

        // Tampilkan notifikasi toast (spring settle masuk, fade keluar)
        let toastTimeout;
        function applyToastPos(toast, v) {
            toast.style.opacity = clamp01(v);
            toast.style.transform = `translate(-50%, ${(1 - v) * 16}px)`;
        }
        function showToast(message) {
            const toast = document.getElementById('toast');
            const toastMsg = document.getElementById('toast-message');
            toastMsg.textContent = message;

            clearTimeout(toastTimeout);
            animateProp(toast, 0, 1, 'settle', (v) => applyToastPos(toast, v));
            toastTimeout = setTimeout(() => {
                animateProp(toast, 1, 0, 'fade', (v) => applyToastPos(toast, v), () => {
                    toast.style.opacity = '';
                    toast.style.transform = '';
                });
            }, 2600);
        }
