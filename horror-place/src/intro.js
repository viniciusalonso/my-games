// Abertura: a fachada na chuva, a história de Dona Dalva e a chegada do caçador de mitos.
import * as THREE from 'three';
import { T } from './i18n.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cw } from './map.js';
import { tex, fachadaTex } from './textures.js';
import { surface, basic } from './retro.js';

const $ = (id) => document.getElementById(id);
const smooth = (k) => k * k * (3 - 2 * k);
const CPS = 38; // letras por segundo na legenda

// from/to: posição da câmera; look: para onde olha (um ponto, ou dois para girar)
const SCENES = [
  { out: true, from: [0.4, 1.6, 27], to: [0, 1.6, 19], look: [[0, 2.4, 0]],
    text: T('Eu caço mitos. Hospitais vazios, fábricas, vilas inteiras: se foi abandonado e tem uma lenda, eu entro.', "I hunt myths. Empty hospitals, factories, whole villages: if it's abandoned and has a legend, I go in.") },
  { out: true, from: [-6, 1.5, 11.5], to: [-3.4, 1.6, 9], look: [[1.5, 3, 0]],
    text: T('Quase sempre é vento, rato ou mentira. Até me contarem sobre a merendeira da Escola Alvorada.', "It's almost always wind, rats or lies. Until someone told me about the lunch lady of Alvorada School.") },
  { past: true, dalva: 'cozinha', from: [cw(7.1), 2.05, 22.55], to: [cw(7.5), 1.95, 22.6], look: [[cw(8.6), 1.05, 28]],
    text: T('Dona Dalva serviu a merenda ali por vinte anos. Sabia o nome de cada aluno.', "Dona Dalva served lunch there for twenty years. She knew every student by name.") },
  { past: true, doc: true, from: [21.2, 1.7, 33], to: [20.4, 1.35, 31.6], look: [[19, 0.75, 29.6]],
    text: T('Em agosto de 1987, 31 crianças passaram mal depois da sopa. Havia veneno na panela.', "In August 1987, 31 children got sick after the soup. There was poison in the pot.") },
  { from: [13.4, 1.6, 57.6], to: [8.6, 1.6, 55.6], look: [[4, 1.75, 55]],
    text: T('Alunos da turma 105 juraram que foi ela. Dalva repetiu até o fim que era inocente. Ninguém quis ouvir.', "Students from class 105 swore it was her. To the very end, Dalva said she was innocent. No one would listen.") },
  { from: [16, 1.5, 37.4], to: [12.6, 2, 35.7], look: [[10, 2.5, 35]],
    text: T('Ela perdeu o emprego, o nome e os amigos. Uma noite, voltou à escola e tirou a própria vida. Os relógios pararam às 3h07.', "She lost her job, her name and her friends. One night, she went back to the school and took her own life. The clocks stopped at 3:07.") },
  { dalva: 'corredor', from: [cw(36), 1.6, cw(8.5)], to: [cw(34.6), 1.6, cw(8.5)], look: [[cw(20), 1.5, cw(8.5)]],
    text: T('A escola fechou. Dizem que a alma dela ficou, andando pelos corredores, à procura dos alunos que destruíram sua vida.', "The school closed. They say her soul stayed behind, walking the halls, looking for the students who destroyed her life.") },
  { slam: true, from: [43, 1.6, 53], to: [43, 1.6, 55.5], look: [[44, 1.4, 60]],
    text: T('Vim atrás da verdade. Mal entrei, o portão bateu nas minhas costas.', "I came for the truth. The moment I stepped in, the gate slammed shut behind me.") },
];

export class Intro {
  constructor({ G, camera, audio, calm }) {
    Object.assign(this, { G, camera, audio, calm, i: -1, t: 0, done: false });
    this.outside = buildOutside();
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
    $('doc').replaceChildren(tex('jornal').image);
    $('intro').hidden = false;
    audio.lullaby();
    this.next();
  }

  next() {
    this.i++; this.t = 0; this.typed = 0; this.flashed = false;
    const s = SCENES[this.i], { world, monster } = this.G;
    if (!s) { this.end(); return; }
    this.secs = s.text.length / 15 + 2.4;
    const [on, off] = $('caption').children; on.textContent = ''; off.textContent = s.text;
    $('doc').hidden = !s.doc;
    world.setPast(!!s.past);
    const g = monster.group; g.visible = !!s.dalva;
    if (s.dalva === 'cozinha') { g.position.set(cw(8.1), 0, 24.15); g.rotation.y = 0; }
    if (s.dalva === 'corredor') { g.position.set(cw(29.6), 0, cw(8.5)); g.rotation.y = Math.PI / 2; }
    monster.spine.rotation.x = s.past ? 0.04 : 0.2;
    for (const m of monster.loose) m.visible = !s.past;
    if (s.slam) this.audio.slam();
    if (s.doc) this.audio.paper();
  }

  // Também chamado quando o jogador pula a abertura.
  end() {
    if (this.done) return;
    this.done = true;
    const { world, monster } = this.G;
    world.setPast(false); monster.group.visible = false; monster.pose();
    for (const m of monster.loose) m.visible = true;
    $('intro').hidden = true; $('doc').hidden = true;
    this.audio.stopLullaby();
    this.outside.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
  }

  // Move a câmera e devolve a cena a desenhar.
  update(dt, time) {
    this.t += dt;
    if (this.t >= this.secs) this.next();
    if (this.done) return null;
    const s = SCENES[this.i], { t, secs, camera, audio, outside } = this, { world, monster, player } = this.G, k = t / secs;
    camera.position.lerpVectors(this.a.fromArray(s.from), this.b.fromArray(s.to), smooth(k));
    camera.position.y += Math.sin(time * 1.4) * 0.01;
    camera.lookAt(this.b.fromArray(s.look[0]));

    const n = Math.min(s.text.length, Math.floor(Math.max(0, t - 0.5) * CPS));
    if (n !== this.typed) {
      if (n >> 2 !== this.typed >> 2) audio.type();
      this.typed = n;
      const [on, off] = $('caption').children; on.textContent = s.text.slice(0, n); off.textContent = s.text.slice(n);
    }

    if ((this.i === 0 || s.dalva === 'corredor') && k > 0.66 && !this.flashed) { // relâmpago; no corredor, ela some com ele
      this.flashed = true; audio.thunder(); outside.flash = world.flash = this.calm ? 0 : 1;
      if (!s.out) monster.group.visible = false;
    }
    const { lamp } = player;
    lamp.position.copy(camera.position); lamp.position.y -= 0.2;
    lamp.target.position.copy(lamp.position).add(camera.getWorldDirection(this.a));
    lamp.intensity = s.past ? 0 : 42;
    if (s.out) outside.update(dt, time, camera);
    return { scene: s.out ? outside.scene : world.scene, past: s.past ? 1 : 0, fade: 1 - Math.min(1, t / 0.9, (secs - t) / 0.7) };
  }
}

// ---------- lado de fora ----------
function buildOutside() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1118); scene.fog = new THREE.FogExp2(0x0a1118, 0.028);
  const lists = {};
  let seed = 31;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const push = (name, g, ru = 1, rv = 1) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
    (lists[name] ||= []).push(g);
  };
  const box = (name, w, h, d, x, y, z, rz = 0, ru = 1, rv = 1) => push(name, new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), ru, rv);
  const card = (name, w, h, x, y, z, ry = 0) => push(name, new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z));
  const limb = (a, b, r0, r1) => {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    push('darkwood', g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2));
  };

  push('terra', new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2).translate(0, 0, 14), 30, 20);
  push('floor', new THREE.PlaneGeometry(3.2, 30).rotateX(-Math.PI / 2).translate(0, 0.02, 15), 2, 15);
  // prédio térreo, com frontão sobre a entrada
  box('wall', 52, 4.2, 8, 0, 2.1, -4, 0, 26, 1); box('darkwood', 53, 0.25, 8.8, 0, 4.3, -4, 0, 20, 1);
  box('wall', 8, 5.6, 1, 0, 2.8, 0.2, 0, 4, 1); box('darkwood', 8.6, 0.2, 1.5, 0, 5.7, 0.2);
  card('exit', 3.6, 2.6, 0, 1.3, 0.72); for (const x of [-2.2, 2.2]) box('wall', 0.4, 3, 0.6, x, 1.5, 0.9); box('darkwood', 5.4, 0.16, 1.5, 0, 3.05, 1.2);
  for (let x = -23; x <= 23; x += 3.3) {
    if (Math.abs(x) < 5) continue;
    card('window', 1.5, 1.6, x, 2.2, 0.02); for (const e of [-1, 1]) { box('darkwood', 0.09, 1.8, 0.08, x + e * 0.8, 2.2, 0.03); box('darkwood', 1.7, 0.09, 0.1, x, 2.2 + e * 0.85, 0.04); }
    if (rnd() < 0.5) for (let i = 0; i < 3; i++) box('darkwood', 1.9, 0.18, 0.04, x, 1.7 + i * 0.5, 0.09 + i * 0.004, (rnd() - 0.5) * 0.4);
  }
  for (let i = 0; i < 26; i++) { const x = -25 + i * 2 + rnd(); if (Math.abs(x) > 4.6) card(i % 3 ? 'hera' : 'mofo', 2.4, 3 + rnd(), x, 2.6, 0.12 + i * 0.001); }
  for (const x of [-3.2, 3.2]) card('hera', 1.7, 3.8, x, 3.8, 0.74);
  // muro baixo e grade, com o portão aberto
  for (const s of [-1, 1]) {
    box('wall', 24, 0.6, 0.3, s * 14, 0.3, 14, 0, 12, 0.3); box('wall', 0.6, 2.9, 0.6, s * 2.1, 1.45, 14);
    for (let i = 0; i < 88; i++) box('black', 0.04, 1.7, 0.04, s * (2.6 + i * 0.26), 1.45, 14, (rnd() - 0.5) * 0.06);
    for (const y of [0.9, 2.1]) box('black', 23, 0.05, 0.05, s * 14, y, 14);
    for (let i = 0; i < 8; i++) box('black', 0.04, 2.1, 0.04, s * (1.8 + i * 0.03), 1.1, 13.8 - i * 0.22); // folha do portão
    for (const y of [0.3, 2]) push('black', new THREE.BoxGeometry(0.05, 0.05, 1.7).rotateY(s * 0.13).translate(s * 1.9, y, 13));
  }
  // árvores secas
  const grow = (p, dir, len, r, n) => {
    const q = p.clone().addScaledVector(dir, len); limb(p, q, r, r * 0.65);
    if (n) for (let i = 0; i < 3; i++) grow(q, dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.5 - 0.1, rnd() - 0.5).multiplyScalar(1.5)).normalize(), len * 0.72, r * 0.62, n - 1);
  };
  for (const [x, z, s] of [[-8.5, 7, 1.9], [9.5, 5.5, 2.1], [-15, 11, 1.7], [16, 10, 1.8], [6.6, 17, 1.6]]) grow(new THREE.Vector3(x, 0, z), new THREE.Vector3(0.05, 1, 0).normalize(), s, 0.2, 4);
  for (let i = 0; i < 420; i++) { const x = (rnd() - 0.5) * 40, z = 1.5 + rnd() * 26; if (Math.abs(x) < 1.5) continue; const s = 0.5 + rnd() * 0.7; for (const t of [0, 1.5]) card('mato', s, s, x, s / 2, z, t + rnd()); }

  for (const [name, list] of Object.entries(lists)) {
    const alpha = ['hera', 'mato', 'mofo'].includes(name);
    const m = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), (name === 'window' ? basic : surface)({ map: tex(name), ...(alpha && { side: THREE.DoubleSide, ...(name === 'mofo' ? { transparent: true, depthWrite: false } : { alphaTest: 0.4 }) }) }));
    list.forEach((g) => g.dispose()); scene.add(m);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), surface({ map: fachadaTex(), emissive: 0xffffff, emissiveMap: fachadaTex(), emissiveIntensity: 0.06 }));
  sign.position.set(0, 4.3, 0.76); sign.rotation.z = -0.03; scene.add(sign);

  const hemi = new THREE.HemisphereLight(0x7c94b4, 0x1c1a14, 0.9), moon = new THREE.DirectionalLight(0x9fb8dc, 0.55);
  moon.position.set(-12, 16, 18);
  const lamp = new THREE.SpotLight(0xfff0cc, 130, 40, 0.5, 0.85, 1.2);
  scene.add(hemi, moon, lamp, lamp.target);

  // chuva: riscos que se repetem numa caixa em volta da câmera
  const N = 1500, pos = new Float32Array(N * 6), rain = new THREE.BufferGeometry();
  for (let i = 0; i < N; i++) { const x = rnd() * 24, y = rnd() * 12, z = rnd() * 24; pos.set([x, y, z, x, y, z], i * 6); }
  rain.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  rain.setAttribute('tip', new THREE.BufferAttribute(Float32Array.from({ length: N * 2 }, (_, i) => i % 2), 1));
  const u = { time: { value: 0 } };
  const drops = new THREE.LineSegments(rain, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute float tip; uniform float time; varying float a;
      void main(){ vec3 p = position; p.y -= time * 13.; p.x += time * .8; p = mod(p - cameraPosition, vec3(24., 12., 24.)) - vec3(12., 6., 12.) + cameraPosition;
        p.y += tip * .45; p.x -= tip * .03; vec4 mv = viewMatrix * vec4(p, 1.); a = smoothstep(12., 3., -mv.z) * .3; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.6, .7, .8, a); }',
  }));
  drops.frustumCulled = false; scene.add(drops);

  const look = new THREE.Vector3();
  return {
    scene, flash: 0,
    update(dt, time, camera) {
      this.flash = Math.max(0, this.flash - dt * 1.6);
      const f = this.flash * this.flash;
      hemi.intensity = 0.9 + f * 5; scene.background.setRGB(0.012 + f * 0.25, 0.02 + f * 0.3, 0.032 + f * 0.4); scene.fog.color.copy(scene.background);
      u.time.value = time % 600;
      lamp.position.copy(camera.position); lamp.position.y -= 0.25;
      lamp.target.position.copy(lamp.position).add(camera.getWorldDirection(look));
      lamp.target.position.y -= 0.05 + Math.sin(time * 0.7) * 0.03; lamp.target.position.x += Math.sin(time * 0.5) * 0.06;
    },
  };
}
