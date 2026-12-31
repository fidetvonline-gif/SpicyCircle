import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const src = new URL('../src/', import.meta.url).pathname;
function files(dir){ return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):[join(dir,e.name)]); }
test('anti-AI UI: no glass, gradients, heavy shadows, pill badges; colours kept', () => {
  const all = files(src).filter(f=>f.endsWith('.tsx')).map(f=>readFileSync(f,'utf8')).join('\n');
  for (const banned of ['backdrop-blur','bg-gradient','shadow-2xl','shadow-xl','blur-[','radial-gradient','rounded-3xl','bg-white/5','border-white/10'])
    assert.ok(!all.includes(banned), `banned class present: ${banned}`);
  assert.ok(all.includes('bg-rose-500') && all.includes('bg-indigo-500') && all.includes('bg-neutral-950'), 'existing palette kept');
  const css = readFileSync(join(src,'index.css'),'utf8');
  assert.ok(css.includes('backdrop-filter: none'));
});
