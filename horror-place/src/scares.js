// Sustos avulsos: armário que perde a porta, lâmpada que estoura ou despenca, porta que bate sozinha,
// pancadas dentro de um armário e a primeira aparição dela. Nunca durante a perseguição, nem um em cima do outro.
import * as THREE from 'three';
import { T } from './i18n.js';
import { FLOOR, wc, idx } from './map.js';
import { tex, lockerInTex } from './textures.js';
import { surface } from './retro.js';

const FLOOR_Y = 0.1, G = 9.8;
const LIMIT = { lamp: 4, slam: 3, bang: 3, locker: 3 }; // quantas vezes cada um pode acontecer por partida
const INSIDE = [T('Não adianta se esconder', "Hiding is no use"), T('Ela conhece este lugar', "She knows this place"), T('Eu ouvi a concha', "I heard the ladle")];

export class Scares {
  constructor({ world, player, monster, audio }) {
    Object.assign(this, { world, player, monster, audio });
    this.wait = 18;        // tempo até o próximo susto poder acontecer
    this.count = { lamp: 0, slam: 0, bang: 0, locker: 0 };
    this.tries = 0;        // armários abertos com calma até agora
    this.jobs = [];        // animações em andamento: função(dt) que devolve true ao terminar
    this.shake = 0; this.jolt = 0; // jolt: susto novo, para o main.js acelerar o medo
    this.ghosted = false;
    this.fallNext = Math.random() < 0.5; // alterna entre cair e estourar
    this.sparks = Array.from({ length: 18 }, () => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), surface({ color: 0xffb050, emissive: 0xffa030, emissiveIntensity: 4 }));
      m.visible = false; m.userData.v = new THREE.Vector3(); world.scene.add(m); return m;
    });
  }

  hit(kind, shake) {
    if (kind in this.count) this.count[kind]++;
    this.wait = 24 + Math.random() * 22; this.shake = Math.max(this.shake, shake); this.jolt = 1;
  }

  update(dt, { power, clock }) {
    const now = this.jobs; this.jobs = []; // um job pode criar outros (as faíscas) enquanto roda
    this.jobs.push(...now.filter((job) => !job(dt)));
    this.shake = Math.max(0, this.shake - dt * 1.8);
    if (power || this.player.hidden || this.monster.state === 'chase') return;
    if ((this.wait -= dt) > 0) return;
    if (!this.ghosted && this.monster.state === 'dormant' && clock < 45 && this.ghost()) return;
    if (this.lamp()) return;
    // as lâmpadas dependem de você passar por uma: os outros sustos esperam um pouco a vez delas
    if (this.count.lamp <= this.count.slam + this.count.bang && this.count.lamp < LIMIT.lamp && this.wait > -25) return;
    this.slam() || this.bang();
  }

  // ângulo entre para onde o jogador olha e o ponto: 1 à frente, -1 às costas
  facing(x, z) {
    const { pos, yaw } = this.player, dx = x - pos.x, dz = z - pos.z;
    return (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (Math.hypot(dx, dz) || 1);
  }
  clear(x, z) { const { pos } = this.player; return this.world.map.los(pos.x, pos.z, x, z, { propsBlock: false }); }

  // ---------- armário ----------
  // Chamado ao abrir um armário sem ela no encalço. Devolve true se a porta caiu.
  openLocker(it) {
    if (this.monster.state === 'chase' || this.count.locker >= LIMIT.locker) return false;
    this.tries++;
    const due = this.count.locker === 0 ? this.tries >= 2 || Math.random() < 0.5 : Math.random() < 0.25;
    if (!due) return false;
    const { x, z, dir: [nx, nz] } = it.locker, { world, player, audio, monster } = this;
    const g = new THREE.Group(); g.position.set(x + nx * 0.3, 0, z + nz * 0.3); g.rotation.y = Math.atan2(nx, nz);
    const side = (player.pos.x - x) * nz - (player.pos.z - z) * nx < 0 ? -1 : 1; // a folha em frente ao jogador
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.92), surface({ map: lockerInTex(INSIDE[this.count.locker]) }));
    inside.position.set(side * 0.45, 1, 0.006); inside.receiveShadow = true;
    const geo = new THREE.BoxGeometry(0.88, 1.94, 0.035).translate(0, 0.97, 0), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (side > 0 ? 0.5 : 0));
    const door = new THREE.Mesh(geo, surface({ map: tex('locker') }));
    door.position.set(side * 0.45, 0.03, 0.03); door.castShadow = door.receiveShadow = true;
    g.add(inside, door); world.scene.add(g);
    it.active = false; // sem porta, não esconde mais ninguém
    this.hit('locker', 0.35); audio.hingeSnap();

    let a = 0.1, w = 0.7, bounces = 0, back = 0;
    this.jobs.push((dt) => {
      // o jogador recua no susto, para a porta passar rente
      const reach = (player.pos.x - g.position.x) * nx + (player.pos.z - g.position.z) * nz;
      if (back < 0.7 && reach < 1.85 && !player.hidden) { player.pos.x += nx * dt * 3.4; player.pos.z += nz * dt * 3.4; world.resolve(player.pos, 0.3); }
      back += dt;
      w += (1.5 * G / 1.94) * Math.sin(a) * dt; a += w * dt;
      if (a >= Math.PI / 2) {
        a = Math.PI / 2;
        audio.lockerCrash({ x: x + nx, y: 0.1, z: z + nz }, bounces ? 0.35 : 1);
        if (!bounces) { this.shake = 1; monster.hear(x, z, 16); }
        w *= -0.2;
        if (++bounces > 2) { door.rotation.x = a; return true; }
      }
      door.rotation.x = a; door.rotation.z = side * 0.05 * Math.min(1, a);
      return false;
    });
    return true;
  }

  // ---------- lâmpadas ----------
  lamp() {
    if (this.count.lamp >= LIMIT.lamp) return false;
    const { world, player } = this;
    const L = world.lamps.find(({ dead, over, l: { position: p } }) => {
      const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
      return !dead && over === undefined && d > 1.7 && d < 5 && this.facing(p.x, p.z) > 0.6 && this.clear(p.x, p.z);
    });
    if (!L) return false;
    const k = idx(wc(L.m.position.x), wc(L.m.position.z)), free = world.map.grid[k] === FLOOR && !world.map.blocked[k];
    const fall = this.fallNext && free; this.fallNext = !fall;
    this.hit('lamp', 0);
    this.jolt = 0; // o susto vem no fim do zumbido
    this.breakLamp(L, fall);
    return true;
  }
  breakLamp(L, fall) {
    const { world, audio, monster } = this, m = L.m, p = m.position, y0 = p.y;
    let t = 0, v = 0, phase = 0;
    audio.lampBuzz({ x: p.x, y: y0, z: p.z }, fall);
    this.jobs.push((dt) => {
      t += dt;
      if (phase === 0) { // falha, zumbindo; se vai cair, já balança no fio
        L.over = world.calm ? 0.5 : Math.random() < 0.5 ? 1.5 : 0.1;
        if (fall) m.rotation.z = Math.sin(t * 26) * 0.07 * t;
        if (t < 0.75) return false;
        phase = 1;
        this.burst(p, 10);
        if (!fall) { audio.lampPop({ x: p.x, y: y0, z: p.z }); return this.kill(L, 0.45, 7); }
        audio.wireSnap({ x: p.x, y: y0, z: p.z });
      }
      v += G * dt; p.y -= v * dt; L.l.position.y = Math.max(0.3, p.y - 0.2); m.rotation.z += dt * 0.5;
      if (p.y > FLOOR_Y) return false;
      p.y = FLOOR_Y; m.rotation.set(0.05, 0.5, 0.06);
      this.burst(p, 18); audio.lampCrash({ x: p.x, y: 0.1, z: p.z });
      return this.kill(L, 1, 14);
    });
  }
  kill(L, shake, radius) {
    L.dead = true; this.shake = Math.max(this.shake, shake); this.jolt = 1;
    this.monster.hear(L.m.position.x, L.m.position.z, radius);
    return true;
  }
  burst(p, n) {
    let life = 0;
    for (const s of this.sparks) s.visible = false;
    const list = this.sparks.slice(0, n);
    for (const s of list) {
      s.visible = true; s.position.set(p.x + (Math.random() - 0.5) * 0.9, Math.max(0.15, p.y - 0.06), p.z);
      s.userData.v.set((Math.random() - 0.5) * 3.4, Math.random() * (p.y < 1 ? 3.6 : 0.6), (Math.random() - 0.5) * 3.4);
    }
    this.burstId = (this.burstId || 0) + 1;
    const id = this.burstId;
    this.jobs.push((dt) => {
      if (id !== this.burstId) return true; // outra explosão já usa as faíscas
      life += dt;
      for (const s of list) {
        const q = s.userData.v; q.y -= G * dt; s.position.addScaledVector(q, dt);
        if (s.position.y < 0.02) { s.position.y = 0.02; q.set(q.x * 0.5, -q.y * 0.35, q.z * 0.5); }
        s.scale.setScalar(Math.max(0.01, 1 - life / 1.1));
      }
      if (life < 1.1) return false;
      for (const s of list) s.visible = false;
      return true;
    });
  }

  // ---------- porta que bate sozinha, de preferência às costas ----------
  slam() {
    if (this.count.slam >= LIMIT.slam) return false;
    const { world, player, monster } = this;
    const d = world.map.doors.find((o) => {
      const r = Math.hypot(o.wx - player.pos.x, o.wz - player.pos.z);
      return o.open && o.t === 1 && r > 2.6 && r < 8 && this.facing(o.wx, o.wz) < 0.3 && monster.dist({ x: o.wx, z: o.wz }) > 3;
    });
    if (!d) return false;
    this.hit('slam', 0.5);
    world.setDoor(d, false, 6); this.audio.door({ x: d.wx, z: d.wz }, false, { fast: true });
    monster.hear(d.wx, d.wz, 9);
    return true;
  }

  // ---------- pancadas de dentro de um armário por onde você passa ----------
  bang() {
    if (this.count.bang >= LIMIT.bang) return false;
    const { pos } = this.player;
    const it = this.world.interactables.find((o) => o.type === 'locker' && o.active && Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < 1.7 && this.clear(o.pos.x, o.pos.z));
    if (!it) return false;
    this.hit('bang', 0.4); this.audio.lockerBang({ x: it.pos.x, y: 1.2, z: it.pos.z });
    this.monster.hear(it.pos.x, it.pos.z, 8);
    return true;
  }

  // ---------- aparição: ela parada ao longe, por um relâmpago, antes de acordar ----------
  ghost() {
    const { world, player, monster, audio } = this, { map } = world, fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
    let at = null;
    for (let r = 1; r <= 8.5; r += 0.5) {
      const x = player.pos.x + fx * r, z = player.pos.z + fz * r, cx = wc(x), cz = wc(z);
      if (!map.walkable(cx, cz) || map.grid[idx(cx, cz)] !== FLOOR || !map.los(player.pos.x, player.pos.z, x, z)) break;
      if (r >= 6) at = { x, z };
    }
    if (!at) return false;
    world.resolve(at, 0.4);
    this.ghosted = true; this.hit('ghost', 0);
    const g = monster.group; let t = 0;
    monster.pose();
    g.position.set(at.x, 0, at.z); g.rotation.y = Math.atan2(player.pos.x - at.x, player.pos.z - at.z);
    monster.head.rotation.set(0, 0, 0.75); monster.face.open(0.1);
    g.visible = true; world.flash = 1; audio.apparition({ x: at.x, y: 1.8, z: at.z });
    this.jobs.push((dt) => {
      t += dt;
      if (monster.state !== 'dormant') return true; // acordou de verdade: o corpo agora é da IA
      if (t < 1 && Math.hypot(player.pos.x - at.x, player.pos.z - at.z) > 4.5) return false;
      g.visible = false; return true;
    });
    return true;
  }
}
