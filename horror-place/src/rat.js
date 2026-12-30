// O rato: de vez em quando atravessa o chão na frente do jogador, de parede a parede. Só ambiente, não atrai ninguém.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, FLOOR, WALL, wc, idx } from './map.js';
import { tex } from './textures.js';
import { taper } from './dalva.js';
import { surface } from './retro.js';

const EVERY = [30, 70]; // segundos entre um rato e outro
const SPEED = 3.1;

export class Rat {
  constructor({ world, player, audio }) {
    Object.assign(this, { world, player, audio });
    this.wait = 14 + Math.random() * 14; this.run = null; this.holes = []; this.count = 0;
    const g = (this.group = new THREE.Group());
    const fur = surface({ map: tex('cloth'), color: 0xb09a86, roughness: 0.75 }), pink = surface({ color: 0x8a5a52, roughness: 0.5 });
    const ball = (sx, sy, sz, x, y, z) => new THREE.SphereGeometry(1, 14, 10).scale(sx, sy, sz).translate(x, y, z);
    const add = (geo, m, parent = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; parent.add(o); return o; };
    // anda para +z: anca larga, peito estreito, focinho pontudo
    this.body = new THREE.Group(); g.add(this.body);
    add(mergeGeometries([ball(0.05, 0.048, 0.085, 0, 0.06, -0.035), ball(0.038, 0.038, 0.065, 0, 0.055, 0.05)]), fur, this.body);
    this.head = new THREE.Group(); this.head.position.set(0, 0.062, 0.105); this.body.add(this.head);
    add(mergeGeometries([ball(0.027, 0.026, 0.038, 0, 0, 0.01), ball(0.014, 0.013, 0.03, 0, -0.006, 0.043)]), fur, this.head);
    add(mergeGeometries([ball(0.015, 0.017, 0.004, 0.022, 0.026, -0.006), ball(0.015, 0.017, 0.004, -0.022, 0.026, -0.006), ball(0.005, 0.005, 0.005, 0, -0.005, 0.073)]), pink, this.head);
    add(mergeGeometries([ball(0.0048, 0.0048, 0.0048, 0.019, 0.007, 0.03), ball(0.0048, 0.0048, 0.0048, -0.019, 0.007, 0.03)]), surface({ color: 0x080404, emissive: 0xff5030, emissiveIntensity: 0.5, roughness: 0.05 }), this.head);
    this.tail = add(taper([[0, 0, 0], [0.02, -0.02, -0.09], [-0.025, -0.032, -0.18], [0.015, -0.034, -0.27]], 0.0075, 6, 14), pink, this.body);
    this.tail.position.set(0, 0.045, -0.11);
    this.legs = [[1, 0.06], [-1, 0.06], [1, -0.07], [-1, -0.07]].map(([s, z], i) => {
      const l = add(new THREE.BoxGeometry(0.011, 0.045, 0.02).translate(0, -0.02, 0.004), pink); l.position.set(s * 0.034, 0.042, z);
      return { l, phase: i === 0 || i === 3 ? 0 : Math.PI };
    });
    g.visible = false; world.scene.add(g);
  }

  // Procura uma travessia de parede a parede (ou até um móvel), perpendicular ao olhar.
  findPath() {
    const { map } = this.world, { pos, yaw } = this.player, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const ax = Math.abs(fx) > Math.abs(fz) ? [0, 1] : [1, 0];
    for (const r of [2.6, 3.3, 2, 4]) {
      const x = pos.x + fx * r, z = pos.z + fz * r;
      if (map.grid[idx(wc(x), wc(z))] !== FLOOR || !map.walkable(wc(x), wc(z)) || !map.los(pos.x, pos.z, x, z)) continue;
      const end = (s) => {
        for (let n = 1; n <= 4; n++) {
          const cx = wc(x) + ax[0] * s * n, cz = wc(z) + ax[1] * s * n, c = map.at(cx, cz);
          if (c === FLOOR && map.walkable(cx, cz)) continue;
          if (c !== WALL && c !== FLOOR) return null; // vão de porta
          const edge = (v, k) => (s > 0 ? k * CELL : (k + 1) * CELL); // face da célula que barrou
          return { x: ax[0] ? edge(x, cx) : x, z: ax[1] ? edge(z, cz) : z, wall: c === WALL, s };
        }
        return null;
      };
      const a = end(-1), b = end(1);
      if (a && b && Math.hypot(a.x - b.x, a.z - b.z) > 2.5) return Math.random() < 0.5 ? [a, b, ax] : [b, a, ax];
    }
    return null;
  }

  hole({ x, z, s, wall }, ax) {
    if (!wall) return;
    const shape = new THREE.Shape(); shape.moveTo(-0.075, 0); shape.lineTo(-0.07, 0.07); shape.quadraticCurveTo(-0.01, 0.17, 0.065, 0.08); shape.lineTo(0.08, 0);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), surface({ color: 0x020202, roughness: 1 }));
    m.position.set(x - ax[0] * s * 0.056, 0.002, z - ax[1] * s * 0.056); m.rotation.y = Math.atan2(-ax[0] * s, -ax[1] * s);
    this.world.scene.add(m); this.holes.push(m);
    if (this.holes.length > 12) { const old = this.holes.shift(); this.world.scene.remove(old); old.geometry.dispose(); old.material.dispose(); }
  }

  start() {
    const p = this.findPath();
    if (!p) return false;
    const [a, b, ax] = p, dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z), len = Math.hypot(b.x - a.x, b.z - a.z);
    this.hole(a, ax); this.hole(b, ax);
    // começa e termina escondido atrás do rodapé
    this.run = { x: a.x - dx * 0.2, z: a.z - dz * 0.2, dx, dz, len: len + 0.55, d: 0, stop: len * (0.35 + Math.random() * 0.3), rest: Math.random() < 0.7 ? 0.35 + Math.random() * 0.5 : 0, t: 0, step: 0 };
    this.count++; this.group.visible = true; this.place();
    this.audio.ratSqueak(this.at());
    return true;
  }
  at() { const { x, z } = this.group.position; return { x, y: 0.1, z }; }
  place() {
    const r = this.run, w = Math.sin(r.d * 3.2) * 0.07 * Math.min(1, r.d, r.len - r.d); // corre em zigue-zague leve
    this.group.position.set(r.x + r.dx * r.d + r.dz * w, 0.004, r.z + r.dz * r.d + r.dx * w);
    this.group.rotation.y = Math.atan2(r.dx, r.dz) + Math.cos(r.d * 3.2) * 0.18;
  }

  // quiet: não começa outro agora (perseguição, esconderijo ou susto em andamento)
  update(dt, quiet) {
    const r = this.run;
    if (!r) {
      if ((this.wait -= dt) <= 0 && !quiet) this.wait = this.start() ? EVERY[0] + Math.random() * (EVERY[1] - EVERY[0]) : 0.5;
      return;
    }
    r.t += dt;
    const pausing = r.d >= r.stop && r.rest > 0;
    if (pausing) { // para no meio, ergue o focinho e fareja
      r.rest -= dt;
      this.head.rotation.set(-0.45 + Math.sin(r.t * 38) * 0.07, Math.sin(r.t * 7) * 0.6, 0); this.body.rotation.x = -0.12;
      if (r.rest <= 0) this.audio.ratSqueak(this.at());
    } else {
      r.d += SPEED * dt; r.step += dt;
      this.head.rotation.set(0, 0, 0); this.body.rotation.x = Math.sin(r.t * 42) * 0.06; this.body.position.y = Math.abs(Math.sin(r.t * 21)) * 0.008;
      for (const { l, phase } of this.legs) l.rotation.x = Math.sin(r.t * 42 + phase) * 0.9;
      if (r.step > 0.055) { r.step = 0; this.audio.ratStep(this.at()); }
      this.place();
    }
    this.tail.rotation.y = Math.sin(r.t * (pausing ? 5 : 19)) * 0.3;
    if (r.d >= r.len) { this.run = null; this.group.visible = false; }
  }
}
