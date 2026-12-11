import { json, sha256Hex } from '../_helpers.js';

// POST /api/auth/logout  (Bearer token)
export async function onRequestPost(context) {
    const { request, env } = context;
    if (env.DB) {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
        if (token) {
            const tokenHash = await sha256Hex(token);
            await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
        }
    }
    return json({ ok: true });
}
