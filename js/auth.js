        function showAuthError(msg) {
            const el = document.getElementById('auth-error');
            if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
            el.textContent = msg;
            el.classList.remove('hidden');
        }

        function switchAuthMode(mode) {
            authMode = mode === 'register' ? 'register' : 'login';
            const active = 'relative py-2 text-sm font-semibold rounded-md text-slate-900 transition';
            const inactive = 'relative py-2 text-sm font-semibold rounded-md text-slate-500 hover:text-slate-700 transition';
            document.getElementById('auth-tab-login').className = authMode === 'login' ? active : inactive;
            document.getElementById('auth-tab-register').className = authMode === 'register' ? active : inactive;
            const activeAuthBtn = document.getElementById(authMode === 'login' ? 'auth-tab-login' : 'auth-tab-register');
            animatePillTo(document.getElementById('auth-pill'), pillTargetFor(activeAuthBtn));
            document.getElementById('auth-title').textContent = authMode === 'register' ? 'Buat ID Sahabat' : 'Selamat datang';
            document.getElementById('auth-subtitle').textContent = authMode === 'register' ? 'Cukup ID Sahabat & password, langsung bisa split bill.' : 'Masuk dengan ID Sahabat kamu buat lanjut split bill.';
            document.getElementById('auth-submit').textContent = authMode === 'register' ? 'Daftar' : 'Masuk';
            document.getElementById('auth-password').setAttribute('autocomplete', authMode === 'register' ? 'new-password' : 'current-password');
            document.getElementById('auth-toggle-text').innerHTML = authMode === 'register'
                ? 'Sudah punya ID? <button type="button" onclick="switchAuthMode(\'login\')" class="font-semibold text-emerald-700 hover:underline">Masuk</button>'
                : 'Belum punya ID? <button type="button" onclick="switchAuthMode(\'register\')" class="font-semibold text-emerald-700 hover:underline">Daftar sekarang</button>';
            showAuthError('');
        }

        async function handleAuthSubmit(event) {
            event.preventDefault();
            const idInput = document.getElementById('auth-id');
            const passInput = document.getElementById('auth-password');
            const id = idInput.value.trim();
            const password = passInput.value;
            if (!/^[A-Za-z0-9_.]{3,24}$/.test(id)) { showAuthError('ID Sahabat 3–24 karakter: huruf, angka, titik, atau underscore.'); idInput.focus(); return; }
            if (authMode === 'register' && password.length < 8) { showAuthError('Password minimal 8 karakter.'); passInput.focus(); return; }
            if (!password) { showAuthError('Password wajib diisi.'); passInput.focus(); return; }

            const users = loadUsers();
            const key = id.toLowerCase();

            // Coba server (Cloudflare D1) dulu; kalau API tidak terhubung, fallback ke mode lokal.
            if (authMode === 'register') {
                try {
                    const data = await apiRegister(id, password);
                    serverMode = true;
                    setToken(data.token);
                    enterApp(data.user.id, []);
                    return;
                } catch (e) {
                    if (e.code !== 'API_UNAVAILABLE') { showAuthError(e.message); return; }
                }
                if (users[key]) { showAuthError('ID Sahabat itu sudah dipakai. Coba masuk ya.'); return; }
                users[key] = { id, passHash: await hashPassword(password), createdAt: Date.now() };
                saveUsers(users);
                serverMode = false;
                enterApp(id);
                return;
            }

            try {
                const data = await apiLogin(id, password);
                serverMode = true;
                setToken(data.token);
                let serverTxs = [];
                try {
                    const list = await apiListTransactions();
                    serverTxs = list.transactions || [];
                } catch (e) {
                    if (e.status === 401) { setToken(''); showAuthError('Sesi berakhir, masuk lagi ya.'); return; }
                    throw e;
                }
                enterApp(data.user.id, serverTxs);
                return;
            } catch (e) {
                if (e.code !== 'API_UNAVAILABLE') { showAuthError(e.message); return; }
            }
            const user = users[key];
            if (!user || user.passHash !== await hashPassword(password)) { showAuthError('ID Sahabat atau password salah.'); return; }
            serverMode = false;
            enterApp(user.id);
        }

        function enterApp(id, serverTransactions) {
            currentUser = id;
            try { localStorage.setItem(SESSION_KEY, id); } catch (e) {}

            if (Array.isArray(serverTransactions)) {
                // Mode server (Cloudflare D1): pakai data dari API
                serverMode = true;
                if (serverTransactions.length) {
                    transactions = serverTransactions.map(tx => makeTransaction(tx));
                    let savedActive = null;
                    try { savedActive = localStorage.getItem('kp_active_v1_' + id.toLowerCase()); } catch (e) {}
                    const active = transactions.find(t => t.id === savedActive)
                        || [...transactions].sort((a, b) => (b.patunganDate || b.createdAt) - (a.patunganDate || a.createdAt))[0];
                    activateTransaction(active);
                } else {
                    // Akun baru: mulai bersih, tanpa hitungan sama sekali
                    transactions = [];
                    activeTxId = null;
                    state = blankWorkingState();
                    nextId = 3;
                }
            } else if (!loadUserData(id)) {
                // Mode lokal, pengguna baru: mulai bersih juga, tanpa data contoh
                serverMode = false;
                transactions = [];
                activeTxId = null;
                state = blankWorkingState();
                nextId = 3;
            }

            showShell('@' + id, id.charAt(0).toUpperCase());
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            switchView('home');
        }

        function showShell(label, initial) {
            const authView = document.getElementById('auth-view');
            authView.classList.add('hidden');
            authView.classList.remove('flex');
            const shell = document.getElementById('app-shell');
            shell.classList.remove('hidden');
            shell.style.display = '';
            document.getElementById('current-user-label').textContent = label;
            document.getElementById('user-avatar').textContent = initial;
            document.getElementById('sb-user-label').textContent = label;
            document.getElementById('sb-user-avatar').textContent = initial;
            document.getElementById('auth-password').value = '';
        }

        // Mode tamu: pakai aplikasi di sesi ini saja — tidak disimpan, tidak ada riwayat
        function enterGuest() {
            guestMode = true;
            serverMode = false;
            currentUser = null;
            transactions = [];
            activeTxId = null;
            fromHistory = false;
            state = blankWorkingState();
            nextId = 3;
            showShell('Tamu', 'G');
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            switchView('home');
        }

        async function logout() {
            if (serverMode) {
                try { await apiLogout(); } catch (e) {}
                setToken('');
                serverMode = false;
            }
            currentUser = null;
            transactions = [];
            activeTxId = null;
            fromHistory = false;
            guestMode = false;
            try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
            const shell = document.getElementById('app-shell');
            shell.classList.add('hidden');
            shell.style.display = 'none';
            toggleSidebar(false);
            const authView = document.getElementById('auth-view');
            authView.classList.remove('hidden');
            authView.classList.add('flex');
            switchAuthMode('login');
            document.getElementById('auth-id').value = '';
            document.getElementById('auth-password').value = '';
            window.scrollTo(0, 0);
        }

        async function initAuth() {
            const form = document.getElementById('auth-form');
            if (form) form.addEventListener('submit', handleAuthSubmit);

            // Sesi server (token Cloudflare) — validasi langsung ke API
            if (getToken()) {
                try {
                    const list = await apiListTransactions();
                    serverMode = true;
                    enterApp(list.userId, list.transactions || []);
                    return;
                } catch (e) {
                    if (e.status === 401) setToken('');
                    // API tidak terhubung: lanjut cek sesi lokal di bawah
                }
            }

            let sessionId = null;
            try { sessionId = localStorage.getItem(SESSION_KEY); } catch (e) {}
            const users = loadUsers();
            if (sessionId && users[sessionId.toLowerCase()]) {
                serverMode = false;
                enterApp(users[sessionId.toLowerCase()].id);
            } else {
                if (sessionId) { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} }
                switchAuthMode('login');
            }
        }
