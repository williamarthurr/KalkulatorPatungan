import { json, error, hashPassword, createSession, normalizeId, readJson } from '../_helpers.js';

// POST /api/auth/login  { id, password }
export async function onRequestPost(context) {
    const { request, env } = context;
    if (!env.DB) return error('Database D1 belum terhubung', 500);

    const body = await readJson(request);
    const id = normalizeId(body && body.id);
    const password = String((body && body.password) || '');
    if (!id || !password) return error('ID Sahabat atau password salah.', 401);

    const user = await env.DB.prepare(
        'SELECT id, display_id, pass_salt, pass_hash FROM users WHERE id = ?'
    ).bind(id.toLowerCase()).first();

    if (!user) return error('ID Sahabat atau password salah.', 401);
    const candidate = await hashPassword(password, user.pass_salt);
    if (candidate !== user.pass_hash) return error('ID Sahabat atau password salah.', 401);

    const token = await createSession(env, user.id);
    return json({ token, user: { id: user.display_id } });
}
