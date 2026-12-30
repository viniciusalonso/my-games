import * as THREE from 'three';
import { T, lang, setLang, translatePage } from './i18n.js';
import { HANDS } from './fonts.js';
import { World, NOTES } from './world.js';
import { Player } from './player.js';
import { Monster } from './monster.js';
import { Audio } from './audio.js';
import { Scares } from './scares.js';
import { Rat } from './rat.js';
import { childPage } from './textures.js';
import { RetroPost } from './retro.js';
import { Intro } from './intro.js';
import { W, H, WALL, DOOR, ROOMS, PANEL, cw, wc, idx } from './map.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const post = new RetroPost(renderer);
const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 70);
const audio = new Audio();
const keys = {};
translatePage();
$('lang').value = lang;
$('lang').addEventListener('change', (e) => setLang(e.target.value));

// ---------- opções ----------
const opts = { sens: 1, vol: 0.8, bri: 1.2, retro: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
try { Object.assign(opts, JSON.parse(localStorage.getItem('horror-place') || '{}')); } catch { /* sem armazenamento */ }
for (const k of Object.keys(opts)) {
  const el = $(k), prop = el.type === 'checkbox' ? 'checked' : 'value';
  el[prop] = opts[k];
  el.addEventListener('input', () => {
    opts[k] = prop === 'checked' ? el.checked : +el.value;
    applyOpts();
    try { localStorage.setItem('horror-place', JSON.stringify(opts)); } catch { /* idem */ }
  });
}
function applyOpts() { audio.setVolume(opts.vol); post.mat.uniforms.bright.value = opts.bri; post.setRetro(opts.retro); }
applyOpts();

// ---------- estado ----------
// mode: menu | intro | play | pause | note | dying | end
let mode = 'menu', G = null, time = 0, focus = null;
let intro = null, introSeen = false, resume = 'play'; // resume: para onde a pausa volta

function newGame() {
  intro?.end(); intro = null;
  G?.world.dispose();
  const world = new World();
  G = {
    world, player: new Player(world, camera, audio), monster: new Monster(world, audio),
    fuses: 0, placed: 0, hasKey: false, confession: false, diary: false, power: false, clock: 0,
    heartT: 0, eventT: 18, voiceT: 24 + Math.random() * 14, deadT: 0, fear: 0, showMap: false,
    visited: new Set(), // salas em que você já pisou nesta partida
  };
  G.rat = new Rat({ world, player: G.player, audio });
  G.scares = new Scares({ world, player: G.player, monster: G.monster, audio });
  focus = null;
}

function showMenu({ title, sub, play, restart = false }) {
  $('title').textContent = title; $('sub').textContent = sub;
  $('play').textContent = play; $('restart').hidden = !restart;
  $('lang').parentElement.hidden = restart; // trocar de idioma recarrega a página: nunca no meio de uma partida
  $('menu').hidden = false; $('hud').hidden = true;
}

let msgTimer;
function say(text, secs = 4) {
  $('msg').textContent = text; $('msg').classList.add('on');
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => $('msg').classList.remove('on'), secs * 1000);
}

function lock() {
  // o navegador recusa a trava logo depois do Esc; nesse caso o menu continua aberto
  const p = canvas.requestPointerLock();
  p?.catch?.(() => { if (mode !== 'play') $('sub').textContent = T('O navegador ainda não liberou o mouse. Tente de novo em um segundo.', "The browser hasn't released the mouse yet. Try again in a second."); });
}
$('play').onclick = () => { audio.start(); lock(); };
$('restart').onclick = () => { newGame(); mode = 'menu'; audio.start(); lock(); };

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) enter();
  else if (mode === 'play' || mode === 'note' || mode === 'intro') pause();
});
function enter() {
  const from = mode;
  if (from === 'end') newGame();
  $('menu').hidden = true; $('note').hidden = true;
  if (from === 'pause' && resume === 'intro') { mode = 'intro'; $('intro').hidden = false; return; }
  if (from === 'menu' && !introSeen) {
    introSeen = true; mode = 'intro';
    intro = new Intro({ G, camera, audio, calm: opts.calm });
    return;
  }
  play(from !== 'pause');
}
function play(fresh) {
  mode = 'play'; $('hud').hidden = false;
  if (fresh) say(T('O portão travou. Sem energia, ele não abre.', "The gate is locked. It won't open without power."), 5);
}
function skipIntro() { intro?.end(); intro = null; play(true); }
function pause() {
  resume = mode === 'intro' ? 'intro' : 'play';
  $('intro').hidden = true;
  mode = 'pause';
  for (const k in keys) keys[k] = false;
  audio.suspend();
  showMenu({ title: T('PAUSA', "PAUSED"), sub: T('Ela também está esperando.', "She is waiting too."), play: T('Continuar', "Resume"), restart: true });
}

// ---------- entrada ----------
addEventListener('keydown', (e) => {
  if (mode === 'intro') {
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Enter') skipIntro(); else if (e.code === 'Space') intro.next();
    return;
  }
  if (mode !== 'play' && mode !== 'note') return;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (mode === 'note') { if (e.code === 'KeyE') turnPage(); return; }
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyM') G.showMap = !G.showMap;
  if (e.code === 'KeyF' && !G.player.hidden) {
    audio.click();
    if (G.player.battery > 0) G.player.lightOn = !G.player.lightOn;
    else say(T('As pilhas acabaram.', "The batteries are dead."));
  }
});
canvas.addEventListener('mousedown', () => { if (mode === 'intro') intro.next(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('mousemove', (e) => {
  // alguns navegadores soltam saltos enormes ao travar o mouse
  if (mode === 'play' && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) G.player.look(e.movementX, e.movementY, opts.sens);
});

// ---------- interação ----------
const tmp = new THREE.Vector3(), fwd = new THREE.Vector3();
function findFocus() {
  const { world, player } = G;
  if (player.hidden) return null;
  camera.getWorldDirection(fwd);
  let best = null, bs = 0;
  for (const it of world.interactables) {
    if (!it.active) continue;
    tmp.copy(it.pos).sub(camera.position);
    const d = tmp.length();
    if (d > 2.7) continue;
    const dot = tmp.normalize().dot(fwd);
    // alvos grandes aceitam mira mais folgada
    const min = it.type === 'door' || it.type === 'locker' || it.type === 'exit' ? 0.72 : 0.86;
    if (dot < min) continue;
    const small = it.mesh ? 0.12 : 0;
    if (dot + small <= bs) continue;
    if (!world.map.los(player.pos.x, player.pos.z, it.pos.x, it.pos.z, { propsBlock: false, doorsBlock: it.type !== 'door' })) continue;
    best = it; bs = dot + small;
  }
  return best;
}

function take(it) { it.active = false; it.mesh.visible = false; audio.pickup(); }

// ---------- bilhetes e diário ----------
let reading = null; // { note, page }
function showNote() {
  const { note, page } = reading, el = $('note'), p = el.querySelector('p'), text = note.pages ? note.pages[page] : note.text;
  audio.paper();
  el.style.setProperty('--hand', `"${HANDS[note.hand]}"`); el.dataset.hand = note.hand;
  el.querySelector('h2').textContent = note.title;
  if (note.hand === 'crianca') { // letra torta, desenhada; o texto vai junto para leitores de tela
    const c = childPage(text); c.setAttribute('role', 'img'); c.setAttribute('aria-label', text); p.replaceChildren(c);
  } else p.replaceChildren(...text.split('_').map((s, i) => { // ímpares: entre _ e _
    if (i % 2 === 0) return s;
    const u = document.createElement('u'); u.textContent = s; return u;
  }));
  const n = note.pages?.length || 1;
  el.querySelector('small').textContent = page < n - 1 ? T(`[E] virar a página (${page + 1} de ${n})`, `[E] turn the page (${page + 1} of ${n})`) : T('[E] guardar', "[E] put away");
  el.hidden = false; el.scrollTop = 0;
}
function turnPage() {
  const { note, page } = reading;
  if (page < (note.pages?.length || 1) - 1) { reading.page++; showNote(); return; }
  $('note').hidden = true; mode = 'play'; audio.paper();
  if (note.pages) say(T('Então foi ela. O tempo todo.', "So it was her. All along."), 5);
}

function interact() {
  const { world, player, monster } = G;
  if (player.hidden) { player.leave(); audio.locker(false); return; }
  const it = focus;
  if (!it) return;
  switch (it.type) {
    case 'door': {
      const d = it.door;
      if (d.locked) {
        if (!G.hasKey) { audio.locked(); say(T('Trancada. Deve haver uma chave em alguma sala.', "Locked. There must be a key in one of the rooms.")); monster.hear(d.wx, d.wz, 6); return; }
        d.locked = false; say(T('A chave gira.', "The key turns."));
      }
      if (d.open) { // não fecha em cima de ninguém
        const near = (p) => Math.abs(p.x - d.wx) < (d.side[0] ? 0.45 : 1.2) && Math.abs(p.z - d.wz) < (d.side[1] ? 0.45 : 1.2);
        if (near(player.pos) || near(monster.pos)) return;
      }
      world.setDoor(d, !d.open);
      audio.door({ x: d.wx, z: d.wz }, d.open);
      monster.hear(d.wx, d.wz, player.crouching ? 3 : 7);
      break;
    }
    case 'locker': {
      if (G.scares.openLocker(it)) { say(T('A porta se soltou. Este não esconde mais ninguém.', "The door came off. This one won't hide anyone now.")); break; }
      const known = monster.state === 'chase' && monster.unseen < 1;
      player.hide(it.locker);
      player.hidden.known = known;
      if (known) { monster.last = { x: cw(it.locker.cell[0]), z: cw(it.locker.cell[1]) }; monster.unseen = 0; monster.repath = 0; }
      audio.locker(true);
      break;
    }
    case 'fuse':
      take(it); G.fuses++;
      say(G.fuses === 4 ? T('Quatro fusíveis. Agora, a zeladoria.', "Four fuses. Now, the janitor's room.") : T(`Fusível ${G.fuses} de 4.`, `Fuse ${G.fuses} of 4.`));
      wake();
      break;
    case 'key': take(it); G.hasKey = true; say(T('Uma chave com etiqueta: DIRETORIA.', "A key with a tag: PRINCIPAL.")); break;
    case 'battery':
      take(it); player.battery = Math.min(1, player.battery + 0.5); say(T('Pilhas novas.', "Fresh batteries."));
      break;
    case 'note':
      mode = 'note'; reading = { note: it.note, page: 0 };
      if (it.note.gives) G[it.note.gives] = true;
      showNote();
      break;
    case 'panel':
      if (G.power) return;
      if (G.placed === G.fuses) { audio.click(); say(T(`Faltam ${4 - G.placed} fusíveis.`, `Fuses missing: ${4 - G.placed}.`)); return; }
      world.sockets[G.placed].visible = true; G.placed++; audio.fuse();
      if (G.placed === 4) powerOn(); else say(T(`${G.placed} de 4 encaixados.`, `${G.placed} of 4 in place.`));
      break;
    case 'exit':
      if (G.power) win();
      else { audio.gate(); say(T('Trava elétrica. Sem energia, não abre.', "Electric lock. It won't open without power.")); }
      break;
  }
}

function wake() {
  if (G.monster.wake(G.player)) setTimeout(() => mode === 'play' && say(T('Ao longe, uma concha bate no fundo de uma panela.', "Far away, a ladle bangs on the bottom of a pot."), 5), 2500);
}
function powerOn() {
  G.power = true; wake();
  G.world.exitSign.material.color.setHex(0x60ff70);
  audio.bell();
  say(T('O SINAL TOCOU. CORRA PARA A ENTRADA.', "THE BELL RANG. RUN TO THE ENTRANCE."), 6);
}

function finish(title, sub, play) {
  mode = 'end';
  audio.tension(0, false);
  document.exitPointerLock();
  showMenu({ title, sub, play });
}
const clockText = () => `${Math.floor(G.clock / 60)}min ${String(Math.floor(G.clock % 60)).padStart(2, '0')}s`;
function win() {
  finish(T('VOCÊ SAIU', "YOU GOT OUT"), `${G.diary
    ? T('Você sai na chuva com o diário do Caio no bolso. Foi Dona Dalva quem envenenou a escola, e ela deixou a cidade inteira carregar a culpa. Amanhã a turma 105 vai poder parar de pedir desculpa. Lá dentro, a concha bate com raiva.', "You walk out into the rain with Caio's diary in your pocket. It was Dona Dalva who poisoned the school, and she left the whole town to carry the guilt. Tomorrow, class 105 can stop saying sorry. Inside, the ladle bangs in rage.")
    : G.confession
      ? T('Você sai na chuva com a confissão da turma 105 no bolso. Amanhã a cidade vai pedir perdão a Dona Dalva mais uma vez. Lá dentro, a concha para de bater, e alguém ri baixinho.', "You walk out into the rain with class 105's confession in your pocket. Tomorrow the town will ask Dona Dalva for forgiveness once more. Inside, the ladle stops banging, and someone laughs softly.")
      : T('O portão se abre e a chuva bate no seu rosto. A lenda é real, mas você saiu sem saber quem envenenou a sopa. Lá dentro, a concha continua batendo.', "The gate opens and the rain hits your face. The legend is real, but you left without knowing who poisoned the soup. Inside, the ladle keeps banging.")}\n\n${T('Tempo', 'Time')}: ${clockText()}`, T('Voltar para a escola', 'Go back to the school'));
}
function die() {
  mode = 'dying'; G.deadT = 0;
  G.player.hidden = null; G.showMap = false;
  $('hud').hidden = true;
  camera.rotation.x = 0; camera.rotation.z = 0;
  audio.scream();
}

// ---------- HUD ----------
const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
function objective() {
  if (G.power) return T('Fuja pela ENTRADA.', "Escape through the ENTRANCE.");
  if (G.fuses === 4) return T('Encaixe os fusíveis no quadro da ZELADORIA.', "Put the fuses in the box in the JANITOR's room.");
  const rest = T(`Ache os fusíveis: ${G.fuses}/4`, `Find the fuses: ${G.fuses}/4`);
  return G.hasKey && G.world.map.doors.some((d) => d.locked) ? `${rest}\n${T('A chave abre a DIRETORIA.', "The key opens the PRINCIPAL's office.")}` : rest;
}
function hud() {
  const p = G.player;
  setText($('prompt').firstElementChild, p.hidden ? T('[E] Sair do armário', "[E] Leave the locker") : focus ? `[E] ${focus.label()}` : '');
  $('cross').className = focus ? 'on' : '';
  $('slits').hidden = !p.hidden;
  setText($('objective'), objective());
  setText($('inv'), [G.hasKey && T('Chave da diretoria', "Key to the principal's office"), G.confession && T('Confissão da turma 105', "Class 105's confession"), G.diary && T('Diário do Caio', "Caio's diary")].filter(Boolean).join('\n'));
  const bar = (el, v) => { el.style.setProperty('--v', `${Math.round(v * 100)}%`); el.className = v < 0.25 ? 'low' : ''; };
  bar($('bat'), p.battery); bar($('sta'), p.stamina);
  $('map').hidden = !G.showMap;
  if (G.showMap) drawMap();
}

let mapBase;
function drawMap() {
  const c = $('map'), g = c.getContext('2d'), s = 8, { map } = G.world;
  if (!mapBase) {
    mapBase = document.createElement('canvas'); mapBase.width = c.width; mapBase.height = c.height;
    const b = mapBase.getContext('2d');
    b.fillStyle = '#b9b08c'; b.fillRect(0, 0, c.width, c.height);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const t = map.at(x, z);
      if (t === WALL) continue;
      b.fillStyle = t === DOOR ? '#7a3a22' : '#ddd5b4'; b.fillRect(x * s, z * s, s, s);
    }
    b.fillStyle = '#2b2018'; b.font = 'bold 8px "Courier New", monospace'; b.textAlign = 'center'; b.textBaseline = 'middle';
    for (const r of ROOMS) {
      const [a, n] = r.name.split(' '), x = ((r.x0 + r.x1 + 1) / 2) * s, z = ((r.z0 + r.z1 + 1) / 2) * s;
      const cut = lang === 'pt' && { lab: 6, prof: 6, zel: 4 }[r.id]; // sílaba em que o nome quebra
      if (n) { b.fillText(a, x, z - 4); b.fillText(n, x, z + 5); }
      else if (cut) { b.fillText(a.slice(0, cut) + '-', x, z - 4); b.fillText(a.slice(cut), x, z + 5); }
      else b.fillText(a, x, z);
    }
    b.textAlign = 'left'; // legenda na parede de cima
    b.fillStyle = '#2f7d32'; b.fillRect(16, 4, s, s); b.fillStyle = '#7a3a22'; b.fillRect(88, 4, s, s);
    b.fillStyle = '#2b2018'; b.fillText(T('VISITADA', "VISITED"), 28, 8); b.fillText(T('NÃO VISITADA', "NOT VISITED"), 100, 8);
    b.fillStyle = '#b03018'; b.fillRect(21 * s, 30 * s, 2 * s, 4); // saída
    b.fillRect(PANEL.x * s, 30 * s, s, 4);
  }
  g.drawImage(mapBase, 0, 0);
  // salas visitadas: chão esverdeado (multiplicado, para o nome continuar legível) e portas verdes
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#a9c79a';
  for (const r of ROOMS) if (G.visited.has(r.id)) g.fillRect(r.x0 * s, r.z0 * s, (r.x1 - r.x0 + 1) * s, (r.z1 - r.z0 + 1) * s);
  g.restore();
  g.fillStyle = '#2f7d32';
  for (const d of map.doors) if (G.visited.has(d.room)) g.fillRect(d.x * s, d.z * s, s, s);
  const p = G.player, x = (p.pos.x / 2) * s, z = (p.pos.z / 2) * s;
  g.save(); g.translate(x, z); g.rotate(-p.yaw);
  g.fillStyle = '#b03018'; g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 4); g.lineTo(-4, 4); g.fill(); g.restore();
}

// ---------- loop ----------
function step(dt) {
  const { world, player, monster } = G;
  const u = post.mat.uniforms;
  time += dt;
  let danger = 0, shot = null;

  if (mode === 'play') {
    G.clock += dt;
    if (G.clock > 50) wake();
    player.update(dt, keys, time);
    const here = world.map.room[idx(wc(player.pos.x), wc(player.pos.z))];
    if (here) G.visited.add(here);
    const caught = monster.update(dt, { player, power: G.power, fuses: G.fuses });
    G.scares.update(dt, { power: G.power, clock: G.clock });
    G.rat.update(dt, player.hidden || monster.state === 'chase' || G.scares.jobs.length > 0);
    if (G.scares.jolt) { G.scares.jolt = 0; G.fear = 1; G.heartT = 0.5; audio.heart(1); }
    if (!opts.calm) { camera.rotation.z += (Math.random() - 0.5) * 0.05 * G.scares.shake; camera.rotation.x += (Math.random() - 0.5) * 0.04 * G.scares.shake; }
    const awake = monster.state !== 'dormant', chase = monster.state === 'chase';
    danger = awake ? Math.max(0, 1 - monster.dist(player.pos) / 16) : 0;
    if (chase) danger = Math.max(danger, 0.55);
    focus = findFocus();
    audio.listener(camera.position, player.yaw);
    audio.tension(danger, chase);
    if (danger > 0.25 && (G.heartT -= dt) <= 0) { G.heartT = 1.15 - danger * 0.65; audio.heart(danger); }
    if ((G.eventT -= dt) <= 0) { G.eventT = 14 + Math.random() * 22; if (Math.random() < 0.4) { audio.thunder(); world.flash = 1; } else audio.creak(); }
    // vozes dos alunos, só ambiente: nunca na perseguição, no alarme ou em cima de outro susto
    if ((G.voiceT -= dt) <= 0 && !chase && !G.power && !G.scares.jobs.length) G.voiceT = audio.children() ? 35 + Math.random() * 40 : 3;
    G.fear += ((chase ? 0.75 : danger * 0.45) - G.fear) * Math.min(1, dt * 3);
    hud();
    if (caught) die();
  } else if (mode === 'dying') {
    G.deadT += dt;
    monster.jumpscare(camera, G.deadT);
    // lanterna caída: ilumina o rosto dela de baixo para cima
    camera.getWorldDirection(fwd);
    player.lamp.position.copy(camera.position).addScaledVector(fwd, -0.15).y -= 0.42;
    player.lamp.target.position.copy(camera.position).addScaledVector(fwd, 0.55);
    player.lamp.intensity = opts.calm ? 4 : 4 + Math.sin(G.deadT * 60) * 2.4;
    G.fear = 1;
    if (G.deadT > 2.4) {
      G.fear = 0;
      finish(T('ELA TE PEGOU', "SHE CAUGHT YOU"), `${G.diary ? T('Você leu o diário. Agora também sabia, e ela não deixa ninguém contar.', "You read the diary. Now you knew too, and she lets no one tell.") : T('No escuro, ela achou que você era um dos alunos da turma 105.', "In the dark, she took you for one of the students of class 105.")}\n\n${T('Fusíveis', 'Fuses')}: ${G.fuses}/4   ${T('Tempo', 'Time')}: ${clockText()}`, T('Tentar de novo', "Try again"));
    }
  } else if (mode === 'intro') {
    shot = intro.update(dt, time);
    if (!shot) skipIntro();
  } else if (mode === 'menu') {
    camera.position.set(cw(34) + Math.sin(time * 0.1) * 2, 1.6, cw(8.6));
    camera.rotation.set(0, Math.PI / 2 + Math.sin(time * 0.17) * 0.12, 0, 'YXZ');
    player.lamp.position.copy(camera.position);
    player.lamp.target.position.copy(camera.position).add(camera.getWorldDirection(fwd));
    player.lamp.intensity = 30;
  }
  if (mode !== 'pause' && mode !== 'note') world.update(dt, time, { power: G.power, calm: opts.calm, danger, ghost: mode === 'play' && monster.state !== 'dormant' ? monster.pos : null });
  if (mode === 'play') for (const p of world.dripped) if (Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 12) audio.drip({ x: p.x, y: 0, z: p.z });

  world.dust.update(time, player.lamp, u.res.value.y);
  u.time.value = opts.calm ? 0 : time;
  u.fear.value = opts.calm ? G.fear * 0.4 : G.fear;
  u.fade.value = mode === 'end' ? 0.85 : shot?.fade ?? 0;
  u.past.value = shot?.past ?? 0;
  post.render(shot?.scene || world.scene, camera);
}

function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  post.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
newGame(); resize();
for (const n of NOTES) if (n.hand === 'crianca') (n.pages || [n.text]).forEach(childPage); // prontas antes de alguém abrir

let prev = performance.now();
let manual = false; // os testes avançam o tempo por conta própria
renderer.setAnimationLoop((now) => {
  const ms = now - prev, dt = Math.min(0.05, ms / 1000); prev = now;
  if (!manual) { step(dt); post.tune(ms); }
});

if (import.meta.env.DEV) window.__game = {
  get G() { return G; }, get mode() { return mode; }, get focus() { return focus; },
  keys, camera, renderer, post, step, enter, interact, skipIntro, get intro() { return intro; }, setManual: (v) => { manual = v; },
};
