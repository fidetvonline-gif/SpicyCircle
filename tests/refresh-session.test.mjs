import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('refresh does not leave room; only deliberate Exit calls leaveRoom', () => {
  const gameRoom = read('../src/components/GameRoom.tsx');
  assert.doesNotMatch(gameRoom, /pagehide|beforeunload|addEventListener\(['"]unload/);
  assert.equal((gameRoom.match(/leaveRoom\(roomId\)/g) || []).length, 1);
  assert.match(gameRoom, /const handleExit = \(\) => \{[\s\S]*?void leaveRoom\(roomId\);/);
});

test('room and guest session persist for refresh restore', () => {
  const app = read('../src/App.tsx');
  const api = read('../src/lib/api.ts');
  assert.match(app, /localStorage\.getItem\('spicy_roomId'\)/);
  assert.match(app, /localStorage\.getItem\('spicy_roomCode'\)/);
  assert.match(app, /localStorage\.setItem\('spicy_roomId', currentRoomId\)/);
  assert.match(app, /localStorage\.setItem\('spicy_roomCode', currentRoomCode\)/);
  assert.match(api, /const GUEST_KEY = 'spicy_guest'/);
  assert.match(api, /localStorage\.getItem\(GUEST_KEY\)/);
  assert.match(api, /localStorage\.setItem\(GUEST_KEY, JSON\.stringify\(guest\)\)/);
});
