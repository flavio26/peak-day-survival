// Peak Day Survival · mundo abierto en tercera persona dentro del megaalmacén MegaBox (ficticio).
import * as THREE from './three.module.min.js';
import { buildWorld, COL, BELTS, BOUNDS, SPOT } from './world.js';
import * as A from './actors.js';
import { Sound } from './audio.js';
import { createMissions } from './missions.js';
const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 220);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const world = buildWorld(scene);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angD = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// ---------- colisiones ----------
function blocked(x, z, y, r = 0.4) {
  if (x - r < BOUNDS.x1 || x + r > BOUNDS.x2 || z - r < BOUNDS.z1 || z + r > BOUNDS.z2) return true;
  for (const c of COL) if (c.top > y + 0.45 && x + r > c.x1 && x - r < c.x2 && z + r > c.z1 && z - r < c.z2) return true;
  return false;
}
function groundAt(x, z, y, r = 0.25) { let g = 0; for (const c of COL) if (c.top <= y + 0.45 && c.top > g && x + r > c.x1 && x - r < c.x2 && z + r > c.z1 && z - r < c.z2) g = c.top; return g; }
const inSolid = (x, y, z) => { if (x < BOUNDS.x1 || x > BOUNDS.x2 || z < BOUNDS.z1 || z > BOUNDS.z2) return true; for (const c of COL) if (y < c.top && x > c.x1 && x < c.x2 && z > c.z1 && z < c.z2) return true; return false; };
// ---------- mapa de rutas (campo de flujo hacia el jugador, 1 m por celda) ----------
const GX = BOUNDS.x1, GZ = BOUNDS.z1, GW = BOUNDS.x2 - BOUNDS.x1, GH = BOUNDS.z2 - BOUNDS.z1;
const grid = new Uint8Array(GW * GH), field = new Int16Array(GW * GH).fill(-1), queue = new Int32Array(GW * GH);
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) grid[j * GW + i] = blocked(GX + i + 0.5, GZ + j + 0.5, 0, 0.45) ? 1 : 0;
const cellOf = (x, z) => { const i = Math.floor(x - GX), j = Math.floor(z - GZ); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
let fieldCell = -2, fieldT = 0;
function buildField(x, z) {
  const s = cellOf(x, z); if (s < 0) return; fieldCell = s; field.fill(-1); let h = 0, t = 0; field[s] = 0; queue[t++] = s;
  while (h < t) { const c = queue[h++], v = field[c] + 1, ci = c % GW; const ns = [ci > 0 ? c - 1 : -1, ci < GW - 1 ? c + 1 : -1, c - GW, c + GW];
    for (const n of ns) if (n >= 0 && n < grid.length && field[n] < 0 && !grid[n]) { field[n] = v; queue[t++] = n; } }
}
export const isFree = (x, z) => { const c = cellOf(x, z); return c >= 0 && !grid[c]; };
// ---------- estado ----------
let state = 'title', time = 0, last = performance.now();
let saved = {}; try { saved = JSON.parse(localStorage.getItem('peakday.save') || '{}') || {}; } catch (e) { saved = {}; }
const save = Object.assign({ done: 0, free: false }, saved);
const persist = () => { try { localStorage.setItem('peakday.save', JSON.stringify(save)); } catch (e) {} };
const P = { p: new THREE.Vector3(...SPOT.start.slice(0, 1), 0, SPOT.start[1]), vy: 0, yaw: Math.PI, hp: 100, ammo: 20, veh: null, ground: true, phase: 0, inv: 0, cd: 0, lockT: 0, regen: 0 };
P.p.set(SPOT.start[0], 0, SPOT.start[1]);
const player = A.makePlayer(); scene.add(player);
const W = { stars: 0, lost: 0, spawnT: 0, min: 0, seen: false, carCd: 0 };
const ents = [], shots = [], vehicles = [], pickups = [];
const input = { x: 0, y: 0 }, keys = new Set();
let camYaw = Math.PI, camPitch = 0.32, camIdle = 0; const camPos = new THREE.Vector3(30, 6, 22);
// ---------- vehículos ----------
function addVehicle(kind, x, z, yaw) {
  const g = kind === 'forklift' ? A.makeForklift() : A.makeJack(); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
  const v = { g, kind, p: g.position, yaw, speed: 0, u: g.userData, cargo: null, home: [x, z, yaw] }; vehicles.push(v); return v;
}
SPOT.forklifts.forEach(f => addVehicle('forklift', ...f)); SPOT.jacks.forEach(f => addVehicle('jack', ...f));
const nearestVehicle = (r = 3) => { let b = null, bd = r; for (const v of vehicles) { const d = d2(v.p, P.p); if (d < bd) { bd = d; b = v; } } return b; };
function enterVehicle(v) {
  P.veh = v; P.vy = 0; Sound.engine(true, 0); Sound.blip();
  if (W.stars < 5 && ents.some(e => e.type === 'guard' && !e.stuck && !e.leaving && d2(e.p, v.p) < 16)) addStars(1, '¡Te han visto robar una ' + v.u.name + '!');
  else toast('🚜 ' + (v.kind === 'forklift' ? 'Carretilla' : 'Transpalet') + ': el joystick indica hacia dónde ir');
}
function exitVehicle(forced) {
  const v = P.veh; if (!v) return; P.veh = null; Sound.engine(false, 0);
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
  for (const [ox, oz] of [[c * 1.8, -s * 1.8], [-c * 1.8, s * 1.8], [-s * 2.2, -c * 2.2], [s * 2.6, c * 2.6]]) if (!blocked(v.p.x + ox, v.p.z + oz, 0)) { P.p.set(v.p.x + ox, 0, v.p.z + oz); break; }
  v.speed = 0; if (v.cargo) M.dropCargo(v);
  if (forced) { pop('¡Fuera de la ' + v.u.name + '!'); hurt(6); }
}
// ---------- entrada ----------
const joy = $('joy'), knob = $('knob'); let joyId = null, joyO = [0, 0], camId = null, camLast = [0, 0];
const cv = $('c');
cv.addEventListener('pointerdown', e => {
  Sound.unlock(); if (state === 'dialog') { nextLine(); return; } if (state !== 'play') return;
  if (e.clientX < innerWidth * 0.45 && joyId === null && e.pointerType !== 'mouse') { joyId = e.pointerId; joyO = [e.clientX, e.clientY]; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; joy.classList.add('on'); knob.style.transform = 'translate(-50%,-50%)'; }
  else if (camId === null) { camId = e.pointerId; camLast = [e.clientX, e.clientY]; }
});
addEventListener('pointermove', e => {
  if (e.pointerId === joyId) { let dx = e.clientX - joyO[0], dy = e.clientY - joyO[1]; const m = Math.hypot(dx, dy), R = 55; if (m > R) { dx *= R / m; dy *= R / m; } input.x = dx / R; input.y = dy / R; knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; }
  else if (e.pointerId === camId) { camYaw -= (e.clientX - camLast[0]) * 0.007; camPitch = clamp(camPitch + (e.clientY - camLast[1]) * 0.004, 0.05, 1.0); camLast = [e.clientX, e.clientY]; camIdle = 0; }
});
const endPtr = e => { if (e.pointerId === joyId) { joyId = null; input.x = input.y = 0; joy.classList.remove('on'); } if (e.pointerId === camId) camId = null; };
function releaseInput() { joyId = camId = null; input.x = input.y = 0; joy.classList.remove('on'); keys.clear(); }
addEventListener('blur', releaseInput);
addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
const hold = (id, fn) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); Sound.unlock(); b.classList.add('down'); if (state === 'play') fn(); }); const up = () => b.classList.remove('down'); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); };
hold('bShoot', () => shoot()); hold('bJump', () => jump()); hold('bCar', () => toggleCar());
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); keys.add(k); Sound.unlock();
  if (state === 'dialog' && (k === ' ' || k === 'enter')) { nextLine(); return; }
  if (state !== 'play') { if ((k === 'p' || k === 'escape') && state === 'pause') togglePause(); return; }
  if (k === ' ') jump(); if (k === 'f' || k === 'j') shoot(); if (k === 'e') toggleCar(); if (k === 'p' || k === 'escape') togglePause();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
let kbMove = false;
function readKeys() {
  if (joyId !== null) return; let x = 0, y = 0;
  const any = ['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].some(k => keys.has(k));
  if (!any) { if (kbMove) { input.x = input.y = 0; kbMove = false; } return; } kbMove = true;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1; if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1; if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const m = Math.hypot(x, y) || 1; input.x = x / m; input.y = y / m;
}
// ---------- acciones ----------
function jump() { if (!P.veh && P.ground) { P.vy = 8; P.ground = false; } }
function toggleCar() { if (P.veh) exitVehicle(); else { const v = nearestVehicle(); if (v) enterVehicle(v); } }
function camDir() { return [Math.sin(camYaw), Math.cos(camYaw)]; }
function shoot() {
  if (P.veh || P.cd > 0) return;
  if (P.ammo <= 0) { toast('¡Sin cinta! Busca rollos 🎞️ (se recarga sola poco a poco)'); return; }
  const [fx, fz] = camDir(); let best = null, bs = 1e9;
  for (const e of ents) {
    if (!e.alive || e.leaving || (e.stuck > 0 && e.type !== 'panel' && e.type !== 'plazos')) continue;
    const dx = e.p.x - P.p.x, dz = e.p.z - P.p.z, d = Math.hypot(dx, dz); if (d > 22 || d < 0.3) continue;
    const dot = (dx * fx + dz * fz) / d; if (dot < 0.45) continue; const sc = d * (2 - dot); if (sc < bs) { bs = sc; best = e; }
  }
  const o = new THREE.Vector3(P.p.x, P.p.y + 1.35, P.p.z), dir = new THREE.Vector3(fx, 0, fz); if (shots.length > 30) return;
  if (best) dir.set(best.p.x - o.x, best.p.y + best.aimY - o.y, best.p.z - o.z).normalize();
  P.yaw = Math.atan2(dir.x, dir.z); player.userData.aim = 0.35; o.addScaledVector(dir, 0.5);
  const m = A.makeTape(); m.position.copy(o); scene.add(m); shots.push({ m, v: dir.multiplyScalar(30), life: 0.9 });
  P.ammo--; P.cd = 0.28; Sound.shoot();
}
function hitEnt(e) {
  Sound.stick();
  if (e.type === 'panel') { e.hp--; e.g.userData.tapes.forEach((t, i) => t.visible = i < 3 - e.hp); if (e.hp <= 0 && e.alive) { e.alive = false; M.onEvent('panel', e); } return; }
  if (e.type === 'plazos') { if (e.stuck > 0) return; e.hits++; e.stuck = 1.6; e.g.userData.wrap.visible = true; M.onEvent('plazos', e); return; }
  if (e.type === 'drone') { e.hp--; if (e.hp > 0) { toast('¡Dale otra vez al dron!'); return; } e.hp = 2; }
  e.stuck = e.type === 'drone' ? 8 : 6; e.g.userData.wrap.visible = true;
  if (e.type === 'guard' && W.stars === 0) addStars(1, '¡Has encintado a un guardia!');
}
// ---------- nivel de bronca ----------
function addStars(n, why) {
  const b = W.stars; W.stars = clamp(W.stars + n, 0, 5); W.lost = 0;
  if (W.stars > b) { Sound.star(); pop('★'.repeat(W.stars) + '<br><small>' + why + '</small>'); W.spawnT = 0.5; }
}
function setStars(n, min) { if (min !== undefined) W.min = min; if (n > W.stars) addStars(n - W.stars, '¡Seguridad en alerta!'); else W.stars = Math.max(n, W.min); }
const SP_G = [0, 1, 2, 3, 4, 6], SP_D = [0, 0, 0, 1, 1, 2];
function spawnEnt(type, x, z, y = 0) {
  const g = type === 'guard' ? A.makeGuard() : type === 'robot' ? A.makeRobot() : type === 'drone' ? A.makeDrone() : type === 'plazos' ? A.makePlazos() : A.makePanel();
  g.position.set(x, y, z); scene.add(g);
  const e = { type, g, p: g.position, yaw: 0, stuck: 0, hp: type === 'drone' ? 2 : type === 'panel' ? 3 : 1, hits: 0, cd: 0, grab: 0, phase: Math.random() * 6, alive: true, leaving: 0, wp: null, home: [x, z], aimY: type === 'drone' ? 0 : type === 'panel' ? 1.0 : 1.0 };
  ents.push(e); return e;
}
function removeEnt(e) { scene.remove(e.g); const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1); }
SPOT.robots.forEach(([x, z]) => spawnEnt('robot', x, z));
function updateWanted(dt) {
  W.seen = ents.some(e => (e.type === 'guard' || e.type === 'drone') && !e.stuck && !e.leaving && d2(e.p, P.p) < 24);
  if (W.stars > W.min) {
    if (W.seen) W.lost = 0; else W.lost += dt;
    if (W.lost > 9) { W.stars--; W.lost = 0; if (W.stars === 0) { Sound.calm(); toast('😮‍💨 Bronca olvidada. ¡Disimula!'); } else toast('Te están perdiendo la pista…'); }
    const L = SPOT.lockers; if (!P.veh && P.p.x > L.x1 && P.p.x < L.x2 && P.p.z > L.z1 && P.p.z < L.z2) { P.lockT += dt; if (P.lockT > 1.5) { W.stars = W.min; P.lockT = 0; Sound.calm(); pop('🦺 Chaleco nuevo<br><small>¡Nadie te reconoce!</small>'); } } else P.lockT = 0;
  }
  if (W.stars < W.min) W.stars = W.min;
  W.spawnT -= dt;
  if (W.spawnT <= 0) {
    W.spawnT = 2.5;
    const guards = ents.filter(e => e.type === 'guard' && !e.leaving), drones = ents.filter(e => e.type === 'drone' && !e.leaving);
    if (guards.length < SP_G[W.stars] || drones.length < SP_D[W.stars]) {
      const pts = SPOT.guardSpawns.map(s => [s, Math.hypot(s[0] - P.p.x, s[1] - P.p.z)]).filter(s => s[1] > 16).sort((a, b) => a[1] - b[1]);
      const s = pts.length ? pts[0][0] : SPOT.guardSpawns[0];
      if (guards.length < SP_G[W.stars]) spawnEnt('guard', s[0] + Math.random(), s[1] + Math.random());
      else { const d = spawnEnt('drone', s[0], s[1], 10); toast('🚁 ¡El dron de Don Plazos se une a la persecución!'); Sound.zap(); }
    }
    for (const e of ents) if ((e.type === 'guard' || e.type === 'drone') && !e.leaving && ((e.type === 'guard' ? guards : drones).indexOf(e) >= (e.type === 'guard' ? SP_G : SP_D)[W.stars])) e.leaving = 0.01;
  }
  Sound.mood(W.stars > 0 ? 'chase' : 'night');
}
// ---------- daño ----------
const flash = $('flash');
let god = false;
function hurt(n) {
  if (god) return;
  if (P.inv > 0 || state !== 'play') return; P.hp -= n; P.inv = 0.6; Sound.hurt(); flash.style.opacity = 1; setTimeout(() => flash.style.opacity = 0, 180);
  if (P.hp <= 0) busted();
}
function busted() {
  P.hp = 0; state = 'busted'; releaseInput(); Sound.engine(false, 0); Sound.mood('title');
  $('bustTxt').textContent = ['Don Plazos te ha puesto a contar tornillos hasta el amanecer.', 'Seguridad te ha llevado a la sala de formación obligatoria (8 horas de PowerPoint).', 'Te han confiscado la pistola de cinta… por un rato.'][Math.floor(Math.random() * 3)];
  $('busted').classList.add('on'); M.onBusted();
}
function respawn() {
  $('busted').classList.remove('on'); if (P.veh) exitVehicle(); P.p.set(SPOT.canteen[0], 0, SPOT.canteen[1]); P.hp = 100; P.ammo = Math.max(P.ammo, 12); P.vy = 0;
  W.stars = 0; W.min = 0; W.lost = 0; for (const e of [...ents]) if (e.type === 'guard' || e.type === 'drone') removeEnt(e);
  for (const v of vehicles) if (v !== P.veh && d2(v.p, P.p) > 30 && Math.random() < 1) { v.p.set(v.home[0], 0, v.home[1]); v.yaw = v.home[2]; v.g.rotation.y = v.yaw; v.speed = 0; }
  camYaw = Math.PI; state = 'play';
}
// ---------- pickups ----------
SPOT.tapes.forEach(([x, z]) => addPickup('cinta', x, z)); SPOT.coffees.forEach(([x, z]) => addPickup('cafe', x, z));
function addPickup(kind, x, z) { const g = A.makeItem(kind); g.position.set(x, groundAt(x, z, 5), z); scene.add(g); pickups.push({ g, kind, t: 0 }); }
function updatePickups(dt) {
  for (const k of pickups) {
    k.g.userData.it.rotation.y += dt * 2; k.g.userData.it.position.y = 0.15 + Math.sin(time * 3) * 0.1;
    if (k.t > 0) { k.t -= dt; k.g.visible = k.t <= 0; continue; }
    if (!P.veh && d2(k.g.position, P.p) < 1.3 && Math.abs(k.g.position.y - P.p.y) < 1.5) {
      if (k.kind === 'cinta') { if (P.ammo >= 40) continue; P.ammo = Math.min(40, P.ammo + 10); toast('🎞️ +10 de cinta'); }
      else { if (P.hp >= 100) continue; P.hp = Math.min(100, P.hp + 35); toast('☕ ¡Café! Energía recargada'); }
      Sound.pickup(); k.t = 30; k.g.visible = false;
    }
  }
}
// ---------- jugador ----------
function moveCircle(o, nx, nz, y, r) {
  let moved = false;
  if (!blocked(nx, nz, y, r)) { o.x = nx; o.z = nz; return true; }
  if (!blocked(nx, o.z, y, r)) { o.x = nx; moved = true; } else if (!blocked(o.x, nz, y, r)) { o.z = nz; moved = true; }
  return moved;
}
function updatePlayer(dt) {
  P.inv -= dt; P.cd -= dt;
  P.regen += dt; if (P.ammo < 5 && P.regen > 3) { P.ammo++; P.regen = 0; }
  if (W.stars === 0 && P.hp < 100) P.hp = Math.min(100, P.hp + dt * 3);
  if (P.veh) { drive(dt); return; }
  const [fx, fz] = camDir(), m = Math.min(1, Math.hypot(input.x, input.y));
  const mx = fx * -input.y + -fz * input.x, mz = fz * -input.y + fx * input.x;
  const sp = 6.5 * m;
  if (m > 0.08) { const want = Math.atan2(mx, mz); if (!(player.userData.aim > 0)) P.yaw += angD(want, P.yaw) * Math.min(1, dt * 12); }
  if (m > 0.08) { const l = Math.hypot(mx, mz) || 1; moveCircle(P.p, P.p.x + mx / l * sp * dt, P.p.z + mz / l * sp * dt, P.p.y, 0.4); }
  P.vy -= 22 * dt; P.p.y += P.vy * dt;
  const g = groundAt(P.p.x, P.p.z, P.p.y);
  if (P.p.y <= g) { P.p.y = g; P.vy = 0; P.ground = true; } else P.ground = P.p.y - g < 0.05;
  if (P.ground) for (const b of BELTS) if (Math.abs(P.p.y - b.top) < 0.05 && P.p.x > b.x1 && P.p.x < b.x2 && P.p.z > b.z1 && P.p.z < b.z2) moveCircle(P.p, P.p.x + b.dir * b.speed * dt, P.p.z, P.p.y, 0.4);
  P.phase += dt * (4 + sp * 1.4);
  A.animHuman(player, P.phase, P.ground ? Math.min(1, sp / 5) : 0.3, dt);
  player.position.copy(P.p); player.rotation.y = P.yaw;
}
const _seat = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
function drive(dt) {
  const v = P.veh, max = v.u.max, [fx, fz] = camDir(), m = Math.min(1, Math.hypot(input.x, input.y));
  let target = 0;
  if (m > 0.12) {
    const want = Math.atan2(fx * -input.y + -fz * input.x, fz * -input.y + fx * input.x); let d = angD(want, v.yaw);
    const turn = Math.min(1, Math.abs(v.speed) / 2.5 + 0.25) * 2.4 * dt;
    if (Math.abs(d) > 2.4) { target = -max * 0.45 * m; d = angD(want + Math.PI, v.yaw); v.yaw += clamp(d, -turn, turn); }
    else { target = max * m * (1 - Math.min(0.5, Math.abs(d) / 3)); v.yaw += clamp(d, -turn, turn) * Math.sign(v.speed || 1); }
  }
  const acc = Math.sign(target - v.speed) === Math.sign(v.speed) || v.speed === 0 ? 9 : 18;
  v.speed += clamp(target - v.speed, -acc * dt, acc * dt);
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), r = v.u.r, nx = v.p.x + s * v.speed * dt, nz = v.p.z + c * v.speed * dt;
  const fr = Math.sign(v.speed) * 1.1;
  const free = (x, z) => !blocked(x, z, 0, r * 0.8) && !blocked(x + s * fr, z + c * fr, 0, r * 0.8);
  if (free(nx, nz)) { v.p.x = nx; v.p.z = nz; }
  else if (free(nx, v.p.z)) { v.p.x = nx; v.speed *= 0.97; } else if (free(v.p.x, nz)) { v.p.z = nz; v.speed *= 0.97; }
  else { if (Math.abs(v.speed) > 5) { Sound.bump(); shake = 0.3; } v.speed *= -0.25; }
  v.g.rotation.y = v.yaw; Sound.engine(true, v.speed);
  // atropellos cómicos: quedan mareados
  if (Math.abs(v.speed) > 3) for (const e of ents) {
    if (!e.alive || e.type === 'drone' || e.type === 'panel' || e.stuck > 0) continue;
    if (d2(e.p, v.p) < r + 0.7) {
      e.stuck = 3.5; e.dizzy = true; const a = Math.atan2(e.p.x - v.p.x, e.p.z - v.p.z); moveCircle(e.p, e.p.x + Math.sin(a) * 1.5, e.p.z + Math.cos(a) * 1.5, 0, 0.35);
      Sound.bump(); v.speed *= 0.6;
      if (e.type === 'guard' || e.type === 'plazos') { if (W.carCd <= 0) { addStars(1, '¡Atropello con ' + v.u.name + '! (de mentira)'); W.carCd = 4; } }
      if (e.type === 'plazos') M.onEvent('plazosBump', e);
    }
  }
  W.carCd -= dt;
  const seat = _seat.copy(v.u.seat).applyAxisAngle(UPV, v.yaw).add(v.p);
  P.p.copy(seat); player.position.copy(seat); player.rotation.y = v.yaw; P.yaw = v.yaw;
  A.animHuman(player, 0, 0, dt); if (v.kind === 'forklift') { player.userData.legL.rotation.x = player.userData.legR.rotation.x = -1.3; }
  v.u.fork.position.y = v.cargo ? 0.6 : 0;
  if (v.cargo) { const cg = v.cargo; cg.position.set(v.p.x + s * 1.9, v.kind === 'forklift' ? 0.6 : 0.12, v.p.z + c * 1.9); cg.rotation.y = v.yaw; }
}
// ---------- enemigos ----------
function steer(e, tx, tz, speed, dt, away) {
  let mx = tx - e.p.x, mz = tz - e.p.z; const d = Math.hypot(mx, mz);
  if (away || d > 2.5) {
    const i = cellOf(e.p.x, e.p.z);
    if (i >= 0 && field[i] >= 0) {
      let best = -1, bv = field[i]; const ci = i % GW;
      for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        if ((ci === 0 && ox < 0) || (ci === GW - 1 && ox > 0)) continue; const n = i + ox + oz * GW; if (n < 0 || n >= grid.length || field[n] < 0) continue;
        if (ox && oz && (grid[i + ox] || grid[i + oz * GW])) continue;
        if (away ? field[n] > bv : field[n] < bv) { bv = field[n]; best = n; }
      }
      if (best >= 0) { mx = GX + (best % GW) + 0.5 - e.p.x; mz = GZ + Math.floor(best / GW) + 0.5 - e.p.z; }
      else if (away) return false;
    } else if (away) { mx = -mx; mz = -mz; }
  }
  const l = Math.hypot(mx, mz); if (l < 0.01) return false;
  e.yaw += angD(Math.atan2(mx, mz), e.yaw) * Math.min(1, dt * 8);
  return moveCircle(e.p, e.p.x + mx / l * speed * dt, e.p.z + mz / l * speed * dt, 0, 0.35);
}
function wander(e, speed, dt) {
  if (!e.wp || d2(e.p, { x: e.wp[0], z: e.wp[1] }) < 1 || (e.wpT -= dt) < 0) {
    for (let k = 0; k < 20; k++) { const x = e.home[0] + (Math.random() - 0.5) * 24, z = e.home[1] + (Math.random() - 0.5) * 24; if (isFree(x, z)) { e.wp = [x, z]; break; } }
    e.wpT = 6;
  }
  if (!e.wp) return;
  const mx = e.wp[0] - e.p.x, mz = e.wp[1] - e.p.z, l = Math.hypot(mx, mz) || 1;
  e.yaw += angD(Math.atan2(mx, mz), e.yaw) * Math.min(1, dt * 5);
  if (!moveCircle(e.p, e.p.x + mx / l * speed * dt, e.p.z + mz / l * speed * dt, 0, 0.35)) e.wp = null;
}
const beams = [];
function updateEnts(dt) {
  const tgt = P.veh ? P.veh.p : P.p;
  fieldT -= dt; if (fieldT <= 0 && cellOf(tgt.x, tgt.z) !== fieldCell) { buildField(tgt.x, tgt.z); fieldT = 0.25; }
  for (let k = ents.length - 1; k >= 0; k--) {
    const e = ents[k]; if (!e) continue; const u = e.g.userData; e.cd -= dt;
    if (e.leaving) { e.leaving += dt; e.g.scale.setScalar(Math.max(0.01, 1 - Math.max(0, e.leaving - 5))); if (e.type === 'drone') e.p.y += dt * 3; else wander(e, 3, dt); if (e.leaving > 6) removeEnt(e); continue; }
    if (e.stuck > 0) {
      e.stuck -= dt; u.wrap.visible = !e.dizzy; e.g.rotation.z = Math.sin(time * 12) * 0.08;
      if (e.type === 'drone') e.p.y = Math.max(0.4, e.p.y - dt * 6);
      if (e.stuck <= 0) { u.wrap.visible = false; e.dizzy = false; e.g.rotation.z = 0; }
      if (u.legL) A.animHuman(e.g, 0, 0, dt);
      e.g.rotation.y = e.yaw; continue;
    }
    const d = d2(e.p, tgt);
    if (e.type === 'guard') {
      const sp = 4.2 + W.stars * 0.45; if (d > 0.9) steer(e, tgt.x, tgt.z, sp, dt);
      e.phase += dt * sp * 2; A.animHuman(e.g, e.phase, 1, dt);
      if (!P.veh && d < 1.05 && Math.abs(P.p.y - e.p.y) < 1.2 && e.cd <= 0) { hurt(12); e.cd = 1.2; const a = Math.atan2(P.p.x - e.p.x, P.p.z - e.p.z); moveCircle(P.p, P.p.x + Math.sin(a) * 1.2, P.p.z + Math.cos(a) * 1.2, P.p.y, 0.4); }
      if (P.veh && d < P.veh.u.r + 0.9 && Math.abs(P.veh.speed) < 2.5) { e.grab += dt; if (e.grab > 1.3) { e.grab = 0; exitVehicle(true); } } else e.grab = Math.max(0, e.grab - dt);
    } else if (e.type === 'robot') {
      const hostile = (M.robotsHostile() || W.stars >= 2) && d < 13;
      if (hostile) { if (d > 0.9) steer(e, tgt.x, tgt.z, 3.8, dt); u.eyeL.material = u.eyeR.material = REDEYE; if (!P.veh && d < 1.0 && Math.abs(P.p.y - e.p.y) < 1.2 && e.cd <= 0) { hurt(8); e.cd = 1.2; Sound.zap(); } }
      else { wander(e, 2.2, dt); u.eyeL.material = u.eyeR.material = BLUEEYE; }
      u.tip.visible = Math.sin(time * 6 + e.phase) > 0;
    } else if (e.type === 'drone') {
      const tx = tgt.x + Math.sin(time * 0.7 + e.phase) * 3, tz = tgt.z + Math.cos(time * 0.7 + e.phase) * 3, mx = tx - e.p.x, mz = tz - e.p.z, l = Math.hypot(mx, mz);
      const sp = 7.5; if (l > 0.3) { e.p.x += mx / l * Math.min(l, sp * dt); e.p.z += mz / l * Math.min(l, sp * dt); }
      e.p.y += (9 - e.p.y) * Math.min(1, dt * 2); u.rot.forEach((r, i) => r.rotation.y += dt * 40 * (i % 2 ? 1 : -1));
      u.lr.visible = Math.sin(time * 10) > 0; u.lb.visible = !u.lr.visible;
      if (d < 5 && e.cd <= 0) { e.cd = 2.4; zapBeam(e); hurt(9); Sound.zap(); }
    } else if (e.type === 'plazos') {
      e.phase += dt * 9; A.animHuman(e.g, e.phase, 1, dt);
      if (d < 16) { if (!steer(e, tgt.x, tgt.z, 4.7 + e.hits * 0.15, dt, true)) wander(e, 4, dt); } else wander(e, 2.5, dt);
    } else if (e.type === 'panel') { u.light.visible = e.alive ? Math.sin(time * 8) > 0 : false; }
    e.g.rotation.y = e.yaw;
  }
  for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.t -= dt; b.m.material.opacity = b.t * 2; if (b.t <= 0) { scene.remove(b.m); b.m.material.dispose(); beams.splice(i, 1); } }
}
const REDEYE = new THREE.MeshBasicMaterial({ color: 0xff3030 }), BLUEEYE = new THREE.MeshBasicMaterial({ color: 0x3cf0ff });
const BEAMG = new THREE.CylinderGeometry(0.08, 0.08, 1, 6);
function zapBeam(e) {
  const a = e.p.clone(), b = P.p.clone().setY(P.p.y + 1), len = a.distanceTo(b);
  const m = new THREE.Mesh(BEAMG, new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 1 })); m.scale.y = len;
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UPV, b.sub(a).normalize()); scene.add(m); beams.push({ m, t: 0.5 });
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.life -= dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += dt * 20;
    let hit = s.life <= 0 || inSolid(s.m.position.x, s.m.position.y, s.m.position.z) || s.m.position.y < 0;
    if (!hit) for (const e of ents) {
      if (!e.alive || e.leaving) continue; const r = e.type === 'plazos' ? 1.1 : e.type === 'drone' ? 1.2 : 0.85;
      const dy = s.m.position.y - (e.p.y + e.aimY); if (d2(s.m.position, e.p) < r && Math.abs(dy) < 1.2) { hitEnt(e); hit = true; break; }
    }
    if (hit) { scene.remove(s.m); shots.splice(i, 1); }
  }
}
// ---------- cámara ----------
let shake = 0;
function updateCam(dt) {
  const v = P.veh, t = v ? v.p : P.p, dist = v ? 8.5 : 5.2, hh = v ? 2.2 : 1.6;
  const moving = v ? Math.abs(v.speed) > 1 : Math.hypot(input.x, input.y) > 0.1;
  camIdle += dt;
  if (moving && camId === null && camIdle > 0.5) { const head = v ? (v.speed >= 0 ? v.yaw : v.yaw) : P.yaw; camYaw += angD(head, camYaw) * Math.min(1, dt * (v ? 2.2 : 0.9)); }
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw), cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const ox = t.x, oy = t.y + hh, oz = t.z; let k = 1;
  for (let s = 1; s <= 12; s++) { const f = s / 12, x = ox - fx * cp * dist * f, y = oy + sp * dist * f, z = oz - fz * cp * dist * f; if (inSolid(x, y, z) || y > 11.6) { k = Math.max(0.2, (s - 1.5) / 12); break; } }
  const want = new THREE.Vector3(ox - fx * cp * dist * k, oy + sp * dist * k, oz - fz * cp * dist * k);
  camPos.lerp(want, Math.min(1, dt * 10)); camera.position.copy(camPos);
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  camera.lookAt(ox + fx * 1.5, oy + 0.2, oz + fz * 1.5);
}
// ---------- HUD ----------
let popT = null, toastT = null;
function pop(html, ms = 2200) { const p = $('pop'); p.innerHTML = html; p.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => p.classList.remove('on'), ms); }
function toast(t, ms = 2600) { const p = $('toast'); p.textContent = t; p.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => p.classList.remove('on'), ms); }
const OBJ = { title: '', text: '', target: null, timer: null };
function setObjective(title, text, target, timer) { OBJ.title = title; OBJ.text = text; OBJ.target = target; OBJ.timer = timer === undefined ? null : timer; }
const mini = $('mini'), mg = mini.getContext('2d'), base = document.createElement('canvas'); base.width = 150; base.height = 120;
const MS = 150 / 146, mxp = x => (x - BOUNDS.x1 + 1) * MS, mzp = z => (z - BOUNDS.z1 + 1) * MS * 0.92;
{ const g = base.getContext('2d'); g.fillStyle = '#1d2236'; g.fillRect(mxp(-70), mzp(-55), 140 * MS, 85 * MS * 0.92); g.fillStyle = '#262a33'; g.fillRect(mxp(-72), mzp(30), 144 * MS, 42 * MS * 0.92);
  for (const c of COL) { g.fillStyle = c.top > 5 ? '#59627a' : c.top > 2 ? '#7a6a52' : '#4b5a4b'; g.fillRect(mxp(c.x1), mzp(c.z1), Math.max(1, (c.x2 - c.x1) * MS), Math.max(1, (c.z2 - c.z1) * MS * 0.92)); } }
function drawMini() {
  mg.clearRect(0, 0, 150, 120); mg.drawImage(base, 0, 0);
  for (const v of vehicles) { mg.fillStyle = v.kind === 'forklift' ? '#ffc61a' : '#d94c3d'; mg.fillRect(mxp(v.p.x) - 2, mzp(v.p.z) - 2, 4, 4); }
  for (const e of ents) { if (e.leaving) continue; mg.fillStyle = e.type === 'guard' ? '#4d9bff' : e.type === 'drone' ? '#ff4040' : e.type === 'plazos' ? '#ff00ff' : e.type === 'panel' ? (e.alive ? '#ff3030' : '#555') : '#3cf0ff'; mg.beginPath(); mg.arc(mxp(e.p.x), mzp(e.p.z), e.type === 'robot' ? 1.5 : 2.5, 0, 7); mg.fill(); }
  if (OBJ.target) { mg.fillStyle = '#ffd34d'; mg.beginPath(); mg.arc(mxp(OBJ.target[0]), mzp(OBJ.target[1]), 4, 0, 7); mg.fill(); }
  const t = P.veh ? P.veh.p : P.p; mg.save(); mg.translate(mxp(t.x), mzp(t.z)); mg.rotate(-(P.veh ? P.veh.yaw : P.yaw)); mg.fillStyle = '#fff';
  mg.beginPath(); mg.moveTo(0, 5); mg.lineTo(-3.5, -3.5); mg.lineTo(3.5, -3.5); mg.fill(); mg.restore();
}
let hudT = 0;
function updateHud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.1;
  $('hp').style.width = Math.max(0, P.hp) + '%'; $('ammo').textContent = P.ammo;
  [...$('stars').children].forEach((s, i) => s.classList.toggle('on', i < W.stars)); $('stars').classList.toggle('blink', W.stars > W.min && !W.seen);
  $('veh').textContent = P.veh ? (P.veh.kind === 'forklift' ? '🚜 carretilla' : '🛒 transpalet') : ''; $('veh').classList.toggle('on', !!P.veh);
  const near = !P.veh && nearestVehicle();
  $('bCar').classList.toggle('on', !!(P.veh || near)); $('bCar').querySelector('small').textContent = P.veh ? 'Bajar' : 'Subir';
  $('bShoot').style.opacity = P.veh ? 0.35 : 1;
  $('mTitle').textContent = OBJ.title; $('mObj').textContent = OBJ.text;
  $('timer').classList.toggle('on', OBJ.timer !== null); if (OBJ.timer !== null) { const s = Math.max(0, Math.ceil(OBJ.timer)); $('timer').textContent = '⏱ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  const comp = $('comp'), t = P.veh ? P.veh.p : P.p;
  if (OBJ.target) { const dx = OBJ.target[0] - t.x, dz = OBJ.target[1] - t.z; const ang = Math.atan2(dx, dz) - camYaw; comp.style.display = 'flex'; $('arrow').style.transform = `rotate(${-ang - Math.PI / 2}rad)`; $('dist').textContent = Math.round(Math.hypot(dx, dz)) + ' m'; }
  else comp.style.display = 'none';
  drawMini();
}
// ---------- diálogos ----------
let lines = [], li = 0, dialogCb = null;
function dialog(ls, cb) { lines = ls; li = 0; dialogCb = cb || null; state = 'dialog'; $('dialog').classList.add('on'); releaseInput(); if (P.veh) P.veh.speed = 0; Sound.engine(false, 0); showLine(); }
function showLine() { $('dName').textContent = lines[li][0]; $('dText').textContent = lines[li][1]; Sound.blip(); }
function nextLine() { if (state !== 'dialog') return; li++; if (li < lines.length) { showLine(); return; } $('dialog').classList.remove('on'); state = 'play'; const cb = dialogCb; dialogCb = null; if (cb) cb(); }
$('dialog').addEventListener('pointerdown', e => { e.stopPropagation(); Sound.unlock(); nextLine(); });
// ---------- misiones ----------
const G = { scene, A, P, W, ents, vehicles, SPOT, Sound, save, persist, spawnEnt, removeEnt, addStars, setStars, dialog, toast, pop, setObjective, d2, groundAt, isFree, showEnd: () => showEnd(), state: () => state };
const M = createMissions(G);
// ---------- pantallas ----------
function showHud(on) { $('hud').classList.toggle('on', on); }
function startGame(fresh) {
  Sound.unlock(); $('title').classList.remove('on'); showHud(true);
  if (fresh) { save.done = 0; save.free = false; persist(); }
  respawn(); P.ammo = 20; M.reset();
  if (fresh) dialog([['Radio del turno', 'Bzzz… Son las 3:00 en MegaBox, el almacén más grande del universo. Mañana es Peak Day.'], ['Radio del turno', 'Don Plazos, el jefe, quiere que el turno de noche no acabe nunca. Hay que pararle los pies.'], ['Tú', 'Tengo mi pistola de cinta, un chaleco naranja y cero ganas de horas extra. Vamos allá.'], ['Consejo', 'Sigue la flecha amarilla. Súbete a las carretillas con 🚜. Si te persiguen, despístalos o cámbiate de chaleco en las TAQUILLAS de la cantina.']]);
}
function toTitle() { state = 'title'; resumeTo = 'play'; dialogCb = null; releaseInput(); ['pause', 'busted', 'end'].forEach(id => $(id).classList.remove('on')); $('dialog').classList.remove('on'); showHud(false); $('title').classList.add('on'); $('btnCont').disabled = !(save.done > 0 || save.free); Sound.engine(false, 0); Sound.mood('title'); }
let resumeTo = 'play';
function togglePause() { if (state === 'play' || state === 'dialog') { resumeTo = state; state = 'pause'; releaseInput(); $('pause').classList.add('on'); Sound.engine(false, 0); } else if (state === 'pause') { state = resumeTo; resumeTo = 'play'; $('pause').classList.remove('on'); last = performance.now(); } }
function showEnd() { state = 'end'; save.free = true; persist(); $('end').classList.add('on'); Sound.mood('win'); Sound.win(); }
$('btnPlay').onclick = () => startGame(true); $('btnCont').onclick = () => startGame(false);
$('btnPause').addEventListener('pointerdown', e => { e.stopPropagation(); togglePause(); });
$('btnResume').onclick = togglePause; $('btnQuit').onclick = toTitle; $('btnRetry').onclick = () => { respawn(); M.update(0); };
$('btnMute').onclick = () => { $('btnMute').textContent = Sound.toggleMute() ? '🔇 Sin sonido' : '🔊 Sonido'; };
$('btnFree').onclick = () => { $('end').classList.remove('on'); state = 'play'; W.stars = 0; W.min = 0; };
addEventListener('peakday-pause', () => { if (state === 'play' || state === 'dialog') togglePause(); releaseInput(); Sound.suspend(); });
addEventListener('peakday-back', e => { if (state === 'play' || state === 'dialog') { togglePause(); e.preventDefault(); } else if (state === 'pause' || state === 'end' || state === 'busted') { toTitle(); e.preventDefault(); } });
addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play' || state === 'dialog') togglePause(); releaseInput(); Sound.suspend(); } else Sound.resume(); });
// ---------- bucle ----------
let fps = 0, frames = 0, fpsT = 0;
function step(dt) {
  time += dt; world.update(dt);
  if (state === 'play') { readKeys(); updatePlayer(dt); updateEnts(dt); updateShots(dt); updatePickups(dt); updateWanted(dt); M.update(dt); updateHud(dt); }
  else if (state === 'dialog') { updateHud(dt); }
  for (const v of vehicles) v.u.beacon.visible = v === P.veh ? Math.sin(time * 10) > 0 : false;
  if (state === 'title') { camYaw += dt * 0.08; camPitch = 0.35; }
  updateCam(dt);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  step(dt); renderer.render(scene, camera);
}
toTitle(); requestAnimationFrame(frame);
// ---------- gancho de pruebas ----------
window.__peakday = {
  get state() { return { state, hp: P.hp, ammo: P.ammo, stars: W.stars, min: W.min, x: P.p.x, y: P.p.y, z: P.p.z, veh: P.veh ? P.veh.kind : null, vspeed: P.veh ? P.veh.speed : 0, cargo: !!(P.veh && P.veh.cargo), done: save.done, mission: M.info(), obj: { ...OBJ }, guards: ents.filter(e => e.type === 'guard' && !e.leaving).length, drones: ents.filter(e => e.type === 'drone' && !e.leaving).length, stuck: ents.filter(e => e.stuck > 0).length, robots: ents.filter(e => e.type === 'robot').length, fps, cols: COL.length }; },
  tp(x, z, y = 0) { if (P.veh) { P.veh.p.set(x, 0, z); } else { P.p.set(x, y, z); P.vy = 0; } camPos.set(x, 6, z - 6); },
  input(x, y) { input.x = x; input.y = y; }, setCam(y, p) { camYaw = y; if (p !== undefined) camPitch = p; camIdle = -99; },
  act(a) { ({ shoot, jump, car: toggleCar, pause: togglePause, next: nextLine })[a](); },
  skip() { let n = 0; while (state === 'dialog' && n++ < 50) nextLine(); }, setStars(n) { if (n > W.stars) addStars(n - W.stars, 'prueba'); else W.stars = n; },
  setHp(n) { P.hp = n; if (n <= 0) busted(); }, step(dt, n = 1) { for (let i = 0; i < n; i++) step(dt); },
  ents: () => ents.map(e => ({ type: e.type, x: e.p.x, y: e.p.y, z: e.p.z, stuck: e.stuck, alive: e.alive, leaving: !!e.leaving, hits: e.hits, hp: e.hp })),
  vehicles: () => vehicles.map(v => ({ kind: v.kind, x: v.p.x, z: v.p.z, yaw: v.yaw })), M, P, W, isFree, blocked, retry: () => $('btnRetry').click(),
  god(v) { god = v; }, hit(type) { const e = ents.filter(k => k.type === type && k.alive && !k.leaving).sort((a, b) => d2(a.p, P.p) - d2(b.p, P.p))[0]; if (!e) return false; if (e.type === 'plazos') e.stuck = 0; hitEnt(e); return true; },
  shotAt(x, z) { const e = ents.find(k => Math.abs(k.p.x - x) < 0.5 && Math.abs(k.p.z - z) < 0.5); return e; },
};
