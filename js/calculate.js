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
            animateRowIn(document.querySelector(`[data-person-card="${newPerson.id}"]`));

            if (shouldFocus) {
                const inputEl = document.getElementById(`name-input-${newPerson.id}`);
                if (inputEl) inputEl.focus();
            }
        }

        // Hapus baris orang berdasarkan ID (fade keluar dulu, baru commit di animateRowOut)
        function removePerson(id) {
            if (state.people.length <= 1) {
                showToast('Minimal harus ada 1 orang dalam daftar');
                return;
            }
            const card = document.querySelector(`[data-person-card="${id}"]`);
            animateRowOut(card, `person:${id}`, (flushed) => {
                const before = state.people.length;
                state.people = state.people.filter(p => p.id !== id);
                if (!flushed && state.people.length !== before) {
                    renderPeopleList();
                    calculateAndRender();
                }
            });
        }

        // Total harga satu orang = jumlah semua itemnya (kompatibel data lama yang masih pakai field price)
        function personTotal(person) {
            if (Array.isArray(person.items)) return person.items.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
            return Number(person.price) || 0;
        }

        function ensureItems(person) {
            if (!Array.isArray(person.items) || !person.items.length) {
                person.items = [{ id: 1, name: '', price: Number(person.price) || 0 }];
            }
            person.price = personTotal(person);
            return person.items;
        }

        function addItem(personId) {
            const person = state.people.find(p => p.id === personId);
            if (!person) return;
            const items = ensureItems(person);
            const itemId = items.reduce((max, it) => Math.max(max, it.id), 0) + 1;
            items.push({ id: itemId, name: '', price: 0 });
            renderPeopleList();
            calculateAndRender();
            animateRowIn(document.querySelector(`[data-item-row="${personId}-${itemId}"]`));
            const el = document.getElementById(`item-price-input-${personId}-${itemId}`);
            if (el) el.focus();
        }

        function removeItem(personId, itemId) {
            const person = state.people.find(p => p.id === personId);
            if (!person) return;
            const items = ensureItems(person);
            // Item terakhir tidak dihapus barisnya, hanya dikosongkan (tanpa animasi keluar)
            if (items.length <= 1) {
                items[0].name = '';
                items[0].price = 0;
                person.price = personTotal(person);
                renderPeopleList();
                calculateAndRender();
                return;
            }
            const row = document.querySelector(`[data-item-row="${personId}-${itemId}"]`);
            animateRowOut(row, `item:${personId}:${itemId}`, (flushed) => {
                const p = state.people.find(x => x.id === personId);
                if (!p) return;
                const its = ensureItems(p);
                if (its.length <= 1) {
                    its[0].name = '';
                    its[0].price = 0;
                } else {
                    p.items = its.filter(it => it.id !== itemId);
                }
                p.price = personTotal(p);
                if (!flushed) {
                    renderPeopleList();
                    calculateAndRender();
                }
            });
        }

        // Update nama orang / nama & harga item tanpa me-render ulang seluruh DOM input (menjaga fokus kursor)
        function updatePersonField(id, field, value, itemId) {
            const person = state.people.find(p => p.id === id);
            if (!person) return;

            if (field === 'name') {
                person.name = value;
            } else if (field === 'itemName') {
                const item = ensureItems(person).find(it => it.id === itemId);
                if (item) item.name = value;
            } else if (field === 'itemPrice') {
                const item = ensureItems(person).find(it => it.id === itemId);
                if (item) item.price = Math.max(0, parseFloat(value) || 0);
                person.price = personTotal(person);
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
            if (person.paid) {
                showToast(`${person.name.trim() || 'Dia'} sudah bayar`);
                const avatarEl = document.querySelector(`[data-track-avatar="${person.id}"]`);
                if (avatarEl) animatePop(avatarEl);
            }
        }

        // Kalkulasi utama & perbarui tampilan angka (Strictly Bagi Rata & Tanpa Pembulatan)
        function calculateAndRender() {
            const count = state.people.length;
            const subtotal = state.people.reduce((sum, p) => sum + personTotal(p), 0);

            // Hitung bagian bagi rata per orang
            const discPerPerson = count > 0 ? state.discount / count : 0;
            const feePerPerson = count > 0 ? state.fees / count : 0;

            // Update badge jumlah orang
            document.getElementById('badge-people-count').textContent = `${count} Orang`;

            let grandTotalFinal = 0;
            lastCalculatedResults = [];

            state.people.forEach((person, idx) => {
                const basePrice = personTotal(person);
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
                    paid: !!person.paid,
                    itemCount: ensureItems(person).length
                });

                // Update DOM rincian per orang
                const breakdownEl = document.getElementById(`breakdown-${person.id}`);
                const totalEl = document.getElementById(`total-person-${person.id}`);

                if (breakdownEl) {
                    breakdownEl.innerHTML = `
                        Subtotal <span class="font-medium text-slate-700">${formatRupiah(basePrice)}</span> <span class="text-slate-400">(${ensureItems(person).length} item)</span>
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
