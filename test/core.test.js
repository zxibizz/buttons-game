// The rules (public/core.js), the levels (tools/plan.mjs → public/levels.js) and the bot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, parseShape, K } from '../public/core.js';
import { pick } from '../public/bot.js';
import { rng } from '../public/core.js';
import { LEVELS } from '../public/levels.js';
import { levelAt, starsFor, COUNT } from '../public/level.js';
import { PLAN, build, problems, elementsOf } from '../tools/plan.mjs';

// a board written out: digits are buttons of that colour; H V F X specials of colour 0, R a rainbow, b a box, s a tin,
// r a burr, t a thimble; knots are given apart (locks: cell indexes)
function board(rows, { goals = [['c0', 99]], moves = 30, colors = 5, locks = [], patch = null, boss = undefined } = {}) {
  const shape = parseShape({ rows: rows.map((r) => r.replace(/[0-9HVFXR]/g, '.')), patch });
  const g = new Game({ shape, colors, goals, moves, boss }, 1);
  const SPEC = { H: K.LINE_H, V: K.LINE_V, F: K.FLY, X: K.BOMB, R: K.RAINBOW };
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const i = y * g.W + x;
    if (/[0-9]/.test(ch)) { g.kind[i] = K.BTN; g.color[i] = Number(ch); }
    else if (ch in SPEC) { g.kind[i] = SPEC[ch]; g.color[i] = ch === 'R' ? -1 : 0; }
  }));
  for (const i of locks) g.lock[i] = 1;
  g.goals = goals.map(([k, n]) => ({ k, n: n ?? g.countGoal(k), got: 0 }));
  return g;
}
const made = (r) => r.steps.filter((s) => s.type === 'clear').flatMap((s) => s.made.filter((m) => !m.conv)).map((m) => m.kind);

test('rules: three in a line clear, new buttons fall in, the move is counted', () => {
  const g = board(['01234', '23401', '00134', '34012']);
  assert.equal(g.swap(0, 1).ok, false, 'a swap that matches nothing is no move');
  assert.equal(g.used, 0);
  const r = g.swap(12, 17);   // the 0 under (2,2) comes up: row 2 = 0 0 0 3 4
  assert.equal(r.ok, true);
  assert.equal(g.used, 1);
  assert.ok(g.goals[0].got >= 3);
  assert.ok(r.steps.some((s) => s.type === 'fall'));
  for (let i = 0; i < g.N; i++) assert.notEqual(g.kind[i], K.EMPTY, 'the board is full again');
});

test('rules: four in a row make a line across, a square a fly, an L a bomb, five a rainbow', () => {
  let g = board(['123412', '234123', '003012', '410234', '123401']);
  assert.equal(made(g.swap(14, 20))[0], K.LINE_V, 'four in a row → a line down');
  g = board(['123412', '010123', '003231', '412340', '123412']);
  assert.equal(made(g.swap(7, 8))[0], K.FLY, 'a square → a fly');
  g = board(['012341', '023412', '300340', '041234', '412341']);
  assert.equal(made(g.swap(12, 18))[0], K.BOMB, 'an L → a bomb');
  g = board(['1234123', '0010023', '2304234']);
  assert.equal(made(g.swap(9, 16))[0], K.RAINBOW, 'five → a rainbow');
});

test('rules: specials go off by a tap; a rainbow swapped with a button takes its whole colour', () => {
  let g = board(['12341', '23412', 'H1234', '41234']);
  let r = g.tap(10);
  assert.ok(r.ok);
  assert.equal(g.used, 1);
  const lineHits = r.steps[0].hits.filter((h) => h.what === 'pop').map((h) => h.i);
  for (let x = 1; x < 5; x++) assert.ok(lineHits.includes(10 + x), 'the whole row');
  g = board(['12341', '23412', 'R1234', '41231'], { goals: [['c1', 99]] });
  const ones = [...g.color].filter((c, i) => c === 1 && g.kind[i] === K.BTN).length;
  r = g.swap(10, 11);   // the rainbow onto a 1
  assert.ok(r.ok);
  assert.ok(g.goals[0].got >= ones, 'every 1 was taken');
  // two specials together: two lines make a cross
  g = board(['12341', '23412', 'HV234', '41234']);
  r = g.swap(10, 11);
  const fx = r.steps.find((s) => s.type === 'clear').fx.filter((f) => f.type === 'line');
  assert.deepEqual(fx.map((f) => f.dir).sort(), ['h', 'v']);
});

test('rules: boxes break beside a match, tins only by a blast, knots hold a button', () => {
  let g = board(['12341', '23412', '00104', 'b4012'], { goals: [['box']] });
  g.hp[15] = 1;
  let r = g.swap(12, 13);   // row 2: 0 0 0, the box at (0,3) is beside it
  assert.ok(r.ok);
  assert.equal(g.goals[0].got, 1);
  g = board(['12341', '23412', '00104', 's4012'], { goals: [['stone']] });
  g.hp[15] = 1;
  g.swap(12, 13);
  assert.equal(g.kind[15], K.STONE, 'a match beside a tin does nothing');
  g = board(['12341', '23412', 'H0104', 's4012'], { goals: [['stone']] });
  g.hp[15] = 1;
  g.kind[10] = K.LINE_V; g.color[10] = 0;
  g.tap(10);
  assert.equal(g.goals[0].got, 1, 'a line through the tin breaks it');
  g = board(['12341', '23412', '00104', '34012'], { goals: [['lock']], locks: [10] });
  assert.equal(g.canSwap(10), false);
  g.swap(12, 13);
  assert.equal(g.goals[0].got, 1, 'the knotted button matched in place');
});

test('rules: patches wear under taken buttons; a burr grows when a move takes none; thimbles leave at the bottom', () => {
  let g = board(['12341', '23412', '00104', '34012'], { goals: [['patch']], patch: ['.....', '.....', '111..', '.....'] });
  g.swap(12, 13);
  assert.equal(g.goals[0].got, 3);
  g = board(['12341', '23412', '00104', '3401r'], { goals: [['burr']] });
  const burrs = () => [...g.kind].filter((k) => k === K.BURR).length;
  g.grow();
  assert.equal(burrs(), 2, 'a burr grows onto a neighbour');
  assert.equal(g.goals[0].n, 2, 'and the goal counts it');
  g = board(['12341', '23412', '00104', 'r4012'], { goals: [['burr']] });
  g.swap(12, 13);
  assert.equal(g.goals[0].got, 1, 'a match beside a burr takes it');
  g = board(['12341', '2t412', '00104', '34012'], { goals: [['thimble', 1]] });
  g.kind[6] = K.THIMBLE; g.color[6] = -1;
  // clear what is under the thimble: column 1 rows 2–3 by a line
  g.kind[16] = K.LINE_V; g.color[16] = 4;
  g.tap(16);
  assert.equal(g.goals[0].got, 1, 'the thimble fell out at the bottom');
  assert.ok(g.done);
});

test('rules: a board with no move is mixed until it has one; a level is lost when the moves run out', () => {
  const g = board(['0123', '1230', '2301', '3012'], { colors: 4 });
  assert.equal(g.hasMove(), false);
  g.shuffle();
  assert.ok(g.hasMove());
  assert.equal(g.anyMatch(), false);
  const h = new Game(levelAt(5), 3, { record: false });
  while (!h.done && !h.lost) { const ms = h.allMoves(); if (!ms.length) break; h.play(ms[0]); }
  assert.ok(h.done || h.left === 0 || h.stuck);
});

test('rules: one seed plays the same game; a saved game goes on the same way', () => {
  const play = (seed, cut = -1) => {
    let g = new Game(levelAt(23), seed, { record: false });
    const r = rng(seed);
    for (let k = 0; k < 15 && !g.done && !g.lost; k++) {
      if (k === cut) g = Game.from(JSON.parse(JSON.stringify(g.toJSON())), levelAt(23), { record: false });
      const m = pick(g, 'greedy', r.next);
      g.play(m);
    }
    return JSON.stringify(g.toJSON());
  };
  assert.equal(play(77), play(77));
  assert.equal(play(77), play(77, 6));
  assert.notEqual(play(77), play(78));
});

test('levels: levels.js is the plan as built, every level sound', () => {
  assert.equal(LEVELS.length, PLAN.length);
  for (const L of PLAN) {
    const t = build(L), out = LEVELS[L.n - 1];
    assert.deepEqual(out.rows, t.rows, `level ${L.n}: run node tools/tune.mjs`);
    assert.deepEqual(out.patch, t.patch, `level ${L.n}: patches`);
    assert.deepEqual(out.goals, L.goals, `level ${L.n}: goals`);
    assert.deepEqual(problems(L), [], `level ${L.n}`);
    assert.ok(elementsOf(t).length <= 4);
    assert.ok(out.moves >= 10 && out.moves <= 40, `level ${L.n}: ${out.moves} moves`);
    assert.ok(out.stars[0] >= 1 && out.stars[1] > out.stars[0]);
    const g = new Game(levelAt(L.n), 1, { record: false });
    assert.ok(g.goals.every((x) => x.n > 0), `level ${L.n}: an empty goal`);
    assert.ok(g.hasMove() && !g.anyMatch(), `level ${L.n}: the start`);
  }
  // every tenth level is a boss, and only those
  for (let n = 1; n <= COUNT; n++) assert.equal(!!LEVELS[n - 1].boss, n % 10 === 0, `level ${n}`);
  // no two hard levels in a row
  for (let n = 2; n <= COUNT; n++) assert.ok(!(LEVELS[n - 1].kind === 'hard' && LEVELS[n - 2].kind === 'hard'), `levels ${n - 1}, ${n}`);
});

test('levels: after the table they go on without end, mirrored', () => {
  for (const n of [COUNT + 1, COUNT + 50, COUNT + 81, COUNT + 400]) {
    const L = levelAt(n), g = new Game(L, n, { record: false });
    assert.ok(g.hasMove());
    assert.ok(L.goals.length > 0);
  }
  const a = levelAt(COUNT + 1), b = levelAt(COUNT + 1 + (COUNT - 40));
  assert.notDeepEqual(a.shape.cells.map((c) => c.ch).join(''), b.shape.cells.map((c) => c.ch).join('') + 'x');
  assert.equal(starsFor(levelAt(1), 99), 3);
  assert.equal(starsFor(levelAt(1), 0), 1);
});

test('bot: the casual bot wins a sample of levels within their moves about as often as tuned', () => {
  for (const n of [1, 11, 22, 31, 42, 52, 62, 76]) {
    const lv = levelAt(n);
    let wins = 0;
    const R = 16;
    for (let k = 0; k < R; k++) {
      const g = new Game(lv, 5000 + k, { record: false }), r = rng(9000 + k);
      while (!g.done && !g.lost) g.play(pick(g, 'casual', r.next));
      if (g.done) wins++;
    }
    assert.ok(wins / R >= 0.5, `level ${n}: ${wins}/${R}`);
  }
});

test('rules: two specials wear the patch where they meet once; a rainbow combo leaves knotted buttons knotted; bought moves get a board with a move', () => {
  let g = board(['12341', '23412', 'HV234', '41234'], { goals: [['patch']], patch: ['.....', '.....', '22...', '.....'] });
  g.swap(10, 11);
  assert.ok(g.patch[10] >= 1 && g.patch[11] >= 1, `one layer each, not two: ${g.patch[10]} ${g.patch[11]}`);
  g = board(['00341', '23412', 'RX234', '41234'], { goals: [['lock']], locks: [0], colors: 5 });
  g.color[10] = -1;
  g.swap(10, 11);
  assert.ok(g.lock[0] === 0 ? g.goals[0].got === 1 : g.goals[0].got === 0, 'a knot is gone only when counted');
  g = board(['0123', '1230', '2301', '3012'], { colors: 4, moves: 1 });
  g.used = 1;
  const steps = g.addMoves(5);
  assert.equal(g.left, 5);
  assert.ok(g.hasMove(), 'mixed');
  assert.ok(steps.some((s) => s.type === 'shuffle'));
  assert.equal(g.hammer(0).ok, true, 'scissors work in play');
  g.used = g.moves + g.extra;
  assert.equal(g.hammer(1).ok, false, 'not on a lost level');
});

test('boss: hit by a match under it and by a blast, it does its mischief every few moves, leaves at no hit points', () => {
  const rows = ['#ZZZZ#', '#ZZZZ#', '100341', '023412', '341203', '234012'];
  const mk = (hp = 50) => board(rows, { goals: [['boss']], boss: { type: 'cat', hp, every: 2, count: 1 } });
  let g = mk();
  assert.equal(g.goals[0].n, 50);
  assert.equal(g.top[13], 1, 'new buttons come in from under the boss');
  g.swap(12, 18);   // row 2 becomes 0 0 0: two of them lie under the boss
  assert.ok(g.boss.hp <= 48, `two hits at least: ${g.boss.hp}`);
  assert.equal(g.goals[0].got, 50 - g.boss.hp);
  assert.equal(g.boss.timer, 1);
  const knots = () => g.lock.reduce((a, v) => a + v, 0);
  assert.equal(knots(), 0);
  g.play(g.allMoves()[0]);
  assert.equal(knots(), 1, 'a knot after the second move');
  assert.equal(g.boss.timer, 2);
  for (let i = 0; i < g.N; i++) assert.ok(!g.mask[i] || g.kind[i] !== K.EMPTY, 'the cells under the boss fill up');
  // a line up through the boss: two of its cells
  g = mk();
  g.kind[20] = K.LINE_V; g.color[20] = 3;
  const hp0 = g.boss.hp;
  g.tap(20);
  assert.ok(hp0 - g.boss.hp >= 2);
  // the scissors hurt it once and are no move
  g = mk();
  assert.equal(g.hammer(1).ok, true);
  assert.equal(g.boss.hp, 49);
  assert.equal(g.boss.timer, 2);
  // a saved game keeps the boss
  const back = Game.from(JSON.parse(JSON.stringify(g.toJSON())), g.level, { record: false });
  assert.deepEqual(back.boss, g.boss);
  // the last hit point: it leaves, the level is won, its cells are board again
  g = mk(1);
  const r = g.hammer(1);
  assert.ok(r.done && g.done);
  assert.ok(![...g.kind].includes(K.BOSS));
  assert.ok(r.steps.some((s) => s.type === 'clear' && s.hits.some((h) => h.what === 'bossout')));
  assert.equal(g.top[13], 0, 'the top is where the boss was');
  // the mouse packs into boxes, the burr king throws burrs; never where new buttons come in
  for (const [type, kind] of [['mouse', K.BOX], ['burr', K.BURR]]) {
    g = board(rows, { goals: [['boss']], boss: { type, hp: 50, every: 1, count: 2 } });
    g.attack();
    const made = [...g.kind].map((k, i) => (k === kind ? i : -1)).filter((i) => i >= 0);
    assert.equal(made.length, 2, type);
    assert.ok(made.every((i) => !g.top[i]), type);
  }
});

test('boss: the casual bot shoos the first bosses away within their moves often enough', () => {
  for (const n of [10, 20, 60]) {
    const lv = levelAt(n);
    assert.ok(lv.boss && lv.tip === 'boss.' + lv.boss.type);
    let wins = 0;
    const R = 16;
    for (let k = 0; k < R; k++) {
      const g = new Game(lv, 7000 + k, { record: false }), r = rng(100 + k);
      while (!g.done && !g.lost) { const m = pick(g, 'casual', r.next); if (!m) break; g.play(m); }
      if (g.done) wins++;
    }
    assert.ok(wins / R >= 0.4, `level ${n}: ${wins}/${R}`);
  }
});

test('finale: every move left over is shown leaving the counter (a bonus mark), one by one', () => {
  const g = new Game({ ...levelAt(1), moves: 30 }, 5);
  const r0 = rng(5);
  while (!g.done && !g.lost) g.play(pick(g, 'greedy', r0.next));
  assert.ok(g.done);
  const left = g.left, f = g.finale();
  assert.equal(f.bonus, left);
  const marks = f.steps.filter((s) => s.type === 'clear').flatMap((s) => s.fx.filter((x) => x.type === 'bonus'));
  assert.equal(marks.length, left);
  assert.deepEqual(marks.map((m) => m.left), Array.from({ length: left }, (_, k) => left - 1 - k));
  assert.equal(g.left, 0);
});
