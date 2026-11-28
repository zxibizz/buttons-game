// The page: screens, input, the progress between levels (the map is the home screen: map.js); the rules are in core.js, the board's picture in view.js,
// the levels' table in levels.js. The shell (window, canvas, sound, saving, updates, languages, settings) comes from kit/.
//
// A move: a button is pushed onto its neighbour with a finger (or tapped, then the neighbour tapped); a special is
// tapped to set it off. The move happens at once in the rules; the picture plays it back, and the next move is taken
// when the board is still. The level in progress is saved after every move and goes on after the page is closed.
import './lang.js';   // first: it puts the words into the page
import { initNav, toHub, IN_HUB } from './hubnav.js';
import { VERSION } from './version.js';
import { t } from './kit/i18n.js';
import { initShell, makeCanvas, loop, view as win, Quality } from './kit/shell.js';
import { initAudio, muffleMusic } from './kit/audio.js';
import { load, save, remove, loadSettings } from './kit/store.js';
import { initUpdate, home as updateHome } from './kit/update.js';
import { addIcons } from './kit/icons.js';
import { $, on, sheet, doneButton, langSheet, settingsSheet, anySheetOpen, versionLabel } from './kit/ui.js';
import { perfStrip } from './kit/perf.js';
import { Game, K, SPECIAL } from './core.js';
import { levelAt, starsFor, COINS, PRICE, BOOSTS_FROM, MORE_MOVES } from './level.js';
import { createView } from './view.js';
import { createMap } from './map.js';
import { goalSprite, spriteOf, drawScissors, drawCoin, drawButton, drawSpool, drawYarn, drawRainbow, drawButterfly, icon } from './art.js';
import { hintMove } from './bot.js';
import { sfx } from './sounds.js';

addIcons({
  chart: 'M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z',
});
const SET_KEY = 'buttons.settings', SAVE_KEY = 'buttons.save', RUN_KEY = 'buttons.run';
const settings = loadSettings(SET_KEY, { vol: 0.6, music: 0.4, haptic: true, hint: true });
const progress = { level: 1, best: {}, coins: COINS.start, tries: {}, wins: {}, ...load(SAVE_KEY, 2, {}) };
for (const k of ['best', 'tries', 'wins']) if (!progress[k] || typeof progress[k] !== 'object') progress[k] = {};
const saveSettings = () => save(SET_KEY, settings);
const saveProgress = () => save(SAVE_KEY, progress, 2);
initAudio(settings, { tracks: ['sewing', 'garden'] });
const query = new URLSearchParams(location.search);
const HINT_AFTER = 5;   // seconds without a move before the hint shows

const starsTotal = () => Object.values(progress.best).reduce((a, b) => a + b, 0);

// ---------- the level in play ----------
// mode: home, start (the card before a level), play, finale (the moves left go off), pause, win, lose
let mode = 'home', game = null, level = null, run = null, time = 0, dirty = true;
let chain = 0, idleAt = 0, scissors = false, ended = false, endAt = 0, leftAtDone = 0, bot = null, botAt = 0;
const newSeed = () => (query.has('seed') ? Number(query.get('seed')) : Math.floor(Math.random() * 4294967296)) >>> 0;
if (query.has('bot')) import('./bot.js').then((m) => { bot = m.pick; });

// ---------- pictures for the page ----------
const ICON = {};
const coinURL = icon(drawCoin, 64);
for (const img of document.querySelectorAll('img.coin')) img.src = coinURL;
$('icScissors').src = icon(drawScissors, 96);
$('pScissors').textContent = String(PRICE.scissors);
$('pMore').textContent = String(PRICE.more);
// a goal's picture; the boss goal shows the boss of the level
function goalIcon(k, boss = level && level.boss ? level.boss.type : 'cat') {
  const key = k === 'boss' ? 'boss:' + boss : k;
  if (!ICON[key]) {
    const sp = view.sprites(), img = goalSprite(sp, k, boss);
    const cv = document.createElement('canvas'); cv.width = cv.height = 96;
    cv.getContext('2d').drawImage(img, 0, 0, 96, 96);
    ICON[key] = cv.toDataURL();
  }
  return ICON[key];
}

// ---------- screen ----------
let c = null;
const quality = new Quality();
const view = createView({
  swap: () => sfx.swap(), bounce: () => sfx.bounce(), land: () => sfx.land(), grow: () => sfx.grow(), shuffle: () => sfx.shuffle(),
  clear(s) {
    if (s.made.some((m) => !m.conv)) sfx.made();
    if (s.hits.some((h) => h.what === 'pop')) {
      chain++;
      const word = chain === 3 ? 'chain.3' : chain === 5 ? 'chain.5' : chain === 7 ? 'chain.7' : null;
      if (word && mode === 'play') view.float(t(word), view.L.bx + view.L.bw / 2, view.L.by + view.L.bh * 0.45, '#ffe9a6');
    }
  },
  hit(h) {
    if (h.what === 'pop') sfx.pop(Math.max(0, chain - 1));
    else if (h.what === 'fire') ({ [K.LINE_H]: sfx.line, [K.LINE_V]: sfx.line, [K.BOMB]: sfx.bomb, [K.FLY]: sfx.fly, [K.RAINBOW]: sfx.rainbow })[h.kind]?.();
    else if (h.what === 'box') sfx.box();
    else if (h.what === 'dent') sfx.dent();
    else if (h.what === 'stone') sfx.tin();
    else if (h.what === 'lock') sfx.knot();
    else if (h.what === 'patch') sfx.patch();
    else if (h.what === 'burr') sfx.burr();
    else if (h.what === 'out') sfx.thimble();
    else if (h.what === 'boss') sfx.bossHit();
    else if (h.what === 'bossout') sfx.bossOut();
  },
  attack: () => sfx.attack(),
  // the end of a won level: a move left over leaves the counter for the board, where it becomes a spool and coins
  fx(f) {
    if (f.type !== 'bonus' || !game) return;
    const r = $('moves').getBoundingClientRect(), [x, y] = view.cellXY(f.y * game.W + f.x);
    view.spark(r.left + r.width / 2, r.top + r.height / 2, x, y);
    view.float('+' + COINS.perMove, x, y - view.L.cell * 0.2, '#ffe08a', 0.44);
    $('movesN').textContent = String(Math.max(0, f.left));
    sfx.coin();
  },
  after(s, shown) { if (shown && shown.goals) hud(shown.goals, shown.left); },
});
const map = createMap({ sprites: () => view.sprites() });
const HUD_H = 76;
function resize() {
  c = makeCanvas(document.body, c, { quality: quality.value });
  view.layout(c, win, HUD_H * win.ui);
  map.layout(win);
  map.setLevel(progress.level);
  dirty = true;
}
initShell({ resize });

const perf = perfStrip();
loop((dt, now) => {
  const t0 = performance.now();
  time += dt;
  if (mode === 'play' || mode === 'finale' || mode === 'pause' || mode === 'win' || mode === 'lose') {
    view.update(dt);
    if (bot && mode === 'play' && !view.busy() && time >= botAt && !game.done && !game.lost) {
      const m = bot(game, 'greedy');
      if (m) move(m);
      botAt = time + 0.3;
    }
    if (mode === 'play' && !view.busy()) settled();
    if (mode === 'finale' && !view.busy() && time > endAt) showWin();
    if (mode === 'play' && !view.busy() && settings.hint && !scissors && time - idleAt > (level.n === 1 ? 1.2 : HINT_AFTER) && !view.hinting) {
      view.hinting = true;
      const m = hintMove(game);
      if (m) view.setHint(m);
    }
  }
  const onMap = mode === 'home' || mode === 'start';
  if (onMap) map.update(dt);
  const breathing = mode === 'play' && !!game && !!game.boss && game.boss.hp > 0;   // a boss breathes, in play only
  if (!(dirty || perf || (onMap ? mode === 'home' && map.live() : view.lively() || breathing))) return;
  dirty = false;
  if (mode === 'home' || mode === 'start' || !game) drawHome();
  else view.draw(c);
  const work = performance.now() - t0;
  if (perf) { perf.draw(c.ctx, c.W, c.H, c.dpr, 'v' + VERSION); perf.frame(now, work); }
  if (mode === 'play' && quality.watch(dt * 1000, work)) resize();
});

// ---------- the bar over the board ----------
let chips = [];
function buildHud() {
  const box = $('goals');
  box.textContent = '';
  chips = game.goals.map((g) => {
    const el = document.createElement('div');
    el.className = 'goal';
    el.innerHTML = `<img alt=""><b class="num"></b>`;
    el.querySelector('img').src = goalIcon(g.k);
    box.append(el);
    return { el, b: el.querySelector('b'), last: -1 };
  });
  hud(game.goals.map((g) => g.got), game.left);
}
function hud(got, left) {
  game.goals.forEach((g, k) => {
    const rest = Math.max(0, g.n - got[k]), ch = chips[k];
    if (!ch || ch.last === rest) return;
    if (ch.last >= 0) { ch.el.classList.remove('bump'); void ch.el.offsetWidth; ch.el.classList.add('bump'); }
    ch.last = rest;
    ch.el.classList.toggle('done', rest === 0);
    ch.b.textContent = rest === 0 ? '✓' : String(rest);
  });
  $('movesN').textContent = String(Math.max(0, left));
  $('moves').classList.toggle('low', left <= 3);
  // the stars a win would bring with these moves to spare (once the goals are met, the stars are settled)
  const stars = starsFor(level, leftAtDone || left), marks = $('mstars').children;
  for (let k = 0; k < 3; k++) {
    const on = k < stars;
    if (!on && marks[k].classList.contains('on')) { marks[k].classList.remove('out'); void marks[k].getBoundingClientRect(); marks[k].classList.add('out'); }
    marks[k].classList.toggle('on', on);
  }
  $('coinsHud').textContent = String(progress.coins);
  $('btnScissors').disabled = progress.coins < PRICE.scissors && !scissors;
}

// ---------- moves ----------
function move(m) {
  view.clearHint(); view.hinting = false; idleAt = time;
  view.select(-1);
  const r = game.play(m);
  if (!r.ok) { if (m.length === 2) view.bounce(m[0], m[1]); return; }
  chain = 0;
  view.play(r.steps);
  if (game.done && !leftAtDone) leftAtDone = game.left;
  saveRun();
  dirty = true;
}
function snip(i) {
  if (progress.coins < PRICE.scissors) return;
  const r = game.hammer(i);
  if (!r.ok) return;
  progress.coins -= PRICE.scissors; saveProgress();
  scissors = false; $('btnScissors').classList.remove('on');
  chain = 0;
  view.play(r.steps);
  if (game.done && !leftAtDone) leftAtDone = game.left;
  saveRun();
  hud(game.goals.map((g) => g.got), game.left);
}
// the board is still: the level won, lost, or the next move
function settled() {
  if (ended) return;
  if (game.done) {
    ended = true;
    if (!leftAtDone) leftAtDone = game.left;
    mode = 'finale';
    const r = game.finale();
    run.bonus = r.bonus;
    view.play(r.steps, Math.min(4, 1.5 + 0.2 * r.bonus));   // the more moves left over, the quicker each goes
    if (r.bonus) view.float(t('finale'), view.L.bx + view.L.bw / 2, view.L.by + view.L.bh * 0.4, '#ffe9a6');
    endAt = time + 0.6;
    sfx.win();
  } else if (game.lost) {
    ended = true;
    setTimeout(showLose, 450);
  }
}
const saveRun = () => { if (game && run) save(RUN_KEY, { n: level.n, g: game.toJSON(), more: run.more, leftAtDone }); };

// ---------- input on the board ----------
let press = null;
document.addEventListener('pointerdown', (e) => {
  if (mode === 'finale' && c && e.target === c.cv) { view.hurry(8); return; }   // a touch runs the end of a won level through
  if (mode !== 'play' || !c || e.target !== c.cv || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const i = view.cellAt(e.clientX, e.clientY);
  if (i < 0) { view.select(-1); dirty = true; return; }
  press = { id: e.pointerId, i, x: e.clientX, y: e.clientY, done: false };
  idleAt = time;
});
document.addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id || press.done || view.busy() || scissors) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y, d = view.L.cell * 0.32;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < d) return;
  press.done = true;
  const W = game.W, x = press.i % W, y = (press.i / W) | 0;
  const [tx, ty] = Math.abs(dx) > Math.abs(dy) ? [x + Math.sign(dx), y] : [x, y + Math.sign(dy)];
  if (!game.inside(tx, ty)) return;
  const j = ty * W + tx;
  if (game.canSwap(press.i) && game.canSwap(j)) move([press.i, j]);
  else view.bounce(press.i, j);
});
document.addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const p = press;
  press = null;
  if (p.done || mode !== 'play' || view.busy()) return;
  const i = p.i;
  if (scissors) { snip(i); return; }
  const sel = view.selected;
  if (sel >= 0 && sel !== i && game.adjacent(sel, i)) { move([sel, i]); return; }
  if (SPECIAL(game.kind[i]) && game.canSwap(i) && (sel < 0 || sel === i)) { move([i]); return; }
  if (game.canSwap(i) && sel !== i) { view.select(i); sfx.pick(); } else view.select(-1);
  dirty = true;
});
document.addEventListener('pointercancel', () => { press = null; });
document.addEventListener('keydown', (e) => {
  if (e.repeat || anySheetOpen()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); }
});
on('btnScissors', () => {
  if (mode !== 'play') return;
  scissors = !scissors && progress.coins >= PRICE.scissors;
  $('btnScissors').classList.toggle('on', scissors);
  view.select(-1); view.clearHint();
  sfx.tap();
});

// ---------- screens ----------
const screens = ['home', 'start', 'pause', 'win', 'lose'];
function show(id) {
  for (const s of screens) $(s).hidden = s !== id;
  const board = !!game && (id === null || id === 'pause' || id === 'win' || id === 'lose');
  $('hud').hidden = !board || id === 'win';
  $('tools').hidden = id !== null;
  dirty = true;
}
function showHome() {
  mode = 'home'; game = null; level = null;
  show('home');
  $('homeStars').textContent = String(starsTotal());
  $('homeCoins').textContent = String(progress.coins);
  $('homeLevel').textContent = t('level', progress.level);
  map.setLevel(progress.level);
  muffleMusic(false);
  updateHome();
}

// the card before a level: its goals, its moves, a word about what is new, the boosters
const boosts = { bomb: false, rainbow: false };
function showStart(n) {
  level = levelAt(n);
  mode = 'start';
  $('startTitle').textContent = t('level', n);
  $('startHard').hidden = !level.hard && !level.boss;
  $('startHard').textContent = level.boss ? t('boss') : t('hard');
  const g = $('startGoals'); g.textContent = '';
  for (const [k, cnt] of level.goals) {
    const el = document.createElement('div'); el.className = 'goal';
    const shown = cnt ?? countOf(level, k);
    el.innerHTML = `<img alt=""><b class="num">${shown}</b>`;
    el.querySelector('img').src = goalIcon(k);
    g.append(el);
  }
  $('startMoves').textContent = t('movesN', level.moves);
  $('startStars').textContent = t('stars.rule', level.stars[0], level.stars[1]);
  const tip = $('startTip');
  tip.textContent = '';
  if (level.tip) {
    const img = document.createElement('img'); img.src = tipIcon(level.tip);
    const span = document.createElement('span'); span.textContent = t('tip.' + level.tip);
    tip.append(img, span);
  }
  const b = $('boosts'); b.textContent = '';
  boosts.bomb = boosts.rainbow = false;
  if (n >= BOOSTS_FROM) for (const k of ['bomb', 'rainbow']) {
    const el = document.createElement('button'); el.className = 'boost';
    el.setAttribute('aria-label', t('boost.' + k));
    el.innerHTML = `<img alt=""><span class="price"><img alt=""><span>${PRICE[k]}</span></span>`;
    el.querySelector('img').src = icon(k === 'bomb' ? (ctx, S) => drawYarn(ctx, S, 3) : drawRainbow, 96);
    el.querySelector('.price img').src = coinURL;
    const sync = () => { el.classList.toggle('on', boosts[k]); el.disabled = !boosts[k] && progress.coins < PRICE[k] + spentOnBoosts(); };
    el.addEventListener('click', () => { boosts[k] = !boosts[k]; sfx.tap(); for (const x of b.children) x.sync(); });
    el.sync = sync;
    b.append(el);
  }
  for (const x of b.children) x.sync();
  show('start');
  drawHome();
}
const spentOnBoosts = () => (boosts.bomb ? PRICE.bomb : 0) + (boosts.rainbow ? PRICE.rainbow : 0);
function countOf(lv, k) { const g = new Game(lv, 1, { record: false }); return g.goals.find((x) => x.k === k)?.n ?? 0; }
function tipIcon(tip) {
  const draw = {
    swap: (ctx, S) => drawButton(ctx, S, 0), line: (ctx, S) => drawSpool(ctx, S, 3, false), fly: (ctx, S) => drawButterfly(ctx, S, 4),
    bomb: (ctx, S) => drawYarn(ctx, S, 2), rainbow: drawRainbow, combo: (ctx, S) => drawYarn(ctx, S, 0),
  }[tip];
  if (draw) return icon(draw, 96);
  if (tip.startsWith('boss.')) return goalIcon('boss', tip.slice(5));
  const k = { patch: 'patch', patch2: 'patch', box: 'box', box2: 'box', box3: 'box', lock: 'lock', stone: 'stone', stone2: 'stone', burr: 'burr', thimble: 'thimble' }[tip];
  return goalIcon(k);
}

function begin(g, r) {
  game = g; run = r; ended = false; leftAtDone = r.leftAtDone || 0; scissors = false; chain = 0;
  $('btnScissors').classList.remove('on');
  mode = 'play'; idleAt = time; botAt = time + 0.8;
  view.setGame(game); view.hinting = false;
  view.layout(c, win, HUD_H * win.ui);
  buildHud();
  $('pauseTitle').textContent = t('level', level.n);
  show(null);
  muffleMusic(false);
}
function startLevel() {
  const cost = spentOnBoosts();
  if (cost > progress.coins) return;
  progress.coins -= cost;
  progress.tries[level.n] = (progress.tries[level.n] || 0) + 1;
  saveProgress();
  const g = new Game(level, newSeed());
  if (boosts.bomb) g.place(K.BOMB);
  if (boosts.rainbow) g.place(K.RAINBOW);
  begin(g, { more: false });
  saveRun();
}
// the level left on the table goes on; false when there is none that can (a level saved before it became a boss
// level is not one: its board is of the old table)
function resumeRun(kept) {
  if (!kept || query.has('seed')) return false;
  const lv = levelAt(kept.n), g = !!lv.boss === !!kept.g.boss ? Game.from(kept.g, lv) : null;
  if (!g) { remove(RUN_KEY); return false; }
  level = lv;
  begin(g, { more: kept.more, leftAtDone: kept.leftAtDone || 0 });
  hud(g.goals.map((x) => x.got), g.left);
  return true;
}
// the play button: the level left on the table, if there is one, else the card of the next level
function play() {
  if (!resumeRun(load(RUN_KEY, 1, null))) showStart(progress.level);
}
function showWin() {
  mode = 'win';
  remove(RUN_KEY);
  const n = level.n, stars = starsFor(level, leftAtDone), first = !progress.wins[n];
  const coins = COINS.base + COINS.perMove * (run.bonus || 0) + (first ? COINS.first : 0) + (first && level.boss ? COINS.boss : 0);
  progress.coins += coins;
  progress.best[n] = Math.max(progress.best[n] || 0, stars);
  progress.wins[n] = (progress.wins[n] || 0) + 1;
  if (n >= progress.level) progress.level = n + 1;
  saveProgress();
  $('winCoins').textContent = '+' + coins;
  $('winLeft').textContent = t('stars.left', leftAtDone);
  const svgs = $('winStars').children;
  for (let k = 0; k < 3; k++) {
    svgs[k].classList.remove('on');
    if (k < stars) setTimeout(() => { svgs[k].classList.add('on'); sfx.star(k); }, 250 + k * 280);
  }
  setTimeout(() => sfx.coin(), 250 + stars * 280);
  show('win');
}
function showLose() {
  if (mode !== 'play') return;
  mode = 'lose';
  muffleMusic(true);
  sfx.lose();
  $('loseTitle').textContent = game.stuck ? t('stuck') : t('lose');
  const g = $('loseGoals'); g.textContent = '';
  for (const x of game.goals) {
    if (x.got >= x.n) continue;
    const el = document.createElement('div'); el.className = 'goal';
    el.innerHTML = `<img alt=""><b class="num">${x.n - x.got}</b>`;
    el.querySelector('img').src = goalIcon(x.k);
    g.append(el);
  }
  $('btnMore').hidden = run.more || game.stuck;
  $('btnMore').disabled = progress.coins < PRICE.more;
  show('lose');
}
function moreMoves() {
  if (run.more || progress.coins < PRICE.more || mode !== 'lose') return;
  progress.coins -= PRICE.more; saveProgress();
  run.more = true;
  const steps = game.addMoves(MORE_MOVES);
  if (steps && steps.length) view.play(steps);
  ended = false; mode = 'play'; idleAt = time;
  saveRun();
  hud(game.goals.map((x) => x.got), game.left);
  show(null);
  muffleMusic(false);
  sfx.buy();
}
function pause() { if (mode !== 'play') return; mode = 'pause'; press = null; show('pause'); }
function resume() {
  mode = 'play'; idleAt = time; show(null);
  if (game.lost) showLose();   // lost just before the pause: its card was waiting
}
on('btnPlay', play);
on('btnGo', startLevel);
on('btnStartHome', showHome);
on('btnPause', pause);
on('btnResume', resume);
on('btnHome', () => { saveRun(); showHome(); });   // the level stays on the table
on('btnAgain', () => { remove(RUN_KEY); showStart(level.n); });
// on from a win: the map, where the pin walks to the next level
on('btnNext', () => { const won = level.n; showHome(); if (won + 1 === progress.level) { map.focus(won); map.walkTo(won, won + 1); map.focus(progress.level, false); sfx.step(); } });
on('btnWinHome', showHome);
on('btnRetry', () => { remove(RUN_KEY); showStart(level.n); });
on('btnLoseHome', () => { remove(RUN_KEY); showHome(); });
on('btnMore', moreMoves);

// ---------- the map (the home screen): dragged with a finger, a tap on an open level plays it ----------
function drawHome() {
  if (!c) return;
  const { ctx, dpr } = c;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  map.draw(ctx, { best: progress.best });
}
function openLevel(n) {
  const kept = load(RUN_KEY, 1, null);
  if (kept && kept.n === n && resumeRun(kept)) return;   // it is on the table: go on with it
  showStart(n);   // (a level on the table stays there until another is started)
}
const onMapNow = (e) => mode === 'home' && !anySheetOpen() && !(e.target.closest && e.target.closest('button, a, .pill, input'));
let mapPointer = null;
document.addEventListener('pointerdown', (e) => {
  if (!onMapNow(e) || mapPointer !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
  mapPointer = e.pointerId;
  map.down(e.clientX, e.clientY);
});
document.addEventListener('pointermove', (e) => { if (e.pointerId === mapPointer) map.move(e.clientX, e.clientY); });
document.addEventListener('pointerup', (e) => {
  if (e.pointerId !== mapPointer) return;
  mapPointer = null;
  tapped = map.up(e.clientX, e.clientY);
});
// The card opens on the click that follows the tap, not when the finger lifts: the click of a touch would land on
// what the card has just put under the finger (its play button) and start the level at once.
let tapped = 0;
document.addEventListener('click', () => {
  const n = tapped;
  tapped = 0;
  if (n && mode === 'home' && !anySheetOpen()) { sfx.tap(); openLevel(n); }
});
document.addEventListener('pointercancel', (e) => { if (e.pointerId === mapPointer) { mapPointer = null; tapped = 0; map.up(-999, -999); } });
document.addEventListener('wheel', (e) => { if (onMapNow(e)) map.wheel(e.deltaY); }, { passive: true });

// ---------- settings: the hint switch and the tries per level ----------
function statsSheet() {
  const s = sheet('statsSheet', { label: t('stats'), onClose: () => s.el.remove() });
  const h = document.createElement('h2'); h.textContent = t('stats');
  const list = document.createElement('div'); list.className = 'stats';
  const ns = Object.keys(progress.tries).map(Number).sort((a, b) => a - b);
  for (const n of ns) {
    const row = document.createElement('div');
    row.innerHTML = `<span></span><span class="num"></span>`;
    row.children[0].textContent = t('level', n);
    row.children[1].textContent = t('stats.row', progress.tries[n] || 0, progress.wins[n] || 0);
    list.append(row);
  }
  if (!ns.length) list.textContent = '—';
  s.card.append(h, list, doneButton(() => s.close()));
  s.show();
}
const hintRow = () => {
  const row = document.createElement('div'); row.className = 'sl';
  row.innerHTML = `<svg aria-hidden="true"><use href="#i-bulb"/></svg><span class="gap"></span><button class="sw" role="switch"></button>`;
  const sw = row.querySelector('.sw');
  sw.setAttribute('aria-label', t('hint'));
  sw.sync = () => sw.setAttribute('aria-checked', String(!!settings.hint));
  sw.addEventListener('click', () => { settings.hint = !settings.hint; saveSettings(); sw.sync(); if (!settings.hint) view.clearHint(); });
  sw.sync();
  return row;
};
const statsRow = () => {
  const b = document.createElement('button'); b.className = 'ob'; b.style.alignSelf = 'center';
  b.setAttribute('aria-label', t('stats'));
  b.innerHTML = `<svg aria-hidden="true"><use href="#i-chart"/></svg>`;
  b.addEventListener('click', statsSheet);
  return b;
};
const langs = langSheet({ beforeReload: () => { saveProgress(); if (game && mode !== 'home') saveRun(); } });
const sets = settingsSheet(settings, { save: saveSettings, music: true, preview: sfx.tap, rows: [hintRow, statsRow] });
on('btnLang', () => langs.open());
$('btnHub').hidden = !IN_HUB;   // a button back to the hub when opened inside it
$('btnHub').addEventListener('click', (e) => { e.preventDefault(); toHub(); });
// the phone's back: in a level the pause (nothing in the pause itself), on the cards the home screen,
// on the home screen the hub (hubnav.js)
initNav({
  inside: () => mode !== 'home',
  back: () => {
    if (anySheetOpen()) return;
    if (mode === 'play') pause();
    else if (mode === 'lose') { remove(RUN_KEY); showHome(); }
    else if (mode === 'start' || mode === 'win') showHome();
  },
});
on('btnSet', () => sets.open());
on('btnPauseSet', () => sets.open());
initUpdate({ button: $('btnUpdate'), idle: () => mode === 'home' && !anySheetOpen() });
versionLabel($('home'), VERSION);
document.title = t('app.name');
showHome();
window.__buttons = { get mode() { return mode; }, get game() { return game; }, get level() { return level; }, progress, view, map, move, play, showStart, startLevel, home: showHome };   // for the browser checks
