import { json, error, randomHex, hashPassword, createSession, normalizeId, readJson } from '../_helpers.js';

// POST /api/auth/register  { id, password }
export async function onRequestPost(context) {
    const { request, env } = context;
    if (!env.DB) return error('Database D1 belum terhubung', 500);

    const body = await readJson(request);
    const id = normalizeId(body && body.id);
    const password = String((body && body.password) || '');

    if (!/^[A-Za-z0-9_.]{3,24}$/.test(id)) {
        return error('ID Sahabat 3–24 karakter: huruf, angka, titik, atau underscore.', 400);
    }
    if (password.length < 4) return error('Password minimal 4 karakter.', 400);

    const key = id.toLowerCase();
    const existing = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(key).first();
    if (existing) return error('ID Sahabat itu sudah dipakai. Coba masuk ya.', 409);

    const salt = randomHex(16);
    const passHash = await hashPassword(password, salt);
    await env.DB.prepare(
        'INSERT INTO users(id, display_id, pass_salt, pass_hash, created_at) VALUES(?,?,?,?,?)'
    ).bind(key, id, salt, passHash, Date.now()).run();

    const token = await createSession(env, key);
    return json({ token, user: { id } }, 201);
}
