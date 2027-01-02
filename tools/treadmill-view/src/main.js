// Shows what STRIDE's pretend motor board is doing. It only ever reads: the one
// request it makes is a GET, and nothing here can move a real or a pretend belt.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildTreadmill } from './treadmill.js';
import { buildRoom } from './room.js';
import { parseState, stateUrl, FreezeWatch, Demo } from './state.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const canvas = $('c');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 40);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, minDistance: 0.5, maxDistance: 6, maxPolarAngle: Math.PI / 2 - 0.02, enablePan: false });
buildRoom(scene, renderer);
const mill = buildTreadmill();
scene.add(mill.root);

// --- cameras ---
const VIEWS = {
  room: { at: [2.65, 1.75, 2.9], to: [0, 0.44, -0.12] },
  side: { at: [4.3, 0.8, -0.1], to: [0, 0.52, -0.1] },
  runner: { at: [0, 1.78, 0.35], to: [0, 1.1, -0.72] },
  belt: { at: [0.75, 0.95, 1.9], to: [0, 0.25, -0.1] },
};
let flight = null, dirty = true;
function view(name, jump) {
  const v = VIEWS[name];
  const to = new THREE.Vector3(...v.to);
  // On a narrow window the machine would be cut off at the sides, so stand further back.
  const back = name === 'runner' ? 1 : Math.max(1, 1.4 / camera.aspect);
  const at = new THREE.Vector3(...v.at).sub(to).multiplyScalar(back).add(to);
  if (jump || still) { camera.position.copy(at); controls.target.copy(to); flight = null; }
  else flight = { t: 0, a0: camera.position.clone(), t0: controls.target.clone(), at, to };
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === name));
  dirty = true;
}
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => view(b.dataset.view));
controls.addEventListener('start', () => {
  flight = null;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', 'false');
});
controls.addEventListener('change', () => { dirty = true; });
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  dirty = true;
}
addEventListener('resize', resize);
resize();
view(VIEWS[params.get('view')] ? params.get('view') : 'room', true);

// --- what the treadmill is doing ---
let heard = 0;
let latest = null;      // last believed reading, or null when we do not know
// A copy of the page that can't reach a simulator sets demoOnly.
let demo = window.demoOnly || params.get('demo') === '1' ? new Demo() : null;
let shownKph = 0, shownPct = 0;
const freeze = new FreezeWatch();
const url = stateUrl(location.search);

function status(title, detail, live) {
  if ($('title').textContent !== title) $('title').textContent = title;
  if ($('detail').textContent !== detail) $('detail').textContent = detail;
  $('status').classList.toggle('live', !!live);
  $('demo').textContent = demo ? 'Stop the demo' : 'Play a demo';
  $('demo').hidden = !!live || !!window.demoOnly;
}
function lost(title, detail) { latest = null; status(title, detail); }

async function poll() {
  if (!demo) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 3000);
    try {
      const r = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: stop.signal });
      if (!r.ok) throw new Error(`The simulator answered with error ${r.status}`);
      let raw;
      try { raw = await r.json(); } catch (e) {
        if (e.name !== 'SyntaxError') throw e; // cut off half way, not a wrong answer
        throw new Error('The answer is not a treadmill state');
      }
      const s = parseState(raw);
      if (demo) { /* the demo was started while we waited */ }
      else if (s.mode !== 'off' && freeze.frozen(s.seq, performance.now())) lost('The simulator has frozen', 'It still answers, but STRIDE has stopped talking to the pretend treadmill.');
      else {
        latest = s; heard = performance.now();
        const say = s.safetyKey === false ? 'Safety key pulled' : { running: 'Running', paused: 'Paused', idle: 'Stopped', off: 'STRIDE isn’t connected to the board' }[s.mode] || '';
        status('Watching the simulator', say, true);
      }
    } catch (e) {
      if (!demo) {
        const network = e instanceof TypeError || e.name === 'AbortError';
        // One slow answer is not a lost simulator. A wrong answer is, at once.
        if (network && latest && performance.now() - heard < 2000) return;
        lost(network ? 'Looking for the simulator' : 'Can’t use this answer',
          network ? 'Start the STRIDE simulator and this connects by itself.' : e.message + '.');
      }
    } finally { clearTimeout(timer); }
  }
}
async function keepPolling() {
  await poll();
  setTimeout(keepPolling, demo ? 500 : latest ? 100 : 1000);
}
$('demo').addEventListener('click', () => { demo = demo ? null : new Demo(); latest = null; dirty = true; if (!demo) lost('Looking for the simulator', ''); });

// --- numbers, on the page and on the console's screen ---
const f1 = (n) => (Math.abs(n) < 0.05 ? 0 : n).toFixed(1).replace('-', '−');
let drawn = '';
function numbers() {
  const s = latest;
  const kph = s ? f1(s.beltKph) : '–', pct = s ? f1(s.inclinePct) : '–';
  const moving = (now, to) => to !== null && Math.abs(now - to) >= 0.05;
  const kph2 = !s ? '' : moving(s.beltKph, s.targetKph) ? `going to ${f1(s.targetKph)}` : `${f1(s.beltKph / 1.609344)} mph`;
  const pct2 = s && moving(s.inclinePct, s.targetInclinePct) ? `going to ${f1(s.targetInclinePct)}` : '';
  const all = [kph, kph2, pct, pct2, !!demo].join('|');
  if (all === drawn) return;
  drawn = all; dirty = true;
  $('kph').textContent = kph; $('kph2').textContent = kph2; $('pct').textContent = pct; $('pct2').textContent = pct2;

  const g = mill.screenCanvas.getContext('2d');
  g.fillStyle = '#0d1114'; g.fillRect(0, 0, 1024, 640);
  g.textAlign = 'center';
  g.fillStyle = demo ? '#ffc46b' : '#8fa0a8'; g.font = '600 40px -apple-system, Helvetica, Arial, sans-serif';
  g.fillText(demo ? 'DEMO' : s ? 'SIMULATED TREADMILL' : 'NO SIGNAL', 512, 90);
  for (const [x, label, value, unit] of [[280, 'Speed', kph, 'km/h'], [744, 'Incline', pct, '%']]) {
    g.fillStyle = '#8fa0a8'; g.font = '500 44px -apple-system, Helvetica, Arial, sans-serif'; g.fillText(label, x, 220);
    g.fillStyle = '#fff'; g.font = '600 190px -apple-system, Helvetica, Arial, sans-serif'; g.fillText(value, x, 410);
    g.fillStyle = '#8fa0a8'; g.font = '500 44px -apple-system, Helvetica, Arial, sans-serif'; g.fillText(unit, x, 490);
  }
  mill.screenTexture.needsUpdate = true;
}

// --- each frame ---
let last = performance.now(), keyIn = true;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.5); // a hidden window stops drawing; do not leap on return
  last = now;
  if (demo) { latest = demo.step(dt); status('Demo with made-up numbers', 'This isn’t connected to STRIDE.'); }
  // Readings arrive ten times a second; ease between them. With no reading, hold the
  // belt still: a moving belt would be a guess.
  const ease = 1 - Math.exp(-dt * 12);
  const wantKph = latest ? latest.beltKph : 0;
  shownKph = wantKph === 0 && shownKph < 0.05 || !latest ? 0 : shownKph + (wantKph - shownKph) * ease;
  if (latest && Math.abs(latest.inclinePct - shownPct) > 0.001) {
    shownPct += (latest.inclinePct - shownPct) * ease;
    mill.setIncline(shownPct); dirty = true;
  }
  const mps = shownKph / 3.6;
  mill.moveBelt(mps * dt, mps / 75);
  if (mps > 0) dirty = true;
  const key = !(latest && latest.safetyKey === false);
  if (key !== keyIn) { keyIn = key; mill.setKey(key); dirty = true; }
  numbers();
  if (flight) {
    flight.t = Math.min(1, flight.t + dt / 0.9);
    const k = 1 - Math.pow(1 - flight.t, 3);
    camera.position.lerpVectors(flight.a0, flight.at, k);
    controls.target.lerpVectors(flight.t0, flight.to, k);
    if (flight.t === 1) flight = null;
    dirty = true;
  }
  controls.update();
  // The emulator wants the same graphics chip, so draw only when something changed.
  if (dirty) { dirty = false; renderer.render(scene, camera); }
}
lost('Looking for the simulator', '');
keepPolling();
requestAnimationFrame(frame);

// For the checks in a browser, and handy in the console.
window.treadmillView = { read: () => ({ kph: shownKph, pct: shownPct, travel: mill.travel(), deckAngle: mill.deckAngle(), latest }) };
