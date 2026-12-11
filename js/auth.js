        function showAuthError(msg) {
            const el = document.getElementById('auth-error');
            if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
            el.textContent = msg;
            el.classList.remove('hidden');
        }

        function switchAuthMode(mode) {
            authMode = mode === 'register' ? 'register' : 'login';
            const active = 'py-2 text-sm font-semibold rounded-md bg-white text-slate-900 shadow-sm transition';
            const inactive = 'py-2 text-sm font-semibold rounded-md text-slate-500 hover:text-slate-700 transition';
            document.getElementById('auth-tab-login').className = authMode === 'login' ? active : inactive;
            document.getElementById('auth-tab-register').className = authMode === 'register' ? active : inactive;
            document.getElementById('auth-title').textContent = authMode === 'register' ? 'Buat ID Sahabat' : 'Selamat datang';
            document.getElementById('auth-subtitle').textContent = authMode === 'register' ? 'Cukup ID Sahabat & password, langsung bisa patungan.' : 'Masuk dengan ID Sahabat kamu buat lanjut patungan.';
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
            if (password.length < 4) { showAuthError('Password minimal 4 karakter.'); passInput.focus(); return; }

            const users = loadUsers();
            const key = id.toLowerCase();
            if (authMode === 'register') {
                if (users[key]) { showAuthError('ID Sahabat itu sudah dipakai. Coba masuk ya.'); return; }
                users[key] = { id, passHash: await hashPassword(password), createdAt: Date.now() };
                saveUsers(users);
            } else {
                const user = users[key];
                if (!user || user.passHash !== await hashPassword(password)) { showAuthError('ID Sahabat atau password salah.'); return; }
            }
            enterApp(users[key].id);
        }

        function enterApp(id) {
            currentUser = id;
            try { localStorage.setItem(SESSION_KEY, id); } catch (e) {}

            if (!loadUserData(id)) {
                // Pengguna baru: mulai dari contoh bawaan, semua belum bayar
                state = {
                    discount: 24840,
                    fees: 7500,
                    people: [
                        { id: 1, name: 'Nando', price: 21000, paid: false },
                        { id: 2, name: 'Alvian', price: 21000, paid: false },
                        { id: 3, name: 'Dinar', price: 27000, paid: false }
                    ]
                };
                nextId = 4;
                transactions = [makeTransaction({ discount: state.discount, fees: state.fees, people: state.people })];
                activeTxId = transactions[0].id;
                state.people = transactions[0].people;
                state.patunganDate = transactions[0].patunganDate;
            }

            const authView = document.getElementById('auth-view');
            authView.classList.add('hidden');
            authView.classList.remove('flex');
            const shell = document.getElementById('app-shell');
            shell.classList.remove('hidden');
            shell.style.display = '';
            document.getElementById('current-user-label').textContent = '@' + id;
            document.getElementById('user-avatar').textContent = id.charAt(0).toUpperCase();
            document.getElementById('sb-user-label').textContent = '@' + id;
            document.getElementById('sb-user-avatar').textContent = id.charAt(0).toUpperCase();
            document.getElementById('auth-password').value = '';

            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            switchView('calc');
        }

        function logout() {
            currentUser = null;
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

        function initAuth() {
            const form = document.getElementById('auth-form');
            if (form) form.addEventListener('submit', handleAuthSubmit);
            let sessionId = null;
            try { sessionId = localStorage.getItem(SESSION_KEY); } catch (e) {}
            const users = loadUsers();
            if (sessionId && users[sessionId.toLowerCase()]) {
                enterApp(users[sessionId.toLowerCase()].id);
            } else {
                if (sessionId) { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} }
                switchAuthMode('login');
            }
        }
