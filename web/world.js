// Peak Day Survival · el megaalmacén MegaBox de noche (marca ficticia). Geometría, colisiones y zonas.
import * as THREE from './three.module.min.js';
export const COL = [];      // cajas de colisión {x1,x2,z1,z2,top}
export const BELTS = [];    // cintas transportadoras (empujan al jugador)
export const BOUNDS = { x1: -72, x2: 72, z1: -57, z2: 72 };
export const SPOT = {
  start: [30, 16], canteen: [30, 16], lockers: { x1: 63.5, x2: 67.6, z1: 15, z2: 25 },
  pack: [40, -2.5], dock3: [-10, 26.5], office: [-58, 20],
  guardSpawns: [[58, 58], [-58, 10], [66, -20], [-30, -52], [0, 66]],
  forklifts: [[4, -30, 0], [5, 20, Math.PI], [-20, 22, Math.PI / 2], [30, 50, 0]],
  jacks: [[12, 0, Math.PI / 2], [-40, 12, 0]],
  tapes: [[3, -45], [-65, -20], [55, -10], [20, 28], [-30, 50], [64, 40], [-35, 16]],
  coffees: [[40, 22], [-8, -50], [-62, 0], [10, 60]],
  robots: [[-42.5, -35], [-28.5, -5], [-14.5, -30], [20, -22], [45, -34], [0, 0], [-56.5, 0], [35, -10]],
};
const L = c => new THREE.MeshLambertMaterial({ color: c });
const unit = new THREE.BoxGeometry(1, 1, 1);
const groups = new Map();
function ib(key, mat, w, h, d, x, y, z, color) { let g = groups.get(key); if (!g) { g = { mat, list: [] }; groups.set(key, g); } g.list.push([w, h, d, x, y, z, color]); }
function flushInst(scene) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  for (const g of groups.values()) {
    const im = new THREE.InstancedMesh(unit, g.mat, g.list.length);
    g.list.forEach((e, i) => { s.set(e[0], e[1], e[2]); p.set(e[3], e[4], e[5]); m.compose(p, q, s); im.setMatrixAt(i, m); if (e[6] != null) im.setColorAt(i, c.set(e[6])); });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere(); scene.add(im);
  }
  groups.clear();
}
// bloque sólido (visual + colisión)
function solid(key, mat, x1, x2, z1, z2, y0, top, color, col = true) {
  ib(key, mat, x2 - x1, top - y0, z2 - z1, (x1 + x2) / 2, (y0 + top) / 2, (z1 + z2) / 2, color);
  if (col) COL.push({ x1, x2, z1, z2, top });
}
export function textTex(text, w = 512, h = 128, bg = '#ffcc00', fg = '#1a1a1a', font) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  const ls = text.split('\n'); font = font || Math.min(h * 0.62 / ls.length, w / Math.max(...ls.map(l => l.length)) * 1.6);
  g.fillStyle = fg; g.font = `900 ${font}px system-ui, "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  ls.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (ls.length - 1) / 2) * font * 1.1));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function sign(scene, text, x, y, z, ry, w, h, bg, fg) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTex(text, 512, Math.round(512 * h / w), bg, fg), transparent: !bg, fog: true }));
  m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}
function noiseTex(base, spots, n = 900, size = 256, lines) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < n; i++) { g.fillStyle = spots[i % spots.length]; g.globalAlpha = 0.15 + Math.random() * 0.25; const r = 1 + Math.random() * 3; g.fillRect(Math.random() * size, Math.random() * size, r, r); }
  g.globalAlpha = 1; if (lines) { g.strokeStyle = lines; g.lineWidth = 2; g.strokeRect(0, 0, size, size); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function plane(scene, mat, x1, x2, z1, z2, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), mat); m.rotation.x = -Math.PI / 2; m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); scene.add(m); return m;
}
const rr = (a, b) => a + Math.random() * (b - a);
const BOXC = ['#c8955a', '#b9824a', '#d6a76b', '#a8743f', '#cf9d62', '#e0b57c'];

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function buildWorld(scene) {
  scene.background = new THREE.Color(0x070a18); scene.fog = new THREE.Fog(0x0a0e1c, 50, 150);
  scene.add(new THREE.HemisphereLight(0xc0ccff, 0x3a2c1c, 1.25));
  const sun = new THREE.DirectionalLight(0xfff2dc, 0.85); sun.position.set(25, 40, 15); scene.add(sun);
  const white = L(0xffffff), wallM = L(0x4f5a70), orange = L(0xf08a24), blue = L(0x2f6fd0), dark = L(0x23262e), yellow = L(0xffc61a);
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff6d8 }), lineM = new THREE.MeshBasicMaterial({ color: 0xd9a400 });
  // ---------- suelos ----------
  const ft = noiseTex('#7d8087', ['#5f6268', '#9a9da3', '#6b5f55'], 1400, 256, '#6c6f75'); ft.repeat.set(28, 17);
  plane(scene, new THREE.MeshLambertMaterial({ map: ft }), -70, 70, -55, 30);
  const at = noiseTex('#2b2d33', ['#1c1d21', '#3c3e45', '#4a4c52'], 1600); at.repeat.set(24, 8);
  plane(scene, new THREE.MeshLambertMaterial({ map: at }), -72, 72, 30, 72, -0.01);
  const ct = noiseTex('#d9d2c3', ['#c5bba8', '#e8e2d6'], 400, 128, '#b5aa95'); ct.repeat.set(24, 10);
  plane(scene, new THREE.MeshLambertMaterial({ map: ct }), 13, 70, 5, 29, 0.01);
  // ---------- paredes, techo y valla ----------
  solid('wall', wallM, -71, 71, -56, -55, 0, 12);
  solid('wall', wallM, -71, -70, -56, 30, 0, 12); solid('wall', wallM, 70, 71, -56, 30, 0, 12);
  const doors = [-50, -30, -10, 10, 30, 50]; let x0 = -71;
  for (const d of doors) { solid('wall', wallM, x0, d - 2.6, 30, 31, 0, 12); ib('wall', wallM, 5.2, 7, 1, d, 8.5, 30.5); x0 = d + 2.6; }
  solid('wall', wallM, x0, 71, 30, 31, 0, 12);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(142, 87), L(0x1a1d26)); roof.rotation.x = Math.PI / 2; roof.position.set(0, 12, -12.5); scene.add(roof);
  for (let x = -60; x <= 60; x += 15) ib('lamp', glow, 0.6, 0.15, 80, x, 11.8, -12.5);
  const fence = new THREE.MeshLambertMaterial({ color: 0x8892a0, transparent: true, opacity: 0.45 });
  solid('fence', fence, -72, 72, 71, 72, 0, 3); solid('fence', fence, -73, -72, 31, 72, 0, 3); solid('fence', fence, 72, 73, 31, 72, 0, 3);
  for (let x = -70; x <= 70; x += 20) { ib('pole', dark, 0.25, 8, 0.25, x, 4, 70); ib('lamp', glow, 1.6, 0.3, 0.8, x, 8, 69.5); }
  // ---------- líneas del suelo ----------
  ib('line', lineM, 0.25, 0.02, 84, -2.3, 0.02, -12.5); ib('line', lineM, 0.25, 0.02, 84, 8.3, 0.02, -12.5);
  ib('line', lineM, 60, 0.02, 0.25, 39, 0.02, -10); ib('line', lineM, 130, 0.02, 0.25, 0, 0.02, 9.3);
  for (const d of doors) { ib('line', lineM, 5, 0.02, 0.25, d, 0.02, 25); ib('line', lineM, 0.25, 0.02, 5, d - 2.5, 0.02, 27.5); ib('line', lineM, 0.25, 0.02, 5, d + 2.5, 0.02, 27.5); }
  // ---------- estanterías gigantes ----------
  const rx = [-60, -53, -46, -39, -32, -25, -18, -11, -4], segs = [[-46, -22], [-18, 4]];
  for (const x of rx) for (const [z1, z2] of segs) {
    COL.push({ x1: x - 1.25, x2: x + 1.25, z1, z2, top: 7 });
    for (let z = z1; z <= z2 + 0.01; z += 3) for (const sx of [-1.15, 1.15]) ib('up', orange, 0.16, 7, 0.16, x + sx, 3.5, z);
    for (const y of [0.15, 1.9, 3.65, 5.4]) {
      for (const sx of [-1.15, 1.15]) ib('beam', blue, 0.1, 0.18, z2 - z1, x + sx, y, (z1 + z2) / 2);
      ib('deck', dark, 2.3, 0.05, z2 - z1, x, y + 0.08, (z1 + z2) / 2);
      for (let z = z1 + 0.2; z < z2 - 0.4; z += 1.5) {
        if (Math.random() < 0.18) continue;
        const w = rr(0.8, 2.1), h = rr(0.5, 1.4), d = rr(0.8, 1.35);
        ib('box', white, w, h, d, x + rr(-0.1, 0.1), y + 0.11 + h / 2, z + d / 2, BOXC[Math.floor(Math.random() * BOXC.length)]);
      }
    }
  }
  sign(scene, 'PASILLO A', -56.5, 7.6, 4.2, 0, 4.6, 1, '#2f6fd0', '#fff');
  sign(scene, 'PASILLO F', -21.5, 7.6, 4.2, 0, 4.6, 1, '#2f6fd0', '#fff');
  // ---------- cintas transportadoras ----------
  const beltM = L(0x30333b), railM = L(0xffc61a);
  const belts = [];
  [[-40, 1], [-28, -1], [-16, 1]].forEach(([z, dir]) => {
    BELTS.push({ x1: 10, x2: 62, z1: z - 0.9, z2: z + 0.9, top: 1.0, dir, speed: 2.2 });
    solid('belt', beltM, 10, 62, z - 0.9, z + 0.9, 0.75, 1.0);
    COL.push({ x1: 10, x2: 62, z1: z - 1.05, z2: z + 1.05, top: 1.0 });
    ib('rail', railM, 52, 0.18, 0.12, 36, 1.15, z - 0.98); ib('rail', railM, 52, 0.18, 0.12, 36, 1.15, z + 0.98);
    for (let x = 11; x < 62; x += 4) for (const s of [-0.75, 0.75]) ib('leg', dark, 0.12, 0.75, 0.12, x, 0.37, z + s);
    const n = 14, im = new THREE.InstancedMesh(unit, white, n), off = [];
    for (let i = 0; i < n; i++) { off.push({ t: i / n * 52, w: rr(0.6, 1.2), h: rr(0.4, 0.8), d: rr(0.5, 1.1) }); im.setColorAt(i, new THREE.Color(BOXC[i % BOXC.length])); }
    scene.add(im); belts.push({ im, off, z, dir });
  });
  ['CINTA 1', 'CINTA 2', 'CINTA 3'].forEach((t, i) => sign(scene, t, 9.2, 2.4, [-40, -28, -16][i], -Math.PI / 2, 3, 0.8, '#ffc61a', '#1a1a1a'));
  // estación de pack (entrega del pedido)
  for (let x = 31; x < 50; x += 4) { solid('table', L(0xb8bcc6), x, x + 3, -7.4, -5.6, 0, 0.9); ib('box', white, 0.8, 0.5, 0.6, x + 1.5, 1.15, -6.5, '#d6a76b'); }
  sign(scene, 'ESTACIÓN DE PACK', 40, 3.4, -7.6, 0, 8, 1.4, '#ff7a00', '#fff');
  // ---------- cantina ----------
  solid('div', L(0x8a6f4d), 14, 38, 4.6, 5.2, 0, 1.1);
  for (const [tx, tz] of [[20, 12], [28, 12], [36, 12], [20, 20], [28, 20], [36, 20], [46, 12], [46, 20]]) {
    solid('ctable', L(0xe8e4dc), tx - 1.6, tx + 1.6, tz - 0.8, tz + 0.8, 0, 0.78);
    ib('bench', L(0xd94c3d), 3.2, 0.45, 0.45, tx, 0.22, tz - 1.4); ib('bench', L(0xd94c3d), 3.2, 0.45, 0.45, tx, 0.22, tz + 1.4);
  }
  solid('vend', L(0xd8262e), 67.6, 69.8, 6.5, 8.5, 0, 2.3); solid('vend', L(0x1f7ad8), 67.6, 69.8, 9, 11, 0, 2.3);
  ib('lamp', glow, 0.05, 1.6, 1.5, 67.55, 1.4, 7.5); ib('lamp', glow, 0.05, 1.6, 1.5, 67.55, 1.4, 10);
  for (let z = 15.2; z < 25; z += 1.2) solid('locker', L(0x5f8a6a), 67.8, 69.8, z, z + 1.1, 0, 2.2);
  sign(scene, 'TAQUILLAS\ncámbiate de chaleco', 66.9, 3.2, 20, -Math.PI / 2, 6, 1.6, '#2e7d4f', '#fff');
  sign(scene, 'CANTINA', 40, 4.5, 29.4, Math.PI, 8, 1.6, '#d94c3d', '#fff');
  sign(scene, '☕ CAFÉ GRATIS (si llegas a tiempo)', 30, 3.4, 5.3, Math.PI, 10, 1, null, '#ffe08a');
  // ---------- oficina de Don Plazos ----------
  const glass = new THREE.MeshLambertMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.28 });
  solid('glass', glass, -70, -56, 13.6, 14, 0, 4); solid('glass', glass, -53, -50, 13.6, 14, 0, 4); solid('glass', glass, -50.4, -50, 14, 30, 0, 4);
  ib('frame', dark, 20, 0.3, 0.3, -60, 4.1, 13.8); ib('frame', dark, 0.3, 0.3, 16, -50.2, 4.1, 22);
  solid('desk', L(0x6b3e1f), -64, -58, 21, 23, 0, 1.0); solid('chair', L(0x8b1e2c), -62, -60, 24, 25.6, 0, 1.6);
  sign(scene, 'DIRECCIÓN\nDon Plazos', -54.5, 5, 13.5, Math.PI, 7, 1.8, '#1a1a1a', '#ffd34d');
  sign(scene, '"Los plazos\nno se negocian"', -60, 3, 29.4, Math.PI, 6, 2, '#ffd34d', '#1a1a1a');
  // ---------- muelles y camiones ----------
  doors.forEach((d, i) => { sign(scene, 'MUELLE ' + (i + 1), d, 6, 29.4, Math.PI, 4.6, 1.1, i === 2 ? '#ff7a00' : '#2f6fd0', '#fff'); ib('lamp', glow, 0.4, 0.4, 0.4, d + 3, 5, 29.4); });
  const truck = (cx, z1, z2, color, cabSide) => {
    solid('trailer', white, cx - 1.6, cx + 1.6, z1, z2, 0.4, 4.2, color);
    COL[COL.length - 1].top = 4.2;
    for (const wz of [z1 + (cabSide > 0 ? 1.5 : 2.8), z1 + (cabSide > 0 ? 2.8 : 1.5)]) ib('wheel', dark, 3.4, 1, 1, cx, 0.5, cabSide > 0 ? wz : z2 - (wz - z1));
    const cz1 = cabSide > 0 ? z2 : z1 - 3.4, cz2 = cabSide > 0 ? z2 + 3.4 : z1;
    solid('cab', white, cx - 1.4, cx + 1.4, cz1, cz2, 0.3, 3.3, color);
    ib('lamp', glow, 2.4, 0.9, 0.05, cx, 2.4, cabSide > 0 ? cz2 + 0.03 : cz1 - 0.03);
  };
  truck(-50, 31.2, 44, '#e9eef5', 1); truck(-30, 31.2, 44, '#f2c14e', 1); truck(-10, 31.2, 44, '#e9eef5', 1);
  for (const [i, x] of [-60, -52, -44, -36].entries()) truck(x, 55, 68, ['#d94c3d', '#e9eef5', '#3b8ad9', '#e9eef5'][i], -1);
  truck(24, 56, 69, '#f2c14e', -1);
  solid('booth', L(0xdfe3ea), 56, 62, 63, 68, 0, 3); ib('lamp', glow, 4, 1, 0.05, 59, 1.8, 62.97);
  sign(scene, 'SEGURIDAD', 59, 3.6, 62.9, Math.PI, 5, 1, '#1a1a1a', '#ffd34d');
  for (let i = 0; i < 14; i++) { const cx = rr(-20, 60), cz = rr(36, 54); ib('cone', L(0xff6a00), 0.4, 0.7, 0.4, cx, 0.35, cz); }
  // ---------- palés por la zona de expedición ----------
  for (const [px, pz] of [[-40, 22], [-36, 25], [-26, 18], [16, 22], [-62, 6], [2, -52], [-66, -50]]) {
    solid('pallet', L(0x9c7446), px - 0.6, px + 0.6, pz - 0.6, pz + 0.6, 0, 0.15);
    COL.pop(); const h = rr(1, 1.8);
    solid('box', white, px - 0.55, px + 0.55, pz - 0.55, pz + 0.55, 0.15, 0.15 + h, BOXC[Math.floor(rr(0, 6))]);
  }
  // ---------- carteles grandes ----------
  sign(scene, 'MegaBox', 0, 9, -54.4, 0, 22, 4.2, '#ff7a00', '#fff');
  sign(scene, '¡SONRÍE, MAÑANA ES PEAK DAY!', 0, 9.6, 29.4, Math.PI, 20, 1.6, '#ffd34d', '#b3001b');
  sign(scene, 'MegaBox · Centro Logístico Nocturno', 10, 9, 31.05, 0, 26, 2, '#ff7a00', '#fff');
  flushInst(scene);
  return {
    update(dt) {
      const m = _m, q = _q, s = _s, p = _p;
      for (const b of belts) {
        b.off.forEach((o, i) => { o.t = (o.t + dt * 2.2 + 52) % 52; const x = b.dir > 0 ? 10 + o.t : 62 - o.t; s.set(o.w, o.h, o.d); p.set(x, 1.0 + o.h / 2, b.z); m.compose(p, q, s); b.im.setMatrixAt(i, m); });
        b.im.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
