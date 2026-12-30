import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MONSTER_START, W, H, FLOOR, ROOMS, cw, wc, idx } from './map.js';
import { tex } from './textures.js';
import { surface } from './retro.js';
import { deadHead, deadHair, deadHand, rags } from './dalva.js';

const roomCenter = ROOMS.map((r) => [Math.round((r.x0 + r.x1) / 2), Math.round((r.z0 + r.z1) / 2)]);

// Estados: dormant -> patrol <-> investigate -> chase -> search -> patrol
export class Monster {
  constructor(world, audio) {
    this.world = world; this.map = world.map; this.audio = audio;
    this.pos = { x: cw(MONSTER_START.x), z: cw(MONSTER_START.z) };
    this.state = 'dormant';
    this.path = []; this.repath = 0; this.wait = 0; this.doorT = 0;
    this.last = null;       // último lugar em que soube do jogador
    this.unseen = 99;       // tempo desde que viu o jogador
    this.notice = 0;        // 0..1, demora um instante para reconhecer
    this.searchT = 0; this.alarmT = 0; this.stuck = 0;
    this.yaw = 0; this.stepD = 0; this.anim = 0; this.clankT = 2; this.breathT = 3; this.humT = 6;
    this.clock = 0; this.twitchT = 2; this.twitch = [0, 0, 0]; this.jaw = 0; this.spot = 0;
    this.build();
  }

  build() {
    const g = (this.group = new THREE.Group());
    const M = (n, color, o) => surface({ map: tex(n), color, ...o });
    const cloth = M('cloth', 0x6a6a72), skin = M('skin', 0x6e675d), hair = M('hair', 0x303030, { roughness: 0.9 });
    const box = (w, h, d, m, x, y, z, parent) => {
      const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.45), m);
      b.position.set(x, y, z); b.castShadow = true; parent.add(b); return b;
    };
    const joint = (x, y, z, parent) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
    const apron = M('avental', 0x9a968c), steel = M('steel', 0x8a8a86, { metalness: 0.4 });
    // corpo comprido e curvado, com vestido, avental e touca de merendeira
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 0.8, 20), cloth);
    skirt.position.y = 0.85; skirt.castShadow = true; g.add(skirt);
    const front = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.35, 0.68, 14, 1, true, -1, 2), apron);
    front.position.y = 0.9; g.add(front);
    this.spine = joint(0, 1.2, 0, g);
    box(0.4, 0.62, 0.22, cloth, 0, 0.3, 0, this.spine);
    box(0.1, 0.2, 0.1, skin, 0, 0.68, 0.03, this.spine);
    box(0.3, 0.46, 0.03, apron, 0, 0.22, 0.115, this.spine);
    for (const s of [-1, 1]) box(0.045, 0.24, 0.025, apron, s * 0.11, 0.51, 0.115, this.spine);
    box(0.42, 0.06, 0.24, apron, 0, 0.03, 0, this.spine);
    box(0.2, 0.12, 0.05, apron, 0, 0.05, -0.13, this.spine);
    this.head = joint(0, 0.76, 0.06, this.spine);
    this.face = deadHead(); this.head.add(this.face.group);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, 0, 6.3, 0, 1.6), apron);
    cap.scale.set(0.76, 0.62, 0.86); cap.position.set(0, 0.225, -0.035); cap.rotation.set(-0.22, 0, 0.1); cap.castShadow = true; this.head.add(cap);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.011, 8, 32), apron); // elástico da touca
    band.scale.set(1, 1.13, 1); band.rotation.set(Math.PI / 2 - 0.22, 0.1, 0); band.position.copy(cap.position); this.head.add(band);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), hair); // cabelo preso, como em vida
    bun.scale.set(1, 1.1, 0.8); bun.position.set(0, 0.17, -0.06); bun.castShadow = true; this.head.add(bun);
    // só depois de morta: cabelo solto, barra rasgada, garras
    const strands = new THREE.Mesh(deadHair(), hair); strands.castShadow = true; this.head.add(strands);
    const torn = new THREE.Mesh(rags(), cloth.clone()); torn.material.side = THREE.DoubleSide; torn.position.y = 0.47; g.add(torn);
    this.loose = [strands, torn];
    this.arms = [-1, 1].map((s) => {
      const a = joint(s * 0.25, 0.55, 0, this.spine);
      box(0.1, 0.55, 0.1, cloth, 0, -0.27, 0, a); box(0.19, 0.13, 0.15, cloth, -s * 0.05, -0.02, 0, a);
      const e = joint(0, -0.55, 0, a);
      box(0.075, 0.6, 0.075, skin, 0, -0.3, 0, e);
      const claw = new THREE.Mesh(deadHand(s), skin); claw.position.y = -0.58; claw.castShadow = true; e.add(claw);
      return { a, e, s };
    });
    this.legs = [-1, 1].map((s) => { const l = joint(s * 0.1, 0.8, 0, g); box(0.085, 0.8, 0.085, skin, 0, -0.4, 0, l); return { l, s }; });
    // a concha de servir, sempre na mão
    box(0.022, 0.62, 0.014, steel, 0, -0.92, 0.03, this.arms[1].e);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 6, 0, 6.3, 1.57, 1.57), steel.clone());
    bowl.material.side = THREE.DoubleSide; bowl.position.set(0, -1.2, 0.1); this.arms[1].e.add(bowl);
    g.visible = false;
    this.world.scene.add(g);
    this.pose();
  }

  // Surge na sala mais distante do jogador, para nunca aparecer do lado dele.
  wake(player) {
    if (this.state !== 'dormant') return false;
    let far = -1;
    for (const c of roomCenter) {
      const [x, z] = this.map.nearestWalkable(...c);
      const d = Math.hypot(cw(x) - player.pos.x, cw(z) - player.pos.z);
      if (d > far && this.map.path(x, z, wc(player.pos.x), wc(player.pos.z))) { far = d; this.pos = { x: cw(x), z: cw(z) }; }
    }
    this.state = 'patrol'; this.group.visible = true;
    return true;
  }

  dist(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }

  hear(x, z, radius) {
    if (this.state === 'dormant' || this.state === 'chase') return;
    if (Math.hypot(x - this.pos.x, z - this.pos.z) > radius) return;
    this.state = 'investigate'; this.last = { x, z }; this.repath = 0; this.wait = 0;
  }

  sees(player) {
    if (player.hidden) return false;
    const d = this.dist(player.pos);
    let range = player.crouching ? 9 : 14;
    if (player.lightOn) range += 5;
    if (d > range) return false;
    const a = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.yaw;
    if (d > 2 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 1.05) return false;
    return this.map.los(this.pos.x, this.pos.z, player.pos.x, player.pos.z);
  }

  goTo(x, z) { this.path = this.map.path(wc(this.pos.x), wc(this.pos.z), wc(x), wc(z)) || []; }

  // Ronda entre salas, preferindo de leve as que ficam perto do jogador.
  pickPatrol(player) {
    let best = null, bs = -Infinity;
    for (const [x, z] of roomCenter) {
      const dm = Math.hypot(cw(x) - this.pos.x, cw(z) - this.pos.z);
      if (dm < 6) continue;
      const s = Math.random() * 40 - Math.hypot(cw(x) - player.pos.x, cw(z) - player.pos.z) * 0.6;
      if (s > bs) { bs = s; best = [x, z]; }
    }
    this.goTo(cw(best[0]), cw(best[1]));
  }

  pickNear(c, r) {
    for (let i = 0; i < 20; i++) {
      const x = wc(c.x) + Math.round((Math.random() * 2 - 1) * r), z = wc(c.z) + Math.round((Math.random() * 2 - 1) * r);
      if (x > 0 && z > 0 && x < W && z < H && this.map.grid[idx(x, z)] === FLOOR && this.map.walkable(x, z)) { this.goTo(cw(x), cw(z)); return; }
    }
  }

  // Devolve true quando pega o jogador.
  update(dt, { player, power, fuses }) {
    if (this.state === 'dormant') return false;
    this.tick(dt);
    const { audio, pos } = this;
    const d = this.dist(player.pos), seen = this.sees(player);

    if (seen) {
      this.notice += dt * (d < 4 ? 6 : d < 9 ? 2.4 : 1.3);
      if (this.state === 'chase') this.unseen = 0;
      else if (this.notice >= 1) { this.state = 'chase'; this.unseen = 0; this.repath = 0; this.spot = 0.7; audio.spotted({ x: pos.x, y: 1.9, z: pos.z }); }
    } else {
      this.notice = Math.max(0, this.notice - dt * 0.6);
      this.unseen += dt;
      if (player.noise) this.hear(player.pos.x, player.pos.z, player.noise);
    }

    // o sinal denuncia o jogador de tempos em tempos
    if (power && !player.hidden && (this.alarmT -= dt) <= 0) {
      this.alarmT = 5;
      this.hear(player.pos.x, player.pos.z, 999);
    }

    let speed = 1.75 + fuses * 0.1, direct = false;
    if (this.state === 'chase') {
      speed = 4.05 + fuses * 0.08 + (power ? 0.1 : 0);
      if (this.unseen < 1.3) this.last = { ...player.pos }; // adivinha para onde ele virou
      direct = d < 2.8 && !player.hidden && this.map.los(pos.x, pos.z, player.pos.x, player.pos.z, { propsBlock: false });
      if ((this.repath -= dt) <= 0) { this.repath = 0.25; this.goTo(this.last.x, this.last.z); }
      if (!direct && this.unseen > 1.3 && !this.path.length) { this.state = 'search'; this.searchT = 11; }
      if (this.unseen > 9) { this.state = 'search'; this.searchT = 8; }
    } else if (this.state === 'investigate') {
      speed = 2.7 + fuses * 0.1;
      if ((this.repath -= dt) <= 0) { this.repath = 1; this.goTo(this.last.x, this.last.z); }
      if (!this.path.length) { this.state = 'search'; this.searchT = 7; }
    } else if (this.state === 'search') {
      speed = 2.3;
      this.searchT -= dt;
      if (this.searchT <= 0) { this.state = 'patrol'; this.path = []; }
      else if (!this.path.length && (this.wait -= dt) <= 0) { this.wait = 0.9; this.pickNear(this.last, 4); }
    } else if (!this.path.length && (this.wait -= dt) <= 0) {
      this.wait = 1.2 + Math.random() * 1.8; this.pickPatrol(player);
    }

    const moved = this.move(dt, speed, direct ? player.pos : null);
    if (this.path.length && moved < dt * 0.2 && this.doorT <= 0) {
      if ((this.stuck += dt) > 1.5) { this.stuck = 0; this.path = []; pos.x = cw(wc(pos.x)); pos.z = cw(wc(pos.z)); }
    } else this.stuck = 0;

    this.sounds(dt, moved, player);
    this.anim += moved;
    this.pose(player, d);
    return this.canGrab(player, d);
  }

  canGrab(player, d) {
    if (player.hidden) { // só abre o armário se viu o jogador entrar
      return !!player.hidden.known && d < 1.9;
    }
    return d < 1.05 && this.map.los(this.pos.x, this.pos.z, player.pos.x, player.pos.z, { propsBlock: false });
  }

  move(dt, speed, direct) {
    const { pos, map } = this;
    let t = direct;
    if (!t) {
      while (this.path.length) {
        const [x, z] = this.path[0];
        if (Math.hypot(cw(x) - pos.x, cw(z) - pos.z) > 0.25) { t = { x: cw(x), z: cw(z) }; break; }
        this.path.shift();
      }
    }
    if (!t) return 0;

    // porta fechada no caminho: para, abre e segue
    for (const door of map.doors) {
      if (door.open || door.locked) continue;
      if (Math.hypot(door.wx - pos.x, door.wz - pos.z) > 1.5) continue;
      const next = this.path.slice(0, 2).some(([x, z]) => x === door.x && z === door.z) || (wc(pos.x) === door.x && wc(pos.z) === door.z);
      if (!next) continue;
      this.doorT += dt;
      if (this.doorT > (this.state === 'chase' ? 0.65 : 1)) {
        const fast = this.state === 'chase';
        this.world.setDoor(door, true, fast ? 4 : 1.3); this.doorT = 0;
        this.audio.door({ x: door.wx, z: door.wz }, true, { fast });
      }
      return 0;
    }
    this.doorT = 0;

    const dx = t.x - pos.x, dz = t.z - pos.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, speed * dt);
    pos.x += (dx / l) * s; pos.z += (dz / l) * s;
    if (direct) this.world.resolve(pos, 0.25, false);
    const a = Math.atan2(dx, dz) - this.yaw;
    this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 7);
    return s;
  }

  sounds(dt, moved, player) {
    const p = { x: this.pos.x, y: 1, z: this.pos.z };
    const muffle = !this.map.los(p.x, p.z, player.pos.x, player.pos.z, { propsBlock: false });
    const chase = this.state === 'chase';
    this.stepD += moved;
    if (this.stepD > (chase ? 1.5 : 1.05)) { this.stepD = 0; this.audio.monsterStep(p, muffle, chase); }
    this.clankT -= dt * (moved ? 1 : 0.4);
    if (this.clankT <= 0) { this.clankT = chase ? 0.45 : 1.3 + Math.random() * 1.4; this.audio.ladle(p, muffle); }
    this.breathT -= dt;
    // cantarola enquanto ronda; quando para de cantar, é porque te ouviu
    if (this.state === 'patrol' && (this.humT -= dt) <= 0) { this.humT = 13 + Math.random() * 12; if (this.dist(player.pos) < 22) this.audio.hum({ ...p, y: 1.9 }, muffle); }
    if (this.breathT <= 0) { this.breathT = 3.6; if (this.dist(player.pos) < 9) this.audio.breath({ ...p, y: 1.9 }, muffle); }
  }

  // Espasmos: de tempos em tempos a cabeça quebra para um lado e volta de uma vez.
  tick(dt) {
    this.clock += dt; this.spot = Math.max(0, this.spot - dt);
    const chase = this.state === 'chase';
    if ((this.twitchT -= dt) <= 0) {
      const on = !this.twitch[2];
      this.twitch = on ? [(Math.random() - 0.5) * 0.9, (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5), 1] : [0, 0, 0];
      this.twitchT = on ? 0.07 + Math.random() * 0.2 : chase ? 0.3 + Math.random() * 0.5 : Math.random() < 0.4 ? 0.09 : 1.5 + Math.random() * 3;
    }
    const jaw = this.spot ? 1.25 : chase ? 0.85 + 0.15 * Math.sin(this.clock * 23) : this.notice > 0.05 ? 0.45 : 0.1 + 0.08 * Math.sin(this.clock * 2.1);
    this.jaw += (jaw - this.jaw) * Math.min(1, dt * 14);
  }

  pose(player, d = 99) {
    // animação "engasgada", em poucos quadros
    const q = Math.floor(this.anim * 5) / 5, chase = this.state === 'chase';
    const s = Math.sin(q * (chase ? 3.4 : 3));
    this.group.position.set(this.pos.x, Math.abs(s) * 0.04, this.pos.z);
    this.group.rotation.y = this.yaw;
    for (const { l, s: k } of this.legs) l.rotation.x = s * k * 0.55;
    this.spine.rotation.x = chase ? 0.42 : 0.16;
    this.spine.rotation.z = s * 0.05 - 0.07; // um ombro mais baixo que o outro
    this.head.rotation.x = chase ? -0.32 : 0.05;
    this.head.rotation.z = chase ? Math.sin(q * 9) * 0.25 : 0.3 * Math.sin(q * 0.7);
    this.head.rotation.y = 0;
    if (player && d < 7 && !chase && this.notice > 0.05) {
      const a = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.yaw;
      this.head.rotation.y = Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(a), Math.cos(a))));
      this.head.rotation.z = 0.3 + this.notice * 0.6; // inclina a cabeça, tentando reconhecer
    }
    this.head.rotation.y += this.twitch[0]; this.head.rotation.z += this.twitch[1];
    this.face.open(this.jaw); this.face.glow(chase ? 1 : 0.45);
    for (const { a, e, s: k } of this.arms) {
      a.rotation.x = chase ? -1.35 + s * k * 0.35 : -s * k * 0.22 - (k < 0 ? 0.35 : 0);
      a.rotation.z = k * (chase ? 0.18 : 0.07);
      e.rotation.x = chase ? -0.35 : k < 0 ? -0.75 : -0.15; // a mão livre fica erguida, tateando
    }
  }

  // Susto final: rosto colado na câmera.
  jumpscare(camera, t) {
    const f = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, camera.rotation.y, 0));
    const dist = 0.95 - Math.min(0.42, t * 1.6);
    const shake = () => (Math.random() - 0.5) * 0.035;
    this.group.visible = true;
    this.pos.x = camera.position.x + f.x * dist; this.pos.z = camera.position.z + f.z * dist;
    this.yaw = Math.atan2(-f.x, -f.z);
    this.group.rotation.y = this.yaw;
    this.spine.rotation.set(0.1, 0, 0);
    this.head.rotation.set(-0.05, 0, Math.sin(t * 38) * 0.16 + Math.max(0, 0.5 - t * 3));
    this.face.open(Math.min(1.45, 0.3 + t * 9) + Math.sin(t * 47) * 0.08); // a mandíbula treme com o grito
    this.face.glow(1);
    for (const { a, e, s } of this.arms) { a.rotation.set(-1.7, 0, s * 0.5); e.rotation.x = -0.5; }
    // alinha a altura do rosto com os olhos do jogador
    this.group.position.set(this.pos.x + shake(), camera.position.y - 2.08 + shake(), this.pos.z + shake());
  }
}
