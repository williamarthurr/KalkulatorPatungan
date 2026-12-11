import { json, error, getAuthUser } from '../_helpers.js';

// DELETE /api/transactions/:id — hapus satu hitungan milik user yang login
export async function onRequestDelete(context) {
    const { request, env, params } = context;
    if (!env.DB) return error('Database D1 belum terhubung', 500);
    const user = await getAuthUser(request, env);
    if (!user) return error('Sesi berakhir, masuk lagi ya.', 401);

    await env.DB.prepare(
        'DELETE FROM transactions WHERE id = ? AND user_id = ?'
    ).bind(String(params.id), user.id).run();

    return json({ ok: true });
}
