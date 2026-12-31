import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleApi, signGuestToken, verifyGuestToken, verifyPaystackSignature } from '../worker/api.js';
import { createHmac } from 'node:crypto';

function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  return {
    sqlite,
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      let args = [];
      const api = {
        bind(...a) { args = a; return api; },
        async run() { return stmt.run(...args); },
        async first() { return stmt.get(...args) ?? null; },
        async all() { return { results: stmt.all(...args) }; },
      };
      return api;
    },
  };
}

const env = () => ({ DB: makeDb(), SESSION_SECRET: 'test-secret' });
const req = (path, { method = 'GET', body, token } = {}) => new Request(`https://spicycircle.test${path}`, {
  method,
  headers: {
    'content-type': 'application/json',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  },
  body: body ? JSON.stringify(body) : undefined,
});

async function guest(e, name) {
  const res = await handleApi(req('/api/guest', { method: 'POST', body: { name } }), e);
  assert.equal(res.status, 200);
  return res.json();
}

test('guest token signs and verifies, rejects tampering', async () => {
  const token = await signGuestToken('s', 'player-1', 'Ada');
  assert.equal((await verifyGuestToken('s', token)).sub, 'player-1');
  assert.equal(await verifyGuestToken('s', token + 'x'), null);
  assert.equal(await verifyGuestToken('other', token), null);
});

test('health and honest unavailable states without secrets', async () => {
  const e = env();
  const health = await (await handleApi(req('/api/health'), e)).json();
  assert.equal(health.ok, true);
  const paystack = await handleApi(req('/api/create-checkout-session', { method: 'POST', body: {} }), e);
  assert.equal(paystack.status, 503);
  const prompt = await handleApi(req('/api/prompt', { method: 'POST', body: {} }), e);
  assert.equal(prompt.status, 501);
  const noSecret = await handleApi(
    req('/api/guest', { method: 'POST', body: { name: 'Ada' } }),
    { DB: makeDb() },
  );
  assert.equal(noSecret.status, 503);
});

test('create, join, poll, push state with version conflict', async () => {
  const e = env();
  const host = await guest(e, 'Host');
  const friend = await guest(e, 'Friend');

  const createdRes = await handleApi(req('/api/rooms', {
    method: 'POST', token: host.token,
    body: { mode: 'group', intimacyLevel: 2, categories: ['funny', 'deep', 'bogus'], name: 'Host' },
  }), e);
  assert.equal(createdRes.status, 201);
  const created = await createdRes.json();
  assert.match(created.room.code, /^[A-Z2-9]{6}$/);
  assert.deepEqual(created.room.categories, ['funny', 'deep']);
  assert.equal(created.state.players[0].isHost, true);

  const joinedRes = await handleApi(req('/api/rooms/join', {
    method: 'POST', token: friend.token, body: { code: created.room.code.toLowerCase(), name: 'Friend' },
  }), e);
  assert.equal(joinedRes.status, 200);
  const joined = await joinedRes.json();
  assert.equal(joined.state.players.length, 2);

  const missing = await handleApi(req('/api/rooms/join', {
    method: 'POST', token: friend.token, body: { code: 'ZZZZZZ', name: 'Friend' },
  }), e);
  assert.equal(missing.status, 404);

  const outsider = await guest(e, 'Outsider');
  const blocked = await handleApi(req(`/api/rooms/${created.room.id}/poll`, {
    method: 'POST', token: outsider.token, body: {},
  }), e);
  assert.equal(blocked.status, 403);

  const nextState = { ...joined.state, status: 'playing', currentPlayerId: host.playerId };
  const pushed = await handleApi(req(`/api/rooms/${created.room.id}/state`, {
    method: 'PUT', token: host.token, body: { state: nextState, version: joined.version },
  }), e);
  assert.equal(pushed.status, 200);
  assert.equal((await pushed.json()).version, joined.version + 1);

  const stale = await handleApi(req(`/api/rooms/${created.room.id}/state`, {
    method: 'PUT', token: friend.token, body: { state: nextState, version: joined.version },
  }), e);
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).state.status, 'playing');

  const polled = await (await handleApi(req(`/api/rooms/${created.room.id}/poll`, {
    method: 'POST', token: friend.token, body: { typing: true, name: 'Friend' },
  }), e)).json();
  assert.equal(polled.state.status, 'playing');
  assert.equal(polled.typing[friend.playerId], true);
  assert.equal(polled.room.status, 'playing');
});

test('imported rooms migration loads 81 closed rooms, join rejected', async () => {
  const e = env();
  await handleApi(req('/api/health'), e);
  // Trigger schema creation, then apply both migrations as deploy would.
  const host = await guest(e, 'Host');
  await handleApi(req('/api/rooms', { method: 'POST', token: host.token, body: { name: 'Host' } }), e);
  e.DB.sqlite.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  e.DB.sqlite.exec(readFileSync(new URL('../migrations/0002_import_rooms.sql', import.meta.url), 'utf8'));
  e.DB.sqlite.exec(readFileSync(new URL('../migrations/0003_close_rooms.sql', import.meta.url), 'utf8'));
  const count = e.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM rooms').get().n;
  assert.equal(count, 82); // 81 imported + 1 created above
  const imported = e.DB.sqlite.prepare(
    "SELECT code FROM rooms WHERE host_id NOT IN (SELECT player_id FROM players) LIMIT 1",
  ).get();
  const closedCount = e.DB.sqlite.prepare(
    "SELECT COUNT(*) AS n FROM rooms WHERE status = 'closed'",
  ).get().n;
  assert.equal(closedCount, 81);
  const joined = await handleApi(req('/api/rooms/join', {
    method: 'POST', token: host.token, body: { code: imported.code, name: 'Host' },
  }), e);
  assert.equal(joined.status, 410);
  assert.match((await joined.json()).error, /closed and cannot be reopened/);
});

async function createRoom(e, host, friend) {
  const created = await (await handleApi(req('/api/rooms', {
    method: 'POST', token: host.token, body: { name: 'Host' },
  }), e)).json();
  if (friend) {
    const joined = await handleApi(req('/api/rooms/join', {
      method: 'POST', token: friend.token, body: { code: created.room.code, name: 'Friend' },
    }), e);
    assert.equal(joined.status, 200);
  }
  return created.room;
}

test('host exit closes room permanently; rejoin and poll rejected', async () => {
  const e = env();
  const host = await guest(e, 'Host');
  const friend = await guest(e, 'Friend');
  const room = await createRoom(e, host, friend);

  const left = await handleApi(req(`/api/rooms/${room.id}/leave`, {
    method: 'POST', token: host.token, body: {},
  }), e);
  assert.equal(left.status, 200);
  assert.equal((await left.json()).closed, true);
  const row = e.DB.sqlite.prepare('SELECT status, closed_at FROM rooms WHERE id = ?').get(room.id);
  assert.equal(row.status, 'closed');
  assert.ok(row.closed_at);

  for (const token of [host.token, friend.token]) {
    const rejoin = await handleApi(req('/api/rooms/join', {
      method: 'POST', token, body: { code: room.code, name: 'Again' },
    }), e);
    assert.equal(rejoin.status, 410);
    assert.match((await rejoin.json()).error, /closed and cannot be reopened/);
  }
  const poll = await handleApi(req(`/api/rooms/${room.id}/poll`, {
    method: 'POST', token: friend.token, body: {},
  }), e);
  assert.equal(poll.status, 410);
  const push = await handleApi(req(`/api/rooms/${room.id}/state`, {
    method: 'PUT', token: friend.token, body: { state: { status: 'waiting' }, version: 1 },
  }), e);
  assert.equal(push.status, 410);
  // Still closed after all attempts: no reopening path.
  assert.equal(
    e.DB.sqlite.prepare('SELECT status FROM rooms WHERE id = ?').get(room.id).status,
    'closed',
  );
});

test('non-host exit keeps room open; last player exit closes it', async () => {
  const e = env();
  const host = await guest(e, 'Host');
  const friend = await guest(e, 'Friend');
  const room = await createRoom(e, host, friend);

  const left = await (await handleApi(req(`/api/rooms/${room.id}/leave`, {
    method: 'POST', token: friend.token, body: {},
  }), e)).json();
  assert.equal(left.closed, false);
  const poll = await handleApi(req(`/api/rooms/${room.id}/poll`, {
    method: 'POST', token: host.token, body: {},
  }), e);
  assert.equal(poll.status, 200);

  const solo = await createRoom(e, host);
  const hostLeft = await (await handleApi(req(`/api/rooms/${solo.id}/leave`, {
    method: 'POST', token: host.token, body: {},
  }), e)).json();
  assert.equal(hostLeft.closed, true);
});

test('room inactive over 2 hours times out closed on join and poll', async () => {
  const e = env();
  const host = await guest(e, 'Host');
  const friend = await guest(e, 'Friend');
  const room = await createRoom(e, host, friend);
  const stale = new Date(Date.now() - 2 * 60 * 60 * 1000 - 60_000).toISOString();
  e.DB.sqlite.prepare('UPDATE rooms SET last_active = ?, last_heartbeat = ? WHERE id = ?')
    .run(stale, stale, room.id);

  const join = await handleApi(req('/api/rooms/join', {
    method: 'POST', token: friend.token, body: { code: room.code, name: 'Friend' },
  }), e);
  assert.equal(join.status, 410);
  assert.match((await join.json()).error, /timed out after 2 hours/);
  assert.equal(
    e.DB.sqlite.prepare('SELECT status FROM rooms WHERE id = ?').get(room.id).status,
    'closed',
  );

  // A room active within the window stays open.
  const fresh = await createRoom(e, host);
  const recent = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  e.DB.sqlite.prepare('UPDATE rooms SET last_active = ? WHERE id = ?').run(recent, fresh.id);
  const poll = await handleApi(req(`/api/rooms/${fresh.id}/poll`, {
    method: 'POST', token: host.token, body: {},
  }), e);
  assert.equal(poll.status, 200);
});

test('refresh rejoin restores same host/player without closing or duplicating', async () => {
  const e = env();
  const host = await guest(e, 'Host');
  const friend = await guest(e, 'Friend');
  const room = await createRoom(e, host, friend);
  const before = e.DB.sqlite.prepare(
    'SELECT player_id, is_host, joined_at FROM players WHERE room_id = ? ORDER BY joined_at',
  ).all(room.id);

  // Simulate reload: persisted guest token + room code join again. No leave
  // request is made on refresh, so the room remains open.
  for (const [token, name] of [[host.token, 'Host'], [friend.token, 'Friend']]) {
    const restoredRes = await handleApi(req('/api/rooms/join', {
      method: 'POST', token, body: { code: room.code, name },
    }), e);
    assert.equal(restoredRes.status, 200);
    const restored = await restoredRes.json();
    assert.equal(restored.room.id, room.id);
    assert.equal(restored.room.code, room.code);
    assert.notEqual(restored.room.status, 'closed');
    assert.equal(restored.state.players.length, 2);
    assert.equal(restored.state.players.find((p) => p.id === host.playerId)?.isHost, true);
  }

  const after = e.DB.sqlite.prepare(
    'SELECT player_id, is_host, joined_at FROM players WHERE room_id = ? ORDER BY joined_at',
  ).all(room.id);
  assert.deepEqual(after, before);

  const poll = await handleApi(req(`/api/rooms/${room.id}/poll`, {
    method: 'POST', token: host.token, body: { name: 'Host' },
  }), e);
  assert.equal(poll.status, 200);
});

test('unicode guest names survive token round-trip; avatar and presence merge', async () => {
  const e = env();
  const host = await guest(e, 'Fidélis 🌶️');
  assert.equal((await verifyGuestToken('test-secret', host.token)).name, 'Fidélis 🌶️');
  const created = await (await handleApi(req('/api/rooms', {
    method: 'POST', token: host.token, body: { name: 'Fidélis 🌶️', avatar: '👑' },
  }), e)).json();
  assert.equal(created.state.players[0].avatar, '👑');
  assert.equal(created.state.players[0].online, true);
  // Stale presence shows away, not vanished; bogus avatar falls back.
  e.DB.sqlite.prepare('UPDATE players SET last_seen = ? WHERE room_id = ?')
    .run(new Date(Date.now() - 60_000).toISOString(), created.room.id);
  const friend = await guest(e, 'Friend');
  const joined = await (await handleApi(req('/api/rooms/join', {
    method: 'POST', token: friend.token,
    body: { code: created.room.code, name: 'Friend', avatar: 'not-an-avatar' },
  }), e)).json();
  assert.equal(joined.state.players.find(p => p.id === host.playerId).online, false);
  assert.equal(joined.state.players.find(p => p.id === friend.playerId).avatar, '🔥');
});

test('1-on-1 room caps at two players; member refresh still allowed', async () => {
  const e = env();
  const host = await guest(e, 'Host');
  const friend = await guest(e, 'Friend');
  const third = await guest(e, 'Third');
  const created = await (await handleApi(req('/api/rooms', {
    method: 'POST', token: host.token, body: { mode: 'one-on-one', name: 'Host' },
  }), e)).json();
  assert.equal((await handleApi(req('/api/rooms/join', {
    method: 'POST', token: friend.token, body: { code: created.room.code, name: 'Friend' },
  }), e)).status, 200);
  const full = await handleApi(req('/api/rooms/join', {
    method: 'POST', token: third.token, body: { code: created.room.code, name: 'Third' },
  }), e);
  assert.equal(full.status, 409);
  assert.match((await full.json()).error, /already has two players/);
  assert.equal((await handleApi(req('/api/rooms/join', {
    method: 'POST', token: friend.token, body: { code: created.room.code, name: 'Friend' },
  }), e)).status, 200);
});

test('non-host cannot change room settings through state push', async () => {
  const e = env();
  const host = await guest(e, 'Host');
  const friend = await guest(e, 'Friend');
  const created = await (await handleApi(req('/api/rooms', {
    method: 'POST', token: host.token,
    body: { name: 'Host', intimacyLevel: 1, categories: ['funny'] },
  }), e)).json();
  const joined = await (await handleApi(req('/api/rooms/join', {
    method: 'POST', token: friend.token, body: { code: created.room.code, name: 'Friend' },
  }), e)).json();
  const pushed = await handleApi(req(`/api/rooms/${created.room.id}/state`, {
    method: 'PUT', token: friend.token,
    body: { state: { ...joined.state, intimacyLevel: 3, categories: ['spicy'] }, version: joined.version },
  }), e);
  assert.equal(pushed.status, 200);
  const polled = await (await handleApi(req(`/api/rooms/${created.room.id}/poll`, {
    method: 'POST', token: host.token, body: { name: 'Host' },
  }), e)).json();
  assert.equal(polled.state.intimacyLevel, 1);
  assert.deepEqual(polled.state.categories, ['funny']);
  assert.equal(polled.room.intimacy_level, 1);
});

test('checkout and custom prompt require guest auth when configured', async () => {
  const e = { DB: makeDb(), SESSION_SECRET: 'test-secret', PAYSTACK_SECRET_KEY: 'sk_test_x', GEMINI_API_KEY: 'x' };
  assert.equal((await handleApi(req('/api/create-checkout-session', { method: 'POST', body: {} }), e)).status, 401);
  assert.equal((await handleApi(req('/api/prompt', { method: 'POST', body: {} }), e)).status, 401);
});

test('paystack webhook signature verifies and grants premium', async () => {
  const e = { ...env(), PAYSTACK_SECRET_KEY: 'sk_test_x' };
  const g = await guest(e, 'Ada');
  const payload = JSON.stringify({ event: 'charge.success', data: {
    status: 'success', amount: 150000, reference: 'ref1',
    customer: { email: 'ada@example.com' }, metadata: { player_id: g.playerId } } });
  const sig = createHmac('sha512', 'sk_test_x').update(payload).digest('hex');
  assert.equal(await verifyPaystackSignature('sk_test_x', payload, sig), true);
  assert.equal(await verifyPaystackSignature('sk_test_x', payload, 'bad'), false);
  const bad = await handleApi(new Request('https://spicycircle.test/api/paystack/webhook',
    { method: 'POST', headers: { 'x-paystack-signature': 'bad' }, body: payload }), e);
  assert.equal(bad.status, 401);
  const ok = await handleApi(new Request('https://spicycircle.test/api/paystack/webhook',
    { method: 'POST', headers: { 'x-paystack-signature': sig }, body: payload }), e);
  assert.equal(ok.status, 200);
  const status = await (await handleApi(req('/api/premium/status', { token: g.token }), e)).json();
  assert.equal(status.premium, true);
});
