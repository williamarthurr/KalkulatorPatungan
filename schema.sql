-- Skema database D1 (SQLite) Splitbill Forever
-- Terapkan: wrangler d1 execute kalkulator-patungan-db --local  --file=schema.sql
--           wrangler d1 execute kalkulator-patungan-db --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS users (
    id          TEXT PRIMARY KEY,        -- versi lowercase dari ID Sahabat
    display_id  TEXT NOT NULL,           -- ID Sahabat sesuai ketikan user (untuk tampilan)
    pass_salt   TEXT NOT NULL,
    pass_hash   TEXT NOT NULL,
    created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash  TEXT PRIMARY KEY,        -- SHA-256 dari token sesi (token asli hanya di client)
    user_id     TEXT NOT NULL REFERENCES users(id),
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS transactions (
    id             TEXT PRIMARY KEY,
    user_id        TEXT NOT NULL REFERENCES users(id),
    patungan_date  INTEGER NOT NULL,     -- tanggal patungan dilakukan (ms)
    created_at     INTEGER NOT NULL,
    locked         INTEGER NOT NULL DEFAULT 0,
    saved_at       INTEGER,              -- kapan terakhir tombol Simpan diklik (ms)
    data           TEXT NOT NULL,        -- JSON: { discount, fees, people[] }
    updated_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, patungan_date DESC);

-- Percobaan login gagal (rate limit). Dipangkas otomatis oleh login.js.
CREATE TABLE IF NOT EXISTS login_fails (
    key TEXT NOT NULL,                   -- lower(id) + '|' + CF-Connecting-IP
    at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_fails_key_at ON login_fails(key, at);
