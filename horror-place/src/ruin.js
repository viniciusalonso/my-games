// O abandono: mofo, rachaduras, teias, hera, goteiras, entulho e pichações.
// Tudo entra com o prefixo "ruin:", num grupo à parte, para a abertura poder mostrar a escola como era.
import * as THREE from 'three';
import { T } from './i18n.js';
import { CELL, WALL_H, W, H, WALL, FLOOR, START, EXIT, PANEL, cw, idx } from './map.js';
import { posterTex, grafTex } from './textures.js';
import { surface } from './retro.js';

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// texto, célula x, célula z, parede, largura, cor
const GRAFFITI = [
  [T('Dalva era inocente', "Dalva was innocent"), 27.3, 8, 0, -1, 2.8, '#1d1a17'], [T('Ela ainda serve a sopa', "She still serves the soup"), 29, 9, 0, 1, 3, '#8a2018'],
  [T('Não diga seu nome', "Don't say your name"), 24.1, 22, 0, -1, 2.6, '#8a2018'], [T('31 pratos', "31 plates"), 5, 13, -1, 0, 1.9, '#8a2018'],
  [T('A 105 mentiu', "105 lied"), 25.4, 11, 0, -1, 2.6, '#1d1a17'], [T('Volte', "Go back"), 5, 9, 0, 1, 1.6, '#1d1a17'],
];
const NOTICES = [
  [T(['Escola', 'fechada', '', 'agosto', '1987'], ["School", "closed", "", "August", "1987"]), 23.2, 29, 0, 1], [T(['Interditado', '', 'Saúde', 'Pública'], ["Condemned", "", "Health", "Dept."]), 9.6, 22, 0, -1],
];

export function ruin(w) {
  seed = 1987;
  const { map } = w, faces = [], floors = [], corners = [];
  const nearDoor = (x, z) => map.doors.some((d) => Math.abs(d.x - x) + Math.abs(d.z - z) < 2);
  const reserved = (x, z) => Math.abs(x - EXIT.x) < 1.6 && z === EXIT.z || (x === PANEL.x && z === PANEL.z);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (map.at(x, z) !== FLOOR) continue;
    if (!map.blocked[idx(x, z)] && !(x === START.x && z === START.z)) floors.push([x, z]);
    const s = SIDES.filter(([dx, dz]) => map.at(x + dx, z + dz) === WALL);
    if (!reserved(x, z)) for (const [dx, dz] of s) faces.push([x, z, dx, dz]);
    const a = s.find((v) => v[0]), b = s.find((v) => v[1]);
    if (a && b) corners.push([x, z, a[0], b[1]]);
  }
  const some = (list, n) => { const l = [...list], out = []; while (out.length < n && l.length) out.push(l.splice(Math.floor(rnd() * l.length), 1)[0]); return out; };
  // largura negativa espelha o desenho
  const onWall = (name, [x, z, dx, dz], ww, hh, y, off) => {
    if (ww < 0) { const g = new THREE.PlaneGeometry(-ww, hh), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, 1 - uv.getX(i)); g.rotateY(Math.atan2(-dx, -dz)); g.translate(cw(x) + dx * (1 - off), y, cw(z) + dz * (1 - off)); w.push(name, g); return; }
    w.quad(name, ww, hh, cw(x) + dx * (1 - off), y, cw(z) + dz * (1 - off), [-dx, -dz]);
  };
  const onFloor = (name, x, z, a, b, y, ry = rnd() * 6) => { const g = new THREE.PlaneGeometry(a, b); g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x, y, z); w.push(name, g); };

  // paredes
  for (const f of some(faces, 170)) { const h = 1 + rnd() * 1.4, low = rnd() < 0.45; onWall('ruin:mofo', f, (rnd() < 0.5 ? -1 : 1) * 1.98, h, low ? h / 2 : WALL_H - h / 2, 0.012); }
  for (const f of some(faces, 95)) onWall('ruin:racha', f, rnd() < 0.5 ? -1.4 : 1.4, 2, WALL_H - 1, 0.016);
  for (const [x, z, dx, dz] of corners) { // teias nos cantos do teto
    if (rnd() < 0.2) continue;
    const s = 0.8 + rnd() * 0.5;
    w.quad('ruin:teia', s, s, cw(x) + dx * (1 - s * 0.36), WALL_H - s / 2, cw(z) + dz * (1 - s * 0.36), [-dx, -dz]);
  }

  for (const f of some(faces.filter(([x, z]) => !map.room[idx(x, z)] && !nearDoor(x, z)), 16)) onWall('ruin:hera', f, 1.95, 1.4 + rnd() * 1.2, WALL_H - 0.75, 0.05); // hera descendo do forro nos corredores

  // janelas: tábuas pregadas ou hera entrando
  for (const [x, z, dx, dz] of faces) {
    if ((z !== 2 && z !== 29) || x % 2 !== 1 || !dz || map.room[idx(x, z)] === 'zel') continue;
    const k = rnd();
    if (k < 0.4) for (let i = 0; i < 3; i++) w.box('ruin:darkwood', 1.75, 0.17, 0.03, cw(x), 1.45 + i * 0.48, cw(z) + dz * (0.86 - i * 0.004), 0, (rnd() - 0.5) * 0.35);
    else if (k < 0.85) { onWall('ruin:hera', [x, z, dx, dz], 2, 2.7, WALL_H - 1.35, 0.17); onFloor('ruin:folhas', cw(x), cw(z) + dz * 0.2, 1.9, 1.6, 0.016, 0); }
  }

  // chão: folhas secas e mato nas frestas
  for (const [x, z] of some(floors, 130)) onFloor('ruin:folhas', cw(x) + rnd() - 0.5, cw(z) + rnd() - 0.5, 1.8, 1.8, 0.015 + rnd() * 0.002);
  for (const [x, z, dx, dz] of some(faces, 80)) {
    if (nearDoor(x, z)) continue;
    const s = 0.45 + rnd() * 0.4, a = rnd() * 3, px = cw(x) + dx * 0.8 + (dz ? rnd() - 0.5 : 0), pz = cw(z) + dz * 0.8 + (dx ? rnd() - 0.5 : 0);
    for (const t of [0, 1.05, 2.1]) w.quad('ruin:mato', s, s, px, s / 2, pz, [Math.cos(a + t), Math.sin(a + t)]);
  }

  // forro caído, fios soltos, entulho e goteiras
  w.drips = [];
  const open = floors.filter(([x, z]) => !nearDoor(x, z) && w.lamps.every(({ l }) => Math.hypot(l.position.x - cw(x), l.position.z - cw(z)) > 2.5));
  for (const [i, [x, z]] of some(open, 44).entries()) {
    const px = cw(x), pz = cw(z);
    w.quad('ruin:buraco', 1.9, 1.9, px, WALL_H - 0.014, pz, 'down');
    for (let k = 0; k < 2; k++) { const l = 0.4 + rnd() * 0.7; w.box('ruin:black', 0.018, l, 0.018, px + rnd() - 0.5, WALL_H - l / 2, pz + rnd() - 0.5, 0, (rnd() - 0.5) * 0.3); }
    if (rnd() < 0.7) w.box('ruin:ceil', 0.9, 0.03, 0.75, px + 0.5, WALL_H - 0.3, pz, rnd(), 0.8);
    for (let k = 0; k < 9; k++) { const s = 0.06 + rnd() * 0.2; w.box(rnd() < 0.6 ? 'ruin:ceil' : 'ruin:wall', s * 1.6, s * 0.4, s, px + (rnd() - 0.5) * 1.7, s * 0.2, pz + (rnd() - 0.5) * 1.7, rnd() * 6, (rnd() - 0.5) * 0.3); }
    if (i % 2) continue;
    onFloor('ruin:agua', px, pz, 1.9, 1.6, 0.019);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.1, 0.014), surface({ color: 0x9fb4c0, roughness: 0.1, emissive: 0x304048 }));
    m.position.set(px, -1, pz); w.scene.add(m);
    w.drips.push({ m, t: rnd() * 4, wait: 1.6 + rnd() * 3 });
  }

  // fita de interdição na frente da cantina
  for (const [y, rz] of [[1.02, 0.015], [0.8, -0.03]]) {
    const g = new THREE.PlaneGeometry(9.4, 0.09), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 9);
    g.rotateZ(rz); g.translate(cw(8.5), y, cw(12) + 0.78); w.push('ruin:fita', g);
  }

  const plane = (map, o, ww, hh, x, y, z, dx, dz, off) => w.ruin.add(w.plane(surface({ map, ...o }), ww, hh, cw(x) + dx * (1 - off), y, cw(z) + dz * (1 - off), [-dx, -dz]));
  for (const [t, x, z, dx, dz, ww, color] of GRAFFITI) plane(grafTex(t, color), { transparent: true, depthWrite: false }, ww, ww / 2, x, 1.75, z, dx, dz, 0.02);
  for (const [lines, x, z, dx, dz] of NOTICES) plane(posterTex(lines), {}, 0.75, 1, x, 1.6, z, dx, dz, 0.03);
}
