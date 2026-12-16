// Peak Day Survival · sonido 100% sintetizado: música por ambiente (noche / persecución), efectos y motor.
let ctx = null, master, musicG, sfxG, eng = null, engG, timer = null, mood = 'title', step = 0, nextT = 0, muted = false;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const SONGS = {
  title: { bpm: 92, bass: [36, 36, 43, 41, 36, 36, 39, 41], lead: [72, null, 75, 77, 79, null, 77, 75, 72, null, 70, 72, 67, null, null, null], drums: 1, chords: [[48, 55, 58, 63], [44, 51, 55, 60], [41, 48, 51, 56], [43, 50, 55, 59]] },
  night: { bpm: 84, bass: [33, null, 33, 40, 38, null, 36, 35], lead: [69, null, null, 72, 76, null, 74, null, 72, null, 69, null, 67, null, null, null], drums: 1, chords: [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 56]] },
  chase: { bpm: 138, bass: [38, 38, 50, 38, 41, 41, 53, 43], lead: [74, 77, 81, 77, 74, null, 72, 74, 77, 81, 84, 81, 82, null, 81, 77], drums: 2, chords: [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]] },
  win: { bpm: 120, bass: [36, 43, 41, 43, 36, 43, 45, 43], lead: [72, 76, 79, 84, null, 79, 84, 88, 86, null, 84, null, 79, null, 84, null], drums: 1, chords: [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]] },
};
function tone(t, f, dur, type, vol, dest, slideTo) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(t, dur, vol, freq = 2000, q = 1, dest, type = 'bandpass') {
  if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t); s.stop(t + dur + 0.05);
}
function tick() {
  if (!ctx) return;
  const S = SONGS[mood]; if (!S) return; const sp = 60 / S.bpm / 2;
  while (nextT < ctx.currentTime + 0.25) {
    const t = nextT, i = step % 16, bar = Math.floor(step / 16) % 4;
    const b = S.bass[i % 8]; if (b && i % 2 === 0) tone(t, hz(b), sp * 1.8, 'triangle', 0.22, musicG);
    if (i === 0 || i === 8) for (const n of S.chords[bar]) tone(t, hz(n), sp * 7, 'sine', 0.035, musicG);
    const l = S.lead[i]; if (l && (bar % 2 === 0 || mood === 'chase')) tone(t, hz(l), sp * 1.6, mood === 'chase' ? 'square' : 'triangle', mood === 'chase' ? 0.04 : 0.06, musicG);
    if (S.drums) { if (i % 4 === 0) tone(t, 120, 0.12, 'sine', 0.3, musicG, 45); if (i % 8 === 4) noise(t, 0.12, 0.18, 1800, 0.8, musicG); if (S.drums > 1 || i % 2 === 0) noise(t, 0.03, 0.06, 8000, 1, musicG, 'highpass'); }
    nextT += sp; step++;
  }
}
export const Sound = {
  unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    musicG = ctx.createGain(); musicG.gain.value = 0.55; musicG.connect(master); sfxG = ctx.createGain(); sfxG.gain.value = 0.9; sfxG.connect(master);
    nextT = ctx.currentTime + 0.1; timer = setInterval(tick, 90);
  },
  mood(m) { if (m === mood) return; mood = m; step = 0; if (ctx) nextT = ctx.currentTime + 0.05; },
  get moodName() { return mood; },
  suspend() { if (ctx) ctx.suspend(); }, resume() { if (ctx) ctx.resume(); },
  toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; return muted; },
  shoot() { if (!ctx) return; const t = ctx.currentTime; noise(t, 0.18, 0.35, 3500, 2); tone(t, 900, 0.12, 'square', 0.06, null, 300); },
  stick() { if (!ctx) return; const t = ctx.currentTime; noise(t, 0.35, 0.4, 1200, 0.7); tone(t, 300, 0.2, 'sawtooth', 0.05, null, 120); },
  hurt() { if (!ctx) return; const t = ctx.currentTime; tone(t, 220, 0.25, 'sawtooth', 0.12, null, 90); },
  bump() { if (!ctx) return; const t = ctx.currentTime; tone(t, 90, 0.25, 'sine', 0.4, null, 40); noise(t, 0.2, 0.3, 400, 1); },
  pickup() { if (!ctx) return; const t = ctx.currentTime; [76, 81, 88].forEach((n, i) => tone(t + i * 0.07, hz(n), 0.15, 'triangle', 0.15)); },
  star() { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 4; i++) { tone(t + i * 0.3, 880, 0.15, 'square', 0.06); tone(t + i * 0.3 + 0.15, 660, 0.15, 'square', 0.06); } },
  calm() { if (!ctx) return; const t = ctx.currentTime; tone(t, 660, 0.3, 'sine', 0.1, null, 440); },
  win() { if (!ctx) return; const t = ctx.currentTime; [72, 76, 79, 84, 88].forEach((n, i) => tone(t + i * 0.1, hz(n), 0.35, 'triangle', 0.15)); },
  blip() { if (!ctx) return; tone(ctx.currentTime, 1200, 0.06, 'square', 0.05); },
  zap() { if (!ctx) return; const t = ctx.currentTime; tone(t, 1600, 0.3, 'sawtooth', 0.07, null, 200); noise(t, 0.3, 0.15, 5000, 3); },
  ghost() { if (!ctx) return; const t = ctx.currentTime; tone(t, 300, 1.2, 'sine', 0.08, null, 150); tone(t + 0.1, 310, 1.2, 'sine', 0.06, null, 160); },
  engine(on, speed) {
    if (!ctx) return;
    if (on && !eng) { eng = ctx.createOscillator(); eng.type = 'sawtooth'; engG = ctx.createGain(); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; engG.gain.value = 0; eng.connect(f); f.connect(engG); engG.connect(sfxG); eng.start(); }
    if (!eng) return; eng.frequency.setTargetAtTime(on ? 45 + Math.abs(speed) * 9 : 40, ctx.currentTime, 0.08); engG.gain.setTargetAtTime(on ? 0.08 + Math.abs(speed) * 0.006 : 0, ctx.currentTime, 0.1);
  },
};
