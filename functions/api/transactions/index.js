import { json, error, getAuthUser, readJson, normalizeTransaction } from '../_helpers.js';

function rowToTx(row) {
    let data = {};
    try { data = JSON.parse(row.data || '{}'); } catch (e) {}
    return {
        id: row.id,
        createdAt: row.created_at,
        patunganDate: row.patungan_date,
        locked: !!row.locked,
        savedAt: row.saved_at ? new Date(row.saved_at).toISOString() : null,
        discount: data.discount || 0,
        fees: data.fees || 0,
        people: Array.isArray(data.people) ? data.people : []
    };
}

// GET /api/transactions — semua hitungan milik user yang login
export async function onRequestGet(context) {
    const { request, env } = context;
    if (!env.DB) return error('Database D1 belum terhubung', 500);
    const user = await getAuthUser(request, env);
    if (!user) return error('Sesi berakhir, masuk lagi ya.', 401);

    const { results } = await env.DB.prepare(
        'SELECT * FROM transactions WHERE user_id = ? ORDER BY patungan_date DESC, created_at DESC'
    ).bind(user.id).all();

    return json({ userId: user.display_id, transactions: (results || []).map(rowToTx) });
}

// POST /api/transactions — simpan/update satu hitungan { transaction }
export async function onRequestPost(context) {
    const { request, env } = context;
    if (!env.DB) return error('Database D1 belum terhubung', 500);
    const user = await getAuthUser(request, env);
    if (!user) return error('Sesi berakhir, masuk lagi ya.', 401);

    const body = await readJson(request);
    const tx = normalizeTransaction((body && (body.transaction || body)) || null);
    if (!tx) return error('Data hitungan tidak valid.', 400);

    const existing = await env.DB.prepare(
        'SELECT user_id FROM transactions WHERE id = ?'
    ).bind(tx.id).first();
    if (existing && existing.user_id !== user.id) return error('Hitungan ini milik orang lain.', 403);

    const data = JSON.stringify({ discount: tx.discount, fees: tx.fees, people: tx.people });
    const now = Date.now();
    await env.DB.prepare(
        `INSERT INTO transactions(id, user_id, patungan_date, created_at, locked, saved_at, data, updated_at)
         VALUES(?,?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET
           patungan_date = excluded.patungan_date,
           created_at = excluded.created_at,
           locked = excluded.locked,
           saved_at = excluded.saved_at,
           data = excluded.data,
           updated_at = excluded.updated_at`
    ).bind(
        tx.id, user.id, tx.patunganDate, tx.createdAt, tx.locked ? 1 : 0,
        tx.savedAt ? Date.parse(tx.savedAt) : null, data, now
    ).run();

    return json({ transaction: tx });
}
