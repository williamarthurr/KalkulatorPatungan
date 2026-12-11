# Kalkulator Patungan

Aplikasi split bill / patungan order makan: diskon voucher dan biaya lain (ongkir, layanan) dibagi rata per orang, status bayar bisa ditandai lunas, dan invoice bisa diunduh sebagai gambar kertas untuk dibagikan ke grup.

## Fitur

- **Login / daftar** cukup pakai ID + password (tanpa email)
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
