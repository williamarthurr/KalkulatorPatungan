// Helper bersama untuk Pages Functions (file diawali _ tidak jadi route)

export function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' }
    });
}

export function error(message, status = 400) {
    return json({ error: message }, status);
}

export function randomHex(bytes = 16) {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return [...arr].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Hash password dengan salt + iterasi (tahan dari rainbow table & brute force dasar)
export async function hashPassword(password, salt) {
    let h = salt + ':' + password;
    for (let i = 0; i < 1000; i++) h = await sha256Hex(h);
    return h;
}

export async function readJson(request) {
    try { return await request.json(); } catch (e) { return null; }
}

export function normalizeId(raw) {
    return String(raw || '').trim();
}

export async function getAuthUser(request, env) {
    if (!env || !env.DB) return null;
    const auth = request.headers.get('Authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return null;
    const tokenHash = await sha256Hex(token);
    const row = await env.DB.prepare(
        'SELECT u.id AS id, u.display_id AS display_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
    ).bind(tokenHash, Date.now()).first();
    return row || null;
}

export async function createSession(env, userId) {
    const token = randomHex(32);
    const tokenHash = await sha256Hex(token);
    const now = Date.now();
    await env.DB.prepare(
        'INSERT INTO sessions(token_hash, user_id, created_at, expires_at) VALUES(?,?,?,?)'
    ).bind(tokenHash, userId, now, now + 30 * 86400000).run();
    return token;
}

// Normalisasi payload transaksi dari client sebelum disimpan
export function normalizeTransaction(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const now = Date.now();
    const createdAt = Number(raw.createdAt) || Number(raw.patunganDate) || now;
    const patunganDate = Number(raw.patunganDate) || createdAt;
    const peopleRaw = Array.isArray(raw.people) ? raw.people.slice(0, 200) : [];
    const people = peopleRaw.map((p, i) => {
        const itemsRaw = p && Array.isArray(p.items) && p.items.length ? p.items.slice(0, 100) : null;
        const items = itemsRaw
            ? itemsRaw.map((it, j) => ({
                id: Number(it && it.id) || j + 1,
                name: String((it && it.name) || '').slice(0, 100),
                price: Math.max(0, Number(it && it.price) || 0)
            }))
            : [{ id: 1, name: '', price: Math.max(0, Number(p && p.price) || 0) }];
        return {
            id: Number(p && p.id) || i + 1,
            name: String((p && p.name) || '').slice(0, 100),
            price: items.reduce((sum, it) => sum + it.price, 0),
            items,
            paid: !!(p && p.paid),
            paidAt: p && p.paidAt ? String(p.paidAt) : null
        };
    });
    if (!people.length) people.push({ id: 1, name: '', price: 0, paid: false, paidAt: null });
    const savedMs = raw.savedAt ? Date.parse(raw.savedAt) : NaN;
    return {
        id: String(raw.id || ('tx-' + now.toString(36) + Math.random().toString(36).slice(2, 7))),
        createdAt,
        patunganDate,
        locked: !!raw.locked,
        savedAt: isNaN(savedMs) ? null : new Date(savedMs).toISOString(),
        discount: Math.max(0, Number(raw.discount) || 0),
        fees: Math.max(0, Number(raw.fees) || 0),
        people
    };
}
