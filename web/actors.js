// Peak Day Survival · modelos low-poly hechos con primitivas (sin archivos externos).
import * as THREE from './three.module.min.js';
import { textTex } from './world.js';
const MC = new Map();
const M = (c, e) => { const k = c + '|' + (e || ''); if (!MC.has(k)) MC.set(k, new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 })); return MC.get(k); };
const GC = new Map(); const geo = (k, f) => { if (!GC.has(k)) GC.set(k, f()); return GC.get(k); };
const B = (w, h, d, c, x = 0, y = 0, z = 0, e) => { const m = new THREE.Mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), M(c, e)); m.position.set(x, y, z); return m; };
const CY = (r, h, c, x = 0, y = 0, z = 0, e, seg = 12) => { const m = new THREE.Mesh(geo(`c${r},${h},${seg}`, () => new THREE.CylinderGeometry(r, r, h, seg)), M(c, e)); m.position.set(x, y, z); return m; };
const SP = (r, c, x = 0, y = 0, z = 0, e) => { const m = new THREE.Mesh(geo(`s${r}`, () => new THREE.SphereGeometry(r, 12, 10)), M(c, e)); m.position.set(x, y, z); return m; };
const tapeM = new THREE.MeshLambertMaterial({ color: 0xd9b26a, emissive: 0x3a2a08 });
// banda de cinta que envuelve a quien queda pegado
function tapeWrap(r, h, y) { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(geo(`t${r}`, () => new THREE.TorusGeometry(r, 0.06, 6, 16)), tapeM); t.rotation.x = Math.PI / 2 + (i - 1) * 0.35; t.position.y = y + (i - 1) * h; g.add(t); } g.visible = false; return g; }
function limb(w, h, c, x, y) { const p = new THREE.Group(); p.position.set(x, y, 0); const m = B(w, h, w, c, 0, -h / 2, 0); p.add(m); return p; }
export function human(o = {}) {
  const g = new THREE.Group(), s = o.scale || 1, belly = o.belly || 0;
  const body = new THREE.Group(); g.add(body); body.scale.setScalar(s);
  const legL = limb(0.22, 0.8, o.pants || '#2b3346', -0.15, 0.8), legR = limb(0.22, 0.8, o.pants || '#2b3346', 0.15, 0.8);
  legL.children[0].add(B(0.26, 0.12, 0.34, '#1a1a1a', 0, -0.38, 0.05)); legR.children[0].add(B(0.26, 0.12, 0.34, '#1a1a1a', 0, -0.38, 0.05));
  const torso = B(0.62 + belly, 0.72, 0.36 + belly, o.shirt || '#3a4a6b', 0, 1.15, 0);
  body.add(legL, legR, torso);
  if (o.vest) { body.add(B(0.66 + belly, 0.6, 0.4 + belly, o.vest, 0, 1.18, 0)); body.add(B(0.67 + belly, 0.07, 0.41 + belly, '#e8f0f0', 0, 1.05, 0, 0x555555)); body.add(B(0.67 + belly, 0.07, 0.41 + belly, '#e8f0f0', 0, 1.3, 0, 0x555555)); }
  if (o.tie) body.add(B(0.1, 0.45, 0.02, o.tie, 0, 1.2, 0.19 + belly / 2));
  if (o.badge) body.add(B(0.12, 0.12, 0.02, '#ffd34d', 0.16, 1.35, 0.19, 0x664400));
  const armL = limb(0.18, 0.7, o.sleeve || o.shirt || '#3a4a6b', -0.42 - belly / 2, 1.48), armR = limb(0.18, 0.7, o.sleeve || o.shirt || '#3a4a6b', 0.42 + belly / 2, 1.48);
  armL.children[0].add(B(0.16, 0.16, 0.16, o.skin || '#f1c27d', 0, -0.4, 0)); armR.children[0].add(B(0.16, 0.16, 0.16, o.skin || '#f1c27d', 0, -0.4, 0));
  body.add(armL, armR);
  const head = new THREE.Group(); head.position.y = 1.78; body.add(head);
  head.add(B(0.42, 0.44, 0.42, o.skin || '#f1c27d'));
  head.add(B(0.07, 0.07, 0.02, '#111', -0.1, 0.03, 0.215), B(0.07, 0.07, 0.02, '#111', 0.1, 0.03, 0.215));
  if (o.mustache) head.add(B(0.3, 0.07, 0.04, '#3a2414', 0, -0.08, 0.22));
  if (o.hair) head.add(B(0.44, 0.12, 0.44, o.hair, 0, 0.24, 0));
  if (o.cap) { head.add(B(0.46, 0.12, 0.46, o.cap, 0, 0.26, 0)); head.add(B(0.4, 0.04, 0.22, o.cap, 0, 0.21, 0.3)); }
  if (o.tophat) { head.add(CY(0.24, 0.05, '#111', 0, 0.24, 0)); head.add(CY(0.17, 0.42, '#111', 0, 0.45, 0)); head.add(CY(0.175, 0.07, '#b3001b', 0, 0.3, 0)); }
  if (o.helmet) head.add(SP(0.25, o.helmet, 0, 0.18, 0));
  const wrap = tapeWrap(0.42 * s + belly, 0.3 * s, 1.1 * s); g.add(wrap);
  g.userData = { legL, legR, armL, armR, body, wrap, h: 1.9 * s };
  return g;
}
export function animHuman(g, phase, amt, dt) {
  const u = g.userData, a = Math.sin(phase) * 0.8 * amt;
  u.legL.rotation.x = a; u.legR.rotation.x = -a; u.armL.rotation.x = -a * 0.8; u.armR.rotation.x = u.aim > 0 ? -1.4 : a * 0.8;
  if (u.aim > 0) u.aim -= dt;
}
export const makePlayer = () => human({ shirt: '#2d3a55', vest: '#ff7a00', pants: '#26304a', cap: '#ff7a00', skin: '#e9b98c' });
export const makeGuard = () => human({ shirt: '#1d2230', pants: '#14171f', cap: '#1d2230', badge: true, skin: ['#f1c27d', '#c68642', '#8d5524'][Math.floor(Math.random() * 3)] });
export const makePlazos = () => human({ shirt: '#5b5f6b', pants: '#3d4049', tie: '#b3001b', tophat: true, mustache: true, belly: 0.3, scale: 1.25, skin: '#f0b894' });
export const makeNpc = (vest, hair, skin) => human({ shirt: '#3c5a3c', vest, pants: '#3b3b48', hair, skin });
export function makeRobot() {
  const g = new THREE.Group();
  g.add(CY(0.5, 0.25, '#222831', 0, 0.15, 0)); g.add(CY(0.42, 0.8, '#3d7be0', 0, 0.68, 0)); g.add(B(0.62, 0.42, 0.5, '#e8eef6', 0, 1.25, 0));
  const face = B(0.48, 0.26, 0.02, '#0b1020', 0, 1.27, 0.26); g.add(face);
  const eyeL = B(0.09, 0.09, 0.02, '#3cf0ff', -0.11, 1.28, 0.275, 0x3cf0ff), eyeR = B(0.09, 0.09, 0.02, '#3cf0ff', 0.11, 1.28, 0.275, 0x3cf0ff); g.add(eyeL, eyeR);
  g.add(CY(0.02, 0.3, '#888', 0, 1.6, 0)); const tip = SP(0.06, '#ff3030', 0, 1.77, 0, 0xff2020); g.add(tip);
  g.add(B(0.5, 0.12, 0.04, '#ffc61a', 0, 0.85, 0.42));
  const wrap = tapeWrap(0.5, 0.25, 0.8); g.add(wrap);
  g.userData = { eyeL, eyeR, tip, wrap, h: 1.8 };
  return g;
}
const CONEM = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
export function makeDrone() {
  const g = new THREE.Group(); const body = B(0.9, 0.3, 0.9, '#2a2d36'); g.add(body);
  const rot = []; for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { g.add(B(0.6, 0.06, 0.08, '#555', x / 2, 0.05, z / 2)); const r = B(0.9, 0.02, 0.08, '#cfd6e0', x, 0.2, z); rot.push(r); g.add(r); }
  const lr = SP(0.08, '#ff2020', -0.3, -0.18, 0.45, 0xff0000), lb = SP(0.08, '#2060ff', 0.3, -0.18, 0.45, 0x2040ff); g.add(lr, lb);
  const cone = new THREE.Mesh(geo('cone', () => new THREE.ConeGeometry(2.4, 7, 20, 1, true)), CONEM);
  cone.position.y = -3.6; g.add(cone);
  const wrap = tapeWrap(0.65, 0.1, 0); g.add(wrap);
  g.userData = { rot, lr, lb, cone, wrap, h: 0.5 };
  return g;
}
export function makeForklift() {
  const g = new THREE.Group();
  g.add(B(1.4, 0.7, 2.2, '#ffc61a', 0, 0.65, 0)); g.add(B(1.42, 0.8, 0.6, '#2a2d36', 0, 0.85, -1.0));
  for (const [x, z] of [[-0.62, 0.7], [0.62, 0.7], [-0.62, -0.75], [0.62, -0.75]]) { const w = CY(0.32, 0.25, '#151515', x, 0.32, z); w.rotation.z = Math.PI / 2; g.add(w); }
  for (const [x, z] of [[-0.62, 0.45], [0.62, 0.45], [-0.62, -0.7], [0.62, -0.7]]) g.add(B(0.07, 1.4, 0.07, '#222', x, 1.7, z));
  g.add(B(1.35, 0.06, 1.3, '#222', 0, 2.42, -0.12)); g.add(B(0.6, 0.15, 0.55, '#1b1b1b', 0, 1.08, -0.35)); g.add(B(0.6, 0.6, 0.12, '#1b1b1b', 0, 1.35, -0.62));
  g.add(B(0.08, 2.6, 0.12, '#333', -0.45, 1.4, 1.18), B(0.08, 2.6, 0.12, '#333', 0.45, 1.4, 1.18));
  const fork = new THREE.Group(); fork.add(B(1.0, 0.5, 0.06, '#333', 0, 0.35, 1.26)); fork.add(B(0.12, 0.06, 1.3, '#555', -0.3, 0.12, 1.9), B(0.12, 0.06, 1.3, '#555', 0.3, 0.12, 1.9)); g.add(fork);
  g.add(B(0.3, 0.12, 0.05, '#fff6d0', -0.5, 1.0, 1.12, 0xffeeaa), B(0.3, 0.12, 0.05, '#fff6d0', 0.5, 1.0, 1.12, 0xffeeaa));
  const beacon = SP(0.1, '#ff8800', 0, 2.55, -0.3, 0xff7700); g.add(beacon);
  g.userData = { fork, beacon, seat: new THREE.Vector3(0, 0.72, -0.3), kind: 'forklift', name: 'carretilla', max: 12, r: 1.25 };
  return g;
}
export function makeJack() {
  const g = new THREE.Group();
  g.add(B(0.9, 0.9, 0.7, '#d94c3d', 0, 0.55, -0.6)); g.add(B(0.12, 0.08, 1.5, '#444', -0.28, 0.1, 0.5), B(0.12, 0.08, 1.5, '#444', 0.28, 0.1, 0.5));
  g.add(B(0.06, 1.0, 0.06, '#222', 0, 1.3, -0.85)); g.add(B(0.5, 0.06, 0.06, '#222', 0, 1.8, -0.85)); g.add(B(0.8, 0.08, 0.5, '#333', 0, 0.12, -1.25));
  const beacon = SP(0.08, '#ff8800', 0, 1.1, -0.6, 0xff7700); g.add(beacon);
  g.userData = { fork: new THREE.Group(), beacon, seat: new THREE.Vector3(0, 0.15, -1.3), kind: 'jack', name: 'transpalet', max: 8, r: 0.95 };
  return g;
}
export function makePallet(cursed) {
  const g = new THREE.Group(); g.add(B(1.2, 0.15, 1.2, '#9c7446', 0, 0.08, 0));
  const c1 = cursed ? '#6a2c91' : '#c8955a', e = cursed ? 0x2a0640 : 0;
  g.add(B(1.1, 0.6, 1.1, c1, 0, 0.47, 0, e)); g.add(B(1.0, 0.5, 1.0, c1, 0.02, 1.02, 0.02, e)); g.add(B(0.7, 0.4, 0.7, c1, -0.05, 1.47, 0, e));
  if (cursed) {
    const eyes = new THREE.Group(); eyes.add(SP(0.14, '#fff', -0.2, 1.05, 0.52), SP(0.14, '#fff', 0.2, 1.05, 0.52), SP(0.06, '#f00', -0.2, 1.05, 0.64, 0xff0000), SP(0.06, '#f00', 0.2, 1.05, 0.64, 0xff0000));
    eyes.add(B(0.4, 0.06, 0.02, '#111', 0, 0.8, 0.56)); g.add(eyes);
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xb04dff, transparent: true, opacity: 0.16, depthWrite: false })); aura.position.y = 0.9; g.add(aura);
    g.userData.aura = aura;
  }
  return g;
}
const TAPEG = new THREE.TorusGeometry(0.16, 0.07, 6, 12);
export function makeTape() { return new THREE.Mesh(TAPEG, tapeM); }
export function makeItem(kind) {
  const g = new THREE.Group(), it = new THREE.Group(); g.add(it);
  if (kind === 'pato') { it.add(SP(0.45, '#ffd51a', 0, 0.45, 0)); it.add(SP(0.3, '#ffd51a', 0, 0.95, 0.15)); it.add(B(0.25, 0.08, 0.2, '#ff7a00', 0, 0.9, 0.45)); it.add(SP(0.05, '#111', -0.12, 1.05, 0.4), SP(0.05, '#111', 0.12, 1.05, 0.4)); }
  else if (kind === 'tostadora') { it.add(B(0.7, 0.5, 0.45, '#c9d1dc', 0, 0.3, 0)); it.add(B(0.5, 0.04, 0.08, '#222', 0, 0.56, -0.08), B(0.5, 0.04, 0.08, '#222', 0, 0.56, 0.08)); it.add(CY(0.02, 0.4, '#333', 0.25, 0.75, 0)); it.add(SP(0.05, '#3cf0ff', 0.25, 0.97, 0, 0x3cf0ff)); }
  else if (kind === 'calcetin') { it.add(CY(0.16, 0.7, '#d6263a', 0, 0.55, 0)); it.add(B(0.3, 0.26, 0.45, '#d6263a', 0, 0.14, 0.12)); it.add(CY(0.17, 0.12, '#fff', 0, 0.85, 0)); }
  else if (kind === 'cinta') { const t = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.12, 8, 16), tapeM); t.position.y = 0.45; it.add(t); }
  else if (kind === 'cafe') { it.add(CY(0.18, 0.4, '#fff', 0, 0.3, 0)); it.add(CY(0.19, 0.1, '#7a4a24', 0, 0.42, 0)); const h = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 10), M('#fff')); h.position.set(0.2, 0.3, 0); it.add(h); }
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 24), new THREE.MeshBasicMaterial({ color: kind === 'cafe' ? 0x7dff9a : kind === 'cinta' ? 0xffd34d : 0x3cf0ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.03; g.add(halo);
  g.userData = { it, halo, kind };
  return g;
}
export function makePanel() {
  const g = new THREE.Group(); g.add(B(1.4, 1.2, 0.7, '#3a3f4b', 0, 0.6, 0)); g.add(B(1.2, 0.5, 0.05, '#101820', 0, 1.0, 0.36));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.42), new THREE.MeshBasicMaterial({ map: textTex('MODO PEAK\nACTIVÁNDOSE', 256, 100, '#2a0000', '#ff4040') })); scr.position.set(0, 1.0, 0.39); g.add(scr);
  const btn = CY(0.18, 0.12, '#ff2020', 0, 1.26, 0.1, 0x660000); g.add(btn); g.add(CY(0.04, 1.2, '#888', 0.55, 1.8, -0.2)); const l = SP(0.1, '#ff2020', 0.55, 2.45, -0.2, 0xff0000); g.add(l);
  const tapes = []; for (let i = 0; i < 3; i++) { const t = B(1.5, 0.14, 0.04, '#d9b26a', 0, 0.55 + i * 0.3, 0.38, 0x3a2a08); t.rotation.z = (i - 1) * 0.4; t.visible = false; g.add(t); tapes.push(t); }
  g.userData = { tapes, light: l, scr, h: 1.4 };
  return g;
}
export function makeMarker(color = 0xffd34d) {
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 7; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.3, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
  g.userData = { beam, ring };
  return g;
}
