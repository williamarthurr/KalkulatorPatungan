# Kalkulator Patungan

Aplikasi split bill / patungan order makan: diskon voucher dan biaya lain (ongkir, layanan) dibagi rata per orang, status bayar bisa ditandai lunas, dan invoice bisa diunduh sebagai gambar kertas untuk dibagikan ke grup.

## Fitur

- **Login / daftar** cukup pakai ID Sahabat + password (tanpa email)
- **Sidebar** dengan modul Hitung Patungan, Track Bayar & Riwayat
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
    ├── api.js          # client API Cloudflare (Functions + D1), fallback lokal
    ├── storage.js      # simpan/baca user & data di localStorage
    ├── transactions.js # riwayat hitungan: buat/buka/hapus, tanggal patungan
    ├── ui.js           # render daftar orang, view Track, sidebar, toast
    ├── calculate.js    # inti hitungan split bill
    ├── invoice.js      # generate & download gambar invoice kertas
    ├── auth.js         # login, daftar, logout
    └── app.js          # boot awal aplikasi
├── functions/
│   └── api/
│       ├── _helpers.js # hash password, token sesi, validasi transaksi
│       ├── auth/       # register, login, logout
│       └── transactions/ # list & simpan hitungan user di D1
├── schema.sql          # skema tabel D1 (users, sessions, transactions)
├── wrangler.toml       # konfigurasi Cloudflare Pages + binding D1
└── package.json        # script dev/deploy Wrangler
```

## Menjalankan di Lokal

Mode server (frontend + API + D1 lokal):

```bash
npm install
npx wrangler d1 execute kalkulator-patungan-db --local --file=schema.sql
npm run dev        # http://localhost:8788
```

Mode statis saja (tanpa API — aplikasi otomatis fallback ke localStorage):

```bash
python -m http.server 8000   # http://localhost:8000
```

## Deploy ke Cloudflare Pages (dengan D1)

Database pakai **D1** (SQLite serverless dari Cloudflare). R2 adalah object storage untuk file/gambar, jadi untuk user & transaksi pakai D1.

```bash
# 1. Login Cloudflare (sekali saja, lewat browser)
npx wrangler login

# 2. Buat database D1, lalu copy `database_id` hasilnya ke wrangler.toml
npx wrangler d1 create kalkulator-patungan-db

# 3. Terapkan skema ke database production
npx wrangler d1 execute kalkulator-patungan-db --remote --file=schema.sql

# 4. Deploy Pages (frontend + Functions)
npm run deploy
```

Alternatif: hubungkan repo GitHub ini di dashboard Cloudflare Pages (preset framework **None**, build command kosong, output directory `.`), lalu tambahkan binding D1 dengan nama `DB` yang menunjuk ke database di atas.

> GitHub Pages hanya bisa melayani file statis — tanpa Functions/D1, aplikasi akan berjalan dalam mode lokal (localStorage).

## Catatan Teknis

- Stack: HTML + CSS + JavaScript vanilla, Tailwind via CDN, Google Fonts. Tanpa build step, jadi bisa langsung deploy sebagai situs statis.
- Production: akun & transaksi tersimpan di Cloudflare D1 lewat Pages Functions (password di-hash dengan salt + iterasi SHA-256, token sesi disimpan sebagai hash). Kalau API tidak terhubung (mis. dibuka via static server), aplikasi otomatis fallback ke mode lokal `localStorage` sebagai cache/cadangan.
