// Planta da escola: dados puros (sem Three.js), para poder ser testada no Node.
import { T } from './i18n.js';

export const CELL = 2;
export const WALL_H = 3.2;
export const DOOR_H = 2.3;
export const W = 44;
export const H = 32;

export const WALL = 0, FLOOR = 1, DOOR = 2;

export const ROOMS = [
  { id: 's101', name: T('SALA 101', 'ROOM 101'), kind: 'class', x0: 2, z0: 2, x1: 8, z1: 6 },
  { id: 's102', name: T('SALA 102', 'ROOM 102'), kind: 'class', x0: 10, z0: 2, x1: 16, z1: 6 },
  { id: 'wc', name: T('BANHEIRO', 'RESTROOM'), kind: 'wc', x0: 18, z0: 2, x1: 22, z1: 6 },
  { id: 's103', name: T('SALA 103', 'ROOM 103'), kind: 'class', x0: 24, z0: 2, x1: 30, z1: 6 },
  { id: 'lib', name: T('BIBLIOTECA', 'LIBRARY'), kind: 'lib', x0: 32, z0: 2, x1: 41, z1: 6 },
  { id: 'ref', name: T('REFEITÓRIO', 'CAFETERIA'), kind: 'ref', x0: 5, z0: 11, x1: 12, z1: 20 },
  { id: 'lab', name: T('LABORATÓRIO', 'SCIENCE LAB'), kind: 'lab', x0: 14, z0: 11, x1: 19, z1: 15 },
  { id: 'prof', name: T('PROFESSORES', 'STAFF ROOM'), kind: 'prof', x0: 14, z0: 17, x1: 19, z1: 20 },
  { id: 'gym', name: T('GINÁSIO', 'GYM'), kind: 'gym', x0: 24, z0: 11, x1: 38, z1: 20 },
  { id: 's105', name: T('SALA 105', 'ROOM 105'), kind: 'class', x0: 2, z0: 25, x1: 8, z1: 29 },
  { id: 'zel', name: T('ZELADORIA', 'JANITOR'), kind: 'zel', x0: 10, z0: 25, x1: 14, z1: 29 },
  { id: 'hall', name: T('ENTRADA', 'ENTRANCE'), kind: 'hall', x0: 16, z0: 24, x1: 27, z1: 29 },
  { id: 'dir', name: T('DIRETORIA', 'PRINCIPAL'), kind: 'dir', x0: 29, z0: 25, x1: 34, z1: 29 },
  { id: 's106', name: T('SALA 106', 'ROOM 106'), kind: 'class', x0: 36, z0: 25, x1: 41, z1: 29 },
];

const CORRIDORS = [
  [2, 8, 41, 9], [2, 22, 41, 23],
  [2, 8, 3, 23], [40, 8, 41, 23], [21, 8, 22, 23],
];

// side = direção que aponta para o corredor
export const DOORS = [
  { x: 7, z: 7, side: [0, 1], room: 's101' },
  { x: 15, z: 7, side: [0, 1], room: 's102' },
  { x: 20, z: 7, side: [0, 1], room: 'wc' },
  { x: 29, z: 7, side: [0, 1], room: 's103' },
  { x: 36, z: 7, side: [0, 1], room: 'lib' },
  { x: 4, z: 15, side: [-1, 0], room: 'ref' },
  { x: 8, z: 21, side: [0, 1], room: 'ref' },
  { x: 20, z: 13, side: [1, 0], room: 'lab' },
  { x: 20, z: 18, side: [1, 0], room: 'prof' },
  { x: 23, z: 15, side: [-1, 0], room: 'gym' },
  { x: 39, z: 15, side: [1, 0], room: 'gym' },
  { x: 31, z: 21, side: [0, 1], room: 'gym' },
  { x: 7, z: 24, side: [0, -1], room: 's105' },
  { x: 12, z: 24, side: [0, -1], room: 'zel' },
  { x: 31, z: 24, side: [0, -1], room: 'dir', locked: true },
  { x: 39, z: 24, side: [0, -1], room: 's106' },
];

// wall = direção da parede em que o armário encosta
export const LOCKERS = [
  [11, 8, 0, -1], [12, 8, 0, -1], [33, 8, 0, -1], [17, 9, 0, 1], [27, 9, 0, 1],
  [16, 22, 0, -1], [26, 22, 0, -1], [36, 22, 0, -1], [10, 23, 0, 1], [35, 23, 0, 1],
  [2, 12, -1, 0], [2, 18, -1, 0], [41, 12, 1, 0], [41, 19, 1, 0], [21, 16, -1, 0], [22, 11, 1, 0],
  [8, 5, 1, 0], [16, 5, 1, 0], [30, 5, 1, 0], [8, 26, 1, 0], [41, 26, 1, 0],
  [5, 19, -1, 0], [14, 19, -1, 0], [38, 12, 1, 0], [24, 19, -1, 0], [34, 26, 1, 0], [10, 28, -1, 0],
].map(([x, z, wx, wz]) => ({ x, z, wall: [wx, wz] }));

export const START = { x: 21, z: 28 }; // de costas para o portão
export const MONSTER_START = { x: 33, z: 17 };
export const PANEL = { x: 12, z: 29 };
export const EXIT = { x: 21.5, z: 29 };

export const cw = (c) => (c + 0.5) * CELL; // célula -> centro no mundo
export const wc = (w) => Math.floor(w / CELL);
export const idx = (x, z) => z * W + x;
export const inside = (x, z) => x >= 0 && z >= 0 && x < W && z < H;

function buildProps() {
  const props = [];
  const spots = [];
  // x,z em células (podem ser fracionários); cells = células bloqueadas para a Dalva
  const add = (t, x, z, w, h, d, cells, extra = {}) =>
    props.push({ t, x: cw(x), z: cw(z), w, h, d, cells, ...extra });
  const spot = (room, x, y, z) => spots.push({ room, x: cw(x), y, z: cw(z) });

  for (const r of ROOMS) {
    const { x0, z0, x1, z1 } = r;
    if (r.kind === 'class') {
      add('teacher', x0, z0 + 2, 0.8, 0.8, 1.6, [[x0, z0 + 2]]);
      spot(r.id, x0 + 0.08, 0.8, z0 + 1.85);
      for (let x = x0 + 2; x <= x1; x += 2)
        for (let z = z0; z <= z1; z += 2)
          add('desk', x, z, 0.95, 0.75, 1.6, [[x, z]], { seed: x * 31 + z * 17 });
    } else if (r.kind === 'wc') {
      for (const x of [18, 20, 22]) add('toilet', x, 2, 0.6, 0.5, 0.8, [[x, 2]]);
      for (const x of [19, 21]) add('stall', x, 2, 0.06, 2, 2, [[x, 2]], { opaque: true });
      for (const [x, w] of [[17.625, 0.5], [19, 3], [21, 3], [22.375, 0.5]]) add('stall', x, 2.5, w, 2, 0.06, []); // frente das cabines
      add('sink', 18, 5, 0.7, 0.85, 2.4, [[18, 5]]);
      spot(r.id, 18.05, 0.86, 5.3);
    } else if (r.kind === 'lib') {
      for (const x of [33, 35, 37, 39])
        add('shelf', x, 4, 0.7, 2.2, 5.8, [[x, 3], [x, 4], [x, 5]], { opaque: true });
      add('teacher', 41, 4, 0.8, 0.8, 1.6, [[41, 4]]);
      spot(r.id, 40.95, 0.8, 4);
    } else if (r.kind === 'ref') {
      for (const x of [7, 9, 11]) for (const z of [14, 17])
        add('mesa', x, z + 0.5, 2, 0.78, 3.8, [[x, z], [x, z + 1]], { seed: x * 5 + z }); // mesa com bancos
      // balcão de servir; atrás dele, na fileira 11, fica a cozinha
      add('serve', 8.5, 12, 9.5, 1, 0.8, [6, 7, 8, 9, 10, 11].map((x) => [x, 12]));
      spot(r.id, 10.1, 1, 12.1);
      spot(r.id, 7, 0.78, 17.8);
    } else if (r.kind === 'lab') {
      for (const z of [12, 14]) add('bench', 16, z, 5.6, 0.92, 0.9, [[15, z], [16, z], [17, z]]);
      spot(r.id, 15.2, 0.92, 14);
    } else if (r.kind === 'prof') {
      add('table', 16.5, 18, 3.2, 0.78, 1.2, [[16, 18], [17, 18]]);
      add('cabinet', 19, 20, 1.6, 2, 0.6, [[19, 20]], { opaque: true });
      spot(r.id, 16.2, 0.78, 18);
    } else if (r.kind === 'gym') {
      add('bleacher', 31, 11, 18, 0.9, 1.6, [27, 28, 29, 30, 31, 32, 33, 34, 35].map((x) => [x, 11]));
      for (const [x, z] of [[26, 18], [36, 13]])
        add('crate', x, z, 1.5, 1.6, 1.5, [[x, z]], { opaque: true });
      for (const [x, z] of [[29, 16], [34, 18]]) add('plinto', x, z, 1.7, 1.5, 0.9, [[x, z]], { opaque: true });
      add('mats', 37, 20, 1.8, 0.6, 1.4, [[37, 20]]);
      spot(r.id, 37, 0.6, 20);
      spot(r.id, 27.2, 0.9, 11.2);
    } else if (r.kind === 'zel') {
      add('tools', 14, 27, 0.7, 2.2, 3.6, [[14, 26], [14, 27], [14, 28]], { opaque: true });
      add('crate', 10, 26, 0.9, 0.7, 0.9, [[10, 26]]);
      spot(r.id, 10, 0.7, 26);
    } else if (r.kind === 'dir') {
      add('teacher', 31, 28, 2.4, 0.8, 1, [[30, 28], [31, 28], [32, 28]]);
      add('cabinet', 29, 26, 0.6, 2, 1.6, [[29, 26]], { opaque: true });
      spot(r.id, 31.2, 0.8, 27.95);
    } else if (r.kind === 'hall') {
      for (const x of [20, 23]) add('pillar', x, 25, 0.7, 3.2, 0.7, [[x, 25]], { opaque: true });
      add('counter', 17, 27, 0.8, 1, 3.6, [[17, 26], [17, 27], [17, 28]]);
      add('trophies', 27, 27, 0.6, 2, 3.4, [[27, 26], [27, 27], [27, 28]], { opaque: true });
      spot(r.id, 17, 1, 27.4);
    }
  }
  return { props, spots };
}

export function createMap() {
  const grid = new Uint8Array(W * H);
  const room = new Array(W * H).fill(null);
  const carve = (x0, z0, x1, z1, id) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      grid[idx(x, z)] = FLOOR;
      if (id) room[idx(x, z)] = id;
    }
  };
  CORRIDORS.forEach((c) => carve(...c));
  ROOMS.forEach((r) => carve(r.x0, r.z0, r.x1, r.z1, r.id));

  const doors = DOORS.map((d) => ({ ...d, open: false, locked: !!d.locked }));
  const doorAt = new Map();
  doors.forEach((d) => { grid[idx(d.x, d.z)] = DOOR; doorAt.set(idx(d.x, d.z), d); });

  const { props, spots } = buildProps();
  const blocked = new Uint8Array(W * H);
  const opaque = new Uint8Array(W * H);
  for (const p of props) for (const [x, z] of p.cells) {
    blocked[idx(x, z)] = 1;
    if (p.opaque) opaque[idx(x, z)] = 1;
  }

  const at = (x, z) => (inside(x, z) ? grid[idx(x, z)] : WALL);
  const walkable = (x, z) => {
    const c = at(x, z);
    if (c === WALL || blocked[idx(x, z)]) return false;
    return c !== DOOR || !doorAt.get(idx(x, z)).locked;
  };

  // Linha de visão entre dois pontos do mundo.
  function los(ax, az, bx, bz, { doorsBlock = true, propsBlock = true } = {}) {
    const d = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(d / 0.15);
    const sa = idx(wc(ax), wc(az)), sb = idx(wc(bx), wc(bz));
    for (let i = 1; i < n; i++) {
      const x = wc(ax + ((bx - ax) * i) / n), z = wc(az + ((bz - az) * i) / n);
      const k = idx(x, z), c = at(x, z);
      if (c === WALL) return false;
      if (k === sa || k === sb) continue;
      if (propsBlock && opaque[k]) return false;
      if (doorsBlock && c === DOOR && !doorAt.get(k).open) return false;
    }
    return true;
  }

  function nearestWalkable(x, z) {
    if (walkable(x, z)) return [x, z];
    let best = null, bd = Infinity;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const d = dx * dx + dz * dz;
      if (d < bd && walkable(x + dx, z + dz)) { bd = d; best = [x + dx, z + dz]; }
    }
    return best;
  }

  // A* em 8 direções, sem cortar quinas. Retorna lista de células (sem a inicial) ou null.
  function path(sx, sz, tx, tz) {
    const t = nearestWalkable(tx, tz);
    if (!t) return null;
    [tx, tz] = t;
    const g = new Float32Array(W * H).fill(Infinity);
    const from = new Int32Array(W * H).fill(-1);
    const closed = new Uint8Array(W * H);
    const h = (x, z) => {
      const a = Math.abs(x - tx), b = Math.abs(z - tz);
      return Math.max(a, b) + 0.414 * Math.min(a, b);
    };
    const start = idx(sx, sz), goal = idx(tx, tz);
    const open = [[h(sx, sz), start]];
    g[start] = 0;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const cur = open[bi][1];
      open[bi] = open[open.length - 1]; open.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) {
        const out = [];
        for (let k = cur; k !== start; k = from[k]) out.push([k % W, Math.floor(k / W)]);
        return out.reverse();
      }
      const cx = cur % W, cz = Math.floor(cur / W);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (!walkable(nx, nz)) continue;
        if (dx && dz && (!walkable(cx + dx, cz) || !walkable(cx, cz + dz))) continue;
        const k = idx(nx, nz), ng = g[cur] + (dx && dz ? 1.414 : 1);
        if (ng < g[k]) { g[k] = ng; from[k] = cur; open.push([ng + h(nx, nz), k]); }
      }
    }
    return null;
  }

  return { grid, room, doors, doorAt, props, spots, blocked, opaque, at, walkable, los, path, nearestWalkable };
}

// Sorteia onde ficam os itens. Um fusível sempre fica na diretoria (trancada).
export function placeItems(spots, rnd = Math.random) {
  const pool = spots.filter((s) => s.room !== 'dir' && s.room !== 'zel' && s.room !== 'hall');
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out = [], used = new Set(), rest = [];
  const want = ['fuse', 'fuse', 'fuse', 'key'];
  for (const s of pool) {
    if (want.length && !used.has(s.room)) { used.add(s.room); out.push({ type: want.shift(), ...s }); }
    else rest.push(s);
  }
  rest.slice(0, 4).forEach((s) => out.push({ type: 'battery', ...s }));
  out.push({ type: 'fuse', ...spots.find((s) => s.room === 'dir') });
  out.push({ type: 'battery', ...spots.find((s) => s.room === 'zel') });
  return out;
}
