// The machine itself. Sizes are in metres. The belt is a 22 x 60 in running surface;
// everything else is proportioned by eye, not measured from a real C 1750.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { inclineRadians } from './state.js';

const BELT_W = 0.559, BELT_RUN = 1.66, ROLLER = 0.036;
export const BELT_LOOP = 2 * BELT_RUN + 2 * Math.PI * ROLLER;
const PIVOT = new THREE.Vector3(0, 0.235, 0.86);

const mat = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const M = {
  frame: mat(0x1b1c1f, 0.42, 0.55),
  plastic: mat(0x17181a, 0.62),
  soft: mat(0x202123, 0.92),
  silver: mat(0xa9adb2, 0.3, 0.9),
  grip: mat(0x0e0e0f, 0.95),
  steel: mat(0xd4d7da, 0.18, 1),
  red: mat(0xc3241c, 0.45),
  key: mat(0x2b2d31, 0.5),
};

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (p, w, h, d, r, material, x, y, z) => add(p, new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), material, x, y, z);
function tube(p, points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((a) => new THREE.Vector3(...a)), false, 'catmullrom', 0.25);
  return add(p, new THREE.TubeGeometry(curve, 48, radius, 14), material);
}
/** A solid with this side outline ([z, y] points), `width` across, centred on x = 0.
 *  `round` curves through all but the last two points. */
function profile(p, points, width, bevel, material, round) {
  const pts = points.map(([z, y]) => new THREE.Vector2(-z, y));
  const s = new THREE.Shape(round ? new THREE.SplineCurve(pts.slice(0, -2)).getPoints(40).concat(pts.slice(-2)) : pts);
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -(width - 2 * bevel) / 2);
  g.rotateY(Math.PI / 2);
  return add(p, g, material);
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The whole loop is one picture, so the seam and the print come round once per turn
// of the belt, as they do on a real one.
function beltTexture() {
  const t = canvasTexture(512, 3072, (g, w, h) => {
    g.fillStyle = '#242426'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90000; i++) {
      const v = 24 + Math.random() * 46;
      g.fillStyle = `rgba(${v},${v},${v + 2},.55)`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 3);
    }
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, 90); g.lineTo(w, 210); g.stroke();
    g.fillStyle = 'rgba(205,207,210,.72)';
    g.font = '700 74px Helvetica, Arial, sans-serif'; g.textAlign = 'center';
    for (const y of [800, 2336]) {
      g.save(); g.translate(w / 2, y); g.scale(1, -1); g.fillText('S T R I D E', 0, 0); g.restore();
    }
    g.fillStyle = 'rgba(190,193,197,.5)';
    for (let y = 0; y < h; y += h / 12) { g.fillRect(16, y, 7, 74); g.fillRect(w - 23, y, 7, 74); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function beltGeometry() {
  const path = []; // [z, y, distance along the loop]
  const N = 14, front = -BELT_RUN - 0.05, rear = -0.05;
  for (let i = 0; i <= 24; i++) path.push([front + BELT_RUN * i / 24, 0, BELT_RUN * i / 24]);
  for (let i = 1; i <= N; i++) { const a = Math.PI * i / N; path.push([rear + ROLLER * Math.sin(a), -ROLLER + ROLLER * Math.cos(a), BELT_RUN + ROLLER * a]); }
  path.push([front, -2 * ROLLER, 2 * BELT_RUN + Math.PI * ROLLER]);
  for (let i = 1; i <= N; i++) { const a = Math.PI * i / N; path.push([front - ROLLER * Math.sin(a), -ROLLER - ROLLER * Math.cos(a), 2 * BELT_RUN + Math.PI * ROLLER + ROLLER * a]); }
  const pos = [], uv = [], idx = [];
  path.forEach(([z, y, s], i) => {
    pos.push(-BELT_W / 2, y, z, BELT_W / 2, y, z);
    uv.push(0, s / BELT_LOOP, 1, s / BELT_LOOP);
    if (i) { const a = 2 * i - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Averages the belt over the time one frame is open. Without it a fast belt strobes and can look reversed. */
function beltMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ map: beltTexture(), roughness: 0.88, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = 'uniform float uTravel;\nuniform float uBlur;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      vec4 beltSum = vec4(0.0);
      for (int i = 0; i < 16; i++) beltSum += texture2D(map, vMapUv - vec2(0.0, uTravel + uBlur * ((float(i) + 0.5) / 16.0 - 0.5)));
      diffuseColor *= beltSum / 16.0;`);
  };
  return m;
}

export function buildTreadmill() {
  const root = new THREE.Group();

  // --- base: stays on the floor ---
  for (const x of [-0.455, 0.455]) {
    box(root, 0.06, 0.06, 1.75, 0.014, M.frame, x, 0.055, -0.1);
    for (const z of [0.68, -0.9]) add(root, new THREE.CylinderGeometry(0.03, 0.034, 0.026, 24), M.grip, x, 0.013, z);
    const wheel = add(root, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 28), M.grip, x * 1.09, 0.046, -0.99);
    wheel.rotation.z = Math.PI / 2;
    box(root, 0.045, 0.2, 0.09, 0.012, M.frame, x, 0.15, PIVOT.z - 0.06);
  }
  box(root, 0.95, 0.05, 0.07, 0.012, M.frame, 0, 0.055, -1.1);
  box(root, 0.95, 0.045, 0.06, 0.012, M.frame, 0, 0.05, 0.3);

  // --- uprights, handrails ---
  for (const s of [-1, 1]) {
    const x = s * 0.472;
    const up = profile(root, [[-0.9, 0.05], [-0.72, 0.05], [-0.565, 1.17], [-0.665, 1.2]], 0.052, 0.01, M.frame);
    up.position.x = x;
    const trim = profile(root, [[-0.801, 0.16], [-0.781, 0.16], [-0.622, 1.1], [-0.642, 1.1]], 0.006, 0.001, M.silver);
    trim.position.x = s * 0.4995;
    tube(root, [[x, 1.13, -0.62], [x, 1.105, -0.5], [x, 1.06, -0.34], [x, 1.03, -0.2], [x, 0.99, -0.155], [x, 0.9, -0.3], [x, 0.84, -0.66]], 0.019, M.frame);
    tube(root, [[x, 1.105, -0.5], [x, 1.06, -0.34], [x, 1.033, -0.215]], 0.024, M.grip);
  }

  // --- console ---
  const con = new THREE.Group();
  con.position.set(0, 1.265, -0.66);
  con.rotation.x = -0.42;
  root.add(con);
  box(con, 0.93, 0.2, 0.075, 0.034, M.plastic, 0, -0.03, 0);
  box(con, 0.5, 0.3, 0.07, 0.03, M.plastic, 0, 0.07, 0.004);
  const tray = box(con, 0.9, 0.05, 0.19, 0.022, M.soft, 0, -0.135, 0.065);
  tray.rotation.x = 0.3;
  for (const s of [-1, 1]) {
    // speaker, cup holder, one-touch keys
    add(con, new THREE.CylinderGeometry(0.052, 0.052, 0.006, 40), M.grip, s * 0.365, 0.005, 0.038).rotation.x = Math.PI / 2;
    add(con, new THREE.TorusGeometry(0.052, 0.0035, 10, 48), M.silver, s * 0.365, 0.005, 0.041);
    add(tray, new THREE.TorusGeometry(0.04, 0.006, 10, 40), M.silver, s * 0.36, 0.026, 0.02).rotation.x = Math.PI / 2;
    add(tray, new THREE.CircleGeometry(0.038, 32), M.grip, s * 0.36, 0.0262, 0.02).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 5; i++) box(con, 0.032, 0.018, 0.008, 0.004, M.key, s * 0.283, 0.062 - i * 0.03, 0.039);
  }
  for (let i = 0; i < 9; i++) box(con, 0.012, 0.022, 0.006, 0.003, M.grip, (i - 4) * 0.019, -0.063, 0.04);
  box(con, 0.05, 0.022, 0.012, 0.005, M.key, -0.17, -0.063, 0.04);
  box(con, 0.05, 0.022, 0.012, 0.005, M.red, 0.17, -0.063, 0.04);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 1024; screenCanvas.height = 640;
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.anisotropy = 8;
  box(con, 0.29, 0.195, 0.012, 0.01, mat(0x08080a, 0.5), 0, 0.085, 0.038);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.264, 0.165), new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }));
  screen.position.set(0, 0.085, 0.0448);
  con.add(screen);

  // --- safety key: gone from its slot when the simulator says it is pulled ---
  const safety = new THREE.Group();
  box(safety, 0.04, 0.026, 0.02, 0.007, M.red, 0, -0.1, 0.1);
  tube(safety, [[0, -0.1, 0.11], [0.02, -0.1, 0.165], [0.05, -0.19, 0.2], [0.1, -0.31, 0.2], [0.15, -0.3, 0.2], [0.17, -0.24, 0.2]], 0.0025, M.red);
  box(safety, 0.015, 0.045, 0.012, 0.004, M.grip, 0.17, -0.225, 0.2);
  con.add(safety);

  // --- deck: tilts about the rear pivot ---
  const deck = new THREE.Group();
  deck.position.copy(PIVOT);
  root.add(deck);
  const uniforms = { uTravel: { value: 0 }, uBlur: { value: 0 } };
  const belt = add(deck, beltGeometry(), beltMaterial(uniforms));
  belt.castShadow = false;
  box(deck, BELT_W - 0.01, 0.022, 1.5, 0.004, M.plastic, 0, -0.036, -0.86);
  for (const s of [-1, 1]) {
    const x = s * 0.351;
    box(deck, 0.128, 0.055, 1.66, 0.018, M.plastic, x, -0.012, -0.85);
    box(deck, 0.1, 0.006, 1.5, 0.002, M.grip, x, 0.0165, -0.83);
    for (let i = 0; i < 5; i++) box(deck, 0.004, 0.003, 1.46, 0.001, M.soft, x + (i - 2) * 0.018, 0.0205, -0.83);
    box(deck, 0.006, 0.018, 1.56, 0.002, M.silver, s * 0.4155, -0.008, -0.85);
    box(deck, 0.045, 0.075, 1.72, 0.01, M.frame, s * 0.375, -0.072, -0.9);
    box(deck, 0.15, 0.1, 0.13, 0.028, M.plastic, s * 0.354, -0.03, -0.045);
    add(deck, new THREE.CylinderGeometry(0.016, 0.016, 0.05, 24), M.steel, s * 0.42, -0.06, -0.06).rotation.z = Math.PI / 2;
  }
  for (const z of [-0.45, -0.95, -1.4]) box(deck, 0.72, 0.035, 0.05, 0.006, M.frame, 0, -0.095, z);
  // motor hood
  profile(deck, [[-1.58, 0.016], [-1.6, 0.075], [-1.68, 0.118], [-1.8, 0.126], [-1.9, 0.098], [-1.965, 0.03], [-1.975, -0.09], [-1.58, -0.09]], 0.82, 0.018, M.plastic, true);
  const stripe = box(deck, 0.6, 0.004, 0.014, 0.0015, M.silver, 0, 0.1275, -1.79);
  stripe.rotation.x = -0.05;

  // --- lift arms: join the base to the deck, whatever its angle ---
  const arms = [-0.25, 0.25].map((x) => {
    const g = new THREE.Group();
    root.add(g);
    const barrel = add(g, new THREE.CylinderGeometry(0.02, 0.02, 1, 20), M.frame);
    const rod = add(g, new THREE.CylinderGeometry(0.011, 0.011, 1, 20), M.steel);
    return { g, barrel, rod, foot: new THREE.Vector3(x, 0.06, -0.55), head: new THREE.Vector3(x, -0.095, -1.62) };
  });
  box(root, 0.95, 0.045, 0.05, 0.012, M.frame, 0, 0.05, -0.55);
  const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  function setIncline(pct) {
    deck.rotation.x = inclineRadians(pct); // the front is at -z, so a positive turn lifts it
    deck.updateMatrix();
    for (const a of arms) {
      v.copy(a.head).applyMatrix4(deck.matrix).sub(a.foot);
      const len = v.length();
      a.g.position.copy(a.foot);
      a.g.quaternion.setFromUnitVectors(UP, v.normalize());
      a.barrel.scale.y = 0.17; a.barrel.position.y = 0.085;
      a.rod.scale.y = len; a.rod.position.y = len / 2;
    }
  }
  setIncline(0);

  return {
    root, setIncline, screenCanvas, screenTexture,
    /** Moves the belt on. `metres` since the last frame; `blurMetres` while the shutter is open. */
    moveBelt(metres, blurMetres) {
      uniforms.uTravel.value = (uniforms.uTravel.value + metres / BELT_LOOP) % 1;
      uniforms.uBlur.value = blurMetres / BELT_LOOP;
    },
    setKey(present) { safety.visible = present; },
    travel: () => uniforms.uTravel.value,
    deckAngle: () => deck.rotation.x,
  };
}
