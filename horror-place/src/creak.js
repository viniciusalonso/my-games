// Síntese amostra por amostra: uma fonte (pulsos irregulares + sopro) passando por ressonâncias.
// Serve para dobradiça (agarra e solta) e para voz (cordas vocais e formantes).
// pitch/amp: funções de k (0..1); modes: [frequência, tempo de ressonância em s, ganho]
export function synth(sr, { dur, pitch, amp, modes, jitter = 0.2, skip = 0, breath = 0, drive = 1 }) {
  const n = Math.floor(dur * sr), out = new Float32Array(n);
  const res = modes.map(([f, ring, g]) => {
    const r = Math.exp(-1 / (ring * sr));
    return { a: 2 * r * Math.cos((2 * Math.PI * f) / sr), b: r * r, g: g * Math.sin((2 * Math.PI * f) / sr), y1: 0, y2: 0 };
  });
  let next = 0, peak = 1e-6;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    let x = breath * (Math.random() * 2 - 1);
    if (i >= next) {
      next = i + (sr / Math.max(4, pitch(k))) * (1 + (Math.random() * 2 - 1) * jitter);
      if (Math.random() >= skip) x += 0.6 + Math.random() * 0.4;
    }
    x *= amp(k);
    let y = 0;
    for (const m of res) { const v = x * m.g + m.a * m.y1 - m.b * m.y2; m.y2 = m.y1; m.y1 = v; y += v; }
    out[i] = y;
    peak = Math.max(peak, Math.abs(y));
  }
  const top = Math.tanh(drive), fade = 0.012 * sr;
  for (let i = 0; i < n; i++) out[i] = (Math.tanh((out[i] / peak) * drive) / top) * Math.min(1, i / 60, (n - i) / fade);
  return out;
}

const bump = (k, a, b) => (k <= a || k >= b ? 0 : Math.sin(((k - a) / (b - a)) * Math.PI));
const WOOD = [[290, 0.012, 1], [540, 0.01, 0.9], [980, 0.007, 0.8], [1650, 0.004, 0.55], [2700, 0.003, 0.3]];
const TIN = [[410, 0.03, 0.6], [905, 0.035, 0.8], [1510, 0.03, 0.9], [2380, 0.02, 0.7], [3720, 0.014, 0.4]];
const r = (a, b) => a + Math.random() * (b - a);

export const RECIPES = {
  // rangido longo: geme grave, sobe, engasga e termina num estalo lento
  doorOpen: () => { const top = r(210, 330), w = r(9, 15), p = r(0, 6); return {
    dur: r(1.25, 1.6), jitter: 0.16, skip: 0.06, modes: WOOD, drive: 1.6,
    pitch: (k) => 34 + top * bump(k, -0.1, 0.8) ** 1.6 * (1 + 0.22 * Math.sin(k * w + p)) + (k > 0.8 ? -16 : 0),
    amp: (k) => 0.75 * bump(k, 0, 0.45) + bump(k, 0.28, 0.85) + 0.5 * bump(k, 0.75, 1),
  }; },
  doorClose: () => { const top = r(170, 260); return {
    dur: 0.78, jitter: 0.2, skip: 0.08, modes: WOOD, drive: 1.5,
    pitch: (k) => 60 + top * (1 - k) * (1 + 0.15 * Math.sin(k * 21)), amp: (k) => bump(k, -0.1, 1.05),
  }; },
  // lata fina e ferrugem: guincho agudo, com a chapa vibrando junto
  locker: () => { const f = r(380, 520), p = r(0, 6); return {
    dur: r(0.6, 0.75), jitter: 0.07, skip: 0.04, modes: TIN, drive: 1.8,
    pitch: (k) => f * (0.55 + 0.75 * k + 0.13 * Math.sin(k * 17 + p)), amp: (k) => 0.8 * bump(k, 0, 0.5) + bump(k, 0.35, 1),
  }; },
  // respiração rouca: puxa o ar chiando e solta num gemido seco
  breath: () => ({
    dur: 2.5, jitter: 0.45, skip: 0.25, breath: 0.16, drive: 1.4, modes: [[430, 0.004, 1], [1050, 0.004, 0.8], [2500, 0.003, 0.5]],
    pitch: (k) => (k < 0.45 ? 38 + k * 40 : 62 - k * 34), amp: (k) => 0.6 * bump(k, 0, 0.42) + bump(k, 0.46, 1),
  }),
  // ela cantarola, de boca fechada, a música da caixinha da abertura
  hum: () => { const tune = [0, 3, 7, 12, 11, 7, 8, 7, 3, 2]; let f = 196; return {
    dur: 6.2, jitter: 0.025, breath: 0.012, modes: [[260, 0.006, 1], [640, 0.004, 0.25], [2300, 0.003, 0.1]],
    pitch: (k) => { // desliza entre as notas e desafina no fim
      const t = 196 * 2 ** ((tune[Math.min(9, Math.floor(k * 10))] - k * 0.9) / 12);
      f += (t - f) * 0.09; return f * (1 + 0.014 * Math.sin(k * 210));
    },
    amp: (k) => Math.min(1, k * 12, (1 - k) * 6) * (0.6 + 0.4 * Math.abs(Math.sin(k * Math.PI * 10)) ** 0.5),
  }; },
  shriek: () => ({ // quando ela te vê
    dur: 1.35, jitter: 0.12, skip: 0.05, breath: 0.1, drive: 2.6, modes: [[880, 0.005, 1], [1500, 0.005, 0.9], [2900, 0.004, 0.8], [3900, 0.003, 0.4]],
    pitch: (k) => (k < 0.16 ? 150 + k * 2200 : 760 - 330 * k + 60 * Math.sin(k * 70)), amp: (k) => Math.min(1, k * 9) * (1 - k) ** 0.6,
  }),
};

// O grito de quando ela te pega: três gargantas ao mesmo tempo (a dela, uma quase igual e uma oitava abaixo),
// que sobem de uma vez, tremem, quebram e morrem num estertor.
export function scream(sr) {
  const dur = 2.7, n = Math.floor(dur * sr), out = new Float32Array(n);
  const pitch = (t) => (t < 0.09 ? 420 + (t / 0.09) * 830 : t < 1.25 ? 1250 - 130 * (t - 0.09) : t < 1.4 ? 820 : t < 1.9 ? 1120 - 260 * (t - 1.4) : 990 * Math.exp(-(t - 1.9) * 1.7));
  for (const [ratio, gain, growl, formants] of [
    [1, 1, 0.45, [[1050, 260, 1], [1750, 300, 0.9], [3000, 420, 0.85], [4300, 600, 0.5]]],
    [1.057, 0.7, 0.7, [[1150, 260, 1], [1900, 320, 0.9], [3250, 450, 0.7]]],
    [0.27, 0.75, 0.9, [[520, 180, 1], [980, 220, 0.8], [2300, 400, 0.5]]],
  ]) {
    const res = formants.map(([f, bw, g]) => { const r = Math.exp((-Math.PI * bw) / sr), w = (2 * Math.PI * f) / sr; return { a: 2 * r * Math.cos(w), b: r * r, g: g * (1 - r), y1: 0, y2: 0 }; });
    let ph = Math.random(), wob = 0, goal = 0, peak = 1e-6;
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      if (i % 220 === 0) goal = Math.random() * 2 - 1; // garganta instável
      wob += (goal - wob) * 0.012;
      ph += (pitch(t) * ratio * (1 + 0.035 * Math.sin(t * 41) + 0.06 * wob)) / sr;
      const saw = 2 * (ph % 1) - 1, rough = 1 - growl * (0.5 + 0.5 * Math.sin(ph * Math.PI)) * (0.6 + 0.4 * Math.sin(t * 440));
      const x = saw * rough + (Math.random() * 2 - 1) * (t > 1.9 ? 0.9 : 0.35);
      let y = 0;
      for (const m of res) { const o = x * m.g + m.a * m.y1 - m.b * m.y2; m.y2 = m.y1; m.y1 = o; y += o; }
      v[i] = y; peak = Math.max(peak, Math.abs(y));
    }
    for (let i = 0; i < n; i++) out[i] += (v[i] / peak) * gain;
  }
  for (let i = 0; i < n; i++) { const t = i / sr; out[i] = Math.tanh(out[i] * 2.2) * Math.min(1, t / 0.012) * Math.min(1, ((dur - t) / 0.8) ** 1.3); }
  return out;
}
