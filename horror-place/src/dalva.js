// O corpo de Dona Dalva depois de morta: cabeça esculpida com mandíbula que desloca, cabelo, garras e trapos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex } from './textures.js';
import { surface } from './retro.js';

let seed = 105;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const bell = (x, y, cx, cy, sx, sy = sx) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const EYE = [0.05, 0.03], MOUTH = -0.088, DROP = 0.1; // DROP: quanto a mandíbula desce com open(1)

export function deadHead() {
  const group = new THREE.Group(); group.position.y = 0.13;
  const geo = new THREE.SphereGeometry(1, 110, 90), p = geo.attributes.position, n = p.count;
  const color = new Float32Array(n * 3), open = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const front = Math.max(0, Math.min(1, p.getZ(i) * 2.5));
    let x = p.getX(i) * 0.122, y = p.getY(i) * 0.185, z = p.getZ(i) * 0.15;
    if (y < -0.03) x *= 1 - 0.42 * Math.min(1, (-0.03 - y) / 0.15); // queixo fino
    const ax = Math.abs(x);
    const socket = bell(ax, y, ...EYE, 0.031, 0.029), mouth = bell(x, y, 0, MOUTH, 0.038, 0.02);
    const hollow = bell(ax, y, 0.072, -0.06, 0.022, 0.038), nose = bell(x, y, 0, -0.012, 0.013, 0.032);
    z += front * (-0.05 * socket - 0.05 * mouth - 0.026 * hollow + 0.024 * nose
      + 0.014 * bell(ax, y, 0.045, 0.073, 0.035, 0.012) + 0.015 * bell(ax, y, 0.078, -0.012, 0.022, 0.014)
      - 0.004 * Math.sin(y * 420) * bell(x, y, 0, 0.115, 0.07, 0.025));
    p.setXYZ(i, x, y, z);
    // abaixo do lábio tudo desce; a pele no meio estica
    const low = Math.max(0, Math.min(1, (MOUTH + 0.012 - y) / 0.024));
    open[i * 3 + 1] = -DROP * low * (0.35 + 0.65 * front); open[i * 3 + 2] = -0.012 * low * front;
    open[i * 3] = -x * 0.12 * bell(0, y, 0, MOUTH, 1, 0.05) * front;
    // sombra pintada: órbitas, boca, faces fundas e o escorrido dos olhos
    const tears = y < EYE[1] ? bell(ax, 0, EYE[0] + 0.004 * Math.sin(y * 90), 0, 0.007, 1) * Math.max(0, 1 - (EYE[1] - y) / 0.13) : 0;
    const dark = 1 - front * Math.min(1, 1.5 * socket ** 0.6 + 1.5 * mouth ** 0.8 + 0.45 * hollow + 0.75 * tears + 0.5 * bell(ax, y, 0.009, -0.036, 0.005, 0.005));
    const red = 0.35 * front * Math.min(1, socket + mouth);
    color.set([dark * (1 - red * 0.2), dark * (1 - red), dark * (1 - red * 0.9)], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.morphAttributes.position = [new THREE.BufferAttribute(open, 3)]; geo.morphTargetsRelative = true;
  geo.computeVertexNormals();
  const face = new THREE.Mesh(geo, surface({ map: tex('morta'), color: 0xb4b0a0, vertexColors: true, roughness: 0.6 }));
  face.castShadow = true; face.frustumCulled = false; group.add(face);

  // olhos pretos e molhados no fundo das órbitas; só um ponto pálido em cada um se vê no escuro
  const white = surface({ color: 0x8a8468, emissive: 0xe0dab0, emissiveIntensity: 0.1, roughness: 0.3 }), black = surface({ color: 0x0c0505, roughness: 0.08 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), black); e.position.set(s * EYE[0], EYE[1], 0.079);
    const q = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 10, 8), white); q.position.set(s * EYE[0] - s * 0.002, EYE[1] + 0.002, 0.0945); // pupilas mínimas, levemente vesgas
    group.add(e, q);
  }
  // garganta e dentes: os de baixo acompanham a mandíbula
  const bone = surface({ color: 0x8a7c55, roughness: 0.35 });
  const row = (up) => mergeGeometries(Array.from({ length: 9 }, (_, i) => {
    const a = (i - 4) / 4, l = 0.014 + rnd() * 0.016;
    const g = new THREE.ConeGeometry(0.0042 + rnd() * 0.002, l, 5); if (up) g.rotateX(Math.PI);
    return g.rotateZ((rnd() - 0.5) * 0.5).translate(a * 0.031, (up ? -1 : 1) * l * 0.4, 0.103 - a * a * 0.02);
  }));
  const top = new THREE.Mesh(row(true), bone), low = new THREE.Mesh(row(false), bone);
  top.position.y = MOUTH + 0.012; low.position.y = MOUTH - 0.012; group.add(top, low);
  return {
    group,
    open(k) { face.morphTargetInfluences[0] = k; low.position.y = MOUTH - 0.012 - DROP * k * 0.97; low.position.z = -0.012 * k; },
    glow(k) { white.emissiveIntensity = 0.2 + k * 0.9; },
  };
}

// Tubo que afina até a ponta, passando pelos pontos dados.
export function taper(points, r0, sides = 4, segs = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v)));
  const g = new THREE.TubeGeometry(curve, segs, r0, sides), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c);
    for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(1 - 0.85 * (i / segs) ** 1.5).add(c); p.setXYZ(k, v.x, v.y, v.z); }
  }
  return g;
}

// Mechas molhadas saindo da touca; poucas na frente, para o rosto aparecer entre elas.
export function deadHair() {
  const list = [];
  const lock = (a, len, r, spread) => {
    const x = Math.sin(a), z = Math.cos(a), w = () => (rnd() - 0.5) * 0.03;
    list.push(taper([[x * 0.12, 0.28, z * 0.14 - 0.02], [x * 0.142 + w(), 0.18, z * 0.17 - 0.015], [x * 0.15 * spread + w(), 0.18 - len * 0.5, z * 0.165 + w()], [x * 0.14 * spread + w(), 0.18 - len, z * 0.15 + w()]], r));
  };
  for (let i = 0; i < 95; i++) lock(0.85 + rnd() * (Math.PI * 2 - 1.7), 0.35 + rnd() * 0.45, 0.006 + rnd() * 0.008, 1.15);
  for (const a of [-0.62, -0.5, -0.16, -0.06, 0.22, 0.55, 0.68, 0.76, -0.74]) lock(a, 0.25 + rnd() * 0.3, 0.002 + rnd() * 0.0025, 1);
  return mergeGeometries(list);
}

// Mão comprida demais: palma ossuda e dedos curvos que terminam em unhas. side: -1 ou 1.
export function deadHand(side) {
  const list = [new THREE.SphereGeometry(1, 10, 8).scale(0.036, 0.062, 0.02).translate(0, -0.05, 0)];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.019, l = 0.24 + (i === 1 || i === 2 ? 0.05 : 0) + rnd() * 0.03;
    list.push(taper([[x, -0.08, 0], [x * 1.7, -0.08 - l * 0.35, 0.022], [x * 2.1, -0.08 - l * 0.7, 0.03], [x * 1.9, -0.08 - l, -0.004]], 0.0105, 6, 9));
    list.push(new THREE.SphereGeometry(0.0125, 6, 5).translate(x * 1.7, -0.08 - l * 0.35, 0.022)); // nó do dedo
  }
  list.push(taper([[-side * 0.028, -0.04, 0], [-side * 0.07, -0.1, 0.02], [-side * 0.075, -0.19, 0.03]], 0.011, 6, 7));
  return mergeGeometries(list);
}

// Barra do vestido em tiras.
export function rags() {
  const v = [], uv = [], N = 26;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 6.2832, b = ((i + 1.15) / N) * 6.2832, l = 0.08 + rnd() * 0.24, m = (a + b) / 2 + (rnd() - 0.5) * 0.15, R = 0.336;
    v.push(Math.sin(a) * R, 0, Math.cos(a) * R, Math.sin(m) * (R + 0.02), -l, Math.cos(m) * (R + 0.02), Math.sin(b) * R, 0, Math.cos(b) * R);
    uv.push(0, 1, 0.5, 0, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}
