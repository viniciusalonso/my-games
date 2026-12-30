// Os sons são sintetizados: parte em tempo real com Web Audio, parte em creak.js (rangidos e voz dela).
// Só as frases dos alunos são gravações (src/voices, feitas com as vozes Luciana e Samantha do macOS, transformadas em sussurro).
import { synth, scream, RECIPES } from './creak.js';
import { lang } from './i18n.js';

const VOICES = Object.entries(import.meta.glob('./voices/*/*.mp3', { eager: true, query: '?url', import: 'default' })).filter(([p]) => p.includes(`/${lang}/`));

const TAKES = { doorOpen: 4, doorClose: 3, locker: 3, breath: 2 }; // versões de cada som, para não soar repetido
export class Audio {
  constructor() {
    this.volume = 0.8;
    this.ctx = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);

    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // eco de corredor vazio
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const a = ir.getChannelData(ch);
      for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.5);
    }
    this.verb = c.createConvolver();
    this.verb.buffer = ir;
    const vg = c.createGain(); vg.gain.value = 0.35;
    this.verb.connect(vg).connect(this.master);

    this.takes = {};
    for (const k in RECIPES) this.takes[k] = Array.from({ length: TAKES[k] || 1 }, () => {
      const d = synth(c.sampleRate, RECIPES[k]()), b = c.createBuffer(1, d.length, c.sampleRate);
      b.copyToChannel(d, 0); return b;
    });

    const cry = scream(c.sampleRate), cb = c.createBuffer(1, cry.length, c.sampleRate);
    cb.copyToChannel(cry, 0); this.takes.scream = [cb];
    this.voices = []; // chegam depois; até lá, children() não faz nada
    this.loading = Promise.allSettled(VOICES.map(async ([path, url]) => {
      const buffer = await c.decodeAudioData(await (await fetch(url)).arrayBuffer());
      this.voices.push({ name: path.match(/([^/]+)-\d\.mp3$/)[1], buffer });
    }));

    this.ambience();
  }
  play(name, { gain = 0.5, rate = 1, at = 0, pos, muffle } = {}) {
    if (!this.ctx) return;
    const list = this.takes[name], s = this.ctx.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    s.connect(this.out(gain, pos, muffle)); s.start(this.ctx.currentTime + at);
  }

  setVolume(v) { this.volume = v; if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  suspend() { this.ctx?.suspend(); }

  ambience() {
    const c = this.ctx;
    // chuva lá fora
    const rain = c.createBufferSource(); rain.buffer = this.noiseBuf; rain.loop = true;
    const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 520;
    const rg = c.createGain(); rg.gain.value = 0.05;
    rain.connect(rf).connect(rg).connect(this.master); rain.start();
    // zumbido grave e dissonante
    this.drone = c.createGain(); this.drone.gain.value = 0.05;
    const df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 180;
    for (const f of [41, 43.6, 61.7]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(df); o.start();
    }
    df.connect(this.drone).connect(this.master);
    // cordas agudas: sobem quando ela te persegue
    this.strings = c.createGain(); this.strings.gain.value = 0;
    const sf = c.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 900; sf.Q.value = 0.7;
    for (const f of [311, 329.6, 466, 493]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const l = c.createOscillator(); l.frequency.value = 5 + Math.random() * 3;
      const lg = c.createGain(); lg.gain.value = 5; l.connect(lg).connect(o.frequency); l.start();
      o.connect(sf); o.start();
    }
    sf.connect(this.strings); this.strings.connect(this.master); this.strings.connect(this.verb);
  }

  // Uma saída posicionada no espaço (ou direta, sem posição). muffle: há parede no meio.
  out(gain, pos, muffle = false) {
    const c = this.ctx, g = c.createGain();
    g.gain.value = gain;
    let last = g;
    if (muffle) {
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      g.connect(f); last = f;
    }
    if (pos) {
      const p = c.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 1.3;
      p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1; p.positionZ.value = pos.z;
      last.connect(p); last = p;
    }
    last.connect(this.master); last.connect(this.verb);
    return g;
  }
  noise({ gain = 0.3, dur = 0.1, freq = 800, q = 1, type = 'bandpass', at = 0, pos, muffle, to }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + at;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out(gain, pos, muffle));
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  tone({ gain = 0.2, dur = 0.2, freq = 440, to, type = 'sine', at = 0, pos, muffle }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out(gain, pos, muffle));
    o.start(t); o.stop(t + dur + 0.02);
  }

  listener(p, yaw) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = -Math.sin(yaw); l.forwardY.value = 0; l.forwardZ.value = -Math.cos(yaw);
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(-Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0); }
  }
  tension(danger, chase) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.drone.gain.setTargetAtTime(0.05 + danger * 0.13, t, 0.4);
    this.strings.gain.setTargetAtTime(chase ? 0.13 : danger > 0.75 ? 0.02 : 0, t, chase ? 0.15 : 0.9);
  }

  step(loud) {
    this.noise({ gain: 0.1 + loud * 0.32, dur: 0.09, freq: 260 + Math.random() * 90, type: 'lowpass' });
    this.noise({ gain: 0.02 + loud * 0.07, dur: 0.04, freq: 2200, at: 0.015 });
  }
  monsterStep(pos, muffle, run) {
    this.tone({ gain: run ? 0.95 : 0.6, dur: 0.16, freq: 85, to: 38, pos, muffle });
    this.noise({ gain: 0.4, dur: 0.05, freq: 1500, pos, muffle });
    this.lame = !this.lame; // uma das pernas arrasta no chão
    if (this.lame && !run) this.noise({ gain: 0.5, dur: 0.42, freq: 900, to: 380, q: 0.8, at: 0.12, pos, muffle });
  }
  hum(pos, muffle) { this.play('hum', { gain: 0.5, pos, muffle }); }
  // concha batendo na panela: parciais desafinados, que somem devagar
  ladle(pos, muffle) {
    const f = 610 + Math.random() * 60;
    for (const at of Math.random() < 0.5 ? [0] : [0, 0.17]) {
      for (const [k, g, d] of [[1, 0.2, 0.7], [2.32, 0.13, 0.5], [3.87, 0.09, 0.3], [6.1, 0.05, 0.15]]) this.tone({ gain: g, dur: d, freq: f * k, type: 'triangle', at, pos, muffle });
      this.noise({ gain: 0.25, dur: 0.03, freq: 3200, at, pos, muffle });
    }
  }
  drip(pos) { this.tone({ gain: 0.1, dur: 0.09, freq: 900 + Math.random() * 500, to: 2100, pos }); }
  type() { this.noise({ gain: 0.035, dur: 0.02, freq: 2600 + Math.random() * 900, q: 3 }); }
  slam() {
    this.tone({ gain: 0.9, dur: 0.6, freq: 95, to: 30 }); this.noise({ gain: 0.9, dur: 0.35, freq: 420, type: 'lowpass' });
    for (let i = 0; i < 5; i++) this.noise({ gain: 0.25 - i * 0.04, dur: 0.05, freq: 1600, q: 5, at: 0.12 + i * 0.09 });
  }
  // Caixinha de música da abertura, agendada de uma vez; stopLullaby corta o que faltar.
  lullaby() {
    if (!this.ctx) return;
    this.stopLullaby();
    const c = this.ctx, out = (this.music = c.createGain());
    out.gain.value = 0.11; out.connect(this.master); out.connect(this.verb);
    const tune = [0, 3, 7, 12, 11, 7, 8, 7, 3, 2, null, null, 0, 3, 7, 10, 8, 5, 3, 2, -1, 0, null, null];
    for (let i = 0; i < tune.length * 7; i++) {
      const n = tune[i % tune.length], t = c.currentTime + 1 + i * 0.52 + Math.random() * 0.03;
      if (n === null) continue;
      for (const [k, v, d] of [[1, 1, 1.6], [3.01, 0.22, 0.5]]) { // a corda falha um pouco: nota levemente desafinada
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = 659 * 2 ** ((n + (Math.random() - 0.5) * 0.25) / 12) * k;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
      }
    }
  }
  stopLullaby() {
    const m = this.music;
    if (!m) return;
    this.music = null;
    m.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); setTimeout(() => m.disconnect(), 3000);
  }
  breath(pos, muffle) { this.play('breath', { gain: 0.75, pos, muffle }); }
  heart(k) {
    this.tone({ gain: 0.2 + k * 0.5, dur: 0.12, freq: 62, to: 40 });
    this.tone({ gain: 0.15 + k * 0.35, dur: 0.14, freq: 52, to: 34, at: 0.2 });
  }
  pant() { this.noise({ gain: 0.1, dur: 0.35, freq: 1300, to: 700, q: 1.5 }); }
  // Porta velha: trinco, dobradiça seca rangendo e, ao fechar, a madeira batendo no batente. fast: ela arromba.
  door(pos, open, { muffle, fast } = {}) {
    const p = { pos, muffle }, thud = (at, g) => {
      this.tone({ gain: 0.7 * g, dur: 0.22, freq: 120, to: 48, at, ...p });
      this.noise({ gain: 0.9 * g, dur: 0.14, freq: 480, type: 'lowpass', at, ...p });
      this.noise({ gain: 0.3 * g, dur: 0.05, freq: 1500, q: 4, at: at + 0.05, ...p });
    };
    if (open) {
      for (const at of [0, 0.07]) this.noise({ gain: 0.35, dur: 0.035, freq: at ? 1300 : 2100, q: 5, at, ...p });
      if (fast) thud(0, 1);
      this.play('doorOpen', { gain: fast ? 0.8 : 0.6, rate: fast ? 1.8 : 1, at: 0.06, ...p });
      if (fast) thud(0.3, 0.8);
    } else if (fast) { this.play('doorClose', { gain: 0.5, rate: 3, ...p }); thud(0.15, 1.5); thud(0.27, 0.4); // bate sozinha
    } else { this.play('doorClose', { gain: 0.5, ...p }); thud(0.7, 0.75); }
  }
  // maçaneta forçada numa porta que não cede
  locked() {
    for (const at of [0, 0.11, 0.3, 0.39]) {
      this.noise({ gain: 0.3, dur: 0.04, freq: 1900, q: 5, at });
      this.noise({ gain: 0.4, dur: 0.09, freq: 260, type: 'lowpass', at: at + 0.015 });
    }
  }
  clang(at, g, pos) {
    for (const [f, v, d] of [[142, 0.5, 0.3], [387, 0.22, 0.4], [911, 0.13, 0.3], [1630, 0.08, 0.2]]) this.tone({ gain: v * g, dur: d, freq: f, type: 'triangle', at, pos });
    this.noise({ gain: 0.6 * g, dur: 0.09, freq: 900, q: 0.8, at, pos });
  }
  gate() { for (const at of [0, 0.16, 0.27]) this.clang(at, 0.7 - at); }
  // Armário de lata enferrujado. Ao entrar, a porta bate atrás de você; ao sair, só escancara.
  locker(enter = true) {
    this.noise({ gain: 0.35, dur: 0.04, freq: 2500, q: 4 }); this.clang(0.02, 0.22);
    this.play('locker', { gain: 0.36, at: 0.06, rate: enter ? 1 : 0.88 });
    this.clang(0.7, enter ? 0.7 : 0.35);
    if (enter) for (const at of [0.78, 0.84, 0.89]) this.noise({ gain: 0.12, dur: 0.03, freq: 2100, q: 6, at });
  }
  ratSqueak(pos) { let at = 0; for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) { const f = 2900 + Math.random() * 1300; this.tone({ gain: 0.13, dur: 0.05 + Math.random() * 0.05, freq: f, to: f * 1.35, type: 'triangle', at, pos }); at += 0.08 + Math.random() * 0.07; } }
  ratStep(pos) { this.noise({ gain: 0.16, dur: 0.018, freq: 3000 + Math.random() * 1400, q: 3, pos }); }
  // ---------- sustos (scares.js) ----------
  hingeSnap() {
    this.noise({ gain: 0.7, dur: 0.05, freq: 3000, q: 3 }); this.clang(0, 0.4);
    this.play('locker', { gain: 0.6, rate: 0.75, at: 0.03 });
  }
  lockerCrash(pos, k) {
    this.clang(0, 1.5 * k, pos); this.noise({ gain: 1.1 * k, dur: 0.4, freq: 700, to: 240, q: 0.6, pos });
    if (k < 1) return;
    this.tone({ gain: 0.9, dur: 0.4, freq: 90, to: 32, pos });
    for (let i = 0; i < 9; i++) this.noise({ gain: 0.3 - i * 0.03, dur: 0.05, freq: 1500 + Math.random() * 1500, q: 6, at: 0.1 + i * 0.055, pos }); // a chapa tremendo no chão
  }
  lockerBang(pos) { for (const [at, k] of [[0, 1.2], [0.17, 0.9], [0.62, 1.5]]) { this.clang(at, k, pos); this.tone({ gain: 0.6 * k, dur: 0.18, freq: 105, to: 45, at, pos }); } }
  lampBuzz(pos, fall) {
    for (const at of [0, 0.13, 0.31, 0.42, 0.6]) { this.tone({ gain: 0.16, dur: 0.1, freq: 120, type: 'sawtooth', at, pos }); this.noise({ gain: 0.22, dur: 0.05, freq: 4200, q: 2, at, pos }); }
    if (fall) this.play('locker', { gain: 0.35, rate: 0.6, pos });
  }
  glass(pos, n, g) { for (let i = 0; i < n; i++) this.tone({ gain: g * (0.4 + Math.random() * 0.6), dur: 0.06 + Math.random() * 0.16, freq: 2300 + Math.random() * 4200, at: Math.random() ** 2 * 0.6, pos }); }
  lampPop(pos) { this.noise({ gain: 1.3, dur: 0.09, freq: 1800, q: 0.5, pos }); this.tone({ gain: 0.6, dur: 0.12, freq: 210, to: 60, pos }); this.glass(pos, 12, 0.12); }
  wireSnap(pos) { this.noise({ gain: 0.8, dur: 0.05, freq: 3600, q: 2, pos }); this.tone({ gain: 0.25, dur: 0.3, freq: 900, to: 260, type: 'triangle', pos }); }
  lampCrash(pos) { this.clang(0, 1.3, pos); this.clang(0.16, 0.4, pos); this.noise({ gain: 1.2, dur: 0.3, freq: 3400, to: 1500, q: 0.5, pos }); this.tone({ gain: 0.8, dur: 0.25, freq: 110, to: 40, pos }); this.glass(pos, 26, 0.16); }
  apparition(pos) { this.thunder(); this.play('breath', { gain: 0.9, rate: 0.7, pos }); for (const f of [208, 220.5, 233]) this.tone({ gain: 0.16, dur: 1.5, freq: f * 2, to: f * 1.9, type: 'sawtooth' }); }

  pickup() { this.tone({ gain: 0.12, dur: 0.12, freq: 520 }); this.tone({ gain: 0.12, dur: 0.25, freq: 390, at: 0.09 }); }
  paper() { this.noise({ gain: 0.2, dur: 0.22, freq: 3500, to: 1800 }); }
  click() { this.noise({ gain: 0.2, dur: 0.03, freq: 2800, q: 3 }); }
  fuse() { this.noise({ gain: 0.4, dur: 0.06, freq: 1900, q: 4 }); this.tone({ gain: 0.18, dur: 0.5, freq: 100, type: 'sawtooth', at: 0.05 }); }
  spotted(pos) {
    this.play('shriek', { gain: 1.1, pos });
    this.tone({ gain: 0.3, dur: 1.1, freq: 337, to: 1330, type: 'sawtooth', pos });
    this.tone({ gain: 0.7, dur: 0.9, freq: 70, to: 32 });
  }
  bell() {
    for (let i = 0; i < 40; i++) for (const f of [1180, 1760])
      this.tone({ gain: 0.09, dur: 0.09, freq: f, type: 'square', at: i * 0.075 });
  }
  // Ela te pegou: pancada grave e o grito, que engole a trilha.
  scream() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.strings.gain.cancelScheduledValues(t); this.strings.gain.setTargetAtTime(0, t, 0.05);
    this.play('scream', { gain: 1.25 });
    this.tone({ gain: 0.9, dur: 0.9, freq: 95, to: 26 });
    this.noise({ gain: 0.6, dur: 0.25, freq: 2400, to: 500, q: 0.5 });
  }
  // Alunos ao longe: a mesma frase sussurrada por várias vozes que se atropelam, quase ininteligível. Devolve a frase, ou null.
  children() {
    if (!this.ctx || !this.voices?.length) return null;
    const c = this.ctx, l = c.listener, names = [...new Set(this.voices.map((v) => v.name))].filter((x) => x !== this.lastPhrase);
    const name = (this.lastPhrase = names[Math.floor(Math.random() * names.length)]), takes = this.voices.filter((v) => v.name === name);
    const a = Math.random() * 6.28, n = 3 + Math.floor(Math.random() * 3);
    let at = 0;
    for (let i = 0; i < n; i++) {
      const b = a + (Math.random() - 0.5) * 1.6, s = c.createBufferSource(), f = c.createBiquadFilter(), wet = c.createGain();
      s.buffer = takes[i % takes.length].buffer; s.playbackRate.value = 0.92 + Math.random() * 0.16;
      f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.6; // abafada, vinda de outra sala
      wet.gain.value = 0.85 * 0.8 ** i; // mais eco que voz: é para intuir, não para entender
      s.connect(f); f.connect(wet).connect(this.verb);
      f.connect(this.out(1.1 * 0.8 ** i, { x: (l.positionX?.value ?? 0) + Math.cos(b) * 7, y: 1.2, z: (l.positionZ?.value ?? 0) + Math.sin(b) * 7 }));
      s.start(c.currentTime + at);
      at += s.buffer.duration * (0.35 + Math.random() * 0.6); // uma por cima da outra
    }
    return name;
  }
  thunder() { this.noise({ gain: 0.5, dur: 3.2, freq: 170, to: 45, type: 'lowpass' }); }
  creak() {
    const a = Math.random() * 6.28, l = this.ctx?.listener;
    const pos = { x: (l?.positionX?.value ?? 0) + Math.cos(a) * 7, y: 2, z: (l?.positionZ?.value ?? 0) + Math.sin(a) * 7 };
    this.play(Math.random() < 0.6 ? 'doorOpen' : 'locker', { gain: 0.3, rate: 0.7 + Math.random() * 0.2, pos, muffle: true }); // algo rangeu longe dali
  }
}
