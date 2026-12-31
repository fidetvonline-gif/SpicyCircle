// SpicyCircle Cloudflare Pages Functions API (D1 + polling).
// Replaces Supabase anonymous auth + realtime broadcast/presence.
// Guest identity is a signed token; rooms/players/game state live in D1.

const CATEGORIES = ['flirty', 'spicy', 'embarrassing', 'deep', 'funny', 'romantic'];
const MODES = ['group', 'one-on-one'];
const MAX_STATE_BYTES = 1_500_000;
const PRESENCE_WINDOW_MS = 20_000;
// Rooms close permanently after 2 hours with no join/poll/state activity.
export const ROOM_INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const AVATARS = ['🔥','😏','❤️','😂','😳','👑','🌶️','✨'];
const MAX_GROUP_PLAYERS = 20;
const CLOSED_MESSAGE = 'This room is closed and cannot be reopened. Create a new room to play again.';

const schemaReadyFor = new WeakMap();

export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    mode TEXT NOT NULL DEFAULT 'group',
    intimacy_level INTEGER NOT NULL DEFAULT 1,
    categories TEXT NOT NULL DEFAULT '[]',
    host_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    created_at TEXT NOT NULL,
    last_active TEXT,
    last_heartbeat TEXT,
    closed_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rooms_code ON rooms(code)`,
  `CREATE TABLE IF NOT EXISTS players (
    room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL,
    name TEXT NOT NULL,
    is_host INTEGER NOT NULL DEFAULT 0,
    joined_at TEXT NOT NULL,
    last_seen TEXT NOT NULL,
    typing_until TEXT,
    avatar TEXT,
    PRIMARY KEY (room_id, player_id)
  )`,
  `CREATE TABLE IF NOT EXISTS premium_entitlements (
    player_id TEXT PRIMARY KEY, email TEXT, reference TEXT UNIQUE,
    status TEXT NOT NULL DEFAULT 'active', amount_kobo INTEGER,
    expires_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS game_state (
    room_id TEXT PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
    state TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    updated_by TEXT
  )`,
];

async function ensureSchema(db) {
  if (!schemaReadyFor.has(db)) {
    schemaReadyFor.set(db, (async () => {
      for (const sql of SCHEMA_STATEMENTS) await db.prepare(sql).run();
      // Existing databases created before closed_at existed.
      try { await db.prepare('ALTER TABLE rooms ADD COLUMN closed_at TEXT').run(); } catch { /* already present */ }
      try { await db.prepare('ALTER TABLE players ADD COLUMN avatar TEXT').run(); } catch { /* already present */ }
    })().catch((err) => { schemaReadyFor.delete(db); throw err; }));
  }
  return schemaReadyFor.get(db);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function fail(status, message) {
  return json({ error: message }, status);
}

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlDecode = (s) => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(pad + '='.repeat((4 - (pad.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
};

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  return b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}

export async function signGuestToken(secret, playerId, name) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({
    sub: playerId, name, exp: Date.now() + 1000 * 60 * 60 * 24 * 365,
  })));
  return `${payload}.${await hmac(secret, payload)}`;
}

export async function verifyGuestToken(secret, token) {
  if (!secret || !token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if ((await hmac(secret, payload)) !== sig) return null;
  try {
    const data = JSON.parse(b64urlDecode(payload));
    if (!data.sub || data.exp < Date.now()) return null;
    return data;
  } catch { return null; }
}

async function auth(request, env) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  return verifyGuestToken(env.SESSION_SECRET, token);
}

function cleanAvatar(avatar) { return AVATARS.includes(avatar) ? avatar : '🔥'; }
function cleanName(name) {
  const n = [...String(name || '').trim()].slice(0, 40).join('');
  return n || 'Player';
}

function cleanCategories(cats) {
  const list = Array.isArray(cats) ? cats.filter((c) => CATEGORIES.includes(c)) : [];
  return list.length ? [...new Set(list)] : ['funny', 'embarrassing'];
}

function roomOut(row) {
  return {
    id: row.id, code: row.code, mode: row.mode,
    intimacy_level: row.intimacy_level,
    categories: JSON.parse(row.categories || '[]'),
    host_id: row.host_id, status: row.status, created_at: row.created_at, closed_at: row.closed_at || null,
  };
}

function initialState(room, player) {
  return {
    roomId: room.id, roomCode: room.code, isLocal: false,
    mode: room.mode, intimacyLevel: room.intimacy_level,
    categories: JSON.parse(room.categories || '[]'),
    players: [player], status: room.status || 'waiting',
    currentPlayerId: null, targetPlayerId: null, currentPrompt: null,
    responses: {}, reactions: {}, turnIndex: 0, history: [],
  };
}

async function upsertPlayer(db, roomId, player, now) {
  await db.prepare(
    `INSERT INTO players (room_id, player_id, name, is_host, joined_at, last_seen, avatar)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(room_id, player_id) DO UPDATE SET
       name = excluded.name, is_host = excluded.is_host, last_seen = excluded.last_seen,
       avatar = excluded.avatar`,
  ).bind(roomId, player.id, player.name, player.isHost ? 1 : 0, player.joinedAt, now, cleanAvatar(player.avatar)).run();
}

async function loadRoomState(db, room) {
  const row = await db.prepare('SELECT state, version FROM game_state WHERE room_id = ?')
    .bind(room.id).first();
  if (row) return { state: JSON.parse(row.state), version: row.version };
  const state = initialState(room, {
    id: room.host_id, name: 'Host', isHost: true, joinedAt: room.created_at,
  });
  state.players = [];
  await db.prepare(
    'INSERT OR IGNORE INTO game_state (room_id, state, version, updated_at) VALUES (?, ?, 1, ?)',
  ).bind(room.id, JSON.stringify(state), new Date().toISOString()).run();
  const again = await db.prepare('SELECT state, version FROM game_state WHERE room_id = ?')
    .bind(room.id).first();
  return { state: JSON.parse(again.state), version: again.version };
}

async function mergedState(db, room) {
  const { state, version } = await loadRoomState(db, room);
  const cutoff = new Date(Date.now() - PRESENCE_WINDOW_MS).toISOString();
  const { results } = await db.prepare(
    'SELECT * FROM players WHERE room_id = ? ORDER BY joined_at',
  ).bind(room.id).all();
  const typing = {};
  const players = [];
  for (const p of results || []) {
    const online = p.last_seen >= cutoff;
    players.push({
      id: p.player_id, name: p.name, displayName: p.name,
      isHost: !!p.is_host, joinedAt: p.joined_at,
      avatar: cleanAvatar(p.avatar), online,
    });
    if (online && p.typing_until && p.typing_until > new Date().toISOString()) typing[p.player_id] = true;
  }
  state.players = players
    .sort((a, b) => String(a.joinedAt || '').localeCompare(String(b.joinedAt || '')));
  return { state, version, typing };
}

function activityMs(room) {
  const raw = room.last_active || room.last_heartbeat || room.created_at;
  const ms = Date.parse(String(raw || '').replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : 0;
}

async function closeRoom(db, room, now) {
  await db.prepare(
    "UPDATE rooms SET status = 'closed', closed_at = COALESCE(closed_at, ?) WHERE id = ?",
  ).bind(now, room.id).run();
  room.status = 'closed';
  room.closed_at = room.closed_at || now;
}

/** Returns an error Response when the room is closed or has timed out
 *  (closing it permanently in the timeout case), otherwise null. */
async function closedRoomError(db, room, now) {
  if (room.status === 'closed') return fail(410, CLOSED_MESSAGE);
  if (Date.now() - activityMs(room) > ROOM_INACTIVITY_TIMEOUT_MS) {
    await closeRoom(db, room, now);
    return fail(410, 'This room timed out after 2 hours of inactivity and is now closed. Create a new room to play again.');
  }
  return null;
}

async function memberRoom(db, roomId, playerId) {
  const room = await db.prepare('SELECT * FROM rooms WHERE id = ?').bind(roomId).first();
  if (!room) return { error: fail(404, 'Room not found.') };
  const member = await db.prepare(
    'SELECT player_id FROM players WHERE room_id = ? AND player_id = ?',
  ).bind(roomId, playerId).first();
  if (!member && room.host_id !== playerId) return { error: fail(403, 'Join the room first.') };
  return { room };
}


// --- Paystack premium (server-verified only) ---
// Existing Spicy Pass price was $1.00 lifetime; Paystack charges NGN, so
// default ₦1,500 (150000 kobo), overridable via PAYSTACK_AMOUNT_KOBO.
// Set PAYSTACK_PLAN_CODE to sell it as a recurring Paystack subscription
// plan instead of a one-time payment.
export const PREMIUM_AMOUNT_KOBO = 150000;
const premiumAmount = (env) => {
  const n = parseInt(env.PAYSTACK_AMOUNT_KOBO || '', 10);
  return Number.isFinite(n) && n > 0 ? n : PREMIUM_AMOUNT_KOBO;
};
async function hmacHex(secret, data, hash='SHA-512') {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2,'0')).join('');
}
export async function verifyPaystackSignature(secret, rawBody, signature) {
  if (!secret || !signature) return false;
  return (await hmacHex(secret, rawBody)) === String(signature).toLowerCase();
}
async function grantPremium(db, playerId, email, reference, amount) {
  if (!playerId) return;
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO premium_entitlements (player_id,email,reference,status,amount_kobo,created_at,updated_at)
    VALUES (?,?,?,'active',?,?,?) ON CONFLICT(player_id) DO UPDATE SET
    email=excluded.email, reference=excluded.reference, status='active',
    amount_kobo=excluded.amount_kobo, updated_at=excluded.updated_at`)
    .bind(playerId, email || null, reference || null, amount || null, now, now).run();
}
async function hasPremium(db, playerId) {
  try {
    const row = await db.prepare("SELECT status, expires_at FROM premium_entitlements WHERE player_id=?")
      .bind(playerId).first();
    return !!row && row.status === 'active' && (!row.expires_at || row.expires_at > new Date().toISOString());
  } catch { return false; }
}
const wantsPremium = (level, cats) => level === 3 || (cats || []).includes('spicy');

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '') || '/';
  const method = request.method;
  const db = env.DB;

  if (path === '/api/health') {
    return json({ ok: true, service: 'spicycircle-api', database: !!db });
  }
  if (!db) return fail(503, 'Online rooms are not available right now. Local Party still works.');

  let body = {}; let rawBody = '';
  if (method === 'POST' || method === 'PUT') {
    try { rawBody = await request.text(); body = rawBody ? JSON.parse(rawBody) : {}; } catch { body = {}; }
  }

  try {
    await ensureSchema(db);

    if (path === '/api/guest' && method === 'POST') {
      if (!env.SESSION_SECRET) return fail(503, 'Online rooms are not available right now. Local Party still works.');
      const name = cleanName(body.name);
      const playerId = crypto.randomUUID();
      const token = await signGuestToken(env.SESSION_SECRET, playerId, name);
      return json({ playerId, name, token });
    }

    if (path === '/api/paystack/webhook' && method === 'POST') {
      if (!env.PAYSTACK_SECRET_KEY) return fail(503, 'Payments are not available right now.');
      const sig = request.headers.get('x-paystack-signature');
      if (!(await verifyPaystackSignature(env.PAYSTACK_SECRET_KEY, rawBody, sig))) {
        return fail(401, 'Invalid signature.');
      }
      const event = body?.event; const data = body?.data || {};
      if (event === 'charge.success' && data.status === 'success'
          && Number(data.amount) >= premiumAmount(env)) {
        const playerId = data.metadata?.player_id || data.metadata?.custom_fields?.find?.(f => f.variable_name === 'player_id')?.value;
        await grantPremium(db, playerId, data.customer?.email, data.reference, Number(data.amount));
      }
      if ((event === 'subscription.disable' || event === 'subscription.not_renew') && data.customer?.email) {
        await db.prepare("UPDATE premium_entitlements SET status='inactive', updated_at=? WHERE email=?")
          .bind(new Date().toISOString(), data.customer.email).run();
      }
      return json({ ok: true });
    }

    if (path === '/api/premium/status' && method === 'GET') {
      const user = await auth(request, env);
      if (!user) return fail(401, 'Please enter the circle again.');
      return json({ premium: await hasPremium(db, user.sub),
        checkoutAvailable: !!env.PAYSTACK_SECRET_KEY, amountKobo: premiumAmount(env),
        subscription: !!env.PAYSTACK_PLAN_CODE });
    }

    if (path === '/api/premium/verify' && method === 'POST') {
      if (!env.PAYSTACK_SECRET_KEY) return fail(503, 'Spicy Pass checkout is not available right now. No payment was taken.');
      const user = await auth(request, env);
      if (!user) return fail(401, 'Please enter the circle again.');
      const reference = String(body.reference || '').trim();
      if (!reference) return fail(400, 'Missing payment reference.');
      const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
        { headers: { authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` } });
      const data = await res.json().catch(() => ({}));
      const tx = data?.data;
      if (!res.ok || !tx || tx.status !== 'success' || Number(tx.amount) < premiumAmount(env)) {
        return fail(402, 'Payment could not be verified. Spicy Pass stays locked.');
      }
      const owner = tx.metadata?.player_id;
      if (owner && owner !== user.sub) return fail(403, 'That payment belongs to another player.');
      await grantPremium(db, user.sub, tx.customer?.email, tx.reference, Number(tx.amount));
      return json({ premium: true });
    }

    if (path === '/api/create-checkout-session' && method === 'POST') {
      if (!env.PAYSTACK_SECRET_KEY) {
        return fail(503, 'Spicy Pass checkout is not available right now. No payment was taken.');
      }
      const user = await auth(request, env);
      if (!user) return fail(401, 'Please enter the circle again.');
      const email = String(body.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'Enter a valid email for your Paystack receipt.');
      let origin = url.origin;
      try { if (env.APP_URL) origin = new URL(env.APP_URL).origin; } catch { /* request origin */ }
      const payload = {
        email, amount: premiumAmount(env), currency: 'NGN',
        callback_url: `${origin}/?payment=paystack`,
        metadata: { player_id: user.sub, product: 'spicy-pass' },
      };
      if (env.PAYSTACK_PLAN_CODE) payload.plan = env.PAYSTACK_PLAN_CODE;
      const res = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: { authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.data?.authorization_url) return fail(502, 'Could not start Paystack checkout. Please try again.');
      return json({ url: data.data.authorization_url, reference: data.data.reference });
    }

    if (path === '/api/prompt' && method === 'POST') {
      if (!env.GEMINI_API_KEY) return fail(501, 'Custom prompts are not available right now.');
      if (!(await auth(request, env))) return fail(401, 'Please enter the circle again.');
      const mode = MODES.includes(body.mode) ? body.mode : 'group';
      const level = [1, 2, 3].includes(body.intimacyLevel) ? body.intimacyLevel : 1;
      const categories = cleanCategories(body.categories);
      const type = body.type === 'dare' ? 'dare' : 'truth';
      const exclude = Array.isArray(body.excludeTexts) ? body.excludeTexts.filter((t) => typeof t === 'string').slice(-10).map((t) => t.slice(0, 200)) : [];
      const model = env.GEMINI_MODEL || 'gemini-3-flash-preview';
      const promptText = [
        `Generate a single ${type} for a game called "SpicyCircle".`,
        `Mode: ${mode}`, `Intimacy Level: ${level} (1: Chill, 2: Medium, 3: Spicy)`,
        `Categories: ${categories.join(', ')}`,
        'Avoid these specific questions (DO NOT REPEAT THEM):', ...exclude,
        'Guidelines:',
        '- For Group Mode: Funny chaos, embarrassing, social pressure, mildly risky.',
        '- For 1-on-1 Mode: Flirty, deep, emotional, provocative.',
        '- Intimacy Level 3 (Spicy) should be BOLD, HOT, and DARING.',
        '- Keep it engaging, fun, and creative. Do not repeat common tropes.',
        'Reply with JSON only: {"text":"...","category":"funny|flirty|spicy|embarrassing|deep|romantic"}',
      ].join('\n');
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
      if (!res.ok || !text) return fail(502, 'Custom prompt unavailable.');
      let result; try { result = JSON.parse(text); } catch { return fail(502, 'Custom prompt unavailable.'); }
      if (!result.text) return fail(502, 'Custom prompt unavailable.');
      return json({
        id: crypto.randomUUID(), text: String(result.text).slice(0, 500), type,
        category: CATEGORIES.includes(result.category) ? result.category : categories[0],
        minIntimacy: level, mode: [mode],
      });
    }

    const user = await auth(request, env);
    if (!user) return fail(401, 'Please enter the circle again.');
    const now = new Date().toISOString();

    if (path === '/api/rooms' && method === 'POST') {
      const mode = MODES.includes(body.mode) ? body.mode : 'group';
      const level = [1, 2, 3].includes(body.intimacyLevel) ? body.intimacyLevel : 1;
      const categories = cleanCategories(body.categories);
      const name = cleanName(body.name || user.name);
      if (wantsPremium(level, categories) && !(await hasPremium(db, user.sub))) {
        return fail(403, 'Level 3 and the Spicy category need Spicy Pass.');
      }
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(6)))
          .map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
        const room = {
          id: crypto.randomUUID(), code, mode, intimacy_level: level,
          categories: JSON.stringify(categories), host_id: user.sub,
          status: 'waiting', created_at: now,
        };
        try {
          await db.prepare(
            `INSERT INTO rooms (id, code, mode, intimacy_level, categories, host_id, status, created_at, last_active, last_heartbeat)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).bind(room.id, code, mode, level, room.categories, user.sub, 'waiting', now, now, now).run();
        } catch (err) {
          if (String(err?.message || err).includes('UNIQUE')) continue;
          throw err;
        }
        const player = { id: user.sub, name, displayName: name, isHost: true, joinedAt: now, avatar: cleanAvatar(body.avatar), online: true };
        await upsertPlayer(db, room.id, player, now);
        const state = initialState(room, player);
        await db.prepare(
          'INSERT INTO game_state (room_id, state, version, updated_at, updated_by) VALUES (?, ?, 1, ?, ?)',
        ).bind(room.id, JSON.stringify(state), now, user.sub).run();
        return json({ room: roomOut(room), state, version: 1, typing: {} }, 201);
      }
      return fail(500, 'Could not create a room. Please try again.');
    }

    if (path === '/api/rooms/join' && method === 'POST') {
      const code = String(body.code || '').trim().toUpperCase();
      const room = await db.prepare('SELECT * FROM rooms WHERE code = ?').bind(code).first();
      if (!room) return fail(404, 'Room not found. Check the code and try again.');
      const closedError = await closedRoomError(db, room, now);
      if (closedError) return closedError;
      const name = cleanName(body.name || user.name);
      const existing = await db.prepare(
        'SELECT joined_at FROM players WHERE room_id = ? AND player_id = ?',
      ).bind(room.id, user.sub).first();
      if (!existing) {
        const count = await db.prepare('SELECT COUNT(*) AS n FROM players WHERE room_id = ?')
          .bind(room.id).first();
        const cap = room.mode === 'one-on-one' ? 2 : MAX_GROUP_PLAYERS;
        if ((count?.n || 0) >= cap) {
          return fail(409, room.mode === 'one-on-one'
            ? 'This 1-on-1 room already has two players. Create a new room to play.'
            : 'This room is full. Create a new room to play.');
        }
      }
      await upsertPlayer(db, room.id, {
        id: user.sub, name, isHost: room.host_id === user.sub,
        joinedAt: existing?.joined_at || now, avatar: cleanAvatar(body.avatar),
      }, now);
      await db.prepare('UPDATE rooms SET last_active = ?, last_heartbeat = ? WHERE id = ?')
        .bind(now, now, room.id).run();
      const merged = await mergedState(db, room);
      return json({ room: roomOut(room), ...merged });
    }

    const roomMatch = path.match(/^\/api\/rooms\/([^/]+)\/(poll|state|leave)$/);
    if (roomMatch) {
      const [, roomId, action] = roomMatch;
      const { room, error } = await memberRoom(db, roomId, user.sub);
      if (error) return error;
      if (action !== 'leave') {
        const closedError = await closedRoomError(db, room, now);
        if (closedError) return closedError;
      }

      if (action === 'poll' && method === 'POST') {
        const typingUntil = body.typing ? new Date(Date.now() + 4000).toISOString() : null;
        await db.prepare(
          `UPDATE players SET last_seen = ?, typing_until = ?,
             name = COALESCE(?, name), avatar = COALESCE(?, avatar)
           WHERE room_id = ? AND player_id = ?`,
        ).bind(now, typingUntil, body.name ? cleanName(body.name) : null,
          body.avatar ? cleanAvatar(body.avatar) : null, roomId, user.sub).run();
        await db.prepare('UPDATE rooms SET last_active = ?, last_heartbeat = ? WHERE id = ?')
          .bind(now, now, roomId).run();
        const merged = await mergedState(db, room);
        return json({ room: roomOut(room), ...merged });
      }

      if (action === 'state' && method === 'PUT') {
        const state = body.state;
        if (!state || typeof state !== 'object') return fail(400, 'Missing game state.');
        const current = await db.prepare('SELECT version, state FROM game_state WHERE room_id = ?')
          .bind(roomId).first();
        if (room.host_id !== user.sub && current?.state) {
          try {
            const prev = JSON.parse(current.state);
            state.mode = prev.mode; state.intimacyLevel = prev.intimacyLevel;
            state.categories = prev.categories;
          } catch { /* keep submitted state */ }
        }
        const serialized = JSON.stringify({ ...state, roomId, roomCode: room.code, isLocal: false });
        if (serialized.length > MAX_STATE_BYTES) return fail(413, 'That response is too large to share.');
        const currentVersion = current?.version || 0;
        if (typeof body.version === 'number' && body.version < currentVersion) {
          const merged = await mergedState(db, room);
          return json({ error: 'Room already updated.', ...merged }, 409);
        }
        const nextVersion = currentVersion + 1;
        await db.prepare(
          `INSERT INTO game_state (room_id, state, version, updated_at, updated_by)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(room_id) DO UPDATE SET state = excluded.state,
             version = excluded.version, updated_at = excluded.updated_at,
             updated_by = excluded.updated_by`,
        ).bind(roomId, serialized, nextVersion, now, user.sub).run();
        // Keep the room row in step with host settings shown in the game.
        const level = [1, 2, 3].includes(state.intimacyLevel) ? state.intimacyLevel : room.intimacy_level;
        const categories = cleanCategories(state.categories);
        const status = ['waiting', 'playing', 'finished'].includes(state.status) ? state.status : room.status;
        await db.prepare(
          'UPDATE rooms SET intimacy_level = ?, categories = ?, status = ?, last_active = ? WHERE id = ?',
        ).bind(level, JSON.stringify(categories), status, now, roomId).run();
        return json({ version: nextVersion });
      }

      if (action === 'leave' && method === 'POST') {
        await db.prepare('DELETE FROM players WHERE room_id = ? AND player_id = ?')
          .bind(roomId, user.sub).run();
        // Host exiting closes the room for everyone, permanently. A room
        // also closes when its last player leaves. Non-host exit while
        // others remain only removes that player.
        const remaining = await db.prepare(
          'SELECT COUNT(*) AS n FROM players WHERE room_id = ?',
        ).bind(roomId).first();
        const closed = room.status === 'closed' || room.host_id === user.sub || !(remaining?.n > 0);
        if (closed && room.status !== 'closed') await closeRoom(db, room, now);
        return json({ ok: true, closed });
      }
    }

    return fail(404, 'Not found.');
  } catch (err) {
    console.error('spicycircle api error', err?.message || err);
    return fail(500, 'Something went wrong. Please try again.');
  }
}
