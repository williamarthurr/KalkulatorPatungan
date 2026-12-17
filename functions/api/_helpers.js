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

// PBKDF2-SHA256 (WebCrypto, native). Format hash: pbkdf2$<iterasi>$<hex> — iterasi disimpan
// per-hash, jadi gampang dinaikkan tanpa migrasi.
// ponytail: 10.000 iterasi karena Workers free plan dibatasi ~10ms CPU (100k ≈ 50ms di sini).
// Naikkan ke 100k/600k begitu pindah ke Workers Paid (limit 30 detik).
const PBKDF2_ITERS = 10000;

export async function hashPassword(password, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: PBKDF2_ITERS },
        key, 256
    );
    const hex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
    return `pbkdf2$${PBKDF2_ITERS}$${hex}`;
}

// Bandingkan 2 string hex panjang-sama tanpa bocor timing
function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

// Verifikasi password terhadap hash tersimpan. Hash lama (1000x SHA-256) masih diterima
// supaya user existing bisa login; pemanggil wajib rehash kalau needsRehash true.
export async function verifyPassword(password, salt, storedHash) {
    if (typeof storedHash === 'string' && storedHash.startsWith('pbkdf2$')) {
        const parts = storedHash.split('$');
        const iters = Number(parts[1]) || PBKDF2_ITERS;
        const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
        const bits = await crypto.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iters },
            key, 256
        );
        const hex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
        return { ok: constantTimeEqual(hex, parts[2] || ''), needsRehash: iters !== PBKDF2_ITERS };
    }
    let h = salt + ':' + password;
    for (let i = 0; i < 1000; i++) h = await sha256Hex(h);
    return { ok: constantTimeEqual(h, storedHash || ''), needsRehash: true };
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
        id: String(raw.id || ('tx-' + now.toString(36) + Math.random().toString(36).slice(2, 7))).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || ('tx-' + now.toString(36)),
        createdAt,
        patunganDate,
        locked: !!raw.locked,
        savedAt: isNaN(savedMs) ? null : new Date(savedMs).toISOString(),
        discount: Math.max(0, Number(raw.discount) || 0),
        fees: Math.max(0, Number(raw.fees) || 0),
        people
    };
}
