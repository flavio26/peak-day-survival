// Peak Day Survival · historia: 3 misiones de humor + modo libre.
export function createMissions(G) {
  const { scene, A, P, W, SPOT, Sound } = G;
  const NPC = {
    paco: { name: 'Paco del Pack', at: [40, -3.6], vest: '#3cbf5a', hair: '#3a2414', skin: '#e0ac69' },
    lola: { name: 'Lola de Muelles', at: [10, 24], vest: '#3c8fff', hair: '#8b2a1a', skin: '#f1c27d' },
    toni: { name: 'Toñi de la Cantina', at: [24, 16.6], vest: '#ff4fa0', hair: '#d9d9d9', skin: '#c68642' },
  };
  for (const n of Object.values(NPC)) { n.g = A.makeNpc(n.vest, n.hair, n.skin); n.g.position.set(n.at[0], 0, n.at[1]); scene.add(n.g); }
  const marker = A.makeMarker(); scene.add(marker);
  let cur = -1, st = '', data = {}, robotsHostile = false, curseT = 0;
  const near = (a, r, obj) => { const t = P.veh ? P.veh.p : P.p; return Math.hypot(t.x - a[0], t.z - a[1]) < r; };
  const tidy = () => { for (const v of G.vehicles) if (v.cargo) v.cargo = null; for (const o of data.objs || []) scene.remove(o); for (const e of data.ents || []) G.removeEnt(e); data = {}; robotsHostile = false; W.min = 0; };
  let endT = -1;
  const finish = (lines) => {
    const idx = cur;
    G.dialog(lines, () => {
      if (cur !== idx) return;
      tidy(); G.save.done = Math.max(G.save.done, idx + 1); G.persist(); cur = -1; W.stars = 0; Sound.win();
      G.pop('✅ ¡Misión superada!'); if (G.save.done >= 3 && !G.save.free) endT = 1.2;
    });
  };
  const fail = (why) => { tidy(); cur = -1; G.pop('❌ Misión fallida<br><small>' + why + '</small>', 3200); Sound.hurt(); };
  const face = (n) => { const dx = P.p.x - n.g.position.x, dz = P.p.z - n.g.position.z; if (Math.hypot(dx, dz) < 8) n.g.rotation.y = Math.atan2(dx, dz); };
  // ----- misión 1: el pedido imposible -----
  const ITEMS = [['pato', '🦆 pato de goma gigante', [-42.5, -33, 0]], ['tostadora', '🍞 tostadora con wifi', [30, -28, 1.0]], ['calcetin', '🧦 calcetín izquierdo', [40, 58, 0]]];
  const M1 = {
    name: 'El pedido imposible', npc: 'paco',
    intro: [['Paco del Pack', '¡Menos mal que llegas! Ha entrado un pedido URGENTE con entrega en 3 minutos.'], ['Paco del Pack', 'Un pato de goma gigante, una tostadora con wifi… y un calcetín IZQUIERDO. Solo el izquierdo.'], ['Paco del Pack', 'Ojo con los robots de inventario: si te ven con artículos sin escanear, irán a por ti.'], ['Tú', '¿Y si no llego a tiempo?'], ['Paco del Pack', 'Don Plazos te pone a doblar cajas hasta Navidad. ¡Corre!']],
    begin() { data.objs = []; data.items = ITEMS.map(([k, label, [x, z, y]]) => { const g = A.makeItem(k); g.position.set(x, y, z); scene.add(g); data.objs.push(g); return { k, label, g, got: false }; }); data.t = 200; robotsHostile = true; st = 'pick'; },
    update(dt) {
      data.t -= dt; if (data.t <= 0) return fail('Se acabó el tiempo. El cliente ha dejado una reseña de 1 estrella.');
      if (st === 'pick') {
        let left = data.items.filter(i => !i.got);
        for (const i of left) { i.g.userData.it.rotation.y += dt * 2; if (!P.veh && Math.hypot(P.p.x - i.g.position.x, P.p.z - i.g.position.z) < 1.4 && Math.abs(P.p.y - i.g.position.y) < 1.3) { i.got = true; i.g.visible = false; Sound.pickup(); G.toast('¡Tienes el ' + i.label + '!'); } }
        left = data.items.filter(i => !i.got);
        if (!left.length) { st = 'deliver'; G.addStars(1, '¡Ese pedido no está en el sistema!'); return; }
        const t = left.sort((a, b) => Math.hypot(a.g.position.x - P.p.x, a.g.position.z - P.p.z) - Math.hypot(b.g.position.x - P.p.x, b.g.position.z - P.p.z))[0];
        G.setObjective('Misión 1 · ' + this.name, 'Recoge: ' + data.items.map(i => (i.got ? '✅' : '⬜') + i.label.split(' ')[0]).join(' ') + (t.k === 'tostadora' ? ' · ¡salta a la cinta!' : ''), [t.g.position.x, t.g.position.z], data.t);
      } else {
        G.setObjective('Misión 1 · ' + this.name, 'Lleva el pedido a la ESTACIÓN DE PACK', SPOT.pack, data.t);
        if (near(SPOT.pack, 3)) { st = 'end'; finish([['Paco del Pack', '¡Lo has conseguido! Pato, tostadora y calcetín izquierdo. ¡Es izquierdo de verdad!'], ['Paco del Pack', 'El cliente dice que el derecho lo pedirá la semana que viene. Qué miedo.'], ['Paco del Pack', 'Habla con Lola en los muelles: tiene un problema… paranormal.']]); }
      }
    },
  };
  // ----- misión 2: el palé maldito -----
  const CURSE = ['El palé susurra: «hooooras extraaaa…»', 'El palé maldito: «¡nadie me escanea!»', 'Un escalofrío recorre el almacén…', 'El palé: «yo antes era un palé normal…»'];
  const M2 = {
    name: 'El palé maldito', npc: 'lola',
    intro: [['Lola de Muelles', 'Hay un palé morado en el pasillo central de las estanterías. Nadie quiere tocarlo.'], ['Lola de Muelles', 'Dicen que quien lo mueve acaba haciendo horas extra para siempre. Pero el camión del MUELLE 3 sale ya.'], ['Lola de Muelles', 'Súbete a una carretilla (o un transpalet), clava las horquillas en el palé y llévalo al MUELLE 3.'], ['Tú', '¿Y por qué no lo llevas tú?'], ['Lola de Muelles', 'Yo soy de muelles. Los palés malditos son de… otro departamento. ¡Suerte!']],
    begin() { const g = A.makePallet(true); g.position.set(-42.5, 0, -20); scene.add(g); data.objs = [g]; data.pal = g; st = 'veh'; },
    update(dt) {
      const pal = data.pal; if (pal.userData.aura) pal.userData.aura.scale.setScalar(1 + Math.sin(performance.now() / 200) * 0.08);
      const T = 'Misión 2 · ' + this.name;
      if (st === 'sliding') { pal.position.z += dt * 4; if (pal.position.z > 34) { st = 'end'; finish([['Lola de Muelles', '¡Dentro! El camión se lo lleva… a la competencia. Que lo disfruten.'], ['Lola de Muelles', 'Oye, Toñi te busca en la cantina. Dice que Don Plazos trama algo GORDO para Peak Day.']]); } return; }
      const v = P.veh;
      if (v && v.cargo === pal) {
        G.setObjective(T, 'Lleva el palé maldito al MUELLE 3', SPOT.dock3);
        curseT -= dt; if (curseT <= 0) { curseT = 7; Sound.ghost(); G.toast(CURSE[Math.floor(Math.random() * CURSE.length)]); }
        if (Math.hypot(pal.position.x - SPOT.dock3[0], pal.position.z - SPOT.dock3[1]) < 3.2) { v.cargo = null; pal.position.set(SPOT.dock3[0], 0.15, 28); pal.rotation.y = 0; st = 'sliding'; robotsHostile = false; W.min = 0; Sound.win(); }
        return;
      }
      if (!v) { G.setObjective(T, 'Súbete a una carretilla 🚜 o un transpalet', nearestVeh()); return; }
      G.setObjective(T, 'Recoge el palé maldito con las horquillas (pasillo central)', [pal.position.x, pal.position.z]);
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
      if (Math.hypot(v.p.x + s * 1.9 - pal.position.x, v.p.z + c * 1.9 - pal.position.z) < 1.6) {
        v.cargo = pal; Sound.ghost();
        if (!data.woke) { data.woke = true; G.addStars(2, '¡El palé maldito ha despertado a seguridad!'); }
        robotsHostile = true; W.min = 1; G.toast('👻 ¡Lo tienes! Los robots se vuelven locos…');
      }
    },
  };
  function nearestVeh() { let b = null, bd = 1e9; for (const v of G.vehicles) { const d = Math.hypot(v.p.x - P.p.x, v.p.z - P.p.z); if (d < bd) { bd = d; b = v; } } return b ? [b.p.x, b.p.z] : null; }
  // ----- misión 3: sabotear el Peak Day -----
  const PANELS = [[60, -22, -Math.PI / 2, 'las cintas'], [40, 27.5, Math.PI, 'los muelles'], [-66, 18, Math.PI / 2, 'la oficina']];
  const FINAL3 = [['Don Plazos', 'Mmmpf… ¡MMMPF!'], ['Toñi de la Cantina', '¡Envuelto como un paquete urgente! Lo mandamos con portes pagados a la oficina central.'], ['Toñi de la Cantina', 'Peak Day será un día normal. Todo el turno de noche se va a casa a desayunar churros.'], ['Tú', '¿Y el café que me guardabas?'], ['Toñi de la Cantina', 'Descafeinado. Era lo único que quedaba. ¡Es broma! ☕']];
  const M3 = {
    name: 'Sabotear el Peak Day', npc: 'toni',
    intro: [['Toñi de la Cantina', 'Cariño, siéntate. Don Plazos va a activar el «Modo Peak»: turnos de 30 horas y café descafeinado.'], ['Toñi de la Cantina', 'Hay tres paneles de control: en las cintas, en los muelles y en su oficina.'], ['Toñi de la Cantina', 'Precíntalos con tu pistola de cinta: tres disparos a cada uno. Seguridad estará vigilando.'], ['Tú', '¿Y si aparece Don Plazos en persona?'], ['Toñi de la Cantina', 'Pues lo envuelves como un paquete urgente. Yo te guardo un café.']],
    begin() { data.ents = PANELS.map(([x, z, r]) => { const e = G.spawnEnt('panel', x, z); e.yaw = r; e.g.rotation.y = r; return e; }); data.left = 3; st = 'panels'; G.setStars(1, 1); },
    update(dt) {
      const T = 'Misión 3 · ' + this.name;
      if (st === 'panels') {
        const live = data.ents.filter(e => e.type === 'panel' && e.alive);
        const t = live.sort((a, b) => G.d2(a.p, P.p) - G.d2(b.p, P.p))[0];
        G.setObjective(T, `Precinta los paneles del Modo Peak (${3 - live.length}/3) · 3 disparos cada uno`, t ? [t.p.x, t.p.z] : null);
      } else if (st === 'boss') {
        const b = data.boss; G.setObjective(T, `¡Envuelve a Don Plazos con cinta! (${b.hits}/5)`, [b.p.x, b.p.z]);
        if (b.hits >= 5 && b.stuck <= 0.1) { b.stuck = 99; b.g.userData.wrap.visible = true; }
      } else if (st === 'endwait') { data.finT -= dt; if (data.finT <= 0) { st = 'end'; finish(FINAL3); } }
    },
    onEvent(kind, e) {
      if (kind === 'panel') {
        const left = data.ents.filter(k => k.type === 'panel' && k.alive).length; e.g.userData.light.visible = false;
        G.pop('📼 ¡Panel precintado!<br><small>' + (3 - left) + '/3</small>');
        if (left > 0) G.setStars(Math.min(4, W.stars + 1), 3 - left + 1);
        else { st = 'cut'; G.dialog([['Don Plazos', '¡¿QUIÉN HA PRECINTADO MIS PANELES?!'], ['Don Plazos', '¡Peak Day será eterno! ¡Los plazos no se negocian! ¡SEGURIDAD!'], ['Tú', 'Tranquilo, jefe. Solo es un poco de cinta…']], () => {
          const b = G.spawnEnt('plazos', SPOT.office[0], SPOT.office[1]); b.aimY = 1.3; data.ents.push(b); data.boss = b; st = 'boss'; G.setStars(4, 4); Sound.star(); G.pop('😠 ¡DON PLAZOS!<br><small>Persíguelo y dale 5 veces</small>');
        }); }
      } else if (kind === 'plazos' && st === 'boss') {
        const n = e.hits; G.toast(['¡Mi traje italiano!', '¡Esto es acoso laboral… con cinta!', '¡Soltadme, tengo una reunión!', '¡Os pondré un KPI a todos!', '¡Mmmpf! ¡Mmmmpf!'][Math.min(4, n - 1)]);
        if (n >= 5) { st = 'endwait'; data.finT = 0.9; e.stuck = 99; e.g.userData.wrap.visible = true; Sound.win(); }
      }
    },
  };
  const LIST = [M1, M2, M3];
  return {
    reset() { tidy(); cur = -1; endT = -1; },
    robotsHostile: () => robotsHostile,
    info: () => ({ cur, st, next: G.save.done, t: data.t, items: data.items ? data.items.map(i => i.got) : null, left: data.ents ? data.ents.filter(e => e.type === 'panel' && e.alive).length : null, boss: data.boss ? data.boss.hits : null }),
    start(i) { cur = i; data = {}; LIST[i].begin(); },
    update(dt) {
      if (endT > 0) { endT -= dt; if (endT <= 0) { endT = -1; if (G.save.done >= 3 && !G.save.free && G.state() === 'play') G.showEnd(); } }
      for (const n of Object.values(NPC)) face(n);
      if (cur < 0) {
        const n = G.save.done < 3 ? G.save.done : -1;
        if (n >= 0) {
          const m = LIST[n], npc = NPC[m.npc]; marker.visible = true; marker.position.set(npc.at[0], 0, npc.at[1] + (m.npc === 'paco' ? 1.4 : 0)); marker.userData.ring.rotation.z += dt;
          G.setObjective('Misión ' + (n + 1) + ' · ' + m.name, 'Habla con ' + npc.name, [npc.at[0], npc.at[1]]);
          if (!P.veh && Math.hypot(P.p.x - marker.position.x, P.p.z - marker.position.z) < 2.2 && G.state() === 'play') { marker.visible = false; G.dialog(m.intro, () => { cur = n; data = {}; m.begin(); }); }
        } else { marker.visible = false; G.setObjective('Modo libre', 'Explora MegaBox… y no enfades al supervisor', null); }
        return;
      }
      marker.visible = false; LIST[cur].update(dt);
    },
    onEvent(kind, e) { if (cur >= 0 && LIST[cur].onEvent) LIST[cur].onEvent(kind, e); },
    dropCargo(v) { const c = v.cargo; v.cargo = null; c.position.y = 0; G.toast('Has soltado el palé. ¡Vuelve a por él!'); },
    onBusted() { if (cur >= 0) { tidy(); cur = -1; } },
  };
}
