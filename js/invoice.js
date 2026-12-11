        // Bangun gambar invoice kertas (PNG): lembar putih dengan shadow di atas
        // latar transparan, tepi bawah zigzag seperti kertas disobek, isi tabel ala invoice cetak.
        function generateInvoiceCanvas() {
            const subtotal = state.people.reduce((sum, p) => sum + personTotal(p), 0);
            const grandTotal = lastCalculatedResults.reduce((sum, r) => sum + r.finalTotal, 0);
            const count = lastCalculatedResults.length;
            const paidCount = lastCalculatedResults.filter(r => r.paid).length;

            const activeTxForDate = transactions.find(t => t.id === activeTxId);
            const now = activeTxForDate ? new Date(activeTxForDate.patunganDate || activeTxForDate.createdAt) : new Date();
            const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
            const invoiceNo = `INV-${stamp}`;
            const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
            const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');

            // Dimensi: kanvas = area transparan di sekeliling kertas
            const width = 640;
            const margin = 28;
            const paperX = margin;
            const paperW = width - margin * 2;
            const pad = 36;
            const innerL = paperX + pad;
            const innerR = paperX + paperW - pad;
            const innerW = innerR - innerL;

            const rowH = 38;
            const headerH = 96;
            const tableHeadH = 34;
            const summaryH = 124;
            const footerH = 72;
            const zigzag = 10;
            const paperTop = margin;
            const tableHeadTop = paperTop + headerH;
            const rowsTop = tableHeadTop + tableHeadH;
            const rowsBottom = rowsTop + count * rowH;
            const summaryTop = rowsBottom + 22;
            const paperBottom = summaryTop + summaryH + footerH;
            const height = paperBottom + zigzag + margin;

            // Kolom tabel (rata kanan untuk nominal)
            const totalR = innerR;
            const feeR = totalR - 90;
            const discR = feeR - 90;
            const priceR = discR - 90;
            const nameL = innerL + 28;
            const nameMaxW = priceR - nameL - 12;

            const scale = 3; // tajam saat dibagikan ke grup
            const canvas = document.createElement('canvas');
            canvas.width = width * scale;
            canvas.height = height * scale;

            const ctx = canvas.getContext('2d');
            ctx.scale(scale, scale);
            ctx.clearRect(0, 0, width, height);

            // Lembar kertas: atas & samping lurus, bawah zigzag (sobekan kertas)
            const paperPath = () => {
                ctx.beginPath();
                ctx.moveTo(paperX, paperTop);
                ctx.lineTo(paperX + paperW, paperTop);
                ctx.lineTo(paperX + paperW, paperBottom - zigzag);
                const tooth = 16;
                for (let x = paperX + paperW; x > paperX; x -= tooth) {
                    ctx.lineTo(Math.max(paperX, x - tooth / 2), paperBottom);
                    ctx.lineTo(Math.max(paperX, x - tooth), paperBottom - zigzag);
                }
                ctx.closePath();
            };

            ctx.save();
            ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
            ctx.shadowBlur = 22;
            ctx.shadowOffsetY = 8;
            ctx.fillStyle = '#ffffff';
            paperPath();
            ctx.fill();
            ctx.restore();

            // Helper teks & garis di dalam kertas
            const text = (str, x, y, opts = {}) => {
                const { font = '400 13px Inter, sans-serif', color = '#334155', align = 'left' } = opts;
                ctx.font = font;
                ctx.fillStyle = color;
                ctx.textAlign = align;
                ctx.fillText(str, x, y);
            };
            const line = (y, color = '#e2e8f0', w = 1, x1 = innerL, x2 = innerR) => {
                ctx.strokeStyle = color;
                ctx.lineWidth = w;
                ctx.beginPath();
                ctx.moveTo(x1, y);
                ctx.lineTo(x2, y);
                ctx.stroke();
            };
            const fitName = (str) => {
                ctx.font = '600 13px Inter, sans-serif';
                if (ctx.measureText(str).width <= nameMaxW) return str;
                let s = str;
                while (s.length > 1 && ctx.measureText(s + '…').width > nameMaxW) s = s.slice(0, -1);
                return s + '…';
            };

            // Header kertas: judul di kiri, nomor & tanggal di kanan
            const titleY = paperTop + 50;
            text('SPLITBILL FOREVER', innerL, titleY, { font: '800 23px "Plus Jakarta Sans", Inter, sans-serif', color: '#0f172a' });
            text('Split bill makan • metode bagi rata per orang', innerL, titleY + 20, { font: '11.5px Inter, sans-serif', color: '#94a3b8' });
            text(invoiceNo, innerR, paperTop + 34, { font: '700 12px Inter, sans-serif', color: '#0f172a', align: 'right' });
            text(dateStr, innerR, paperTop + 52, { font: '11.5px Inter, sans-serif', color: '#64748b', align: 'right' });
            text(`${count} orang • ${timeStr} WIB`, innerR, paperTop + 68, { font: '11.5px Inter, sans-serif', color: '#64748b', align: 'right' });

            line(tableHeadTop, '#e2e8f0', 1);
            ctx.fillStyle = '#059669';
            ctx.fillRect(innerL, tableHeadTop - 1.5, 56, 3);

            // Header tabel
            const headY = tableHeadTop + 22;
            const headOpts = { font: '700 10.5px Inter, sans-serif', color: '#94a3b8' };
            text('NO', innerL, headY, headOpts);
            text('NAMA', nameL, headY, headOpts);
            text('PESANAN', priceR, headY, { ...headOpts, align: 'right' });
            text('DISKON', discR, headY, { ...headOpts, align: 'right' });
            text('BIAYA', feeR, headY, { ...headOpts, align: 'right' });
            text('TOTAL BAYAR', totalR, headY, { ...headOpts, align: 'right' });
            line(rowsTop - 6, '#0f172a', 1.2);

            // Baris pesanan per orang
            lastCalculatedResults.forEach((item, idx) => {
                const rowTop = rowsTop + idx * rowH;
                const base = rowTop + 24;
                text(String(idx + 1), innerL, base, { font: '12.5px Inter, sans-serif', color: '#94a3b8' });
                text(fitName(item.name + (item.itemCount > 1 ? ' • ' + item.itemCount + ' item' : '') + (item.paid ? ' ✓' : '')), nameL, base, { font: '600 13px Inter, sans-serif', color: '#0f172a' });
                text(formatRupiah(item.basePrice), priceR, base, { font: '12.5px Inter, sans-serif', color: '#475569', align: 'right' });
                text(`-${formatRupiah(item.personDiscount)}`, discR, base, { font: '12.5px Inter, sans-serif', color: '#059669', align: 'right' });
                text(`+${formatRupiah(item.personFee)}`, feeR, base, { font: '12.5px Inter, sans-serif', color: '#475569', align: 'right' });
                text(formatRupiah(item.finalTotal), totalR, base, { font: '700 13px Inter, sans-serif', color: '#0f172a', align: 'right' });
                if (idx < count - 1) line(rowTop + rowH, '#f1f5f9', 1);
            });

            line(rowsBottom + 10, '#0f172a', 1.2);

            // Ringkasan: catatan di kiri, total di kanan (ala invoice)
            const noteY = summaryTop + 16;
            text('Catatan', innerL, noteY, { font: '700 11px Inter, sans-serif', color: '#94a3b8' });
            text('Diskon voucher & biaya lainnya', innerL, noteY + 18, { font: '11px Inter, sans-serif', color: '#94a3b8' });
            text('dibagi rata ke semua orang.', innerL, noteY + 33, { font: '11px Inter, sans-serif', color: '#94a3b8' });
            text(`Sudah lunas: ${paidCount} dari ${count} orang.`, innerL, noteY + 48, { font: '11px Inter, sans-serif', color: '#94a3b8' });

            const labelX = innerR - 252;
            let sy = summaryTop + 16;
            const rowOpts = (color) => ({ font: '12.5px Inter, sans-serif', color });
            const valOpts = (color) => ({ font: '600 12.5px Inter, sans-serif', color, align: 'right' });

            text('Subtotal Pesanan', labelX, sy, rowOpts('#64748b'));
            text(formatRupiah(subtotal), innerR, sy, valOpts('#0f172a'));
            sy += 22;
            text('Total Diskon Voucher', labelX, sy, rowOpts('#64748b'));
            text(`- ${formatRupiah(state.discount)}`, innerR, sy, valOpts('#059669'));
            sy += 22;
            text('Total Biaya Lainnya', labelX, sy, rowOpts('#64748b'));
            text(`+ ${formatRupiah(state.fees)}`, innerR, sy, valOpts('#0f172a'));

            line(sy + 14, '#cbd5e1', 1, labelX, innerR);
            sy += 40;
            text('GRAND TOTAL', labelX, sy, { font: '700 12px Inter, sans-serif', color: '#64748b' });
            text(formatRupiah(grandTotal), innerR, sy, { font: '800 21px "Plus Jakarta Sans", Inter, sans-serif', color: '#0f172a', align: 'right' });

            // Footer: garis putus-putus + ucapan terima kasih
            const footerY = summaryTop + summaryH;
            ctx.save();
            ctx.setLineDash([4, 5]);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(innerL, footerY + 4);
            ctx.lineTo(innerR, footerY + 4);
            ctx.stroke();
            ctx.restore();

            const cx = innerL + innerW / 2;
            text('Terima kasih sudah split bill', cx, footerY + 30, { font: '600 12px Inter, sans-serif', color: '#64748b', align: 'center' });
            text('Splitbill Forever • Invoice dibuat otomatis', cx, footerY + 48, { font: '10.5px Inter, sans-serif', color: '#94a3b8', align: 'center' });

            return canvas;
        }

        // Download file PNG Invoice
        function downloadInvoice() {
            try {
                const canvas = generateInvoiceCanvas();
                const dataUrl = canvas.toDataURL('image/png');
                const now = new Date();
                const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;

                const link = document.createElement('a');
                link.download = `Invoice-SplitBill-${stamp}.png`;
                link.href = dataUrl;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);

                showToast('Invoice berhasil didownload!');
            } catch (err) {
                showToast('Gagal membuat file invoice.');
            }
        }

        // Buka modal preview invoice
        function openInvoicePreview() {
            const canvas = generateInvoiceCanvas();
            const imgEl = document.getElementById('invoice-preview-img');
            imgEl.src = canvas.toDataURL('image/png');

            const modal = document.getElementById('invoice-modal');
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        // Tutup modal preview invoice
        function closeInvoicePreview() {
            const modal = document.getElementById('invoice-modal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
