// Mobília e decoração de cada sala. Tudo é agrupado por textura em World.flush(), então peças pequenas saem baratas.
// O que ocupa o caminho da Dalva fica em map.js; aqui, o que é sólido encosta na parede com no máximo 0,6 m.
import * as THREE from 'three';
import { T } from './i18n.js';
import { CELL, WALL_H, ROOMS, W, H, FLOOR, cw } from './map.js';
import { tex, signTex, boardTex, posterTex } from './textures.js';
import { surface } from './retro.js';

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (l) => l[Math.floor(rnd() * l.length)];
const mat = (map, glow = 0) => surface({ map, ...(glow && { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow }) });

// Sistema de eixos local: u = lado, y = altura da base, v = para a frente.
class Frame {
  constructor(w, x, z, ry = 0) { Object.assign(this, { w, x, z, ry, c: Math.cos(ry), s: Math.sin(ry) }); }
  at(u, v) { return [this.x + u * this.c + v * this.s, this.z - u * this.s + v * this.c]; }
  sub(u, v, ry = 0) { return new Frame(this.w, ...this.at(u, v), this.ry + ry); }
  geo(name, g, u, y, v, ry = 0) { const [x, z] = this.at(u, v); g.rotateY(this.ry + ry); g.translate(x, y, z); this.w.push(name, g); return this; }
  box(name, w, h, d, u, y, v, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); return this.geo(name, g, u, y + h / 2, v, ry); }
  cyl(name, r0, r1, h, u, y, v, n = 10) { return this.geo(name, new THREE.CylinderGeometry(r1, r0, h, n), u, y + h / 2, v); }
  rod(name, r, len, u, y, v, axis = 'u', n = 6) { const g = new THREE.CylinderGeometry(r, r, len, n); if (axis === 'u') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); return this.geo(name, g, u, y, v); }
  bar(name, r, a, b, n = 6) { // barra entre dois pontos [u, y, v]
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r, r, d.length(), n);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.geo(name, g.translate((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2), 0, (a[1] + b[1]) / 2, 0);
  }
  ball(name, r, u, y, v, k = [1, 1, 1]) { const g = new THREE.SphereGeometry(r, 10, 7); g.scale(...k); return this.geo(name, g, u, y, v); }
  ring(name, r, t, u, y, v, flat = true) { const g = new THREE.TorusGeometry(r, t, 5, 16); if (flat) g.rotateX(Math.PI / 2); return this.geo(name, g, u, y, v); }
  plane(m, w, h, u, y, v) { const [x, z] = this.at(u, v); this.w.plane(m, w, h, x, y, z, [this.s, this.c]); return this; }
  floor(name, w, d, u, v, y = 0.01) { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); return this.geo(name, g, u, y, v); }
  solid(w, d, u, v) { const [x, z] = this.at(u, v), q = Math.abs(this.s) > 0.5; this.w.addCollider(x, z, q ? d : w, q ? w : d); return this; }
}
const wall = (w, x, z, dx, dz) => new Frame(w, cw(x) + dx, cw(z) + dz, Math.atan2(-dx, -dz));

// ---------- peças ----------
const chair = (f, seat = 'darkwood') => {
  f.box(seat, 0.42, 0.04, 0.42, 0, 0.44, 0).box(seat, 0.42, 0.26, 0.03, 0, 0.66, -0.2);
  for (const a of [-0.18, 0.18]) f.box('metal', 0.03, 0.92, 0.03, a, 0, -0.2).box('metal', 0.03, 0.44, 0.03, a, 0, 0.18);
};
const fallenChair = (f, seat = 'darkwood') => {
  f.box(seat, 0.42, 0.42, 0.04, 0, 0.02, 0).box(seat, 0.42, 0.03, 0.28, 0, 0.02, -0.36);
  for (const a of [-0.18, 0.18]) f.box('metal', 0.03, 0.03, 0.44, a, 0.04, 0.24).box('metal', 0.03, 0.03, 0.44, a, 0.38, 0.24);
};
const bookPile = (f, n) => { let y = 0; for (let i = 0; i < n; i++) { const h = 0.03 + rnd() * 0.03; f.box(pick(['red', 'blue', 'green', 'cream', 'orange']), 0.17 + rnd() * 0.05, h, 0.24, (rnd() - 0.5) * 0.04, y, 0, rnd() * 0.7); y += h; } };
const pot = (f, r, h, name = 'steel') => { f.cyl(name, r * 0.96, r, h, 0, 0, 0, 14).cyl(name, r * 1.05, r * 1.05, 0.02, 0, h, 0, 14).cyl('black', 0.025, 0.025, 0.04, 0, h + 0.02, 0, 6); for (const s of [-1, 1]) f.box('black', 0.07, 0.025, 0.09, s * (r + 0.02), h * 0.75, 0); };
const bin = (f, name = 'metal', r = 0.24) => { f.cyl(name, r * 0.85, r, 0.68, 0, 0, 0, 12).ring(name, r, 0.018, 0, 0.68, 0).cyl('black', r * 0.92, r * 0.92, 0.01, 0, 0.675, 0, 12).solid(r * 2, r * 2, 0, 0); for (let i = 0; i < 3; i++) f.ball('paper', 0.06, (rnd() - 0.5) * 0.3, 0.69, (rnd() - 0.5) * 0.3); };
const plant = (f) => { f.cyl('orange', 0.18, 0.25, 0.42, 0, 0, 0).cyl('black', 0.22, 0.22, 0.02, 0, 0.41, 0).solid(0.5, 0.5, 0, 0); for (let i = 0; i < 8; i++) { const a = i * 0.8, r = 0.25 + rnd() * 0.25, y = 0.8 + rnd() * 0.5; f.bar('plant', 0.012, [0, 0.4, 0], [Math.cos(a) * r * 0.5, y, Math.sin(a) * r * 0.5], 4).bar('plant', 0.03, [Math.cos(a) * r * 0.5, y, Math.sin(a) * r * 0.5], [Math.cos(a) * r, y - 0.35 - rnd() * 0.2, Math.sin(a) * r], 4); } };
const bench = (f, w = 1.8) => { for (let i = 0; i < 3; i++) f.box('wood', w, 0.035, 0.12, 0, 0.43, 0.16 + i * 0.14); for (const s of [-1, 1]) f.box('metal', 0.05, 0.43, 0.4, s * (w / 2 - 0.15), 0, 0.3); f.solid(w, 0.5, 0, 0.26); };
const fountain = (f) => { f.box('steel', 0.8, 0.28, 0.4, 0, 0.72, 0.2).box('metal', 0.5, 0.72, 0.28, 0, 0, 0.16).box('black', 0.66, 0.012, 0.28, 0, 1, 0.21).box('wallTile', 1, 0.7, 0.03, 0, 1, 0.015).solid(0.8, 0.42, 0, 0.21); for (const u of [-0.2, 0.2]) f.cyl('steel', 0.015, 0.015, 0.14, u, 1, 0.1, 6).rod('steel', 0.015, 0.1, u, 1.14, 0.14, 'v'); };
const extinguisher = (f) => f.cyl('red', 0.085, 0.085, 0.46, 0, 0.85, 0.11).ball('red', 0.085, 0, 1.31, 0.11, [1, 0.6, 1]).cyl('black', 0.025, 0.025, 0.1, 0, 1.33, 0.11, 6).bar('black', 0.014, [0.04, 1.38, 0.11], [0.12, 1.0, 0.15], 5).box('red', 0.34, 0.34, 0.01, 0, 1.6, 0.01).box('cream', 0.2, 0.05, 0.012, 0, 1.75, 0.01);
const radiator = (f) => { for (let i = 0; i < 12; i++) f.box('cream', 0.08, 0.6, 0.11, -0.55 + i * 0.1, 0.12, 0.1); f.rod('cream', 0.02, 1.3, 0, 0.2, 0.1).solid(1.2, 0.18, 0, 0.09); };
const monitor = (f) => { f.box('cream', 0.4, 0.34, 0.38, 0, 0.05, 0).box('black', 0.32, 0.25, 0.012, 0, 0.1, 0.19).box('cream', 0.26, 0.05, 0.26, 0, 0, 0).box('cream', 0.44, 0.03, 0.16, 0, 0, 0.36); };
const lampOff = (f, broken) => { // calha apagada; a quebrada pende de um lado
  if (!broken) { f.box('steel', 1.4, 0.06, 0.32, 0, WALL_H - 0.07, 0); for (const v of [-0.08, 0.08]) f.rod('cream', 0.02, 1.3, 0, WALL_H - 0.09, v); return; }
  f.box('ruin:steel', 1.4, 0.06, 0.32, 0, WALL_H - 0.52, 0, 0, 0.6).bar('ruin:black', 0.008, [0.55, WALL_H, 0], [0.55, WALL_H - 0.15, 0], 4).bar('ruin:black', 0.008, [-0.55, WALL_H, 0], [-0.55, WALL_H - 0.85, 0], 4);
};
const papers = (f, w, d, n) => { for (let i = 0; i < n; i++) f.box('paper', 0.21, 0.004, 0.29, (rnd() - 0.5) * w, 0.004 + i * 0.0004, (rnd() - 0.5) * d, rnd() * 6); };

// ---------- móveis da planta (map.props) ----------
const PROPS = {
  desk(f, p, free) { // duas carteiras por célula, cada uma com sua cadeira
    for (const s of [-1, 1]) {
      const k = (p.seed * 7 + s * 3 + 40) % 13, c = f.sub(0, s * 0.45, (rnd() - 0.5) * 0.14);
      if (k === 0) { c.box('wood', 0.62, 0.5, 0.03, 0, 0, 0.1).box('metal', 0.03, 0.03, 0.6, -0.26, 0.04, -0.2).box('metal', 0.03, 0.03, 0.6, 0.26, 0.04, -0.2); fallenChair(f.sub(0.75, s * 0.4, 1 + rnd())); continue; }
      c.box('laminate', 0.5, 0.035, 0.62, 0, 0.715, 0).box('metal', 0.42, 0.1, 0.52, 0, 0.6, 0);
      for (const a of [-0.21, 0.21]) for (const b of [-0.26, 0.26]) c.box('metal', 0.028, 0.6, 0.028, a, 0, b);
      chair(f.sub(0.52 + rnd() * 0.25, s * 0.45, -Math.PI / 2 + (k > 9 ? (rnd() - 0.5) * 1.6 : (rnd() - 0.5) * 0.2)));
      if (k % 3 === 1) c.box('paper', 0.21, 0.006, 0.29, 0, 0.75, 0, rnd()); if (k % 5 === 2) bookPile(new Raised(c.sub(0.02, -0.12), 0.75), 2 + (k % 3));
    }
  },
  teacher(f, p, free) {
    f.box('darkwood', p.w, 0.05, p.d, 0, p.h - 0.05, 0);
    const long = p.d > p.w, L = long ? p.d : p.w, D = long ? p.w : p.d, g = long ? f.sub(0, 0, Math.PI / 2) : f; // g: u = comprimento
    for (const s of [-1, 1]) { g.box('darkwood', 0.42, p.h - 0.05, D * 0.86, s * (L / 2 - 0.26), 0, 0); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) g.box('wood', 0.36, 0.2, 0.02, s * (L / 2 - 0.26), 0.06 + i * 0.23, q * D * 0.435).box('gold', 0.1, 0.02, 0.03, s * (L / 2 - 0.26), 0.15 + i * 0.23, q * D * 0.445); }
    g.box('darkwood', L - 0.9, 0.45, 0.03, 0, 0.25, 0);
    for (let i = 0; i < 6; i++) { const u = (rnd() - 0.5) * (L - 0.4), v = (rnd() - 0.5) * (D - 0.35); if (free(...g.at(u, v))) { const q = new Raised(g.sub(u, v), p.h); if (i === 0) bookPile(q, 4); else if (i === 1) { q.cyl('red', 0.04, 0.045, 0.1, 0, 0, 0); for (let k = 0; k < 4; k++) q.bar('cream', 0.005, [0, 0.05, 0], [(rnd() - 0.5) * 0.08, 0.2, (rnd() - 0.5) * 0.08], 4); } else q.box('paper', 0.21, 0.006, 0.29, 0, 0, 0, rnd()); } }
  },
  table(f, p, free) { // mesa de reunião dos professores
    f.box('wood', p.w, 0.05, p.d, 0, p.h - 0.05, 0).box('darkwood', p.w - 0.3, 0.1, p.d - 0.3, 0, p.h - 0.15, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) f.box('darkwood', 0.09, p.h - 0.05, 0.09, a * (p.w / 2 - 0.12), 0, b * (p.d / 2 - 0.12));
    for (const u of [-1, 0, 1]) { chair(f.sub(u, p.d / 2 + 0.22, Math.PI + (rnd() - 0.5) * 0.5), 'cloth'); if (u) chair(f.sub(u, -p.d / 2 - 0.22, (rnd() - 0.5) * 0.5), 'cloth'); else fallenChair(f.sub(u, -p.d / 2 - 0.5, 0.6), 'cloth'); }
    for (let i = 0; i < 9; i++) { const u = (rnd() - 0.5) * (p.w - 0.4), v = (rnd() - 0.5) * (p.d - 0.4); if (!free(...f.at(u, v))) continue; const q = new Raised(f.sub(u, v), p.h); if (i % 3 === 0) q.cyl('cream', 0.035, 0.045, 0.09, 0, 0, 0).cyl('black', 0.038, 0.038, 0.004, 0, 0.082, 0); else q.box('paper', 0.21, 0.006, 0.29, 0, 0, 0, rnd() * 3); }
  },
  mesa(f, p, free) { // mesa comprida de refeitório, com bancos presos
    const L = p.d; f.box('laminate', 0.86, 0.04, L, 0, p.h - 0.04, 0).box('steel', 0.9, 0.025, L + 0.04, 0, p.h - 0.065, 0);
    for (const v of [-L * 0.34, L * 0.34]) { f.box('metal', 0.07, p.h - 0.06, 0.07, 0, 0, v).box('metal', 1.6, 0.05, 0.06, 0, 0.18, v); for (const s of [-1, 1]) f.box('metal', 0.05, 0.4, 0.06, s * 0.78, 0, v); }
    for (const s of [-1, 1]) f.box('orange', 0.34, 0.04, L - 0.1, s * 0.8, 0.42, 0).box('metal', 0.05, 0.04, L - 0.3, s * 0.8, 0.38, 0);
    for (let i = 0; i < 6; i++) { // bandejas largadas no meio da refeição
      const s = i % 2 ? 1 : -1, v = -L / 2 + 0.45 + Math.floor(i / 2) * 1.35 + (rnd() - 0.5) * 0.3; if (rnd() < 0.3 || !free(...f.at(s * 0.2, v))) continue;
      const q = new Raised(f.sub(s * 0.22, v, (rnd() - 0.5) * 0.5), p.h); q.box(pick(['blue', 'red', 'green']), 0.32, 0.018, 0.44, 0, 0, 0).cyl('porcelain', 0.07, 0.11, 0.025, 0, 0.018, -0.05, 14).cyl('food', 0.075, 0.08, 0.02, 0, 0.03, -0.05, 9);
      if (rnd() < 0.6) q.cyl('cream', 0.03, 0.038, 0.1, 0.09, 0.018, 0.14, 8); else q.rod('cream', 0.036, 0.1, 0.06, 0.055, 0.14, 'u', 8); q.box('steel', 0.02, 0.006, 0.17, -0.12, 0.018, 0);
    }
  },
  serve(f, p) { // balcão de inox: cubas, vidro de proteção e trilho das bandejas
    const { w, h, d } = p; f.box('steel', w, 0.05, d, 0, h - 0.05, 0).box('metal', w - 0.1, h - 0.17, d - 0.12, 0, 0.12, 0).box('black', w - 0.2, 0.12, d - 0.25, 0, 0, 0);
    for (let i = 0; i < 8; i++) f.box('steel', w / 8 - 0.06, 0.62, 0.02, -w / 2 + (i + 0.5) * (w / 8), 0.2, d / 2 - 0.05);
    for (const v of [0.12, 0.22, 0.32]) f.rod('steel', 0.018, w - 0.2, 0, 0.84, d / 2 + v); for (let i = 0; i < 5; i++) f.box('steel', 0.03, 0.03, 0.36, -w / 2 + 0.4 + i * (w - 0.8) / 4, 0.8, d / 2 + 0.16);
    for (let i = 0; i < 5; i++) { const u = -3.9 + i * 1.05; f.box('steel', 0.92, 0.03, 0.56, u, h, -0.04).box('black', 0.84, 0.012, 0.48, u, h + 0.024, -0.04); if (i !== 3) f.box('food', 0.8, 0.02, 0.44, u, h + 0.02, -0.04); f.bar('steel', 0.012, [u + 0.2, h + 0.04, 0], [u + 0.48, h + 0.26, 0.12]); }
    for (const u of [-4.5, -1.75, 1]) f.box('steel', 0.03, 0.5, 0.03, u, h, 0.3); f.box('glass', 5.5, 0.4, 0.012, -1.75, h + 0.1, 0.32).box('steel', 5.6, 0.02, 0.3, -1.75, h + 0.5, 0.22);
    const t = new Raised(f.sub(4.35, 0), h); for (let i = 0; i < 9; i++) t.box(i % 4 ? 'blue' : 'red', 0.44, 0.018, 0.34, (rnd() - 0.5) * 0.03, i * 0.022, 0, (rnd() - 0.5) * 0.08);
    const q = new Raised(f.sub(1.7, -0.05), h); for (let i = 0; i < 8; i++) q.cyl('porcelain', 0.07, 0.12, 0.02, 0, i * 0.017, 0, 14); f.solid(w, 0.36, 0, d / 2 + 0.16);
  },
  bench(f, p, free) { // bancada de laboratório
    f.box('black', p.w, 0.05, p.d, 0, p.h - 0.05, 0).box('cream', p.w - 0.2, p.h - 0.15, p.d - 0.3, 0, 0.1, 0); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) f.box('wood', 0.8, 0.6, 0.02, -2.25 + i * 0.9, 0.18, s * (p.d / 2 - 0.145)).box('steel', 0.02, 0.12, 0.02, -1.95 + i * 0.9, 0.42, s * (p.d / 2 - 0.13));
    for (const u of [-1.9, 0, 1.9]) f.cyl('steel', 0.02, 0.02, 0.3, u, p.h, 0, 6).rod('steel', 0.016, 0.16, u, p.h + 0.3, 0.07, 'v');
    for (let i = 0; i < 11; i++) { const u = -2.6 + i * 0.52, v = (rnd() - 0.5) * 0.5; if (!free(...f.at(u, v), 0.4)) continue; const q = new Raised(f.sub(u, v), p.h), k = i % 4, liquid = pick(['green', 'orange', 'red', 'plant']);
      if (k === 0) q.cyl('glass', 0.1, 0.03, 0.17, 0, 0, 0).cyl('glass', 0.03, 0.03, 0.1, 0, 0.17, 0).cyl(liquid, 0.095, 0.065, 0.07, 0, 0.004, 0); // erlenmeyer
      else if (k === 1) q.cyl('glass', 0.06, 0.06, 0.16, 0, 0, 0).cyl(liquid, 0.055, 0.055, 0.09, 0, 0.004, 0);
      else if (k === 2) q.box('black', 0.16, 0.03, 0.22, 0, 0, 0).box('black', 0.05, 0.26, 0.05, 0, 0, -0.08).bar('cream', 0.03, [0, 0.12, 0.05], [0, 0.4, -0.04], 8).box('black', 0.12, 0.015, 0.12, 0, 0.11, 0.05); // microscópio
      else { q.box('wood', 0.3, 0.12, 0.07, 0, 0, 0); for (let a = -2; a <= 2; a++) q.cyl('glass', 0.013, 0.013, 0.2, a * 0.055, 0.04, 0, 6).cyl(pick(['green', 'red', 'orange']), 0.011, 0.011, 0.08, a * 0.055, 0.05, 0, 6); } }
    for (let i = 0; i < 5; i++) { const q = f.sub(-2.2 + i * 1.1, 0.72); q.cyl('wood', 0.17, 0.17, 0.04, 0, 0.6, 0, 12); for (const a of [0.5, 2.1, 3.7, 5.2]) q.bar('metal', 0.014, [Math.cos(a) * 0.1, 0.6, Math.sin(a) * 0.1], [Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19], 5); }
  },
  counter(f, p, free) { // balcão da secretaria; o público fica do lado +x
    f.box('darkwood', p.w - 0.1, p.h - 0.05, p.d, 0, 0, 0).box('wood', p.w + 0.06, 0.05, p.d + 0.1, 0, p.h - 0.05, 0); for (let i = 0; i < 4; i++) f.box('wood', 0.02, 0.62, 0.7, p.w / 2 - 0.05, 0.18, -1.32 + i * 0.88);
    const q = new Raised(f, p.h); monitor(new Raised(f.sub(0.05, -1.1, -Math.PI / 2), p.h)); q.cyl('gold', 0.05, 0.03, 0.04, 0.2, 0, 0.55).box('black', 0.2, 0.06, 0.2, 0, 0, 1.25).box('black', 0.07, 0.04, 0.24, 0, 0.07, 1.25); chair(f.sub(-0.75, -0.9, Math.PI / 2 + 0.4), 'cloth');
  },
  shelf(f, p) { // estante dupla da biblioteca
    f.box('books', p.w - 0.06, p.h - 0.12, p.d - 0.08, 0, 0.08, 0).box('darkwood', p.w, 0.08, p.d, 0, 0, 0).box('darkwood', p.w + 0.04, 0.05, p.d + 0.04, 0, p.h - 0.05, 0); for (const s of [-1, 1]) f.box('darkwood', p.w, p.h - 0.05, 0.05, 0, 0, s * p.d / 2);
    for (const v of [-0.95, 0.95]) for (const s of [-1, 1]) f.box('darkwood', 0.03, p.h - 0.1, 0.05, s * p.w / 2, 0.05, v);
    for (let i = 0; i < 4; i++) bookPile(new Raised(f.sub((rnd() - 0.5) * 0.3, (rnd() - 0.5) * p.d * 0.8), p.h), 1 + Math.floor(rnd() * 4));
    for (let i = 0; i < 5; i++) f.box(pick(['red', 'blue', 'green', 'cream']), 0.18, 0.035, 0.25, pick([-1, 1]) * (0.45 + rnd() * 0.3), 0, (rnd() - 0.5) * p.d * 0.9, rnd() * 6);
  },
  cabinet(f, p) { // arquivo de aço, frente para o lado mais largo
    const q = p.d > p.w, g = q ? f.sub(0, 0, p.x < cw(20) || p.x < cw(30) ? Math.PI / 2 : -Math.PI / 2) : f.sub(0, 0, Math.PI), L = Math.max(p.w, p.d), D = Math.min(p.w, p.d), n = Math.round(L / 0.55);
    f.box('metal', p.w, p.h * 0.68, p.d, 0, 0, 0); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const open = rnd() < 0.14 ? 0.22 : 0, u = -L / 2 + (i + 0.5) * (L / n); g.box('steel', L / n - 0.04, 0.3, 0.02 + open, u, 0.04 + k * 0.33, D / 2 + open / 2).box('black', 0.12, 0.025, 0.03, u, 0.24 + k * 0.33, D / 2 + open + 0.02); }
    for (let i = 0; i < 3; i++) { const s = new Raised(g.sub(-L / 2 + 0.3 + i * (L - 0.6) / 2, 0), p.h * 0.68); if (i === 1) s.box('crate', 0.42, 0.3, 0.34, 0, 0, 0); else bookPile(s, 5); }
  },
  crate(f, p) { f.box('crate', p.w, p.h, p.d, 0, 0, 0); },
  plinto(f, p) { // plinto de ginástica: gavetas de madeira e topo acolchoado
    for (let i = 0; i < 4; i++) f.box('wood', p.w - i * 0.08, 0.29, p.d - i * 0.08, 0, 0.02 + i * 0.31, 0).box('black', 0.3, 0.07, p.d - i * 0.08 + 0.01, 0, 0.13 + i * 0.31, 0); f.box('mat', p.w - 0.3, 0.22, p.d - 0.26, 0, 1.27, 0);
  },
  mats(f, p) { for (let i = 0; i < 4; i++) f.box('mat', p.w - rnd() * 0.12, p.h / 4 - 0.01, p.d - rnd() * 0.12, 0, i * p.h / 4, 0, (rnd() - 0.5) * 0.06); },
  bleacher(f, p) { // arquibancada de três degraus
    for (let i = 0; i < 3; i++) { const y = 0.3 * (i + 1), v = p.d / 2 - (i + 0.5) * (p.d / 3); for (const e of [-0.13, 0.13]) f.box('wood', p.w, 0.05, 0.23, 0, y - 0.05, v + e); f.box('black', p.w - 0.1, 0.2, 0.03, 0, y - 0.27, v + p.d / 6 - 0.04); for (let k = 0; k <= 9; k++) f.box('metal', 0.05, y - 0.05, 0.05, -p.w / 2 + 0.1 + k * (p.w - 0.2) / 9, 0, v); }
  },
  toilet(f) { f.cyl('porcelain', 0.13, 0.2, 0.36, 0, 0, 0.05, 12).cyl('porcelain', 0.23, 0.23, 0.05, 0, 0.36, 0.05, 14).cyl('black', 0.16, 0.16, 0.006, 0, 0.408, 0.05, 14).box('porcelain', 0.44, 0.36, 0.17, 0, 0.42, -0.42).box('porcelain', 0.47, 0.03, 0.2, 0, 0.78, -0.42).box('steel', 0.07, 0.02, 0.03, -0.14, 0.7, -0.32).geo('porcelain', new THREE.CylinderGeometry(0.22, 0.22, 0.03, 14).rotateX(-1.4), 0, 0.62, -0.22).cyl('cream', 0.055, 0.055, 0.11, 0.55, 0.62, -0.1); },
  stall(f, p) { f.box('blue', p.w, 1.75, p.d, 0, 0.18, 0).box('steel', p.w + 0.02, 0.04, p.d + 0.02, 0, 1.93, 0); const q = p.d > p.w, L = Math.max(p.w, p.d); for (const s of [-1, 1]) f.box('steel', 0.05, 0.2, 0.05, q ? 0 : s * (L / 2 - 0.05), 0, q ? s * (L / 2 - 0.05) : 0); },
  sink(f, p, free) {
    f.box('porcelain', p.w, 0.1, p.d, 0, p.h - 0.1, 0).box('cream', p.w - 0.12, 0.5, p.d - 0.1, -0.04, p.h - 0.6, 0);
    for (const v of [-0.75, 0, 0.75]) { if (free(...f.at(0.05, v), 0.3)) f.cyl('black', 0.17, 0.2, 0.012, 0.06, p.h - 0.005, v, 16).ring('porcelain', 0.2, 0.022, 0.06, p.h, v); f.cyl('steel', 0.018, 0.018, 0.16, -0.26, p.h, v, 6).rod('steel', 0.014, 0.15, -0.19, p.h + 0.16, v); }
  },
  pillar(f, p) { f.box('wall', p.w, p.h, p.d, 0, 0, 0).box('darkwood', p.w + 0.06, 0.14, p.d + 0.06, 0, 0, 0).box('cream', p.w + 0.1, 0.12, p.d + 0.1, 0, p.h - 0.12, 0); },
  tools(f, p) { // prateleira de aço da zeladoria
    for (const a of [-1, 1]) for (const v of [-p.d / 2, 0, p.d / 2]) f.box('metal', 0.05, p.h, 0.05, a * (p.w / 2 - 0.03), 0, v * 0.98); for (let k = 0; k < 4; k++) { const y = 0.15 + k * 0.6; f.box('metal', p.w, 0.03, p.d, 0, y, 0); if (k === 3) break;
      for (let i = 0; i < 7; i++) { const q = new Raised(f.sub((rnd() - 0.5) * 0.2, -1.5 + i * 0.5), y + 0.03), t = Math.floor(rnd() * 5); if (t === 0) q.box('crate', 0.4, 0.3, 0.4, 0, 0, 0); else if (t === 1) q.cyl(pick(['blue', 'red', 'cream']), 0.12, 0.12, 0.24, 0, 0, 0).ring('steel', 0.12, 0.01, 0, 0.24, 0); else if (t === 2) q.box('red', 0.24, 0.18, 0.42, 0, 0, 0).box('black', 0.03, 0.05, 0.2, 0, 0.18, 0); else if (t === 3) { for (const a of [-0.1, 0.1]) q.cyl('green', 0.05, 0.05, 0.2, a, 0, 0, 8).cyl('cream', 0.02, 0.02, 0.06, a, 0.2, 0, 6); } else q.ring('black', 0.16, 0.035, 0, 0.04, 0).ring('black', 0.14, 0.035, 0, 0.1, 0); } }
  },
  trophies(f, p) { // vitrine de troféus, voltada para o saguão
    f.box('darkwood', p.w, 0.5, p.d, 0, 0, 0).box('darkwood', p.w, 0.06, p.d, 0, p.h - 0.06, 0).box('darkwood', 0.05, p.h, p.d, p.w / 2 - 0.03, 0, 0).box('glass', 0.012, p.h - 0.56, p.d - 0.06, -p.w / 2 + 0.02, 0.5, 0); for (const s of [-1, 0, 1]) f.box('darkwood', p.w, p.h - 0.5, 0.05, 0, 0.5, s * (p.d / 2 - 0.03));
    for (const y of [0.5, 1.2]) { f.box('wood', p.w - 0.08, 0.025, p.d - 0.08, 0, y, 0); for (let i = 0; i < 7; i++) { if (rnd() < 0.2) continue; const q = new Raised(f.sub(0, -1.4 + i * 0.47), y + 0.025), k = 0.8 + rnd() * 0.5; q.box('black', 0.12, 0.07, 0.12, 0, 0, 0).cyl('gold', 0.03, 0.012, 0.12 * k, 0, 0.07, 0, 8).cyl('gold', 0.03, 0.08, 0.15 * k, 0, 0.07 + 0.12 * k, 0, 12); for (const s of [-1, 1]) q.ring('gold', 0.045, 0.008, 0, 0.07 + 0.2 * k, s * 0.085, false); } }
  },
};
// Mesmo eixo, com o zero de altura em cima de um móvel.
class Raised extends Frame { constructor(f, y0) { super(f.w, f.x, f.z, f.ry); this.y0 = y0; } geo(n, g, u, y, v, r) { return super.geo(n, g, u, y + this.y0, v, r); } }

// ---------- salas ----------
const DECOR = {
  class(w, r) {
    const b = wall(w, r.x0, r.z0 + 2, -1, 0), low = r.z0 < 10; // quadro-negro na parede oeste
    b.box('wood', 4.3, 0.04, 0.12, 0, 0.92, 0.06); for (let i = 0; i < 5; i++) b.box('cream', 0.08, 0.015, 0.015, -1.5 + i * 0.5, 0.96, 0.08, rnd()); b.box('black', 0.16, 0.05, 0.06, 1.4, 0.96, 0.07);
    b.plane(mat(tex('clock')), 0.42, 0.42, 0, 2.86, 0.02);
    chair(new Frame(w, r.x0 * CELL + 0.42, cw(r.z0 + 2), Math.PI / 2), 'cloth');
    const back = low ? r.z0 + 1 : r.z0 + 3; wall(w, r.x1, back, 1, 0).plane(mat(tex('drawings')), 2.6, 1.08, 0, 1.75, 0.025).box('darkwood', 2.7, 0.05, 0.03, 0, 2.3, 0.015);
    const s = wall(w, r.x0 + 1, low ? r.z1 : r.z0, 0, low ? 1 : -1); // estante baixa junto ao corredor
    s.box('darkwood', 1.7, 0.95, 0.32, 0, 0, 0.17).box('books', 1.6, 0.8, 0.02, 0, 0.08, 0.335).solid(1.7, 0.36, 0, 0.18); const top = new Raised(s.sub(-0.5, 0.17), 0.95); top.cyl('gold', 0.09, 0.05, 0.05, 0, 0, 0).ball('blue', 0.15, 0, 0.24, 0).ring('gold', 0.17, 0.008, 0, 0.24, 0, false); bookPile(new Raised(s.sub(0.4, 0.17), 0.95), 5);
    bin(new Frame(w, r.x0 * CELL + 0.35, cw(low ? r.z0 : r.z1), 0), 'metal', 0.18); radiator(wall(w, r.x0 + 4, low ? r.z0 : r.z1, 0, low ? -1 : 1));
    papers(room(w, r), 11, 7, 12);
  },
  ref(w, r) {
    const k = wall(w, 8.5, 11, 0, -1); // cozinha: u vai de -8 a 8 m
    k.box('steel', 1.1, 2, 0.6, -6.7, 0, 0.3).box('black', 0.015, 1.9, 0.01, -6.7, 0.05, 0.605).solid(1.1, 0.6, -6.7, 0.3); for (const s of [-1, 1]) k.box('black', 0.03, 0.4, 0.05, -6.7 + s * 0.08, 0.95, 0.63);
    k.box('steel', 2.1, 0.86, 0.6, -4.1, 0, 0.3).box('black', 2.1, 0.03, 0.6, -4.1, 0.86, 0.3).solid(2.1, 0.6, -4.1, 0.3); for (const u of [-4.65, -3.55]) k.box('black', 0.85, 0.45, 0.02, u, 0.15, 0.605).rod('steel', 0.015, 0.7, u, 0.67, 0.64); for (let i = 0; i < 6; i++) k.rod('black', 0.025, 0.05, -4.95 + i * 0.34, 0.77, 0.62, 'v');
    for (const [u, R, h] of [[-4.75, 0.24, 0.4], [-4.1, 0.17, 0.22], [-3.45, 0.22, 0.3]]) { k.ring('metal', 0.2, 0.014, u, 0.9, 0.3); pot(new Raised(k.sub(u, 0.3), 0.91), R, h); }
    k.box('steel', 2.4, 0.3, 0.8, -4.1, 2.15, 0.4).box('steel', 0.5, 0.75, 0.4, -4.1, 2.45, 0.25).box('black', 2.2, 0.01, 0.6, -4.1, 2.145, 0.4);
    k.box('steel', 3, 0.05, 0.6, -0.9, 0.85, 0.3).box('steel', 2.9, 0.03, 0.55, -0.9, 0.25, 0.3).solid(3, 0.6, -0.9, 0.3); for (const u of [-2.35, 0.55]) for (const v of [0.05, 0.55]) k.box('steel', 0.05, 0.86, 0.05, u, 0, v); k.box('black', 0.6, 0.012, 0.4, -1.8, 0.895, 0.3).cyl('steel', 0.02, 0.02, 0.35, -1.8, 0.9, 0.06, 6).rod('steel', 0.016, 0.2, -1.8, 1.25, 0.16, 'v');
    k.box('wood', 0.5, 0.03, 0.34, -0.5, 0.9, 0.32).box('stain', 0.3, 0.002, 0.25, -0.5, 0.932, 0.32); for (const [u, R, h] of [[-2, 0.22, 0.35], [-1.3, 0.18, 0.28], [-0.4, 0.24, 0.3], [0.2, 0.16, 0.2]]) pot(new Raised(k.sub(u, 0.3), 0.28), R, h);
    k.box('steel', 3, 0.03, 0.32, -0.9, 1.7, 0.17); for (let i = 0; i < 6; i++) { const q = new Raised(k.sub(-2.1 + i * 0.48, 0.17), 1.73); if (i % 2) for (let n = 0; n < 6; n++) q.cyl('porcelain', 0.06, 0.1, 0.02, 0, n * 0.016, 0, 12); else pot(q, 0.13, 0.18); }
    k.box('black', 1.2, 0.05, 0.02, -0.9, 1.42, 0.01); for (const [i, L] of [0.3, 0.24, 0, 0.2, 0.16].entries()) if (L) k.box('black', 0.03, 0.1, 0.02, -1.35 + i * 0.23, 1.38, 0.03).box('steel', 0.04, L, 0.006, -1.35 + i * 0.23, 1.38 - L, 0.03); // falta uma faca
    k.box('porcelain', 1.8, 0.85, 0.6, 2.1, 0, 0.3).box('steel', 1.82, 0.04, 0.62, 2.1, 0.85, 0.3).box('black', 0.3, 0.03, 0.03, 2.1, 0.78, 0.62).solid(1.8, 0.62, 2.1, 0.31).floor('stain', 1.6, 1.2, 2.2, 0.95, 0.012);
    for (const [u, y, a] of [[4, 0, 0.3], [4.6, 0, 1], [4.3, 0.32, 0.6]]) k.ball('cream', 0.33, u, y + 0.19, 0.32, [1, 0.58, 0.8]); k.solid(1.2, 0.6, 4.3, 0.3); k.box('crate', 0.6, 0.4, 0.5, 5.7, 0, 0.3).box('crate', 0.6, 0.4, 0.5, 5.75, 0.4, 0.3, 0.12).solid(0.6, 0.55, 5.7, 0.3); for (let i = 0; i < 8; i++) k.ball(pick(['plant', 'food', 'orange']), 0.07, 5.55 + rnd() * 0.4, 0.82, 0.15 + rnd() * 0.3);
    const sg = new Frame(w, cw(8.5), cw(12) + 0.5, 0); sg.plane(mat(signTex(T('CANTINA', "CANTEEN")), 0.12), 3.2, 0.6, 0, 2.75, 0).box('black', 3.2, 0.6, 0.03, 0, 2.45, -0.02); for (const u of [-1.4, 1.4]) sg.bar('steel', 0.01, [u, 3.05, 0], [u, WALL_H, 0], 4);
    wall(w, 12, 13.5, 1, 0).plane(mat(boardTex(T(['Cardápio', 'Segunda: sopa', 'Terça: sopa', 'Quarta: sopa', 'Quinta: ?????', 'Sexta: não venha'], ["Menu", "Monday: soup", "Tuesday: soup", "Wednesday: soup", "Thursday: ?????", "Friday: don't come"])), 0.05), 2.6, 1.3, 0, 1.7, 0.03);
    const pt = wall(w, 12, 15.3, 1, 0); pt.box('gold', 0.8, 0.96, 0.04, 0, 1.32, 0.02).plane(mat(tex('face')), 0.66, 0.82, 0, 1.8, 0.045).plane(mat(signTex('DALVA - 1986')), 0.7, 0.13, 0, 1.24, 0.045); // funcionária do ano
    fountain(wall(w, 12, 17, 1, 0)); bin(new Frame(w, cw(12) + 0.6, cw(20) + 0.6), 'green', 0.3); bin(new Frame(w, cw(12) - 0.1, cw(20) + 0.6), 'blue', 0.3); bin(new Frame(w, cw(5) - 0.6, cw(13) - 0.2), 'metal', 0.28);
    const t = wall(w, 11, 20, 0, 1); for (let i = 0; i < 6; i++) t.box('steel', 0.7, 0.02, 0.5, 0, 0.2 + i * 0.24, 0.32).box(i % 2 ? 'blue' : 'red', 0.4, 0.03, 0.32, 0.05, 0.225 + i * 0.24, 0.32); for (const a of [-0.35, 0.35]) for (const v of [0.08, 0.56]) t.box('steel', 0.03, 1.6, 0.03, a, 0.05, v); t.solid(0.75, 0.58, 0, 0.3); // carrinho de bandejas
    wall(w, 6, 20, 0, 1).plane(mat(posterTex(T(['Coma', 'tudo', '', 'ela', 'confere'], ["Eat it", "all", "", "she", "checks"]))), 0.75, 1, 0, 1.6, 0.03); wall(w, 5, 17, -1, 0).plane(mat(tex('clock')), 0.5, 0.5, 0, 2.5, 0.03);
    const f = room(w, r); f.floor('stain', 2.4, 2.4, 2, 6, 0.012).floor('stain', 1.6, 1.6, -5, 1, 0.012); for (const [u, v] of [[-2, 8], [1.6, -2.6], [6, 3.4]]) { f.box('red', 0.32, 0.018, 0.44, u, 0.005, v, rnd() * 3).cyl('porcelain', 0.07, 0.11, 0.025, u + 0.4, 0.005, v + 0.1, 12).floor('stain', 0.7, 0.7, u + 0.3, v, 0.014); }
  },
  wc(w, r) {
    for (const [i, x] of [18, 20, 22].entries()) { const f = new Frame(w, cw(x) - 0.5, 6, 0), a = [1.9, 1.15, 0.7][i]; f.geo('blue', new THREE.BoxGeometry(0.96, 1.7, 0.03).translate(0.48, 0, 0).rotateY(a), 0, 1.05, 0); f.geo('steel', new THREE.BoxGeometry(0.05, 0.05, 0.08).translate(0.88, 0, 0).rotateY(a), 0, 1.05, 0); }
    wall(w, 18, 5, -1, 0).plane(surface({ map: tex('mirror'), metalness: 0.35 }), 2.4, 1, 0, 1.6, 0.03).box('steel', 2.5, 0.04, 0.05, 0, 1.06, 0.02).box('steel', 2.5, 0.04, 0.05, 0, 2.1, 0.02);
    for (let i = 0; i < 4; i++) { const u = wall(w, 22, 3.9 + i * 0.55, 1, 0); u.box('porcelain', 0.36, 0.62, 0.1, 0, 0.55, 0.05).cyl('porcelain', 0.13, 0.17, 0.3, 0, 0.5, 0.2, 12).cyl('black', 0.12, 0.12, 0.006, 0, 0.8, 0.21, 12).cyl('steel', 0.015, 0.015, 0.35, 0, 1.17, 0.05, 6).solid(0.38, 0.38, 0, 0.19); if (i) u.box('cream', 0.03, 0.75, 0.4, 0.55, 0.5, 0.2); }
    wall(w, 18, 6, 0, 1).box('steel', 0.3, 0.26, 0.2, 0.2, 1.15, 0.1).box('cream', 0.26, 0.36, 0.12, -0.45, 1.2, 0.06); bin(new Frame(w, cw(19), cw(6) + 0.65), 'metal', 0.22);
    const f = room(w, r); f.floor('stain', 2.6, 2.2, -2.5, 0.2, 0.012).floor('stain', 1.8, 2.4, 1.2, -1.2, 0.012).box('black', 0.3, 0.006, 0.3, 0, 0.004, 1).rod('metal', 0.05, 10, 0, 2.95, -4.85).rod('metal', 0.035, 10, 0, 2.8, -4.88); for (let i = 0; i < 6; i++) f.ball('paper', 0.05, (rnd() - 0.5) * 8, 0.04, rnd() * 4);
  },
  lib(w, r) {
    for (const x of [33, 35, 37, 39]) { const f = new Frame(w, cw(x), cw(5) + 1.36); f.plane(mat(signTex(['A - E', 'F - L', 'M - R', 'S - Z'][(x - 33) / 2])), 0.66, 0.2, 0, 1.9, 0.02); }
    for (const z of [3, 5]) { const s = wall(w, 32, z, -1, 0); s.box('books', 1.8, 2, 0.32, 0, 0.05, 0.16).box('darkwood', 1.9, 0.05, 0.36, 0, 2.05, 0.18).solid(1.9, 0.36, 0, 0.18); for (const u of [-0.93, 0.93]) s.box('darkwood', 0.05, 2.05, 0.36, u, 0, 0.18); }
    const l = new Frame(w, cw(34) - 0.5, cw(3)); for (const v of [-0.22, 0.22]) l.bar('wood', 0.025, [0.42, 0, v], [-0.08, 2.1, v]); for (let i = 1; i < 7; i++) l.rod('wood', 0.018, 0.44, 0.42 - i * 0.075, i * 0.3, 0, 'v'); // escada encostada
    const d = new Frame(w, cw(41), cw(4)); monitor(new Raised(d.sub(0.1, -0.5, -Math.PI / 2), 0.8)); chair(d.sub(0.72, 0.3, -Math.PI / 2 + 0.3), 'cloth');
    const c = wall(w, 41, 6, 1, 0); for (const y of [0.2, 0.7]) { c.box('metal', 0.9, 0.03, 0.42, 0, y, 0.3).box('books', 0.8, 0.26, 0.3, 0, y + 0.03, 0.3); } for (const a of [-0.44, 0.44]) c.box('metal', 0.03, 1.05, 0.42, a, 0.08, 0.3); c.solid(0.95, 0.5, 0, 0.3); // carrinho de devolução
    wall(w, 40, 6, 0, 1).plane(mat(posterTex(T(['Silêncio', '', 'ela está', 'lendo'], ["Silence", "", "she is", "reading"]))), 0.75, 1, 0, 1.6, 0.03); wall(w, 33, 6, 0, 1).plane(mat(tex('cork')), 1.8, 0.9, 0, 1.6, 0.03); radiator(wall(w, 36, 2, 0, -1));
    const f = room(w, r); papers(f, 17, 8, 14); for (let i = 0; i < 12; i++) f.box(pick(['red', 'blue', 'green', 'cream', 'orange']), 0.18, 0.04, 0.25, (rnd() - 0.5) * 17, 0, (rnd() < 0.5 ? -1 : 1) * (3.4 + rnd()), rnd() * 6);
  },
  lab(w, r) {
    const s = wall(w, 16, 11, 0, -1); s.box('darkwood', 3.6, 0.8, 0.4, 0, 0, 0.21).box('black', 3.6, 0.04, 0.44, 0, 0.8, 0.22).solid(3.6, 0.44, 0, 0.22); for (const y of [1.35, 1.85]) s.box('wood', 3.6, 0.03, 0.26, 0, y, 0.14);
    for (const y of [0.84, 1.38, 1.88]) for (let i = 0; i < 8; i++) { if (rnd() < 0.15) continue; const q = new Raised(s.sub(-1.55 + i * 0.44, 0.15), y); q.cyl('glass', 0.09, 0.09, 0.26, 0, 0, 0, 12).cyl('plant', 0.082, 0.082, 0.2, 0, 0.004, 0, 10).cyl('black', 0.095, 0.095, 0.03, 0, 0.26, 0, 12).ball('bone', 0.045, 0, 0.13, 0.05, [1, 1.4, 0.8]); } // espécimes em vidro
    skeleton(new Frame(w, cw(19) + 0.5, cw(11) - 0.45, -0.8));
    wall(w, 14, 12.5, -1, 0).plane(mat(tex('periodic')), 2.6, 1.5, 0, 1.75, 0.03); wall(w, 14, 14.7, -1, 0).plane(mat(boardTex(T(['Não toque', 'nos vidros'], ["Don't touch", "the jars"]))), 1.7, 0.72, 0, 1.75, 0.03);
    const e = wall(w, 17, 15, 0, 1); e.box('steel', 0.5, 0.2, 0.42, 0, 0.75, 0.21).cyl('steel', 0.04, 0.04, 0.75, 0, 0, 0.21).cyl('steel', 0.02, 0.02, 1.4, 0.3, 0.8, 0.06).rod('steel', 0.02, 0.35, 0.3, 2.2, 0.22, 'v').cyl('steel', 0.12, 0.03, 0.08, 0.3, 2.1, 0.4).solid(0.5, 0.42, 0, 0.21); extinguisher(wall(w, 18.4, 15, 0, 1));
    bin(new Frame(w, cw(14) - 0.6, cw(15) + 0.6), 'red', 0.24); const f = room(w, r); f.floor('stain', 1.6, 1.6, 3, 0, 0.012).floor('stain', 1.2, 1.2, -1.5, 3.4, 0.012); papers(f, 9, 7, 5);
  },
  prof(w, r) {
    const k = wall(w, 16.5, 17, 0, -1); k.box('cream', 2.6, 0.82, 0.5, 0, 0, 0.25).box('darkwood', 2.6, 0.04, 0.54, 0, 0.82, 0.27).solid(2.6, 0.54, 0, 0.27); for (let i = 0; i < 4; i++) k.box('wood', 0.6, 0.66, 0.02, -0.96 + i * 0.64, 0.08, 0.5).box('black', 0.1, 0.02, 0.03, -0.96 + i * 0.64, 0.66, 0.52);
    const t = new Raised(k, 0.86); t.box('black', 0.26, 0.36, 0.26, -0.9, 0, 0.26).cyl('glass', 0.07, 0.08, 0.15, -0.9, 0.05, 0.42).cyl('black', 0.065, 0.07, 0.08, -0.9, 0.055, 0.42).box('cream', 0.5, 0.28, 0.34, 0.75, 0, 0.26).box('black', 0.32, 0.2, 0.01, 0.68, 0.04, 0.435); for (let i = 0; i < 5; i++) t.cyl(pick(['red', 'blue', 'cream']), 0.035, 0.045, 0.09, -0.45 + i * 0.13, 0, 0.2 + rnd() * 0.12);
    const s = wall(w, 16, 20, 0, 1); s.box('green', 2, 0.24, 0.6, 0, 0.18, 0.3).box('green', 2, 0.5, 0.18, 0, 0.38, 0.1).box('green', 0.18, 0.4, 0.6, -1, 0.18, 0.3).box('green', 0.18, 0.4, 0.6, 1, 0.18, 0.3).solid(2.2, 0.62, 0, 0.31); // sofá
    wall(w, 14, 17.6, -1, 0).plane(mat(tex('cork')), 2, 1, 0, 1.65, 0.03); wall(w, 18.4, 17, 0, -1).plane(mat(tex('clock')), 0.45, 0.45, 0, 2.3, 0.03); wall(w, 18, 20, 0, 1).plane(mat(posterTex(T(['Cozinha', '', 'Turno:', 'Dalva'], ["Kitchen", "", "Shift:", "Dalva"]))), 0.7, 0.93, 0, 1.6, 0.03);
    const h = new Frame(w, cw(19) + 0.65, cw(17) - 0.6); h.cyl('darkwood', 0.03, 0.03, 1.8, 0, 0, 0).cyl('darkwood', 0.22, 0.05, 0.05, 0, 0, 0).solid(0.4, 0.4, 0, 0); for (const a of [0, 1.6, 3.1, 4.7]) h.bar('darkwood', 0.014, [0, 1.65, 0], [Math.cos(a) * 0.2, 1.78, Math.sin(a) * 0.2]); h.box('cloth', 0.4, 0.95, 0.14, -0.12, 0.72, 0.12, 0.7).ball('cloth', 0.13, 0, 1.85, 0, [1, 0.6, 1]); // de longe parece alguém parado
    papers(room(w, r), 9, 6, 9);
  },
  gym(w, r) {
    const f = room(w, r), line = (a, b, u, v) => f.floor('cream', a, b, u, v, 0.007); // quadra: 15 x 9 células menos a arquibancada
    const [L, D, v0] = [26, 14, 2]; for (const s of [-1, 1]) { line(L, 0.08, 0, v0 + s * D / 2); line(0.08, D, s * L / 2, v0); line(5, 0.08, s * (L / 2 - 2.5), v0 - 2.2); line(5, 0.08, s * (L / 2 - 2.5), v0 + 2.2); line(0.08, 4.4, s * (L / 2 - 5), v0); } line(0.08, D, 0, v0);
    f.geo('cream', new THREE.RingGeometry(1.76, 1.84, 40).rotateX(-Math.PI / 2), 0, 0.008, v0); for (const s of [-1, 1]) f.geo('cream', new THREE.RingGeometry(1.76, 1.84, 24, 1, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), s * (L / 2 - 5), 0.008, v0);
    for (const [x, s] of [[24, -1], [38, 1]]) { const b = wall(w, x, 17.5, s, 0); b.box('cream', 1.7, 1, 0.04, 0, 2.1, 0.5).box('red', 0.6, 0.04, 0.045, 0, 2.62, 0.502).box('red', 0.6, 0.04, 0.045, 0, 2.24, 0.502).ring('orange', 0.23, 0.014, 0, 2.2, 0.76); for (const u of [-0.5, 0.5]) b.bar('metal', 0.03, [u, 2.9, 0], [u, 2.5, 0.48]); for (const u of [-0.28, 0.28]) b.box('red', 0.04, 0.42, 0.045, u, 2.24, 0.502); for (let i = 0; i < 10; i++) { const a = i * 0.628; b.bar('cream', 0.006, [Math.cos(a) * 0.23, 2.2, 0.76 + Math.sin(a) * 0.23], [Math.cos(a + 0.5) * 0.13, 1.82, 0.76 + Math.sin(a + 0.5) * 0.13], 3); } }
    for (const x of [26, 27.2, 28.4]) { const e = wall(w, x, 20, 0, 1); for (const u of [-0.5, 0.5]) e.box('wood', 0.08, 2.5, 0.12, u, 0, 0.1); for (let i = 0; i < 12; i++) e.rod('wood', 0.018, 1, 0, 0.3 + i * 0.18, 0.14); e.solid(1.1, 0.2, 0, 0.1); } // espaldares
    const k = wall(w, 34, 20, 0, 1); for (const y of [0.25, 0.65, 1.05]) { for (const v of [0.12, 0.42]) k.rod('metal', 0.018, 1.7, 0, y, v); for (let i = 0; i < 6; i++) if (rnd() < 0.7) k.ball(pick(['orange', 'cream', 'blue']), 0.13, -0.68 + i * 0.27, y + 0.09, 0.27); } for (const u of [-0.85, 0.85]) for (const v of [0.12, 0.42]) k.box('metal', 0.04, 1.2, 0.04, u, 0, v); k.solid(1.8, 0.55, 0, 0.28); // bolas
    for (const [u, v, c] of [[4, 5, 'orange'], [-7, 1, 'orange'], [9, -1, 'cream']]) f.ball(c, 0.13, u, 0.13, v);
    for (let x = 25; x < 38; x += 3) f.box('metal', 0.14, 0.24, 20, (x - 31) * 2, WALL_H - 0.24, 0); wall(w, 34, 11, 0, -1).plane(mat(boardTex(T(['Interclasse 1987', 'Turma 105:  0', 'Ela:  31'], ["Class Cup 1987", "Class 105:  0", "Her:  31"])), 0.08), 3.2, 1.2, 0, 2.35, 0.03); const h = wall(w, 38, 18.9, 1, 0); h.plane(mat(tex('photos')), 1.8, 0.9, 0, 1.6, 0.03);
    for (const u of [-10, -9.2]) { f.bar('cream', 0.022, [u, WALL_H, 8], [u + 0.05, 0.4, 8.1], 6).ball('cream', 0.05, u + 0.05, 0.38, 8.1); } // cordas
    bench(wall(w, 24, 13, -1, 0), 1.8); bench(wall(w, 38, 17.0, 1, 0), 1.4);
  },
  zel(w, r) {
    const t = wall(w, 14, 25, 1, 0); t.cyl('steel', 0.29, 0.29, 1.5, -0.4, 0.25, 0.32, 16).ball('steel', 0.29, -0.4, 1.75, 0.32, [1, 0.4, 1]).solid(0.6, 0.6, -0.4, 0.31).box('red', 0.18, 0.26, 0.04, -0.4, 0.6, 0.62); for (const a of [-0.52, -0.28]) t.cyl('orange', 0.025, 0.025, 1.3, a, 1.85, 0.32, 8); // aquecedor
    const m = wall(w, 10, 25, 0, -1); m.bar('wood', 0.015, [-0.5, 0, 0.35], [-0.6, 1.6, 0.04]).box('cream', 0.3, 0.12, 0.1, -0.5, 0, 0.35).bar('wood', 0.015, [-0.1, 0, 0.3], [-0.15, 1.5, 0.04]).box('orange', 0.34, 0.16, 0.06, -0.1, 0, 0.3).cyl('blue', 0.14, 0.18, 0.3, 0.45, 0, 0.35).cyl('black', 0.16, 0.16, 0.01, 0.45, 0.26, 0.35).ring('steel', 0.17, 0.008, 0.45, 0.34, 0.35).solid(1.3, 0.5, 0, 0.27);
    const b = wall(w, 10, 27, -1, 0); b.box('wood', 1.6, 0.9, 0.03, 0, 1.2, 0.02); for (let i = 0; i < 7; i++) { const u = -0.66 + i * 0.22; if (i === 3) continue; b.box(i % 2 ? 'red' : 'black', 0.035, 0.14, 0.03, u, 1.72, 0.05).box('steel', i % 3 ? 0.02 : 0.09, 0.22 + (i % 3) * 0.06, 0.02, u, 1.42, 0.05); } // ferramentas; falta uma
    const p = wall(w, 12, 29, 0, 1); for (const u of [-0.35, 0, 0.35]) p.cyl('metal', 0.025, 0.025, 1.1, u, 2.12, 0.05, 6); p.rod('metal', 0.04, 9, 0, 3.05, 0.1).rod('metal', 0.03, 9, 0, 2.95, 0.07); p.box('gold', 0.5, 0.14, 0.01, 0, 2.2, 0.08);
    const l = wall(w, 13.4, 29, 0, 1); for (const u of [-0.22, 0.22]) l.bar('steel', 0.025, [u, 0, 0.55], [u, 2.3, 0.06]); for (let i = 1; i < 8; i++) l.rod('steel', 0.018, 0.44, 0, i * 0.29, 0.55 - i * 0.062); l.solid(0.5, 0.5, 0, 0.3);
    const c = new Frame(w, cw(11), cw(29) + 0.55); for (const u of [-0.35, 0.3]) c.cyl('green', 0.24, 0.24, 0.8, u, 0, 0, 14).ring('green', 0.24, 0.015, u, 0.27, 0).ring('green', 0.24, 0.015, u, 0.53, 0); c.solid(1.15, 0.5, 0, 0); // tambores
    const f = room(w, r); f.floor('stain', 2, 1.6, 1, 0.5, 0.012); for (const v of [-3.5, -1, 1.6]) f.rod('metal', 0.045, 10, 0, 3.02, v);
  },
  hall(w, r) {
    const f = new Frame(w, cw(21.5), cw(26.5)); f.floor('rug', 5, 4, 0, 3.2, 0.008); f.geo('darkwood', new THREE.RingGeometry(1.05, 1.15, 36).rotateX(-Math.PI / 2), 0, 0.009, -1.6);
    f.floor('stain', 1.8, 3.4, 1.4, -1, 0.012); for (const [x, u] of [[19, 0], [24.4, 0]]) bench(wall(w, x, 29, 0, 1).sub(u, 0), 1.9);
    plant(new Frame(w, cw(18) - 0.2, cw(29) + 0.6)); plant(new Frame(w, cw(25.7), cw(29) + 0.6)); bin(new Frame(w, cw(26.6), cw(29) + 0.62), 'metal', 0.24);
    wall(w, 27, 24.7, 1, 0).plane(mat(tex('photos')), 2.2, 1.1, 0, 1.7, 0.03); wall(w, 16, 27, -1, 0).plane(mat(signTex(T('SECRETARIA', "OFFICE")), 0.1), 2, 0.38, 0, 2.6, 0.03).plane(mat(tex('cork')), 2.2, 1.1, 0, 1.65, 0.03); const c = wall(w, 16, 28.6, -1, 0); c.box('metal', 0.9, 1.3, 0.45, 0, 0, 0.23).solid(0.9, 0.46, 0, 0.23); for (let i = 0; i < 4; i++) c.box('steel', 0.84, 0.28, 0.02, 0, 0.04 + i * 0.32, 0.46).box('black', 0.14, 0.02, 0.03, 0, 0.23 + i * 0.32, 0.48);
    const k = wall(w, 22, 29, 0, 1); k.plane(mat(tex('clock')), 0.5, 0.5, -1.85, 2.6, 0.03); for (const x of [20, 23]) { const q = new Frame(w, cw(x), cw(25)); q.plane(mat(posterTex(x === 20 ? T(['Aviso', '', 'Portão', 'fecha às', '18h'], ["Notice", "", "Gate", "closes at", "6 pm"]) : T(['Quem', 'faltou', 'hoje?', '', 'Você'], ["Who is", "absent", "today?", "", "You"]))), 0.6, 0.79, 0, 1.6, 0.36); } papers(f, 12, 8, 14);
  },
  dir(w, r) {
    const d = new Frame(w, cw(31), cw(28)); d.floor('rug', 4.6, 3.4, 0, -1.9, 0.008); const c = d.sub(0, 0.78, Math.PI); c.box('darkwood', 0.62, 0.12, 0.5, 0, 0.42, 0).box('red', 0.54, 0.06, 0.44, 0, 0.54, 0).box('darkwood', 0.66, 1, 0.1, 0, 0.5, -0.26).box('red', 0.52, 0.72, 0.03, 0, 0.68, -0.2).cyl('black', 0.05, 0.05, 0.42, 0, 0, 0); for (const s of [-1, 1]) { c.box('darkwood', 0.08, 0.06, 0.44, s * 0.31, 0.72, 0); chair(d.sub(s * 0.75, -1.15, s * 0.25), 'red'); }
    const q = new Raised(d, 0.8); q.cyl('gold', 0.09, 0.05, 0.03, -0.9, 0, 0.15).cyl('gold', 0.012, 0.012, 0.34, -0.9, 0.03, 0.15, 6).geo('green', new THREE.CylinderGeometry(0.07, 0.13, 0.12, 14), -0.9, 0.42, 0.1).box('black', 0.2, 0.06, 0.2, 0.95, 0, 0.15).box('black', 0.07, 0.04, 0.24, 0.95, 0.07, 0.15);
    const p = wall(w, 31, 29, 0, 1); p.box('darkwood', 0.96, 1.22, 0.04, 2, 1.3, 0.02).plane(mat(tex('jornal'), 0.04), 0.88, 1.14, 2, 1.91, 0.045); // a notícia, emoldurada
    const e = wall(w, 34, 28, 1, 0); e.box('books', 1.7, 1.9, 0.32, 0, 0.05, 0.16).box('darkwood', 1.8, 0.05, 0.36, 0, 1.95, 0.18).solid(1.8, 0.36, 0, 0.18); for (const u of [-0.88, 0.88]) e.box('darkwood', 0.05, 1.95, 0.36, u, 0, 0.18);
    const s = wall(w, 29, 28.6, -1, 0); s.box('black', 0.7, 0.8, 0.5, 0, 0, 0.26).box('metal', 0.6, 0.7, 0.02, 0, 0.05, 0.52).cyl('steel', 0.05, 0.05, 0.01, 0, 0.42, 0.535).solid(0.7, 0.54, 0, 0.27); const o = new Raised(s.sub(0, 0.26), 0.8); o.cyl('gold', 0.1, 0.06, 0.05, 0, 0, 0).cyl('gold', 0.03, 0.1, 0.25, 0, 0.05, 0); // cofre e taça
    for (const [i, x] of [29.4, 33].entries()) { const h = wall(w, x, 25, 0, -1); for (const u of [-0.35, 0.35]) h.box('darkwood', 0.5, 0.38, 0.02, u, 1.5 + i * 0.1, 0.01).box('paper', 0.42, 0.3, 0.01, u, 1.54 + i * 0.1, 0.022); }
    const fl = new Frame(w, cw(34) - 0.1, cw(29) + 0.6); fl.cyl('gold', 0.02, 0.02, 2.3, 0, 0, 0, 6).cyl('black', 0.18, 0.08, 0.08, 0, 0, 0).box('green', 0.3, 1.1, 0.05, 0.12, 1.1, 0, 0.4).box('gold', 0.16, 0.3, 0.055, 0.12, 1.5, 0, 0.4).solid(0.35, 0.35, 0, 0); papers(d, 4, 5, 7);
  },
};
const room = (w, r) => new Frame(w, (r.x0 + r.x1 + 1) * CELL / 2, (r.z0 + r.z1 + 1) * CELL / 2);

function skeleton(f) { // esqueleto da aula de ciências
  f.cyl('black', 0.24, 0.2, 0.05, 0, 0, -0.12).cyl('steel', 0.015, 0.015, 1.75, 0, 0, -0.14, 6).solid(0.5, 0.5, 0, 0);
  f.ball('bone', 0.105, 0, 1.68, 0, [0.85, 1.05, 1.05]).box('bone', 0.11, 0.06, 0.1, 0, 1.545, 0.045).ball('black', 0.026, -0.036, 1.67, 0.095).ball('black', 0.026, 0.036, 1.67, 0.095).box('black', 0.02, 0.03, 0.02, 0, 1.625, 0.105); for (let i = -2; i <= 2; i++) f.box('cream', 0.014, 0.02, 0.012, i * 0.018, 1.59, 0.098);
  for (let i = 0; i < 13; i++) f.cyl('bone', 0.026, 0.026, 0.034, 0, 0.95 + i * 0.045, -0.04, 6); for (let i = 0; i < 6; i++) { const g = new THREE.TorusGeometry(0.115 + Math.sin(i * 0.55) * 0.03, 0.01, 4, 14).rotateX(Math.PI / 2 + 0.2); g.scale(1, 1, 0.75); f.geo('bone', g, 0, 1.42 - i * 0.052, 0.02); }
  f.box('bone', 0.03, 0.24, 0.02, 0, 1.2, 0.11).box('bone', 0.24, 0.1, 0.09, 0, 0.9, -0.02).rod('bone', 0.013, 0.34, 0, 1.46, 0.01);
  for (const s of [-1, 1]) { const J = (p) => f.ball('bone', 0.03, ...p), L = (r, a, b) => { f.bar('bone', r, a, b); J(b); }; J([s * 0.18, 1.45, 0]); L(0.017, [s * 0.18, 1.45, 0], [s * 0.22, 1.16, 0]); L(0.014, [s * 0.22, 1.16, 0], [s * 0.24, 0.9, 0.05]); for (let i = -1; i <= 1; i++) f.bar('bone', 0.006, [s * 0.24, 0.9, 0.05], [s * 0.24 + i * 0.02, 0.76, 0.07], 4); L(0.021, [s * 0.09, 0.9, 0], [s * 0.1, 0.48, 0.01]); L(0.017, [s * 0.1, 0.48, 0.01], [s * 0.1, 0.09, -0.02]); f.box('bone', 0.07, 0.04, 0.2, s * 0.1, 0.05, 0.05); }
}

// parede encostada em corredor: [x, z, dx, dz, o quê]
const HALLWAYS = [
  [4.5, 8, 0, -1, 'cork'], [13.5, 8, 0, -1, 'extinguisher'], [17.4, 8, 0, -1, 'fountain'], [25.5, 8, 0, -1, 'photos'], [31, 8, 0, -1, 'radiator'], [38.6, 8, 0, -1, 'bench'],
  [7, 9, 0, 1, 'bench'], [11, 9, 0, 1, 'radiator'], [24.6, 9, 0, 1, 'bench'], [31, 9, 0, 1, 'fountain'], [35.5, 9, 0, 1, 'cork'], [38.4, 9, 0, 1, 'bin'],
  [2, 10, -1, 0, 'extinguisher'], [2, 15, -1, 0, 'photos'], [41, 14.2, 1, 0, 'cork'], [41, 21, 1, 0, 'extinguisher'],
  [5, 22, 0, -1, 'radiator'], [12.5, 22, 0, -1, 'cork'], [19, 22, 0, -1, 'bin'], [28.6, 22, 0, -1, 'bench'], [33.6, 22, 0, -1, 'extinguisher'], [38.6, 22, 0, -1, 'photos'],
  [4, 23, 0, 1, 'bench'], [14.4, 23, 0, 1, 'fountain'], [33.2, 23, 0, 1, 'cork'], [36.8, 23, 0, 1, 'radiator'],
];

export function furnish(w) {
  seed = 4242; const { map } = w, hot = [...map.spots.map((s) => [s.x, s.z]), ...w.items.map((i) => [i.x, i.z])];
  const free = (x, z, r = 0.42) => hot.every(([a, b]) => Math.hypot(a - x, b - z) > r); // nada em cima de onde pode haver item ou bilhete
  for (const p of map.props) { PROPS[p.t](new Frame(w, p.x, p.z), p, free); w.addCollider(p.x, p.z, p.w, p.d); }
  for (const r of ROOMS) {
    DECOR[r.kind](w, r);
    for (let x = r.x0 + 1, i = 0; x < r.x1; x += 4) for (let z = r.z0 + 1; z <= r.z1; z += 3, i++) lampOff(new Frame(w, cw(x), cw(z), 0), r.kind !== 'gym' && i === (r.x0 + r.z0) % 5);
  }
  for (const [x, z, dx, dz, k] of HALLWAYS) { const f = wall(w, x, z, dx, dz); if (k === 'cork' || k === 'photos') f.plane(mat(tex(k)), 2, 1, 0, 1.6, 0.03); else if (k === 'bin') bin(f.sub(0, 0.32)); else ({ extinguisher, fountain, radiator, bench })[k](f); }
  for (let i = 0, n = 0; i < 900 && n < 46; i++) { const x = Math.floor(rnd() * W), z = Math.floor(rnd() * H); if (map.at(x, z) !== FLOOR || map.room[z * W + x]) continue; n++; papers(new Frame(w, cw(x), cw(z)), 1.6, 1.6, 1); }
}
