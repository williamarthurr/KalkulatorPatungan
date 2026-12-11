# Kalkulator Patungan

Aplikasi split bill / patungan order makan: diskon voucher dan biaya lain (ongkir, layanan) dibagi rata per orang, status bayar bisa ditandai lunas, dan invoice bisa diunduh sebagai gambar kertas untuk dibagikan ke grup.

## Fitur

- **Login / daftar** cukup pakai ID Sahabat + password (tanpa email)
- **Sidebar** dengan menu Hitung Patungan & Track Bayar
- **Riwayat hitungan** — tiap hitungan tersimpan dengan tanggal patungannya, bisa dibuka lagi atau dihapus
- **Hitungan Baru** untuk mulai patungan berikutnya
- **Track Bayar** — tandai siapa yang sudah bayar (klik "Sudah Bayar"), lengkap dengan tanggal patungan & tanggal lunas per orang
- **Invoice kertas** — preview & download PNG bergaya lembar kertas/invoice cetak

## Struktur Folder

```
.
├── index.html          # halaman utama (struktur & tampilan)
├── css/
│   └── style.css       # gaya kustom (sidebar drawer di mobile)
└── js/
    ├── utils.js        # helper: format rupiah/tanggal, escape HTML, hash password
    ├── state.js        # state global aplikasi & transaksi aktif
    ├── storage.js      # simpan/baca user & data di localStorage
    ├── transactions.js # riwayat hitungan: buat/buka/hapus, tanggal patungan
    ├── ui.js           # render daftar orang, view Track, sidebar, toast
    ├── calculate.js    # inti hitungan split bill
    ├── invoice.js      # generate & download gambar invoice kertas
    ├── auth.js         # login, daftar, logout
    └── app.js          # boot awal aplikasi
```

## Menjalankan di Lokal

Tidak ada proses build — cukup buka `index.html` di browser, atau jalankan server statis:

```bash
npx serve .
# atau
python -m http.server 8000
```

## Deploy ke GitHub Pages

1. Upload semua file di repo (pastikan `index.html` ada di root repo)
2. Buka **Settings → Pages**
3. Pilih **Deploy from a branch**, branch `main`, folder **/ (root)**, lalu **Save**
4. Situs akan live di `https://<username>.github.io/<repo>/`

Bisa juga deploy ke Vercel/Netlify: import repo ini, framework preset **Other** (tidak ada build command), root directory `.`.

## Catatan Teknis

- Stack: HTML + CSS + JavaScript vanilla, Tailwind via CDN, Google Fonts. Tanpa build step, jadi bisa langsung deploy sebagai situs statis.
- Akun & data tersimpan di `localStorage` browser (mode demo tanpa server). Password disimpan sebagai hash SHA-256. Untuk produksi multi-device, auth & penyimpanan perlu dipindah ke backend/database.
