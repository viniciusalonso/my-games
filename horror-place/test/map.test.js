import test from 'node:test';
import assert from 'node:assert/strict';
import { createMap, placeItems, START, MONSTER_START, PANEL, EXIT, LOCKERS, WALL, FLOOR, W, H, wc, cw } from '../src/map.js';

test('bordas do mapa são sólidas', () => {
  const m = createMap();
  for (let x = 0; x < W; x++) { assert.equal(m.at(x, 0), WALL); assert.equal(m.at(x, H - 1), WALL); }
  for (let z = 0; z < H; z++) { assert.equal(m.at(0, z), WALL); assert.equal(m.at(W - 1, z), WALL); }
});

test('toda célula livre é alcançável com a diretoria aberta', () => {
  const m = createMap();
  m.doors.forEach((d) => { d.locked = false; });
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++)
    if (m.walkable(x, z) && !(x === START.x && z === START.z))
      assert.ok(m.path(START.x, START.z, x, z), `inalcançável: ${x},${z} (${m.room[z * W + x]})`);
});

test('só a diretoria fica inacessível com a porta trancada', () => {
  const m = createMap();
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++)
    if (m.walkable(x, z) && !(x === START.x && z === START.z))
      assert.equal(!m.path(START.x, START.z, x, z), m.room[z * W + x] === 'dir', `${x},${z}`);
});

test('portas ligam sala e corredor; armários encostam em parede', () => {
  const m = createMap();
  for (const d of m.doors) {
    assert.ok(m.walkable(d.x + d.side[0], d.z + d.side[1]), `corredor ${d.room}`);
    assert.ok(m.walkable(d.x - d.side[0], d.z - d.side[1]), `sala ${d.room}`);
  }
  for (const l of LOCKERS) {
    assert.equal(m.at(l.x, l.z), FLOOR);
    assert.ok(!m.blocked[l.z * W + l.x], `armário sobre móvel ${l.x},${l.z}`);
    assert.equal(m.at(l.x + l.wall[0], l.z + l.wall[1]), WALL, `armário ${l.x},${l.z}`);
  }
});

test('pontos-chave são válidos', () => {
  const m = createMap();
  for (const p of [START, MONSTER_START, PANEL, { x: Math.floor(EXIT.x), z: EXIT.z }]) assert.ok(m.walkable(p.x, p.z));
});

test('sorteio: 4 fusíveis, 1 chave acessível, itens ao alcance', () => {
  for (let i = 0; i < 300; i++) {
    const m = createMap();
    const items = placeItems(m.spots);
    const by = (t) => items.filter((s) => s.type === t);
    assert.equal(by('fuse').length, 4);
    assert.equal(new Set(by('fuse').map((s) => s.room)).size, 4);
    assert.equal(by('key').length, 1);
    assert.notEqual(by('key')[0].room, 'dir');
    assert.ok(by('battery').length >= 3);
    for (const s of items) {
      let best = Infinity;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const x = wc(s.x) + dx, z = wc(s.z) + dz;
        if (m.walkable(x, z)) best = Math.min(best, Math.hypot(cw(x) - s.x, cw(z) - s.z));
      }
      assert.ok(best < 2.3, `${s.type} longe em ${s.room}`);
    }
  }
});

test('porta fechada bloqueia a visão, aberta não', () => {
  const m = createMap();
  const d = m.doors[0];
  const a = [cw(d.x), cw(d.z - 2), cw(d.x), cw(d.z + 2)];
  assert.equal(m.los(...a), false);
  d.open = true;
  assert.equal(m.los(...a), true);
});
