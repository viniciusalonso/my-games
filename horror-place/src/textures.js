import * as THREE from 'three';
import { T } from './i18n.js';
import { HANDS } from './fonts.js';

// Todas as texturas são pintadas em canvas. As medidas dos desenhos são em "unidades" de S pixels.
const S = 4;
const cache = new Map();
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function make(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w * S; c.height = h * S;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(S, S);
  paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Mapa de relevo tirado do brilho da pintura: rejunte e frestas escuros viram sulcos.
function relief(canvas, strength) {
  const { width: w, height: h } = canvas;
  const src = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < lum.length; i++) lum[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (dx, dy) => lum[((y + dy + h) % h) * w + ((x + dx + w) % w)];
    const nx = (at(-1, 0) - at(1, 0)) * strength, ny = (at(0, 1) - at(0, -1)) * strength;
    const l = Math.hypot(nx, ny, 1), k = ((h - 1 - y) * w + x) * 4; // DataTexture começa por baixo
    out[k] = (nx / l * 0.5 + 0.5) * 255; out[k + 1] = (ny / l * 0.5 + 0.5) * 255; out[k + 2] = (0.5 / l + 0.5) * 255; out[k + 3] = 255;
  }
  const t = new THREE.DataTexture(out, w, h);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

const fill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
function noise(g, w, h, n, a = 0.18) {
  // manchas grandes e suaves
  for (let i = 0; i < n / 12; i++) {
    const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * w * 0.16, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(12,9,4,${rnd() * a * 0.7})`); gr.addColorStop(1, 'rgba(12,9,4,0)');
    fill(g, gr, x - r, y - r, r * 2, r * 2);
  }
  // grão fino
  for (let i = 0; i < n * 9; i++)
    fill(g, rnd() < 0.65 ? `rgba(0,0,0,${rnd() * a})` : `rgba(255,255,230,${rnd() * a * 0.4})`,
      rnd() * w, rnd() * h, 0.25 + rnd() * 0.4, 0.25 + rnd() * 0.4);
}
function stains(g, w, h, n, rgb = '40,25,10') {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, len = 8 + rnd() * h * 0.5, y = rnd() * h * 0.5;
    for (let j = 0; j < 5; j++) { // escorrido: vários fios que somem para baixo
      const l = len * (0.4 + rnd() * 0.6), gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.12, `rgba(${rgb},.17)`); gr.addColorStop(1, `rgba(${rgb},0)`);
      fill(g, gr, x + rnd() * 2.5, y, 0.4 + rnd() * 1.6, l);
    }
  }
}
const wood = (base, dark, planks) => (g, w, h) => {
  fill(g, base, 0, 0, w, h);
  for (let i = 0; i < planks; i++) fill(g, `rgba(0,0,0,${rnd() * 0.22})`, 0, (i * h) / planks, w, h / planks);
  for (let i = 0; i < h * 7; i++) fill(g, `rgba(0,0,0,${rnd() * 0.16})`, rnd() * w - w * 0.3, rnd() * h, w * (0.2 + rnd() * 0.6), 0.25); // veios
  for (let i = 0; i < planks; i++) fill(g, dark, 0, Math.floor((i * h) / planks), w, 0.6);
  noise(g, w, h, 160);
};
function text(g, s, x, y, size, color) {
  g.font = `bold ${size}px "Courier New", monospace`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  g.fillText(s, x, y);
}
// Escrita à mão: encolhe para caber em maxW e entorta um pouco a linha. thick engrossa o traço (pincel, spray).
function hand(g, s, x, y, size, color, { font = 'escola', maxW = 1e3, thick = 0, tilt = 0.03, align = 'center' } = {}) {
  const face = (px) => `${px}px "${HANDS[font]}", cursive`;
  g.font = face(size);
  const w = g.measureText(s).width;
  if (w > maxW) g.font = face((size * maxW) / w);
  g.save(); g.translate(x, y); g.rotate((rnd() - 0.5) * tilt);
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
  g.fillText(s, 0, 0);
  if (thick) { g.strokeStyle = color; g.lineWidth = thick; g.lineJoin = 'round'; g.strokeText(s, 0, 0); }
  g.restore();
}
// Letra de criança: cada letra sai com espessura, altura e tamanho próprios e foge da pauta.
// A frase é desenhada inteira em poucas espessuras; depois, fatias finas são recortadas da espessura certa e deslocadas,
// para a cursiva continuar ligada enquanto varia. (Redesenhar o texto a cada fatia custa segundos.) y é a linha da pauta.
const PENS = Array.from({ length: 7 }, () => document.createElement('canvas'));
function childHand(g, s, x, y, size, color, maxW, wild = 1) { // wild: 0 comportada, 1 giz no quadro
  const c = document.createElement('canvas'), k = c.getContext('2d'), face = (px) => `${px}px "${HANDS.escola}", cursive`;
  k.font = face(size * S);
  let px = size * S, w = k.measureText(s).width;
  if (w > maxW * S) { px *= (maxW * S) / w; w = maxW * S; }
  const pad = Math.ceil(px * 0.4), base = Math.ceil(px * 1.7);
  c.width = Math.ceil(w) + pad * 2; c.height = Math.ceil(px * 2.8);
  k.font = face(px);
  const mid = [], n = s.length;
  for (let i = 0; i < n; i++) mid.push(pad + (k.measureText(s.slice(0, i)).width + k.measureText(s.slice(0, i + 1)).width) / 2);
  let heavy = rnd() < 0.5;
  const drift = (rnd() - 0.5) * 0.22; // a linha sobe ou desce até o fim
  const L = mid.map((m) => {
    if (rnd() < 0.75) heavy = !heavy; // fina, grossa, fina...
    return { dy: ((rnd() - 0.5) * 0.3 + drift * ((m - pad) / w - 0.3)) * px * wild, line: (heavy ? 0.06 + rnd() * 0.045 : 0.004 + rnd() * 0.014) * px * wild, sy: 1 + (rnd() * 0.36 - 0.16) * wild };
  });
  const thin = Math.min(...L.map((l) => l.line)), step = (Math.max(...L.map((l) => l.line)) - thin) / (PENS.length - 1) || 1;
  PENS.forEach((p, i) => {
    p.width = c.width; p.height = c.height; // também limpa
    const q = p.getContext('2d'); q.font = face(px); q.fillStyle = q.strokeStyle = color; q.lineJoin = q.lineCap = 'round'; q.lineWidth = thin + step * i;
    q.fillText(s, pad, base); q.strokeText(s, pad, base);
  });
  for (let sx = 0, i = 0; sx < c.width; sx += 2) {
    while (i < n - 2 && sx > mid[i + 1]) i++;
    const A = L[i], B = L[Math.min(i + 1, n - 1)], t0 = Math.max(0, Math.min(1, (sx - mid[i]) / ((mid[i + 1] ?? mid[i] + 1) - mid[i]))), t = t0 * t0 * (3 - 2 * t0), mix = (q) => A[q] + (B[q] - A[q]) * t;
    const sy = mix('sy');
    k.drawImage(PENS[Math.round((mix('line') - thin) / step)], sx, 0, 2, c.height, sx, base * (1 - sy) + mix('dy'), 2, c.height * sy);
  }
  g.drawImage(c, x - c.width / S / 2, y - base / S, c.width / S, c.height / S);
}
const tiles = (a, b, n, grout) => (g, w, h) => {
  const s = w / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    fill(g, (x + y) % 2 ? a : b, x * s, y * s, s, s);
    fill(g, `rgba(0,0,0,${rnd() * 0.14})`, x * s, y * s, s, s);
    fill(g, grout, x * s, y * s, s, 0.5); fill(g, grout, x * s, y * s, 0.5, s);
  }
  noise(g, w, h, 260, 0.3);
};
const painted = (top, bottom, stripe) => (g, w, h) => {
  fill(g, top, 0, 0, w, h);
  fill(g, bottom, 0, h * 0.55, w, h * 0.45);
  fill(g, stripe, 0, h * 0.55, w, 2);
  fill(g, '#1c1712', 0, h - 5, w, 5);
  noise(g, w, h, 320, 0.22); stains(g, w, h, 5);
};

const flat = (color, a = 0.28) => (g, w, h) => { fill(g, color, 0, 0, w, h); noise(g, w, h, 40, a); };

const defs = {
  wall: [64, 96, painted('#a8a088', '#47604f', '#26332b')],
  wallClass: [64, 96, painted('#b0a58a', '#5c5a70', '#2f2d3c')],
  wallGym: [64, 96, painted('#97938a', '#7a4632', '#3d2016')],
  wallLab: [64, 96, painted('#a3a994', '#3f5d66', '#22353b')],
  wallRef: [64, 96, (g, w, h) => { // pintura em cima, azulejo creme e faixa vermelha embaixo
    fill(g, '#a89a74', 0, 0, w, h); const y0 = Math.round(h * 0.5); fill(g, '#5a523e', 0, y0, w, h - y0);
    for (let y = y0; y < h; y += 8) for (let x = 0; x < w; x += 8) { const v = Math.floor(rnd() * 26); fill(g, y < y0 + 8 ? `rgb(${104 + v},38,30)` : `rgb(${160 + v},${150 + v},${118 + v})`, x + 0.4, y + 0.4, 7.2, 7.2); }
    noise(g, w, h, 300, 0.24); stains(g, w, h, 8, '60,36,10');
  }],
  wallTile: [64, 96, (g, w, h) => {
    fill(g, '#4c524d', 0, 0, w, h);
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      const v = Math.floor(150 + rnd() * 30); fill(g, `rgb(${v - 12},${v},${v - 4})`, x, y, 7, 7);
    }
    noise(g, w, h, 300, 0.35); stains(g, w, h, 9, '60,40,10');
  }],
  floor: [64, 64, tiles('#6f6a5c', '#4c4a42', 4, '#25241f')],
  floorClass: [64, 64, wood('#6b4c33', '#22160d', 8)],
  floorRef: [64, 64, tiles('#9c9276', '#5f2f28', 4, '#2a241c')],
  floorTile: [64, 64, tiles('#8b9490', '#7c8582', 8, '#3a3f3c')],
  floorGym: [64, 64, wood('#8a6238', '#3b2814', 8)],
  ceil: [64, 64, (g, w, h) => {
    fill(g, '#7d7a70', 0, 0, w, h);
    for (let i = 0; i < 2; i++) { fill(g, '#35332e', i * 32, 0, 2, h); fill(g, '#35332e', 0, i * 32, w, 2); }
    noise(g, w, h, 400, 0.4);
  }],
  door: [48, 64, (g, w, h) => {
    wood('#5a3d2a', '#4a3020', 1)(g, w, h);
    fill(g, '#2a1a10', 0, 0, w, 2); fill(g, '#2a1a10', 0, 0, 2, h); fill(g, '#2a1a10', w - 2, 0, 2, h);
    fill(g, '#0c1114', 16, 9, 16, 15); fill(g, '#28343a', 18, 11, 5, 5);
    fill(g, '#36302a', 6, 48, 36, 12);
    fill(g, '#b09a50', 40, 34, 4, 4);
    stains(g, w, h, 4);
  }],
  exit: [64, 64, (g, w, h) => {
    fill(g, '#3a4145', 0, 0, w, h);
    fill(g, '#14181a', 31, 0, 2, h);
    for (const x of [4, 36]) {
      fill(g, '#1a2024', x, 6, 24, 26);
      for (let i = 0; i < 4; i++) fill(g, '#575f63', x + 3 + i * 6, 6, 1, 26);
    }
    fill(g, '#8a2a20', 6, 38, 52, 4);
    noise(g, w, h, 260, 0.35); stains(g, w, h, 8, '70,30,10');
  }],
  locker: [64, 64, (g, w, h) => {
    for (const x of [0, 32]) {
      fill(g, '#4a5d63', x, 0, 32, h); fill(g, '#1b2427', x, 0, 1, h); fill(g, '#1b2427', x + 31, 0, 1, h);
      for (let i = 0; i < 5; i++) fill(g, '#10171a', x + 8, 8 + i * 4, 16, 2);
      fill(g, '#a9a48f', x + 25, 34, 3, 6);
    }
    fill(g, '#1b2427', 0, 0, w, 2); noise(g, w, h, 240, 0.35); stains(g, w, h, 7, '80,40,10');
  }],
  metal: [32, 32, (g, w, h) => { fill(g, '#5b6062', 0, 0, w, h); noise(g, w, h, 60, 0.16); stains(g, w, h, 2, '70,40,15'); }],
  steel: [32, 32, (g, w, h) => { // inox escovado
    fill(g, '#8d9494', 0, 0, w, h);
    for (let i = 0; i < 260; i++) fill(g, `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.05})`, 0, rnd() * h, w, 0.25);
    noise(g, w, h, 30, 0.12); stains(g, w, h, 3, '70,45,20');
  }],
  black: [16, 16, flat('#17181a', 0.2)], red: [16, 16, flat('#7a2a22')], blue: [16, 16, flat('#2f4f78')], cream: [16, 16, flat('#b9ad8c')],
  green: [16, 16, flat('#3d5a3c')], orange: [16, 16, flat('#a8622a')], gold: [16, 16, flat('#9a7a2e', 0.2)], bone: [16, 16, flat('#b5ab8c', 0.25)],
  food: [16, 16, (g, w, h) => { fill(g, '#4a3a1c', 0, 0, w, h); for (let i = 0; i < 40; i++) fill(g, ['#5c4a20', '#38391c', '#6a3a22', '#2a2414'][i % 4], rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); noise(g, w, h, 60, 0.3); }],
  laminate: [32, 64, (g, w, h) => { fill(g, '#b3a47c', 0, 0, w, h); noise(g, w, h, 150, 0.22); for (let i = 0; i < 26; i++) fill(g, 'rgba(50,30,10,.3)', rnd() * w, rnd() * h, 0.3, 1 + rnd() * 6); }],
  paper: [16, 22, (g, w, h) => { fill(g, '#c4bd9f', 0, 0, w, h); for (let y = 3; y < h - 2; y += 2) fill(g, 'rgba(40,40,70,.45)', 2, y, 5 + rnd() * 7, 0.4); noise(g, w, h, 20, 0.2); }],
  glass: [8, 8, flat('#a9c2c4', 0.1)],
  plant: [16, 16, flat('#4a4322', 0.4)],
  rug: [64, 48, (g, w, h) => { fill(g, '#4a1c1c', 0, 0, w, h); fill(g, '#8a7238', 3, 3, w - 6, h - 6); fill(g, '#54201f', 5, 5, w - 10, h - 10); for (let y = 10; y < h - 6; y += 7) for (let x = 10; x < w - 6; x += 7) fill(g, '#7a5a30', x, y, 2, 2); noise(g, w, h, 300, 0.35); }],
  cork: [96, 48, (g, w, h) => {
    fill(g, '#4a3322', 0, 0, w, h); fill(g, '#8a6a42', 2, 2, w - 4, h - 4); noise(g, w, h, 200, 0.3);
    for (let i = 0; i < 13; i++) { const x = 5 + rnd() * (w - 24), y = 5 + rnd() * (h - 24); g.save(); g.translate(x, y); g.rotate((rnd() - 0.5) * 0.25); fill(g, ['#c4bd9f', '#b3a878', '#9fb0a8', '#b89a8a'][i % 4], 0, 0, 11 + rnd() * 5, 13); for (let k = 3; k < 11; k += 2) fill(g, 'rgba(30,25,40,.5)', 2, k, 4 + rnd() * 6, 0.5); fill(g, '#8a2a20', 5, 0.5, 1.4, 1.4); g.restore(); }
  }],
  drawings: [96, 40, (g, w, h) => { // varal de desenhos: em todos há a mesma figura alta
    fill(g, '#5c5a50', 0, 0, w, h); fill(g, '#1c1712', 0, 3, w, 0.5);
    for (let i = 0; i < 6; i++) { const x = 3 + i * 15.5; fill(g, '#c9c2a6', x, 4 + rnd() * 2, 13, 26); fill(g, '#6a8a52', x, 27, 13, 2);
      g.strokeStyle = '#2a4a7a'; g.lineWidth = 0.7; g.strokeRect(x + 1.5, 19, 5, 7); g.strokeStyle = '#0c0a0a'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 9.5, 12); g.lineTo(x + 9.5, 23); g.lineTo(x + 8, 28); g.moveTo(x + 9.5, 23); g.lineTo(x + 11, 28); g.moveTo(x + 7.5, 22); g.lineTo(x + 9.5, 14); g.lineTo(x + 11.8, 22); g.stroke(); g.fillStyle = '#0c0a0a'; g.beginPath(); g.arc(x + 9.5, 10, 2.1, 0, 7); g.fill(); }
    noise(g, w, h, 120, 0.25);
  }],
  periodic: [96, 56, (g, w, h) => {
    fill(g, '#b9b294', 0, 0, w, h); text(g, T('TABELA PERIÓDICA', "PERIODIC TABLE"), w / 2, 5, 6, '#2b1c14');
    for (let r = 0; r < 7; r++) for (let c = 0; c < 18; c++) { if ((r === 0 && c > 0 && c < 17) || ((r === 1 || r === 2) && c > 1 && c < 12)) continue; fill(g, c < 2 ? '#8a4a3a' : c < 12 ? '#8a7a42' : c < 17 ? '#4a6a5a' : '#4a5a7a', 3 + c * 5, 11 + r * 6, 4.4, 5.3); fill(g, 'rgba(20,15,10,.7)', 4 + c * 5, 13 + r * 6, 2, 1.6); }
    noise(g, w, h, 160, 0.25); stains(g, w, h, 4);
  }],
  mirror: [96, 40, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2a3538'); gr.addColorStop(0.5, '#4a585a'); gr.addColorStop(1, '#1c2426'); fill(g, gr, 0, 0, w, h);
    hand(g, T('Ela está atrás', "She is behind you"), w / 2, 18, 13, 'rgba(110,20,16,.9)', { font: 'pressa', maxW: 82, thick: 0.5 }); for (let i = 0; i < 9; i++) fill(g, 'rgba(110,20,16,.6)', 12 + rnd() * 72, 21, 0.5, 3 + rnd() * 12);
    g.strokeStyle = 'rgba(210,225,225,.5)'; g.lineWidth = 0.3; for (let i = 0; i < 11; i++) { const a = rnd() * 7; g.beginPath(); g.moveTo(74, 14); g.lineTo(74 + Math.cos(a) * 12, 14 + Math.sin(a) * 9); g.lineTo(74 + Math.cos(a + 0.2) * 24, 14 + Math.sin(a + 0.2) * 20); g.stroke(); }
    noise(g, w, h, 60, 0.2);
  }],
  clock: [32, 32, (g, w) => { fill(g, '#2a2622', 0, 0, w, w); g.fillStyle = '#c4bfa8'; g.beginPath(); g.arc(16, 16, 13.5, 0, 7); g.fill(); for (let i = 0; i < 12; i++) fill(g, '#1a1612', 15.6 + Math.sin(i * Math.PI / 6) * 11, 15.6 - Math.cos(i * Math.PI / 6) * 11, 1, 1); g.strokeStyle = '#1a1612'; g.lineCap = 'round'; const hand = (a, l, t) => { g.lineWidth = t; g.beginPath(); g.moveTo(16, 16); g.lineTo(16 + Math.sin(a) * l, 16 - Math.cos(a) * l); g.stroke(); }; hand(1.63, 6, 1.6); hand(0.73, 9.5, 1); noise(g, w, w, 30, 0.2); }],
  photos: [96, 48, (g, w, h) => { // fotos das turmas, com um rosto riscado em cada
    fill(g, '#3a2a1c', 0, 0, w, h); for (let p = 0; p < 3; p++) { const x = 3 + p * 31; fill(g, '#8f8a74', x, 4, 28, 40); fill(g, '#5a5648', x + 2, 6, 24, 29); const bad = Math.floor(rnd() * 12); for (let i = 0; i < 12; i++) { const a = x + 5 + (i % 4) * 6, b = 12 + Math.floor(i / 4) * 8; fill(g, '#23242c', a - 2, b + 2, 4, 5); g.fillStyle = '#b09a80'; g.beginPath(); g.arc(a, b, 1.7, 0, 7); g.fill(); if (i === bad) { g.strokeStyle = '#0a0808'; g.lineWidth = 0.6; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(a - 2.5 + rnd() * 2, b - 2.5 + rnd() * 5); g.lineTo(a + 1 + rnd() * 2, b - 2.5 + rnd() * 5); g.stroke(); } } } fill(g, '#2b1c14', x + 7, 38, 14, 1); }
    noise(g, w, h, 140, 0.25);
  }],
  // ---------- abandono (fundo transparente) ----------
  mofo: [96, 64, (g, w, h) => { // colônias espalhadas; somem antes da borda, para não aparecer o recorte
    const nests = Array.from({ length: 9 }, () => [16 + rnd() * 64, 14 + rnd() * 36, 3 + rnd() * 9]);
    for (let i = 0; i < 420; i++) {
      const [nx, ny, nr] = nests[i % 9], a = rnd() * 6.3, d = rnd() * nr * 1.5, x = Math.max(8, Math.min(w - 8, nx + Math.cos(a) * d * 1.4)), y = Math.max(8, Math.min(h - 8, ny + Math.sin(a) * d)), r = 0.4 + rnd() ** 3 * 7, gr = g.createRadialGradient(x, y, 0, x, y, r);
      const c = ['16,22,12', '26,30,16', '34,24,12'][i % 3]; gr.addColorStop(0, `rgba(${c},.3)`); gr.addColorStop(1, `rgba(${c},0)`); fill(g, gr, x - r, y - r, r * 2, r * 2);
    }
  }],
  racha: [48, 68, (g, w, h) => {
    const crack = (x, y, a, n, t) => { g.strokeStyle = 'rgba(8,6,4,.85)'; g.lineWidth = t; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * 3.4; y += Math.sin(a) * 3.4; g.lineTo(x, y); if (n > 4 && rnd() < 0.3) { g.stroke(); crack(x, y, a + (rnd() < 0.5 ? 0.9 : -0.9), Math.floor(n * 0.45), t * 0.6); g.strokeStyle = 'rgba(8,6,4,.85)'; g.lineWidth = t; g.beginPath(); g.moveTo(x, y); } } g.stroke(); };
    // reboco caído, com tijolo aparente
    g.fillStyle = '#4a2a1e'; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = 6 + rnd() * 6; g.lineTo(24 + Math.cos(a) * r * 1.3, 14 + Math.sin(a) * r); } g.closePath(); g.fill();
    g.save(); g.clip(); for (let y = 0, k = 0; y < 30; y += 4, k++) { fill(g, '#1c140e', 0, y, w, 0.7); for (let x = (k % 2) * 4; x < w; x += 8) fill(g, '#1c140e', x, y, 0.7, 4); } g.restore(); g.strokeStyle = '#8a8268'; g.lineWidth = 0.6; g.stroke();
    crack(26, 20, 1.6, 13, 0.7); crack(16, 14, 2.4, 6, 0.5); crack(34, 12, 0.5, 5, 0.5);
  }],
  teia: [48, 48, (g, w, h) => { // presa em cima e dos dois lados
    g.strokeStyle = 'rgba(190,190,180,.42)'; const rays = Array.from({ length: 9 }, (_, i) => { const a = 0.08 + i * 0.373; return [Math.cos(a), Math.sin(a), 24 + rnd() * 20]; });
    g.lineWidth = 0.22; for (const [c, s, l] of rays) { g.beginPath(); g.moveTo(24, 0); g.lineTo(24 + c * l, s * l); g.stroke(); }
    for (let r = 4; r < 34; r += 2.2 + rnd() * 2) { g.beginPath(); rays.forEach(([c, s, l], i) => { const q = Math.min(r, l), x = 24 + c * q, y = s * q; if (!i) g.moveTo(x, y); else { const [pc, ps, pl] = rays[i - 1], p = Math.min(r, pl); g.quadraticCurveTo(24 + (c * q + pc * p) * 0.44, (s * q + ps * p) * 0.44, x, y); } }); g.stroke(); }
  }],
  hera: [64, 86, (g, w, h) => {
    for (let i = 0; i < 15; i++) { let x = 4 + rnd() * 56, y = 0, a = 1.57; const end = h * (0.3 + rnd() * 0.68); g.strokeStyle = '#2a2414'; g.lineWidth = 0.5;
      while (y < end) { const px = x, py = y; a = 1.57 + (rnd() - 0.5) * 1.1; x = Math.max(4, Math.min(60, x + Math.cos(a) * 2)); y += 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
        if (rnd() < 0.8) { const s = 1.2 + rnd() * 1.6, lx = x + (rnd() - 0.5) * 5; g.fillStyle = ['#2c3a1c', '#3a4a22', '#223018', '#4a4020'][Math.floor(rnd() * 4)]; g.beginPath(); g.moveTo(lx, y + s * 1.4); g.lineTo(lx - s, y); g.lineTo(lx - s * 0.4, y - s * 0.7); g.lineTo(lx + s * 0.4, y - s * 0.7); g.lineTo(lx + s, y); g.fill(); } } }
  }],
  mato: [32, 32, (g, w, h) => { for (let i = 0; i < 34; i++) { const x = 9 + rnd() * 14, t = 8 + rnd() * 22, b = (rnd() - 0.5) * 18; g.fillStyle = ['#3c4220', '#544c26', '#2c3418', '#6a5c32'][i % 4]; g.beginPath(); g.moveTo(x - 0.6, h); g.quadraticCurveTo(x, h - t * 0.6, x + b, h - t); g.quadraticCurveTo(x + 1, h - t * 0.5, x + 0.8, h); g.fill(); } }],
  folhas: [48, 48, (g, w, h) => { for (let i = 0; i < 26; i++) { g.save(); g.translate(5 + rnd() * 38, 5 + rnd() * 38); g.rotate(rnd() * 6.3); g.fillStyle = ['#4a3218', '#5e4420', '#36260f', '#6a4a24'][i % 4]; g.beginPath(); g.ellipse(0, 0, 1.9, 0.9, 0, 0, 7); g.fill(); g.strokeStyle = '#1c1208'; g.lineWidth = 0.2; g.beginPath(); g.moveTo(-2.4, 0); g.lineTo(1.8, 0); g.stroke(); g.restore(); } }],
  agua: [48, 40, (g, w, h) => { g.fillStyle = 'rgba(10,14,16,.62)'; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, r = 0.78 + 0.13 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7); g.lineTo(24 + Math.cos(a) * 23 * r, 20 + Math.sin(a) * 19 * r); } g.fill(); }],
  buraco: [48, 48, (g, w, h) => {
    fill(g, '#050403', 0, 0, w, h); for (const x of [10, 26, 40]) fill(g, '#1e150c', x, 0, 3.5, h); fill(g, '#12100c', 0, 20, w, 2);
    g.fillStyle = '#4a463a'; for (const [ex, ey] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.beginPath(); g.moveTo(ex * w, ey * h); g.lineTo(ex ? w - 20 - rnd() * 8 : 20 + rnd() * 8, ey * h); g.lineTo(ex ? w - 5 : 5, ey ? h - 5 : 5); g.lineTo(ex * w, ey ? h - 14 - rnd() * 8 : 14 + rnd() * 8); g.fill(); }
  }],
  fita: [32, 6, (g, w, h) => { fill(g, '#a88a1c', 0, 0, w, h); for (let x = -4; x < w; x += 8) { g.fillStyle = '#14120e'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 4, h); g.lineTo(x + 8, 0); g.lineTo(x + 4, 0); g.fill(); } }],
  terra: [64, 64, (g, w, h) => { fill(g, '#2c2a1c', 0, 0, w, h); noise(g, w, h, 500, 0.4); for (let i = 0; i < 260; i++) fill(g, ['#3c4024', '#4a4228', '#24281a'][i % 3], rnd() * w, rnd() * h, 0.4, 1 + rnd() * 2); }],
  avental: [32, 48, (g, w, h) => { fill(g, '#aaa58f', 0, 0, w, h); noise(g, w, h, 160, 0.35); stains(g, w, h, 12, '70,38,12'); stains(g, w, h, 5, '80,14,10'); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(74,44,14,${0.15 + rnd() * 0.3})`; g.beginPath(); g.ellipse(rnd() * w, 8 + rnd() * h * 0.6, 1 + rnd() * 4, 1 + rnd() * 3, 0, 0, 7); g.fill(); } }],
  jornal: [120, 156, (g, w, h) => {
    const ink = '#1c1814', body = (x, y, cw, n) => { for (let i = 0; i < n; i++) fill(g, 'rgba(28,24,20,.6)', x, y + i * 2.6, i % 7 === 6 ? cw * 0.55 : cw - rnd() * 1.5, 0.9); };
    fill(g, '#b9ad86', 0, 0, w, h); text(g, T('DIÁRIO DA CIDADE', "THE CITY JOURNAL"), w / 2, 11, 11, ink); fill(g, ink, 6, 18, w - 12, 0.7); text(g, T('SEXTA-FEIRA, 14 DE AGOSTO DE 1987', "FRIDAY, AUGUST 14, 1987"), w / 2, 21.6, 4.2, ink); fill(g, ink, 6, 25, w - 12, 0.4);
    text(g, T('MERENDA', "SCHOOL"), w / 2, 34, 17, ink); text(g, T('ENVENENADA', "POISONED"), w / 2, 49, 17, ink); text(g, T('31 ALUNOS NO HOSPITAL', "31 STUDENTS IN HOSPITAL"), w / 2, 60, 7.4, ink); 
    // foto: a cozinheira ao lado do panelão, com o rosto riscado
    fill(g, '#6e6750', 8, 68, 54, 44); fill(g, '#8d8568', 8, 68, 54, 20); g.fillStyle = '#26231c'; g.fillRect(36, 88, 20, 17); g.beginPath(); g.ellipse(46, 88, 10, 2.6, 0, 0, 7); g.fill();
    g.fillStyle = '#c0b691'; g.beginPath(); g.moveTo(16, 112); g.lineTo(18, 90); g.lineTo(31, 90); g.lineTo(34, 112); g.fill(); g.beginPath(); g.arc(24.5, 82, 5, 0, 7); g.fill(); g.fillStyle = '#ded6b4'; g.beginPath(); g.ellipse(24.5, 77.6, 6, 3.4, 0, 0, 7); g.fill();
    g.strokeStyle = '#7a1c14'; g.lineWidth = 1; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(18 + rnd() * 5, 78 + rnd() * 9); g.lineTo(27 + rnd() * 5, 78 + rnd() * 9); g.stroke(); }
    text(g, T('Dalva, a merendeira', "Dalva, the lunch lady"), 35, 115.5, 3.8, ink); body(8, 121, 25, 11); body(37, 121, 25, 11);
    text(g, T('ALUNOS', "STUDENTS"), 89, 71, 8, ink); text(g, T('ACUSAM', "ACCUSE"), 89, 80, 8, ink); text(g, T('MERENDEIRA', "LUNCH LADY"), 89, 89, 8, ink); body(66, 97, 22, 20); body(92, 97, 22, 20);
    noise(g, w, h, 300, 0.22); stains(g, w, h, 3, '70,45,15'); fill(g, 'rgba(60,45,20,.25)', 0, h / 2, w, 0.6); fill(g, 'rgba(60,45,20,.25)', w / 2, 0, 0.6, h);
  }],
  stain: [48, 48, (g, w, h) => { for (let i = 0; i < 26; i++) { const x = w / 2 + (rnd() - 0.5) * 22, y = h / 2 + (rnd() - 0.5) * 22, r = 3 + rnd() * 9, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(26,12,6,.4)'); gr.addColorStop(0.75, 'rgba(26,12,6,.25)'); gr.addColorStop(1, 'rgba(26,12,6,0)'); fill(g, gr, x - r, y - r, r * 2, r * 2); } }],
  wood: [32, 32, wood('#7d5b3a', '#4a3320', 2)],
  darkwood: [32, 32, wood('#4a3022', '#1d120b', 3)],
  porcelain: [32, 32, (g, w, h) => { fill(g, '#a9aea6', 0, 0, w, h); noise(g, w, h, 140, 0.35); stains(g, w, h, 4, '60,40,10'); }],
  crate: [32, 32, (g, w, h) => {
    wood('#76583a', '#2b1d10', 4)(g, w, h);
    fill(g, '#4a331f', 0, 0, w, 3); fill(g, '#4a331f', 0, h - 3, w, 3); fill(g, '#4a331f', 0, 0, 3, h); fill(g, '#4a331f', w - 3, 0, 3, h);
  }],
  mat: [32, 32, (g, w, h) => { fill(g, '#2f4a6b', 0, 0, w, h); fill(g, '#1a2b40', 0, 15, w, 2); noise(g, w, h, 120, 0.35); }],
  books: [64, 64, (g, w, h) => {
    fill(g, '#1a100a', 0, 0, w, h);
    const cs = ['#6b2a22', '#2c4a3a', '#3a3f63', '#7a6233', '#4d3a2c', '#5a5a52'];
    for (let s = 0; s < 4; s++) {
      fill(g, '#4a3022', 0, s * 16 + 14, w, 2);
      for (let x = 0; x < w;) {
        const bw = 2 + Math.floor(rnd() * 3), bh = 8 + Math.floor(rnd() * 5);
        if (rnd() < 0.86) fill(g, cs[Math.floor(rnd() * cs.length)], x, s * 16 + 14 - bh, bw - 0.5, bh);
        x += bw;
      }
    }
    noise(g, w, h, 200, 0.35);
  }],
  // luar com a sombra da grade, projetado no chão
  moon: [32, 48, (g, w, h) => {
    fill(g, '#000', 0, 0, w, h);
    g.filter = 'blur(3px)';
    for (let x = 3; x < w - 4; x += 6.6) for (const y of [4, 25]) fill(g, '#8fb0d8', x, y, 5.4, 19);
    g.filter = 'none';
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    fill(g, gr, 0, 0, w, h);
  }],
  window: [32, 48, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#22344a'); gr.addColorStop(1, '#0c141e');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 110; i++) fill(g, `rgba(150,180,210,${0.1 + rnd() * 0.3})`, rnd() * w, rnd() * h, 0.25, 1 + rnd() * 5);
    for (let x = 0; x < w; x += 8) fill(g, '#050608', x, 0, 1, h);
    fill(g, '#0b0c0e', 0, 0, w, 2); fill(g, '#0b0c0e', 0, h / 2, w, 2); fill(g, '#0b0c0e', 0, h - 2, w, 2); fill(g, '#0b0c0e', w - 2, 0, 2, h);
  }],
  lamp: [16, 16, (g, w, h) => { fill(g, '#dfe8d8', 0, 0, w, h); fill(g, '#8f988a', 0, 7, w, 2); }],
  panel: [48, 64, (g, w, h) => {
    fill(g, '#4b514f', 0, 0, w, h); fill(g, '#22282a', 4, 4, w - 8, h - 8);
    for (let i = 0; i < 4; i++) fill(g, '#0a0c0d', 8 + (i % 2) * 18, 12 + Math.floor(i / 2) * 22, 14, 16);
    fill(g, '#c8a41e', 12, 53, 24, 7); text(g, T('PERIGO', "DANGER"), 24, 57, 6, '#111');
    noise(g, w, h, 140, 0.3);
  }],
  face: [64, 64, (g, w, h) => {
    fill(g, '#b9b3a2', 0, 0, w, h); noise(g, w, h, 300, 0.3);
    const blob = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    for (const x of [18, 46]) {
      const gr = g.createRadialGradient(x, 25, 5, x, 25, 15); // olheira funda
      gr.addColorStop(0, '#1a0f0d'); gr.addColorStop(0.5, 'rgba(58,40,36,.85)'); gr.addColorStop(1, 'rgba(74,63,56,0)');
      fill(g, gr, x - 15, 10, 30, 30);
      blob(x, 25, 7.5, 9.5, '#050303'); blob(x, 26, 0.9, 0.9, '#fff');
      for (let j = 0; j < 7; j++) fill(g, 'rgba(10,2,2,.55)', x - 4 + rnd() * 7, 31, 0.3 + rnd() * 0.8, 8 + rnd() * 20);
    }
    // boca escancarada, com dentes finos e irregulares
    const jaw = g.createRadialGradient(32, 50, 6, 32, 50, 20);
    jaw.addColorStop(0, '#1a0605'); jaw.addColorStop(0.6, 'rgba(60,24,20,.8)'); jaw.addColorStop(1, 'rgba(60,24,20,0)');
    fill(g, jaw, 12, 30, 40, 34);
    blob(32, 50, 11, 12, '#040101');
    for (let x = -8; x <= 7; x += 1.9) {
      const e = 12 * Math.sqrt(1 - (x / 11) ** 2);
      fill(g, '#8d8262', x + 32, 50 - e, 1.3, 2 + rnd() * 2.6); fill(g, '#756b50', x + 32.4, 50 + e - 3, 1.2, 1.2 + rnd() * 1.8);
    }
    fill(g, 'rgba(20,10,8,.8)', 29.5, 33, 1.6, 2.4); fill(g, 'rgba(20,10,8,.8)', 33, 33, 1.6, 2.4);
    // veias
    g.strokeStyle = 'rgba(50,30,45,.35)'; g.lineWidth = 0.35;
    for (let i = 0; i < 16; i++) {
      let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) g.lineTo((x += (rnd() - 0.5) * 7), (y += rnd() * 4));
      g.stroke();
    }
  }],
  morta: [96, 64, (g, w, h) => { // pele sem sangue: manchas arroxeadas e veias
    fill(g, '#a9a793', 0, 0, w, h); noise(g, w, h, 260, 0.3);
    for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, r = 3 + rnd() * 8, gr = g.createRadialGradient(x, y, 0, x, y, r), c = ['62,44,66', '70,74,48', '84,40,36'][i % 3]; gr.addColorStop(0, `rgba(${c},.35)`); gr.addColorStop(1, `rgba(${c},0)`); fill(g, gr, x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 60; i++) { let x = rnd() * w, y = rnd() * h; g.strokeStyle = `rgba(48,34,62,${0.25 + rnd() * 0.35})`; g.lineWidth = 0.15 + rnd() * 0.25; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo((x += (rnd() - 0.5) * 5), (y += (rnd() - 0.3) * 4)); g.stroke(); }
  }],
  cloth: [32, 32, (g, w, h) => { fill(g, '#24222a', 0, 0, w, h); noise(g, w, h, 200, 0.5); }],
  skin: [32, 32, (g, w, h) => { fill(g, '#9b9484', 0, 0, w, h); noise(g, w, h, 160, 0.35); stains(g, w, h, 6, '50,10,10'); }],
  hair: [16, 32, (g, w, h) => { fill(g, '#0b090a', 0, 0, w, h); for (let x = 0; x < w; x += 0.5) fill(g, `rgba(62,52,54,${rnd() * 0.6})`, x, 0, 0.25, h); }],
};

const cached = (k, w, h, paint) => {
  if (!cache.has(k)) cache.set(k, make(w, h, paint));
  return cache.get(k);
};

// aspereza: quanto menor, mais a lanterna reflete
const ROUGH = {
  floor: 0.38, floorTile: 0.25, floorGym: 0.3, floorClass: 0.5, wallTile: 0.32, porcelain: 0.28, locker: 0.42, metal: 0.4,
  steel: 0.3, floorRef: 0.24, wallRef: 0.4, wallLab: 0.6, laminate: 0.35, glass: 0.08, mirror: 0.1, gold: 0.3, black: 0.5, red: 0.4, blue: 0.4, orange: 0.4, cream: 0.4, clock: 0.3,
  agua: 0.06, fita: 0.4,
  door: 0.55, exit: 0.45, wood: 0.55, darkwood: 0.5, panel: 0.45, skin: 0.5, hair: 0.4, face: 0.5, wall: 0.72, wallClass: 0.78, wallGym: 0.7,
};
const FLAT = new Set(['window', 'lamp', 'moon', 'glass', 'stain', 'mirror', 'clock', 'steel', 'cream', 'blue', 'red', 'mofo', 'racha', 'teia', 'hera', 'mato', 'folhas', 'agua', 'buraco', 'fita', 'jornal']);
// texturas com fundo transparente
export const ALPHA = new Set(['stain', 'mofo', 'racha', 'teia', 'folhas', 'agua']), CUTOUT = new Set(['hera', 'mato']);

export const tex = (name) => {
  const t = cached(name, ...defs[name]);
  if (!t.userData.rough) {
    t.userData.rough = ROUGH[name] ?? 0.9;
    if (!FLAT.has(name)) t.userData.normal = relief(t.image, 1.6);
  }
  return t;
};

// Desenho do facho: miolo forte, anel e bordas irregulares, como lanterna de verdade.
export const beamTex = () => cached('beam', 64, 64, (g, w, h) => {
  fill(g, '#000', 0, 0, w, h);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [p, v] of [[0, 255], [0.22, 235], [0.42, 150], [0.56, 125], [0.64, 150], [0.72, 105], [0.95, 25], [1, 0]]) gr.addColorStop(p, `rgb(${v},${v},${v})`);
  fill(g, gr, 0, 0, w, h);
});

export const signTex = (label) => cached('sign:' + label, 128, 24, (g, w, h) => {
  fill(g, '#1d2a24', 0, 0, w, h); fill(g, '#8f8a70', 0, 0, w, 1); fill(g, '#8f8a70', 0, h - 1, w, 1);
  text(g, label, w / 2, h / 2 + 1, 16, '#d8d2b4');
});

export const fachadaTex = () => cached('fachada', 200, 40, (g, w, h) => {
  fill(g, '#26352c', 0, 0, w, h); fill(g, '#9a9274', 2, 2, w - 4, 1); fill(g, '#9a9274', 2, h - 3, w - 4, 1);
  text(g, T('ESCOLA MUNICIPAL', "MUNICIPAL SCHOOL"), w / 2, 12, 11, '#c9c2a0'); text(g, 'ALVORADA', w / 2, 27, 18, '#c9c2a0');
  noise(g, w, h, 200, 0.3); stains(g, w, h, 12, '80,40,14');
});

// Pichação: cursiva de spray, com tinta escorrendo, em até três linhas.
export const grafTex = (s, color) => cached('graf:' + s, 128, 64, (g, w, h) => {
  const lines = s.split(' ').reduce((l, x) => { if ((l.at(-1) + ' ' + x).trim().length <= 12) l[l.length - 1] = (l.at(-1) + ' ' + x).trim(); else l.push(x); return l; }, ['']);
  const size = Math.min(22, 38 / lines.length); g.globalAlpha = 0.88;
  lines.forEach((l, i) => {
    const y = h * 0.47 + (i - (lines.length - 1) / 2) * size * 1.15;
    hand(g, l, w / 2 + (rnd() - 0.5) * 6, y, size, color, { font: 'pressa', maxW: w - 12, thick: 1.1, tilt: 0.1 });
    const half = Math.min(w - 16, l.length * size * 0.5) / 2;
    for (let k = 0; k < l.length * 0.6; k++) fill(g, color, w / 2 + (rnd() - 0.5) * 2 * half, y + size * 0.12, 0.6, 3 + rnd() * 12);
  });
});

export const boardTex = (lines, repeat) => cached('board:' + lines.join('|'), 192, 80, (g, w, h) => {
  fill(g, '#5a4028', 0, 0, w, h); fill(g, '#1c3128', 4, 4, w - 8, h - 8);
  for (let i = 0; i < 40; i++) fill(g, 'rgba(200,210,200,.05)', 4 + rnd() * 150, 6 + rnd() * 66, 30, 2);
  const list = repeat ? Array(5).fill(lines[0]) : lines, row = (h - 12) / list.length, size = Math.min(16, row * 0.62);
  list.forEach((s, i) => {
    const y = 7 + row * (i + 0.5) + size * 0.36;
    fill(g, 'rgba(210,220,205,.16)', 9, y, w - 18, 0.35); // pauta riscada a giz
    g.globalAlpha = 0.92; childHand(g, s, w / 2 + (rnd() - 0.5) * 16, y, size, '#e4e9dc', w - 34); g.globalAlpha = 1;
  });
  for (let i = 0; i < 5200; i++) fill(g, 'rgba(28,49,40,.5)', 5 + rnd() * (w - 10), 5 + rnd() * (h - 10), 0.35, 0.35); // o giz falha no grão da lousa
  noise(g, w, h, 160, 0.2);
});

export const posterTex = (lines) => cached('poster:' + lines.join('|'), 64, 84, (g, w, h) => {
  const fg = '#2b1c14';
  fill(g, '#a39a7c', 0, 0, w, h); fill(g, fg, 3, 3, w - 6, 1); fill(g, fg, 3, h - 4, w - 6, 1);
  const row = (h - 14) / Math.max(4, lines.length);
  lines.forEach((s, i) => hand(g, s, w / 2, 8 + row * (i + 0.5), 17, fg, { font: 'pressa', maxW: w - 9, thick: 0.5, tilt: 0.08 }));
  noise(g, w, h, 140, 0.3); stains(g, w, h, 4);
});

// Fundo do armário que perdeu a porta: ferrugem, um cabide vazio e um recado riscado na lata.
export const lockerInTex = (s) => cached('dentro:' + s, 40, 90, (g, w, h) => {
  fill(g, '#1a2022', 0, 0, w, h); fill(g, '#0a0d0e', 0, 0, 4, h); fill(g, '#0a0d0e', w - 4, 0, 4, h); fill(g, '#0a0d0e', 0, 0, w, 5);
  fill(g, '#39464a', 4, 14, w - 8, 1.4); fill(g, '#050607', 4, 15.4, w - 8, 3);
  const words = s.split(' '), lines = [];
  for (const x of words) { if (lines.length && (lines.at(-1) + ' ' + x).length <= 11) lines[lines.length - 1] += ' ' + x; else lines.push(x); }
  lines.forEach((l, i) => hand(g, l, w / 2, 32 + i * 9.5, 9, '#a9a08a', { font: 'pressa', maxW: w - 11, thick: 0.35, tilt: 0.14 }));
  noise(g, w, h, 160, 0.4); stains(g, w, h, 9, '90,44,12');
});

// Página de caderno com letra de criança, para ler de perto. Devolve o canvas.
const pages = new Map(); // cada página é desenhada uma vez só
export function childPage(body) {
  if (pages.has(body)) return pages.get(body);
  const W = 200, row = 15.5, size = 10.5, face = `${size}px "${HANDS.crianca}", cursive`, lines = [];
  const m = document.createElement('canvas').getContext('2d'); m.font = face;
  for (const p of body.split('\n')) {
    let l = '';
    for (const x of p.split(' ')) { if (l && m.measureText(l + ' ' + x).width > W - 8) { lines.push(l); l = x; } else l = l ? l + ' ' + x : x; }
    lines.push(l);
  }
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W * S; c.height = (lines.length * row + 6) * S; g.scale(S, S);
  lines.forEach((l, i) => {
    const y = (i + 0.8) * row; fill(g, 'rgba(60,80,120,.28)', 0, y + 0.8, W, 0.4);
    if (l) childHand(g, l, 2 + m.measureText(l).width / 2, y, size, '#1f2340', W, 0.5);
  });
  pages.set(body, c);
  return c;
}

// O bilhete visto de longe, em cima da mesa, já com a letra de quem escreveu.
export const noteTex = ({ title, text: body = '', hand: font }) => cached('note:' + title, 84, 108, (g, w, h) => {
  fill(g, '#cfc6a2', 0, 0, w, h);
  for (let y = 16; y < h - 4; y += 6) fill(g, 'rgba(60,80,120,.25)', 0, y, w, 0.3);
  const size = HANDS[font] === HANDS.escola ? 4.2 : 5, lines = [];
  g.font = `${size}px "${HANDS[font]}", cursive`;
  for (const p of body.replaceAll('_', '').split('\n')) {
    let l = '';
    for (const x of p.split(' ')) { if (l && g.measureText(l + ' ' + x).width > w - 14) { lines.push(l); l = x; } else l = l ? l + ' ' + x : x; }
    lines.push(l);
  }
  lines.slice(0, 15).forEach((l, i) => hand(g, l, 7, 13.5 + i * 6, size, '#1f2340', { font, tilt: 0.008, align: 'left', maxW: w - 12 }));
  noise(g, w, h, 60, 0.16); stains(g, w, h, 3);
});
