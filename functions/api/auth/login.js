import { json, error, hashPassword, verifyPassword, createSession, normalizeId, readJson } from '../_helpers.js';

// Rate limit login sederhana: maks 10 percobaan gagal / 15 menit per (ID + IP).
// ponytail: cukup buat brute force online; pindah ke Cloudflare Rate Limiting kalau API dibuka publik ramai.
const MAX_FAILS = 10;
const WINDOW_MS = 15 * 60 * 1000;

async function checkLock(env, key) {
    const row = await env.DB.prepare(
        'SELECT COUNT(*) AS n FROM login_fails WHERE key = ? AND at > ?'
    ).bind(key, Date.now() - WINDOW_MS).first();
    return (row && row.n) || 0;
}

// POST /api/auth/login  { id, password }
export async function onRequestPost(context) {
    const { request, env } = context;
    if (!env.DB) return error('Database D1 belum terhubung', 500);

    const body = await readJson(request);
    const id = normalizeId(body && body.id);
    const password = String((body && body.password) || '');
    if (!id || !password) return error('ID Sahabat atau password salah.', 401);

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const failKey = id.toLowerCase() + '|' + ip;
    try {
        if (await checkLock(env, failKey) >= MAX_FAILS) {
            return error('Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 429);
        }
    } catch (e) { /* tabel login_fails belum ada: lewati dulu, jangan blokir login */ }

    const user = await env.DB.prepare(
        'SELECT id, display_id, pass_salt, pass_hash FROM users WHERE id = ?'
    ).bind(id.toLowerCase()).first();

    const fail = async (msg) => {
        try {
            await env.DB.prepare('INSERT INTO login_fails(key, at) VALUES(?,?)').bind(failKey, Date.now()).run();
            await env.DB.prepare('DELETE FROM login_fails WHERE at < ?').bind(Date.now() - 86400000).run();
        } catch (e) {}
        return error(msg, 401);
    };

    if (!user) return fail('ID Sahabat atau password salah.');
    const v = await verifyPassword(password, user.pass_salt, user.pass_hash);
    if (!v.ok) return fail('ID Sahabat atau password salah.');

    // Hash lama (SHA-256 1000x) di-upgrade transparan ke PBKDF2 saat login sukses.
    if (v.needsRehash) {
        const newHash = await hashPassword(password, user.pass_salt);
        await env.DB.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').bind(newHash, user.id).run();
    }

    const token = await createSession(env, user.id);
    return json({ token, user: { id: user.display_id } });
}
