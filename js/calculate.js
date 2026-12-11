        // Inisialisasi Event Listener Global
        function initListeners() {
            const inputDiscount = document.getElementById('input-discount');
            const inputFees = document.getElementById('input-fees');

            inputDiscount.addEventListener('input', (e) => {
                state.discount = Math.max(0, parseFloat(e.target.value) || 0);
                calculateAndRender();
            });

            inputFees.addEventListener('input', (e) => {
                state.fees = Math.max(0, parseFloat(e.target.value) || 0);
                calculateAndRender();
            });
        }

        // Sinkronisasi nilai input global dari state
        function syncGlobalInputs() {
            document.getElementById('input-discount').value = state.discount || '';
            document.getElementById('input-fees').value = state.fees || '';
        }

        // Tambah baris orang baru
        function addPerson(shouldFocus = false) {
            const newPerson = {
                id: nextId++,
                name: '',
                price: 0
            };
            state.people.push(newPerson);
            renderPeopleList();
            calculateAndRender();

            if (shouldFocus) {
                const inputEl = document.getElementById(`name-input-${newPerson.id}`);
                if (inputEl) inputEl.focus();
            }
        }

        // Hapus baris orang berdasarkan ID
        function removePerson(id) {
            if (state.people.length <= 1) {
                showToast('Minimal harus ada 1 orang dalam daftar');
                return;
            }
            state.people = state.people.filter(p => p.id !== id);
            renderPeopleList();
            calculateAndRender();
        }

        // Update nama atau harga per orang tanpa me-render ulang seluruh DOM input (menjaga fokus kursor)
        function updatePersonField(id, field, value) {
            const person = state.people.find(p => p.id === id);
            if (!person) return;

            if (field === 'name') {
                person.name = value;
            } else if (field === 'price') {
                person.price = Math.max(0, parseFloat(value) || 0);
            }
            calculateAndRender();
        }

        // Tandai / batalkan status bayar seseorang (aksi utama ada di view Track)
        function togglePaid(id) {
            const person = state.people.find(p => p.id === id);
            if (!person) return;
            person.paid = !person.paid;
            person.paidAt = person.paid ? new Date().toISOString() : null;
            renderPeopleList();
            calculateAndRender();
            if (person.paid) showToast(`${person.name.trim() || 'Dia'} sudah bayar`);
        }

        // Kalkulasi utama & perbarui tampilan angka (Strictly Bagi Rata & Tanpa Pembulatan)
        function calculateAndRender() {
            const count = state.people.length;
            const subtotal = state.people.reduce((sum, p) => sum + (p.price || 0), 0);

            // Hitung bagian bagi rata per orang
            const discPerPerson = count > 0 ? state.discount / count : 0;
            const feePerPerson = count > 0 ? state.fees / count : 0;

            // Update badge jumlah orang
            document.getElementById('badge-people-count').textContent = `${count} Orang`;

            // Update Info Banner
            const infoBanner = document.getElementById('info-banner');
            infoBanner.innerHTML = `
                <span>Bagi rata (${count} orang)</span>
                <span class="tabular-nums text-emerald-700">Diskon/orang −${formatRupiah(discPerPerson)}</span>
                <span class="tabular-nums">Biaya/orang +${formatRupiah(feePerPerson)}</span>
            `;

            let grandTotalFinal = 0;
            lastCalculatedResults = [];

            state.people.forEach((person, idx) => {
                const basePrice = person.price || 0;
                // Rumus: Harga Pesanan - (Total Diskon / Jumlah Orang) + (Total Biaya Lainnya / Jumlah Orang)
                const finalTotal = Math.max(0, basePrice - discPerPerson + feePerPerson);
                grandTotalFinal += finalTotal;

                // Simpan untuk kebutuhan copy WA
                lastCalculatedResults.push({
                    name: person.name.trim() || `Orang ${idx + 1}`,
                    basePrice,
                    personDiscount: discPerPerson,
                    personFee: feePerPerson,
                    finalTotal,
                    paid: !!person.paid
                });

                // Update DOM rincian per orang
                const breakdownEl = document.getElementById(`breakdown-${person.id}`);
                const totalEl = document.getElementById(`total-person-${person.id}`);

                if (breakdownEl) {
                    breakdownEl.innerHTML = `
                        Menu <span class="font-medium text-slate-700">${formatRupiah(basePrice)}</span> 
                        <span class="text-emerald-600 font-medium">-${formatRupiah(discPerPerson)}</span> 
                        <span class="text-slate-600 font-medium">+${formatRupiah(feePerPerson)}</span>
                    `;
                }
                if (totalEl) {
                    totalEl.textContent = formatRupiah(finalTotal);
                }
            });

            // Update Ringkasan Bawah
            document.getElementById('summary-subtotal').textContent = formatRupiah(subtotal);
            document.getElementById('summary-discount').textContent = `- ${formatRupiah(state.discount)}`;
            document.getElementById('summary-fees').textContent = `+ ${formatRupiah(state.fees)}`;
            document.getElementById('summary-grand-total').textContent = formatRupiah(grandTotalFinal);

            // Statistik bayar + daftar di view Track
            const paidResults = lastCalculatedResults.filter(r => r.paid);
            const paidTotal = paidResults.reduce((sum, r) => sum + r.finalTotal, 0);
            const badgeEl = document.getElementById('track-badge');
            if (badgeEl) badgeEl.textContent = `${paidResults.length}/${count}`;
            renderTrackList(paidResults.length, paidTotal, grandTotalFinal);
            renderTxList();

            saveUserData();
        }

        // Reset kembali ke contoh kasus awal pengguna
        function resetToExample() {
            state = {
                discount: 24840,
                fees: 7500,
                people: [
                    { id: 1, name: 'Nando', price: 21000 },
                    { id: 2, name: 'Alvian', price: 21000 },
                    { id: 3, name: 'Dinar', price: 27000 }
                ]
            };
            nextId = 4;
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            showToast('Data dikembalikan ke contoh awal');
        }

        // Kosongkan semua input untuk mulai hitung baru
        function clearAll() {
            state = {
                discount: 0,
                fees: 0,
                people: [
                    { id: 1, name: '', price: 0 },
                    { id: 2, name: '', price: 0 }
                ]
            };
            nextId = 3;
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            showToast('Semua input dikosongkan');
        }
