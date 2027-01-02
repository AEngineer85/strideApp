// What the pretend board says, and how far to believe it. No drawing in here, so
// that `npm test` can run it without a browser.

export const DEFAULT_URL = 'http://127.0.0.1:8750/state';
const LOOPBACK = ['127.0.0.1', 'localhost', '[::1]'];
const MODES = ['idle', 'running', 'paused', 'off'];

/** Only ever this computer: a real treadmill on the network is not something to point this at. */
export function stateUrl(search) {
  const asked = new URLSearchParams(search).get('state');
  if (!asked) return DEFAULT_URL;
  try {
    const u = new URL(asked);
    if (u.protocol === 'http:' && LOOPBACK.includes(u.hostname)) return u.href;
  } catch (e) { /* not a URL: use the default */ }
  return DEFAULT_URL;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** A checked reading, or an Error that says why it was refused. */
export function parseState(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('The answer is not a treadmill state');
  if (raw.v !== 1) throw new Error('The simulator speaks a different version');
  if (raw.simulated !== true) throw new Error('The answer is not from a simulator');
  const beltKph = num(raw.beltKph);
  const inclinePct = num(raw.inclinePct);
  if (beltKph === null || beltKph < 0 || beltKph > 40) throw new Error('The belt speed makes no sense');
  if (inclinePct === null || Math.abs(inclinePct) > 45) throw new Error('The incline makes no sense');
  return {
    seq: num(raw.seq),
    beltKph,
    inclinePct,
    targetKph: num(raw.targetKph),
    targetInclinePct: num(raw.targetInclinePct),
    mode: MODES.includes(raw.mode) ? raw.mode : null,
    safetyKey: typeof raw.safetyKey === 'boolean' ? raw.safetyKey : null,
  };
}

/** Notices a simulator that still answers but has stopped ticking. */
export class FreezeWatch {
  constructor(limitMs = 3000) { this.limitMs = limitMs; this.seq = null; this.since = 0; }
  frozen(seq, now) {
    if (seq === null) return false;
    if (seq !== this.seq) { this.seq = seq; this.since = now; return false; }
    return now - this.since > this.limitMs;
  }
}

/** Degrees the deck tilts. Treadmill incline is rise over run, so 12% is 6.8 degrees. */
export const inclineRadians = (pct) => Math.atan(pct / 100);

// Seconds, target km/h, target %. Made up, to have something to look at.
const DEMO = [
  [0, 0, 0], [3, 4, 0], [13, 8, 2], [24, 12, 2], [34, 9.5, 8],
  [48, 6, 12], [64, 4.5, -3], [80, 0, 0], [90, 0, 0],
];
export const DEMO_SECONDS = 90;

/** The demo treadmill: eases toward each target the way a belt and a lift motor do. */
export class Demo {
  constructor() { this.t = 0; this.kph = 0; this.pct = 0; this.seq = 0; }
  step(dt) {
    this.t = (this.t + dt) % DEMO_SECONDS;
    let row = DEMO[0];
    for (const r of DEMO) if (r[0] <= this.t) row = r;
    const toward = (v, to, rate) => v + Math.max(-rate * dt, Math.min(rate * dt, to - v));
    this.kph = toward(this.kph, row[1], 1.3);
    this.pct = toward(this.pct, row[2], 0.8);
    return {
      seq: ++this.seq, beltKph: this.kph, inclinePct: this.pct,
      targetKph: row[1], targetInclinePct: row[2],
      mode: this.kph > 0 || row[1] > 0 ? 'running' : 'idle', safetyKey: true,
    };
  }
}
