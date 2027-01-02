// A plain room, lit from one side like a window, so the deck's tilt and shadow are easy to read.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTexture } from './treadmill.js';

function oak() {
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    const n = 6, pw = w / n;
    for (let i = 0; i < n; i++) {
      const cut = ((i * 389) % 1000) / 1000 * h;
      for (const [y0, k] of [[cut - h, 0], [cut, 1]]) {
        const l = 47 + ((i * 7 + k * 5) % 6) * 1.9;
        g.save(); g.beginPath(); g.rect(i * pw, y0, pw, h); g.clip();
        g.fillStyle = `hsl(30 32% ${l}%)`; g.fillRect(i * pw, y0, pw, h);
        for (let j = 0; j < 70; j++) {
          const x = i * pw + Math.random() * pw;
          g.strokeStyle = `hsla(26,38%,${24 + Math.random() * 18}%,${0.05 + Math.random() * 0.13})`;
          g.lineWidth = 0.6 + Math.random() * 1.8;
          g.beginPath(); g.moveTo(x, y0);
          g.bezierCurveTo(x + 9 * Math.random(), y0 + h * 0.3, x - 9 * Math.random(), y0 + h * 0.7, x, y0 + h); g.stroke();
        }
        g.fillStyle = 'rgba(35,20,8,.5)'; g.fillRect(i * pw, y0, 1.5, h); g.fillRect(i * pw, y0, pw, 2);
        g.restore();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(20, 7);
  return t;
}

export function buildRoom(scene, renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pm.dispose();
  scene.background = new THREE.Color(0xb9b3a8);
  scene.fog = new THREE.Fog(0xb9b3a8, 12, 24);

  const plane = (w, h, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.receiveShadow = true; scene.add(p); return p; };
  plane(24, 14, new THREE.MeshStandardMaterial({ map: oak(), roughness: 0.58 })).rotation.x = -Math.PI / 2;
  const paint = new THREE.MeshStandardMaterial({ color: 0xc9c3b6, roughness: 0.95 });
  plane(24, 6, paint).position.set(0, 3, -2.3);
  const side = plane(14, 6, paint);
  side.position.set(-3.4, 3, 0); side.rotation.y = Math.PI / 2;
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.6 });
  for (const [w, d, x, z] of [[24, 0.02, 0, -2.29], [0.02, 14, -3.39, 0]]) {
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(w, 0.13, d), white);
    skirting.position.set(x, 0.065, z); skirting.castShadow = skirting.receiveShadow = true;
    scene.add(skirting);
  }
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.008, 2.5), new THREE.MeshStandardMaterial({ color: 0x2c2c2d, roughness: 0.97 }));
  mat.position.set(0, 0.002, -0.08); mat.receiveShadow = true;
  scene.add(mat);

  const sun = new THREE.DirectionalLight(0xfff0dc, 2.9);
  sun.position.set(3.2, 4.4, 2.6); sun.target.position.set(0, 0.4, -0.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 12 });
  sun.shadow.radius = 5; sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xe4ecf5, 0x8a745a, 0.55));
}
