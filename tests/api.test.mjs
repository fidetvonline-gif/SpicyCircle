import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleApi, signGuestToken, verifyGuestToken } from '../worker/api.js';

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
  const stripe = await handleApi(req('/api/create-checkout-session', { method: 'POST', body: {} }), e);
  assert.equal(stripe.status, 503);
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

test('imported rooms migration loads 81 rooms and join works', async () => {
  const e = env();
  await handleApi(req('/api/health'), e);
  // Trigger schema creation, then apply both migrations as deploy would.
  const host = await guest(e, 'Host');
  await handleApi(req('/api/rooms', { method: 'POST', token: host.token, body: { name: 'Host' } }), e);
  e.DB.sqlite.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  e.DB.sqlite.exec(readFileSync(new URL('../migrations/0002_import_rooms.sql', import.meta.url), 'utf8'));
  const count = e.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM rooms').get().n;
  assert.equal(count, 82); // 81 imported + 1 created above
  const imported = e.DB.sqlite.prepare(
    "SELECT code FROM rooms WHERE host_id NOT IN (SELECT player_id FROM players) LIMIT 1",
  ).get();
  const joined = await handleApi(req('/api/rooms/join', {
    method: 'POST', token: host.token, body: { code: imported.code, name: 'Host' },
  }), e);
  assert.equal(joined.status, 200);
  const snap = await joined.json();
  assert.equal(snap.state.players.length, 1);
  assert.equal(snap.state.roomCode, imported.code);
});
