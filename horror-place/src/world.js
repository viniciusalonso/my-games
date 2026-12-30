import * as THREE from 'three';
import { T } from './i18n.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CELL, WALL_H, DOOR_H, W, H, WALL, DOOR, ROOMS, LOCKERS, PANEL, EXIT, createMap, placeItems, cw, wc, idx,
} from './map.js';
import { tex, signTex, boardTex, posterTex, noteTex, ALPHA, CUTOUT } from './textures.js';
import { surface, basic } from './retro.js';
import { Dust } from './dust.js';
import { furnish } from './furnish.js';
import { ruin } from './ruin.js';

// tipo de sala -> [parede, piso]
const KIND = {
  class: ['wallClass', 'floorClass'], lib: ['wallClass', 'floorClass'], prof: ['wallClass', 'floorClass'], dir: ['wallClass', 'floorClass'],
  wc: ['wallTile', 'floorTile'], ref: ['wallRef', 'floorRef'], lab: ['wallLab', 'floorTile'],
  gym: ['wallGym', 'floorGym'], zel: ['wall', 'floor'], hall: ['wall', 'floor'],
};
const roomById = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

// A história tem duas camadas. A que a cidade conta: Dalva era inocente e a turma 105 mentiu. A verdadeira, nos
// papéis do Caio e no caderno dela: ela envenenou a sopa e morreu deixando a culpa para todos.
// hand: letra de quem escreveu (ver fonts.js); _assim_ sai sublinhado; gives: o que entra no inventário; pages: caderno
export const NOTES = [
  { x: 17, z: 26.3, y: 1.01, hand: 'antiga', title: T('Aviso na portaria', "Notice at the front desk"), text: T('Escola interditada desde agosto de 1987.\n\nO portão da _Entrada_ tem trava elétrica: sem energia, não abre por dentro. O quadro fica na _Zeladoria_.\n\nFaltam os 4 fusíveis. Alguém não quer que se saia daqui.', "School condemned since August 1987.\n\nThe _Entrance_ gate has an electric lock: with no power, it won't open from the inside. The fuse box is in the _Janitor's_ room.\n\nThe 4 fuses are missing. Someone doesn't want anyone leaving.") },
  { x: 9.1, z: 14.2, y: 0.79, hand: 'pressa', title: T('Folha de outro explorador', "Another explorer's page"), text: T('dá pra ouvir a concha dela batendo antes de ela chegar.\n\nse você andar agachado ela não escuta. se entrar no armário _antes_ de ela te ver, ela passa direto.\n\nse ela te viu entrar, não adianta. ela acha que todo mundo aqui é da turma 105.', "you can hear her ladle banging before she gets here.\n\nif you crouch she can't hear you. if you get in a locker _before_ she sees you, she walks right past.\n\nif she saw you get in, it's no use. she thinks everyone in here is from class 105.") },
  { x: 1.98, z: 4.25, y: 0.81, hand: 'professora', title: T('Diário da professora', "The teacher's journal"), text: T('Três alunos da 105 contaram a mesma história sobre a Dalva. Palavra por palavra, como quem ensaiou.\n\nFalei com o diretor. Ele me pediu para pensar no nome da escola.\n\nEla ainda guardava o prato deles quando chegavam atrasados.', "Three students from 105 told the same story about Dalva. Word for word, as if they had rehearsed it.\n\nI spoke to the principal. He asked me to think of the school's good name.\n\nShe still used to save a plate for them when they came in late.") },
  { x: 16.9, z: 18.1, y: 0.79, hand: 'antiga', title: T('Ata de reunião', "Meeting minutes"), text: T('O laudo diz que o veneno foi posto _depois_ que a sopa saiu da cozinha. O diretor pediu que isso não constasse nesta ata.\n\nEle trancou o laudo na _Diretoria_, junto com um dos fusíveis. A chave reserva ficou em uma das salas.', "The report says the poison was added _after_ the soup left the kitchen. The principal asked that this be kept out of these minutes.\n\nHe locked the report in the _Principal's_ office, along with one of the fuses. The spare key was left in one of the rooms.") },
  { x: 1.98, z: 27.25, y: 0.81, hand: 'escola', title: T('Confissão da turma 105', "Class 105's confession"), gives: 'confession', text: T('Fomos nós. O pó era da zeladoria. A gente só queria que cancelassem a prova.\n\nQuando todo mundo começou a passar mal, combinamos de dizer que foi ela.\n\nEla olhou pra gente e não falou nada. Ela sabia. Desculpa, Dona Dalva.', "It was us. The powder came from the janitor's room. We only wanted them to cancel the test.\n\nWhen everyone started getting sick, we agreed to say it was her.\n\nShe looked at us and didn't say anything. She knew. We're sorry, Dona Dalva.") },
  { x: 9.9, z: 26.25, y: 0.71, hand: 'professora', title: T('Recado do zelador', "The janitor's message"), text: T('Quando a energia voltar, o _sinal_ vai tocar.\n\nEra a hora da merenda. Ela sempre vem quando o sinal toca.\n\nDeixe o caminho até a _Entrada_ livre e corra.', "When the power comes back, the _bell_ will ring.\n\nThat was lunchtime. She always comes when the bell rings.\n\nKeep the way to the _Entrance_ clear, and run.") },
  { x: 9.98, z: 4.25, y: 0.81, hand: 'crianca', title: T('Bilhete passado na aula', "Note passed in class"), text: T('Bia, não come a sopa hoje!\n\nEu vi a Dona Dalva jogar um pó branco na panela. Ela já tinha levado pro balcão e achou que não tinha ninguém.\n\nEla me viu. Botou o dedo na boca, pedindo silêncio, e sorriu.\n\nCaio', "Bia, don't eat the soup today!\n\nI saw Dona Dalva put white powder in the pot. She had already carried it to the counter and thought nobody was there.\n\nShe saw me. She put her finger to her lips to say shh, and smiled.\n\nCaio") },
  { x: 23.98, z: 4.25, y: 0.81, hand: 'crianca', title: T('Bilhete para a Bia', "Note to Bia"), text: T('Bia, a professora acha que a gente ensaiou, porque eu, você e o Téo contamos tudo igual.\n\nA gente contou igual porque viu igual!\n\nNinguém acredita. Ela chora na frente de todo mundo. Quando os adultos viram as costas, ela para.\n\nCaio', "Bia, the teacher thinks we rehearsed it, because you, me and Téo all told it the same.\n\nWe told it the same because we saw the same thing!\n\nNobody believes us. She cries in front of everyone. When the grown-ups turn around, she stops.\n\nCaio") },
  { x: 35.98, z: 27.25, y: 0.81, hand: 'crianca', title: T('Bilhete amassado', "Crumpled note"), text: T('Não fomos nós.\n\nMandaram a turma escrever "Fomos nós" no quadro até acabar o giz. Depois deram a confissão pronta pra gente copiar.\n\nTodo mundo copiou. Eu também. Desculpa, Bia.\n\nCaio', "It wasn't us.\n\nThey made the class write \"It was us\" on the board until the chalk ran out. Then they gave us the confession, already written, to copy.\n\nEveryone copied it. Me too. I'm sorry, Bia.\n\nCaio") },
  { x: 8.65, z: 10.65, y: 0.91, hand: 'antiga', title: T('Caderno de receitas da Dalva', "Dalva's recipe book"), text: T('Quinta: a sopa. Pôr só _depois_ que a panela sair da cozinha. Assim ninguém olha para a cozinheira.\n\nVinte anos servindo esta escola e ninguém nunca me perguntou nada.\n\nSe me acusarem, eu choro. Vão acabar pedindo desculpa. A cidade inteira vai me pedir desculpa.', "Thursday: the soup. Add it only _after_ the pot leaves the kitchen. That way no one looks at the cook.\n\nTwenty years serving this school and no one ever asked me a thing.\n\nIf they accuse me, I'll cry. They'll end up saying sorry. The whole town will tell me it's sorry.") },
  { x: 30.8, z: 27.95, y: 0.83, hand: 'crianca', title: T('Diário do Caio, turma 105', "Caio's diary, class 105"), gives: 'diary', pages: [
    T('13 de agosto de 1987\n\nHoje a escola inteira passou mal. Todo mundo que tomou a sopa. 31 foram pro hospital.\n\nEu não tomei. Eu vi a Dona Dalva botar o pó na panela. Foi ela. Eu vi.', "August 13, 1987\n\nToday the whole school got sick. Everyone who had the soup. 31 went to the hospital.\n\nI didn't have any. I saw Dona Dalva put the powder in the pot. It was her. I saw it."),
    T('17 de agosto\n\nA gente contou pra polícia. No começo acreditaram. Aí ela chorou no jornal, e chorou na missa.\n\nAgora falam que criança inventa coisa. A moça da padaria não quis me vender pão.', "August 17\n\nWe told the police. At first they believed us. Then she cried in the newspaper, and she cried in church.\n\nNow they say kids make things up. The lady at the bakery wouldn't sell me bread."),
    T('22 de agosto\n\nA Dona Dalva tirou a própria vida. Deixou uma carta dizendo que era inocente e que a cidade ia ter que viver com isso.\n\nFoi todo mundo no enterro pedir perdão. Meu pai também. Ele nunca tinha chorado.', "August 22\n\nDona Dalva took her own life. She left a letter saying she was innocent and that the town would have to live with it.\n\nEveryone went to the funeral to ask for forgiveness. My dad too. He had never cried before."),
    T('29 de agosto\n\nEu entendi. A carta era mentira. Ela fez aquilo pra ninguém mais procurar quem foi, e pra culpa ficar com a gente.\n\nDeu certo. A cidade inteira acha que matou a Dona Dalva. E acha que a 105 começou tudo.\n\nHoje fecharam a escola.', "August 29\n\nI get it now. The letter was a lie. She did it so nobody would keep looking for who it was, and so we would get the blame.\n\nIt worked. The whole town thinks it killed Dona Dalva. And they think 105 started it all.\n\nToday they closed the school."),
    T('14 de outubro\n\nVoltei na escola pra pegar meu caderno. Ouvi a concha batendo na panela. Ela ainda está aqui.\n\nEla não procura quem mentiu. Procura quem sabe.\n\nVou esconder o diário na diretoria. Se você achou, conta pra todo mundo: foi ela. A culpa nunca foi nossa.', "October 14\n\nI went back to school to get my notebook. I heard the ladle banging on the pot. She is still here.\n\nShe isn't looking for who lied. She is looking for who knows.\n\nI'm going to hide this in the principal's office. If you found it, tell everyone: it was her. It was never our fault."),
  ] },
];

// sala -> [linhas, repetir como castigo]
const BOARDS = {
  s101: [T(['Eu não vou mentir'], ["I will not lie"]), true], s102: [T(['Ela conta os', 'alunos à noite'], ["She counts the", "students at night"]), false],
  s103: [T(['Prova: 03:07', 'Silêncio'], ["Test: 03:07", "Silence"]), false], s105: [T(['Fomos nós'], ["It was us"]), true], s106: [T(['Falta um.', 'Falta você.'], ["One is missing.", "It is you."]), false],
};

// linhas, célula x, célula z, parede em que fica
const POSTERS = [
  [T(['Silêncio', '', 'ela', 'ouve'], ["Silence", "", "she", "hears"]), 19, 9, 0, 1], [T(['Desaparecido', '', 'Turma 105'], ["Missing boy", "", "Class 105"]), 14, 9, 0, 1],
  [T(['Regra 1', '', 'Coma', 'tudo'], ["Rule 1", "", "Eat it", "all"]), 9, 8, 0, -1], [T(['Feira de', 'Ciências', '1987'], ["Science", "Fair", "1987"]), 23, 8, 0, -1],
  [T(['Regra 2', '', 'Não olhe', 'para ela'], ["Rule 2", "", "Don't look", "at her"]), 2, 20, -1, 0], [T(['Regra 3', '', 'Não saia'], ["Rule 3", "", "Don't leave"]), 28, 23, 0, 1],
  [T(['Desaparecida', '', 'Turma 105'], ["Missing girl", "", "Class 105"]), 41, 16, 1, 0],
];

export class World {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020304);
    this.scene.fog = new THREE.FogExp2(0x020304, 0.055);
    this.map = createMap();
    this.buckets = new Map();
    this.byCell = new Map();
    this.interactables = [];
    this.lamps = [];
    this.ruin = new THREE.Group(); // só o que é estrago do abandono
    this.scene.add(this.ruin);
    this.dripped = []; // pingos que caíram neste quadro
    this.buildShell();
    this.buildDoors();
    this.buildLockers();
    this.buildDecor();
    this.buildItems();
    furnish(this);
    this.buildLights();
    ruin(this);
    this.flush();
    this.dust = new Dust(this.scene);
    this.flash = 0; // relâmpago, 0..1
  }

  // ---------- geometria estática, agrupada por textura ----------
  push(name, geo) {
    if (!this.buckets.has(name)) this.buckets.set(name, []);
    this.buckets.get(name).push(geo);
  }
  box(name, w, h, d, x, y, z, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    this.push(name, g);
  }
  quad(name, w, h, x, y, z, dir) {
    const g = new THREE.PlaneGeometry(w, h);
    if (dir === 'up') g.rotateX(-Math.PI / 2);
    else if (dir === 'down') g.rotateX(Math.PI / 2);
    else g.rotateY(Math.atan2(dir[0], dir[1]));
    g.translate(x, y, z);
    this.push(name, g);
  }
  plane(material, w, h, x, y, z, dir) {
    const g = new THREE.PlaneGeometry(w, h);
    g.rotateY(Math.atan2(dir[0], dir[1]));
    const m = new THREE.Mesh(g, material);
    m.position.set(x, y, z);
    this.scene.add(m);
    return m;
  }
  flush() {
    for (const [key, list] of this.buckets) {
      const old = key.startsWith('ruin:'), name = old ? key.slice(5) : key;
      const g = mergeGeometries(list);
      list.forEach((l) => l.dispose());
      const glow = name === 'window' || name === 'moon';
      const m = new THREE.Mesh(g, (glow ? basic : surface)({ map: tex(name) }));
      m.castShadow = m.receiveShadow = !glow;
      if (name === 'glass') { Object.assign(m.material, { transparent: true, opacity: 0.2, depthWrite: false }); m.castShadow = false; }
      if (ALPHA.has(name)) { Object.assign(m.material, { transparent: true, depthWrite: false }); m.castShadow = false; }
      if (CUTOUT.has(name)) { Object.assign(m.material, { alphaTest: 0.4, side: THREE.DoubleSide }); m.castShadow = false; }
      if (name === 'moon') Object.assign(m.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      if (glow) this[name + 'Mat'] = m.material;
      (old ? this.ruin : this.scene).add(m);
    }
    this.buckets.clear();
  }

  buildShell() {
    const { map } = this;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const c = map.at(x, z);
      if (c === WALL) continue;
      const kind = roomById[map.room[idx(x, z)]]?.kind;
      const [wall, floor] = KIND[kind] || ['wall', 'floor'];
      this.quad(floor, CELL, CELL, cw(x), 0, cw(z), 'up');
      if (c === DOOR) this.box('wall', CELL, WALL_H - DOOR_H, CELL, cw(x), (WALL_H + DOOR_H) / 2, cw(z));
      else this.quad('ceil', CELL, CELL, cw(x), WALL_H, cw(z), 'down');
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        if (map.at(x + dx, z + dz) === WALL) {
          this.quad(wall, CELL, WALL_H, cw(x) + dx, WALL_H / 2, cw(z) + dz, [-dx, -dz]);
          if (c !== DOOR) this.box('darkwood', dx ? 0.05 : CELL, 0.13, dz ? 0.05 : CELL, cw(x) + dx * 0.975, 0.065, cw(z) + dz * 0.975); // rodapé
        }
      // janelas nas paredes externas
      if (kind && kind !== 'zel' && (z === 2 || z === 29) && x % 2 === 1 && !(kind === 'hall' && x > 19 && x < 24)) {
        const s = z === 2 ? 1 : -1;
        this.quad('window', 1.3, 1.5, cw(x), 1.95, cw(z) - s * 0.98, [0, s]);
        for (const e of [-1, 1]) { // moldura
          this.box('darkwood', 0.08, 1.66, 0.09, cw(x) + e * 0.69, 1.95, cw(z) - s * 0.96);
          this.box('darkwood', 1.46, 0.08, 0.13, cw(x), 1.95 + e * 0.79, cw(z) - s * 0.94);
        }
        const g = new THREE.PlaneGeometry(1.5, 2.5);
        g.rotateX(-Math.PI / 2); if (s < 0) g.rotateY(Math.PI);
        g.translate(cw(x), 0.012, cw(z) + s * 0.6);
        this.push('moon', g);
      }
    }
  }

  addCollider(x, z, w, d) {
    const c = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, on: true };
    for (let cz = wc(c.z0); cz <= wc(c.z1); cz++) for (let cx = wc(c.x0); cx <= wc(c.x1); cx++) {
      const k = idx(cx, cz);
      if (!this.byCell.has(k)) this.byCell.set(k, []);
      this.byCell.get(k).push(c);
    }
    return c;
  }

  buildDoors() {
    const dm = surface({ map: tex('door') });
    const geo = new THREE.BoxGeometry(1.94, DOOR_H - 0.02, 0.08);
    geo.translate(0.97, DOOR_H / 2, 0);
    for (const d of this.map.doors) {
      const [sx, sz] = d.side, tx = -sz, tz = sx; // t = tangente da parede
      const px = cw(d.x) + sx * 0.88, pz = cw(d.z) + sz * 0.88;
      const g = new THREE.Mesh(geo, dm);
      g.castShadow = g.receiveShadow = true;
      g.position.set(px - tx * 0.95, 0, pz - tz * 0.95);
      d.closedAng = Math.atan2(-tz, tx);
      const diff = Math.atan2(sz, -sx) - d.closedAng; // abre para dentro do vão
      d.swing = Math.atan2(Math.sin(diff), Math.cos(diff)) * 0.97;
      d.t = 0;
      g.rotation.y = d.closedAng;
      this.scene.add(g);
      d.mesh = g;
      d.wx = px; d.wz = pz;
      d.collider = this.addCollider(px, pz, tx ? 2 : 0.2, tz ? 2 : 0.2);
      for (const e of [-1, 1]) // batentes
        this.box('darkwood', tx ? 0.07 : 0.12, DOOR_H, tz ? 0.07 : 0.12, cw(d.x) + sx + tx * e * 0.98, DOOR_H / 2, cw(d.z) + sz + tz * e * 0.98);
      this.box('darkwood', tx ? 2.06 : 0.12, 0.09, tz ? 2.06 : 0.12, cw(d.x) + sx, DOOR_H + 0.03, cw(d.z) + sz);
      const st = signTex(roomById[d.room].name);
      this.plane(surface({ map: st, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0.1 }),
        1.7, 0.32, cw(d.x) + sx * 1.02, DOOR_H + 0.3, cw(d.z) + sz * 1.02, [sx, sz]);
      this.interactables.push({
        type: 'door', door: d, pos: new THREE.Vector3(px, 1.25, pz), active: true,
        label: () => (d.locked ? T('Porta trancada', 'Locked door') : d.open ? T('Fechar porta', 'Close door') : T('Abrir porta', 'Open door')),
      });
    }
  }
  setDoor(d, open, speed = 1.3) { d.open = open; d.speed = speed; d.collider.on = !open; } // porta velha e pesada

  buildLockers() {
    for (const l of LOCKERS) {
      const [wx, wz] = l.wall;
      const x = cw(l.x) + wx * 0.68, z = cw(l.z) + wz * 0.68;
      this.box('locker', 1.8, 2, 0.6, x, 1, z, Math.atan2(-wx, -wz));
      this.addCollider(x, z, wz ? 1.8 : 0.6, wx ? 1.8 : 0.6);
      this.interactables.push({
        type: 'locker', active: true, label: () => T('Esconder-se', "Hide"),
        locker: { x, z, dir: [-wx, -wz], cell: [l.x, l.z] },
        pos: new THREE.Vector3(x - wx * 0.3, 1.3, z - wz * 0.3),
      });
    }
  }

  buildDecor() {
    for (const r of ROOMS) if (BOARDS[r.id]) {
      const t = boardTex(...BOARDS[r.id]);
      this.plane(surface({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05 }),
        4.2, 1.6, r.x0 * CELL + 0.03, 1.75, cw(r.z0 + 2), [1, 0]);
    }
    for (const [lines, x, z, wx, wz] of POSTERS)
      this.plane(surface({ map: posterTex(lines) }), 0.75, 1, cw(x) + wx * 0.97, 1.6, cw(z) + wz * 0.97, [-wx, -wz]);

    // quadro de energia
    const px = cw(PANEL.x), pz = cw(PANEL.z);
    this.plane(surface({ map: tex('panel'), emissive: 0xffffff, emissiveMap: tex('panel'), emissiveIntensity: 0.18 }),
      1.1, 1.45, px, 1.4, pz + 0.95, [0, -1]);
    this.sockets = [0, 1, 2, 3].map((i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.1), surface({ color: 0xd08a20, emissive: 0xff8a10, emissiveIntensity: 0.7 }));
      m.position.set(px + (i % 2 ? -0.21 : 0.21), 1.67 - Math.floor(i / 2) * 0.5, pz + 0.93);
      m.visible = false;
      this.scene.add(m);
      return m;
    });
    this.interactables.push({ type: 'panel', active: true, pos: new THREE.Vector3(px, 1.4, pz + 0.9), label: () => T('Quadro de energia', "Fuse box") });

    // saída
    const ex = cw(EXIT.x), ez = cw(EXIT.z) + 0.96;
    this.plane(surface({ map: tex('exit') }), 3.6, 2.6, ex, 1.3, ez, [0, -1]);
    this.exitSign = this.plane(basic({ map: signTex(T('SAÍDA', 'EXIT')), color: 0x702020 }), 1.7, 0.32, ex, 2.85, ez, [0, -1]);
    this.interactables.push({ type: 'exit', active: true, pos: new THREE.Vector3(ex, 1.3, ez), label: () => T('Portão da saída', "Exit gate") });
  }

  buildItems() {
    this.items = [];
    const add = (it, mesh, lift, label) => {
      mesh.position.set(it.x, it.y + lift, it.z);
      this.scene.add(mesh);
      const o = { ...it, mesh, pos: new THREE.Vector3(it.x, it.y + 0.1, it.z), active: true, label: () => label };
      this.interactables.push(o); this.items.push(o);
    };
    const M = (g, o) => new THREE.Mesh(g, surface(o));
    for (const it of placeItems(this.map.spots)) {
      const g = new THREE.Group();
      if (it.type === 'fuse') {
        const cap = (y) => { const c = M(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 6), { color: 0xaaaaaa }); c.position.y = y; return c; };
        g.add(M(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 6), { color: 0xd08a20, emissive: 0xff8a10 }), cap(0.13), cap(-0.13));
        g.rotation.z = Math.PI / 2;
        add(it, g, 0.08, T('Pegar fusível', "Take fuse"));
      } else if (it.type === 'key') {
        const gold = { color: 0xc9b040, emissive: 0xb09020 };
        const r = M(new THREE.TorusGeometry(0.07, 0.022, 4, 8), gold); r.rotation.x = Math.PI / 2;
        const s = M(new THREE.BoxGeometry(0.2, 0.03, 0.04), gold); s.position.x = 0.16;
        g.add(r, s);
        add(it, g, 0.02, T('Pegar chave da diretoria', "Take the key to the principal's office"));
      } else {
        g.add(M(new THREE.BoxGeometry(0.1, 0.18, 0.1), { color: 0x3a8a4a, emissive: 0x30a050 }));
        add(it, g, 0.09, T('Pegar pilhas', "Take batteries"));
      }
    }
    for (const n of NOTES) {
      if (n.pages) { // caderno fechado, de capa azul e com etiqueta
        const g = new THREE.Group(), part = (w, h, d, y, o, x = 0, z = 0) => { const b = M(new THREE.BoxGeometry(w, h, d), o); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
        part(0.27, 0.026, 0.35, 0.002, { color: 0xc8bf9c }, 0.004); part(0.285, 0.006, 0.36, 0.018, { map: tex('blue'), color: 0xd0d8ff }); part(0.285, 0.006, 0.36, -0.013, { map: tex('blue') });
        part(0.16, 0.002, 0.075, 0.022, { color: 0xd8d0b0, emissive: 0xd8d0b0, emissiveIntensity: 0.1 }, 0, -0.07);
        g.rotation.y = 0.35;
        add({ type: 'note', note: n, x: cw(n.x), y: n.y, z: cw(n.z) }, g, 0, T('Ler o diário', "Read the diary"));
        continue;
      }
      const m = M(new THREE.BoxGeometry(0.28, 0.01, 0.36), { map: noteTex(n), emissive: 0xffffff, emissiveMap: noteTex(n), emissiveIntensity: 0.12 });
      m.rotation.y = 0.4;
      add({ type: 'note', note: n, x: cw(n.x), y: n.y, z: cw(n.z) }, m, 0.01, T('Ler', "Read"));
    }
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x5a708c, 0x1a1610, 0.5);
    this.scene.add(this.hemi);
    // poucas lâmpadas ainda vivas [x, z, com defeito]; o resto depende da lanterna
    const list = [[8, 8.5, 1], [24, 8.5, 0], [38, 8.5, 1], [2.5, 15, 0], [21.5, 19, 1], [40.5, 16, 0], [12, 22.5, 1], [33, 22.5, 0], [21.5, 26, 1], [31, 15, 0], [7, 12.4, 1]];
    for (const [x, z, bad] of list) {
      const mat = basic({ map: tex('lamp') });
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), mat);
      m.position.set(cw(x), WALL_H - 0.05, cw(z));
      const l = new THREE.PointLight(0xb8d0a8, 5, 9, 1.6);
      l.position.set(cw(x), WALL_H - 0.5, cw(z));
      this.scene.add(m, l);
      this.lamps.push({ l, m, mat, bad, seed: x * 3.1 + z, v: 1 });
    }
  }

  // Lembrança da abertura: a escola limpa e clara, como era em 1987.
  setPast(on) {
    this.past = on; this.ruin.visible = !on;
    for (const d of this.drips) d.m.visible = !on;
    this.hemi.color.setHex(on ? 0xffe2b0 : 0x5a708c); this.hemi.groundColor.setHex(on ? 0x8a7450 : 0x1a1610);
    this.scene.fog.density = on ? 0.012 : 0.055;
  }

  // ghost: onde ela está, para as lâmpadas morrerem em volta
  // power: alarme ligado; calm: opção de reduzir flashes; danger: 0..1 proximidade dela
  update(dt, time, { power, calm, danger = 0, ghost = null }) {
    this.calm = calm;
    this.flash = calm ? 0 : Math.max(0, this.flash - dt * 1.8);
    const f = this.flash * this.flash;
    this.hemi.intensity = this.past ? 2.3 : 0.5 + f * 1.4;
    this.windowMat.color.setScalar(this.past ? 12 : 1 + f * 9);
    this.dripped.length = 0;
    for (const d of this.drips) { // pinga do forro na poça
      d.t += dt;
      if (d.t < d.wait) continue;
      const y = WALL_H - 4.9 * (d.t - d.wait) ** 2;
      if (y > 0) d.m.position.y = y;
      else { d.t = 0; d.m.position.y = -1; this.dripped.push(d.m.position); }
    }
    this.moonMat.color.setScalar(0.22 + f * 1.6);
    for (const d of this.map.doors) {
      const goal = d.open ? 1 : 0;
      if (d.t === goal) continue;
      d.t += Math.sign(goal - d.t) * Math.min(Math.abs(goal - d.t), dt * (d.speed || 1.3));
      const k = 1 - (1 - d.t) ** 2; // sai rápido do batente e perde força; ao fechar, bate no fim
      d.mesh.rotation.y = d.closedAng + d.swing * k;
    }
    for (const L of this.lamps) {
      let v;
      if (this.past) v = 1;
      else if (L.dead) v = 0; // queimou ou caiu (ver scares.js)
      else if (L.over !== undefined) v = L.over;
      else if (power) v = calm ? 0.75 : 0.55 + 0.45 * Math.sin(time * 3.5 + L.seed * 0.2);
      else {
        const n = Math.sin(time * 2.3 + L.seed) + Math.sin(time * 7.1 + L.seed * 2) + Math.sin(time * 0.9 + L.seed * 5);
        v = L.bad ? (calm ? 0.45 + n * 0.08 : n > 0.4 ? 0.9 : n > -0.4 ? 0.25 : 0.04) : 0.5;
        v *= 1 - danger * 0.5;
        if (ghost) v *= Math.min(1, 0.06 + (Math.hypot(L.l.position.x - ghost.x, L.l.position.z - ghost.z) / 8) ** 2);
      }
      L.v += (v - L.v) * Math.min(1, dt * (calm ? 4 : 22));
      L.l.color.setHex(power ? 0xff2818 : 0xb8d0a8);
      L.l.intensity = L.v * (power ? 13 : 10);
      const b = L.v * 2.6; // acima de 1 para brilhar no bloom
      L.mat.color.setRGB(b, b * (power ? 0.15 : 1), b * (power ? 0.1 : 1));
    }
    for (const it of this.items) if (it.active && it.type !== 'note')
      for (const c of it.mesh.children) c.material.emissiveIntensity = 0.45 + 0.35 * Math.sin(time * 3 + it.x);
  }

  // Empurra um círculo para fora de paredes, móveis e portas fechadas.
  resolve(p, r, props = true) {
    const out = (x0, z0, x1, z1) => {
      const nx = Math.max(x0, Math.min(p.x, x1)), nz = Math.max(z0, Math.min(p.z, z1));
      const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) return;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = nx + (dx / d) * r; p.z = nz + (dz / d) * r; return; }
      const e = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], i = e.indexOf(Math.min(...e));
      if (i === 0) p.x = x0 - r; else if (i === 1) p.x = x1 + r; else if (i === 2) p.z = z0 - r; else p.z = z1 + r;
    };
    for (let pass = 0; pass < 2; pass++) {
      const cx = wc(p.x), cz = wc(p.z);
      for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) {
        if (this.map.at(x, z) === WALL) out(x * CELL, z * CELL, (x + 1) * CELL, (z + 1) * CELL);
        if (props) for (const c of this.byCell.get(idx(x, z)) || []) if (c.on) out(c.x0, c.z0, c.x1, c.z1);
      }
    }
  }

  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); o.shadow?.map?.dispose(); });
  }
}
