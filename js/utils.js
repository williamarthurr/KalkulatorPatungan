        // Format angka ke Rupiah presisi (tanpa desimal jika bulat, maksimal 2 desimal format Indonesia jika pecahan)
        function formatRupiah(amount) {
            const cleanAmount = Math.abs(amount) < 1e-9 ? 0 : amount;
            const isNegative = cleanAmount < 0;
            const formatted = new Intl.NumberFormat('id-ID', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 2
            }).format(Math.abs(cleanAmount));
            return (isNegative ? "- Rp " : "Rp ") + formatted;
        }

        // Escape teks user sebelum masuk ke innerHTML (daftar track)
        function escapeHtml(str) {
            return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }
