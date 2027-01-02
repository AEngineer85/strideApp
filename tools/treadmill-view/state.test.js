import test from 'node:test';
import assert from 'node:assert/strict';
import { parseState, stateUrl, DEFAULT_URL, FreezeWatch, inclineRadians, Demo } from './src/state.js';

const good = { v: 1, simulated: true, seq: 4, beltKph: 8, targetKph: 9, inclinePct: 2.5, targetInclinePct: 3, mode: 'running', safetyKey: true };

test('reads a good state', () => {
  const s = parseState(good);
  assert.equal(s.beltKph, 8);
  assert.equal(s.inclinePct, 2.5);
  assert.equal(s.mode, 'running');
});
test('refuses anything that does not say it is simulated', () => {
  for (const simulated of [undefined, false, 'true', 1]) assert.throws(() => parseState({ ...good, simulated }), /not from a simulator/);
});
test('refuses missing or impossible numbers', () => {
  for (const bad of [{ beltKph: null }, { beltKph: '8' }, { beltKph: -1 }, { beltKph: 99 }, { inclinePct: NaN }, { v: 2 }]) {
    assert.throws(() => parseState({ ...good, ...bad }));
  }
  assert.throws(() => parseState(null));
});
test('keeps what the board does not model as unknown', () => {
  const s = parseState({ v: 1, simulated: true, beltKph: 0, inclinePct: 0 });
  assert.deepEqual([s.targetKph, s.mode, s.safetyKey, s.seq], [null, null, null, null]);
});
test('only ever reads from this computer', () => {
  assert.equal(stateUrl(''), DEFAULT_URL);
  assert.equal(stateUrl('?state=http://localhost:9000/state'), 'http://localhost:9000/state');
  for (const u of ['http://192.168.1.5:8750/state', 'http://127.0.0.1.example.com/', 'file:///etc/hosts', 'nonsense']) {
    assert.equal(stateUrl('?state=' + encodeURIComponent(u)), DEFAULT_URL);
  }
});
test('notices a frozen simulator, and a restarted one', () => {
  const w = new FreezeWatch(3000);
  assert.equal(w.frozen(50, 0), false);
  assert.equal(w.frozen(50, 2900), false);
  assert.equal(w.frozen(50, 3100), true);
  assert.equal(w.frozen(1, 3200), false);
  assert.equal(w.frozen(null, 99999), false);
});
test('incline is rise over run', () => {
  assert.ok(Math.abs(inclineRadians(12) * 180 / Math.PI - 6.843) < 0.001);
  assert.ok(inclineRadians(-3) < 0);
});
test('the demo stays in range and comes back to rest', () => {
  const d = new Demo();
  let s, top = 0;
  for (let i = 0; i < 895; i++) { s = d.step(0.1); top = Math.max(top, s.beltKph); assert.ok(s.beltKph >= 0 && s.beltKph <= 12 && s.inclinePct >= -3 && s.inclinePct <= 12); }
  assert.ok(top > 11.9);
  assert.equal(s.beltKph, 0);
});
