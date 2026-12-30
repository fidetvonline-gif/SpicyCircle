import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Our Apps switcher lists all six FideTV apps and the /apps hub', () => {
  const ourApps = read('../src/components/OurApps.tsx');
  assert.match(ourApps, /https:\/\/fidetv\.online\/apps/);
  for (const href of [
    'https://fidetv.online',
    'https://attendixv2.fidetv.online',
    'https://ukada.fidetv.online',
    'https://spicycircle.fidetv.online',
    'https://whatsapp.fidetv.online',
    'https://fidelissibe.fidetv.online',
  ]) {
    assert.ok(ourApps.includes(`href: '${href}'`), `missing ${href}`);
  }
  for (const name of ['FideTV', 'Attendix', 'UKADA', 'SpicyCircle', 'WhatsApp Manager', 'Portfolio']) {
    assert.ok(ourApps.includes(`name: '${name}'`), `missing ${name}`);
  }
  assert.doesNotMatch(ourApps, /Style Hub|fashionstore\.fidetv\.online/);
  assert.match(ourApps, /aria-current/);
});

test('Our Apps appears on home/lobby only, never inside a game room', () => {
  assert.match(read('../src/App.tsx'), /<OurApps \/>/);
  assert.match(read('../src/components/JoinCreate.tsx'), /<OurApps \/>/);
  assert.doesNotMatch(read('../src/components/GameRoom.tsx'), /OurApps|fidetv\.online\/apps/);
});
