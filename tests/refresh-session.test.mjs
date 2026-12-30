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

test('single settings modal, premium locks consistent, no dead pass upgrade', () => {
  const gameRoom = read('../src/components/GameRoom.tsx');
  const joinCreate = read('../src/components/JoinCreate.tsx');
  const settings = read('../src/components/SettingsModal.tsx');
  assert.equal((gameRoom.match(/<SettingsModal/g) || []).length, 1);
  assert.doesNotMatch(gameRoom, /onUpgrade|handleUpgrade/);
  assert.match(joinCreate, /spicy_pass_unlocked/);
  assert.match(joinCreate, /selectIntimacy/);
  for (const cat of ['deep', 'funny', 'spicy', 'flirty', 'embarrassing', 'romantic']) {
    assert.match(settings, new RegExp(`id: '${cat}'`));
  }
});

test('avatar picker, image compression, truth skip, share room present', () => {
  const app = read('../src/App.tsx');
  const gameRoom = read('../src/components/GameRoom.tsx');
  assert.match(app, /Choose your avatar/);
  assert.match(gameRoom, /canvas\.toDataURL\('image\/jpeg', 0\.8\)/);
  assert.match(gameRoom, /Skip this \{gameState\.currentPrompt\.type/);
  assert.match(gameRoom, /Share room code/);
});
