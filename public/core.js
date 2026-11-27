// The rules, with no browser: the board, a move and everything it sets off, the goals. The page (view.js) only plays
// back what a move returns; the bot (bot.js) and the level tuner (tools/tune.mjs) play thousands of games with it.
//
// The board is W × H cells (at most 8 × 10); a cell outside the level's shape is void. A cell holds one thing:
//   a button (one of the level's colours), a special made by a long match (each but the rainbow keeps a colour and
//   is set off by a match of it), a box (1–3 layers, broken by a match next to it or a blast), a stone (1–2 layers,
//   only a blast breaks it), a burr (taken by a match next to it or a blast; if a move takes none, one grows onto a
//   neighbouring button), a thimble (it only falls; taken at the bottom of its column), or a part of the boss.
// A boss level has a boss over the board: a block of cells in a band above the play rows (new buttons come in from
// under it). Every hit on one of its cells — a match next to it, a blast — costs it one of its hit points; at none it
// leaves and the level is won. Every few moves it does its mischief: the kitten knots some buttons, the mouse packs
// some into boxes, the burr king turns some into burrs (level.boss: { type: 'cat' | 'mouse' | 'burr', hp, every, count }).
// Over a button there may be a thread knot (the lock): the button can't be moved and does not fall; a match of it
// takes both, a blast only the knot. Under a cell there may be a patch (1–2 layers): it wears down when what is on it
// is taken by a match or a blast, or a blast hits it bare.
//
// A move swaps two neighbours, or taps a special. A swap that makes no match and moves no special is undone and
// costs nothing. Matches: three or more in a line, or a 2 × 2 square. What a match makes:
//   5 in a line → rainbow (takes every button of a colour); a line crossing a line (L or T) → bomb (5 × 5, no
//   corners); 4 in a line → line (clears the column across a row match, the row across a column match);
//   a 2 × 2 square → fly (takes its four neighbours, then flies to a cell that helps a goal).
// Two specials swapped together make one bigger effect (combo(), below).
//
// Randomness comes only from the seed: a level with the same seed plays the same way, in the tests and in the game.
// Times (t) in the returned steps are seconds within a step, for the picture; the rules don't depend on them.

export const MAX_W = 8, MAX_H = 10, MAX_COLORS = 6;
export const K = { EMPTY: 0, BTN: 1, LINE_H: 2, LINE_V: 3, FLY: 4, BOMB: 5, RAINBOW: 6, BOX: 7, STONE: 8, BURR: 9, THIMBLE: 10, BOSS: 11 };
export const SPECIAL = (k) => k >= K.LINE_H && k <= K.RAINBOW;
const MOVABLE = (k) => (k >= K.BTN && k <= K.RAINBOW) || k === K.THIMBLE;
const COLORED = (k) => k >= K.BTN && k <= K.BOMB;
// the goals a level can have: a colour (c0…c5) or a kind of obstacle
export const GOALS = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'box', 'stone', 'burr', 'lock', 'patch', 'thimble', 'boss'];
const T_LINE = 0.035, T_BOMB = 0.06, T_FLY = 0.42, T_RAINBOW = 0.03, T_CHAIN = 0.05;

// ---------- a seeded generator; its state is one number, saved with the game ----------
export function rng(seed) {
  const r = { s: seed >>> 0 };
  r.next = () => {
    let t = (r.s = (r.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (n) => Math.floor(r.next() * n);
  return r;
}

// ---------- the level's shape: rows of characters, top first ----------
//   .  a button        #  void           l  a locked button     H V F X R  a special (lines, fly, bomb, rainbow)
//   b B D  a box of 1, 2, 3 layers      s S  a stone of 1, 2 layers       r  a burr        t  a thimble
//   Z  a cell of the boss
// An optional second grid of the same size gives the patches: 1 or 2 layers, '.' none.
export function parseShape(tpl, mirror = false) {
  const rows = tpl.rows.map((r) => (mirror ? [...r].reverse().join('') : r));
  const prow = tpl.patch ? tpl.patch.map((r) => (mirror ? [...r].reverse().join('') : r)) : null;
  const H = rows.length, W = Math.max(...rows.map((r) => r.length));
  if (W > MAX_W || H > MAX_H) throw new Error(`shape ${W}×${H} is larger than ${MAX_W}×${MAX_H}`);
  const cells = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = rows[y][x] ?? '#', p = prow ? Number(prow[y]?.[x]) || 0 : 0;
    cells.push({ ch, patch: ch === '#' ? 0 : p });
  }
  return { W, H, cells };
}

export class Game {
  // level: { shape, colors, goals: [[kind, n?]...], moves, thimbles?, boss? }; shape as parseShape() returns
  constructor(level, seed, { record = true } = {}) {
    this.level = level;
    this.record = record;
    if (!level) return;   // Game.from() and clone() fill in the rest
    const { W, H, cells } = level.shape;
    this.W = W; this.H = H; this.N = W * H;
    this.colors = level.colors;
    this.rnd = rng(seed);
    this.seed = seed >>> 0;
    this.nextId = 1;
    this.mask = new Uint8Array(this.N);
    this.kind = new Int8Array(this.N);
    this.color = new Int8Array(this.N).fill(-1);
    this.hp = new Int8Array(this.N);
    this.lock = new Int8Array(this.N);
    this.patch = new Int8Array(this.N);
    this.id = new Int32Array(this.N);
    this.moves = level.moves;
    this.used = 0;
    this.extra = 0;          // moves added after the level started (+5 for coins)
    this.shuffles = 0;
    this.stuck = false;      // no move even after mixing (burrs over everything): the level is lost
    this.done = false;       // the goals are met
    this.burrTaken = false;
    this.thimblesMade = 0;
    const SPEC = { H: K.LINE_H, V: K.LINE_V, F: K.FLY, X: K.BOMB, R: K.RAINBOW };
    for (let i = 0; i < this.N; i++) {
      const { ch, patch } = cells[i];
      if (ch === '#') continue;
      this.mask[i] = 1;
      this.patch[i] = patch;
      if (ch === '.' || ch === 'l') { this.kind[i] = K.BTN; if (ch === 'l') this.lock[i] = 1; }
      else if (ch in SPEC) { this.kind[i] = SPEC[ch]; }
      else if (ch === 'b' || ch === 'B' || ch === 'D') { this.kind[i] = K.BOX; this.hp[i] = ' bBD'.indexOf(ch); }
      else if (ch === 's' || ch === 'S') { this.kind[i] = K.STONE; this.hp[i] = ch === 's' ? 1 : 2; }
      else if (ch === 'r') { this.kind[i] = K.BURR; this.hp[i] = 1; }
      else if (ch === 't') { this.kind[i] = K.THIMBLE; this.thimblesMade++; }
      else if (ch === 'Z') { this.kind[i] = K.BOSS; }
      else throw new Error(`unknown cell '${ch}'`);
      this.id[i] = this.nextId++;
    }
    const b = level.boss;
    this.boss = b ? { type: b.type, hp: b.hp, max: b.hp, every: b.every, count: b.count, timer: b.every } : null;
    this.findEdges();
    this.fillColors();
    // the goals: obstacles count what the shape has, unless the level says how many (thimbles come over time)
    this.goals = level.goals.map(([k, n]) => ({ k, n: n ?? this.countGoal(k), got: 0 }));
  }

  findEdges() {
    const { W, H } = this;
    this.top = new Uint8Array(this.N);      // new buttons come in here: no board cell above
    this.bottom = new Uint8Array(this.N);   // thimbles leave here: no board cell below
    for (let i = 0; i < this.N; i++) {
      if (!this.mask[i]) continue;
      const x = i % W, y = (i / W) | 0;
      this.top[i] = y === 0 || !this.mask[i - W] || this.kind[i - W] === K.BOSS ? 1 : 0;   // (from under the boss too)
      this.bottom[i] = y === H - 1 || !this.mask[i + W] ? 1 : 0;
    }
  }

  countGoal(k) {
    let n = 0;
    for (let i = 0; i < this.N; i++) {
      if (!this.mask[i]) continue;
      if (k === 'box' && this.kind[i] === K.BOX) n++;
      else if (k === 'stone' && this.kind[i] === K.STONE) n++;
      else if (k === 'burr' && this.kind[i] === K.BURR) n++;
      else if (k === 'lock' && this.lock[i]) n++;
      else if (k === 'patch' && this.patch[i]) n++;
      else if (k === 'thimble' && this.kind[i] === K.THIMBLE) n++;
    }
    if (k === 'boss') return this.boss ? this.boss.hp : 0;
    return n;
  }

  // colours for every button and coloured special without a match or a square, and with a move to make
  fillColors() {
    for (let tries = 0; tries < 60; tries++) {
      for (let i = 0; i < this.N; i++) if (this.mask[i] && COLORED(this.kind[i])) this.color[i] = -1;
      for (let i = 0; i < this.N; i++) {
        if (!this.mask[i] || !COLORED(this.kind[i])) continue;
        const ok = [];
        for (let c = 0; c < this.colors; c++) { this.color[i] = c; if (!this.matchAt(i)) ok.push(c); }
        this.color[i] = ok.length ? ok[this.rnd.int(ok.length)] : this.rnd.int(this.colors);
      }
      if (!this.anyMatch() && this.hasMove()) return;
    }
  }

  // ---------- saving ----------
  toJSON() {
    const a = (v) => Array.from(v);
    return {
      v: 1, W: this.W, H: this.H, colors: this.colors, s: this.rnd.s, seed: this.seed, nextId: this.nextId,
      mask: a(this.mask), kind: a(this.kind), color: a(this.color), hp: a(this.hp), lock: a(this.lock), patch: a(this.patch), id: a(this.id),
      moves: this.moves, used: this.used, extra: this.extra, shuffles: this.shuffles, done: this.done, stuck: this.stuck,
      thimblesMade: this.thimblesMade, sinceThimble: this.sinceThimble || 0, goals: this.goals.map((g) => ({ ...g })),
      boss: this.boss ? { ...this.boss } : null,
    };
  }
  static from(o, level, opts) {
    if (!o || o.v !== 1) return null;
    const g = new Game(null, 0, opts);
    g.level = level;
    Object.assign(g, { W: o.W, H: o.H, N: o.W * o.H, colors: o.colors, seed: o.seed, nextId: o.nextId, moves: o.moves, used: o.used, extra: o.extra || 0, shuffles: o.shuffles || 0, done: o.done, stuck: !!o.stuck, thimblesMade: o.thimblesMade || 0, sinceThimble: o.sinceThimble || 0, burrTaken: false });
    g.rnd = rng(0); g.rnd.s = o.s >>> 0;
    g.mask = Uint8Array.from(o.mask); g.kind = Int8Array.from(o.kind); g.color = Int8Array.from(o.color);
    g.hp = Int8Array.from(o.hp); g.lock = Int8Array.from(o.lock); g.patch = Int8Array.from(o.patch); g.id = Int32Array.from(o.id);
    g.goals = o.goals.map((x) => ({ ...x }));
    g.boss = o.boss ? { ...o.boss } : null;
    g.findEdges();
    return g;
  }
  // a copy for looking ahead (the bot); with another seed it can't see what will really fall
  clone(seed = null) {
    const g = Object.create(Game.prototype);
    Object.assign(g, this);
    g.record = false;
    g.rnd = rng(0); g.rnd.s = seed == null ? this.rnd.s : seed >>> 0;
    for (const k of ['kind', 'color', 'hp', 'lock', 'patch', 'id']) g[k] = this[k].slice();
    g.goals = this.goals.map((x) => ({ ...x }));
    g.boss = this.boss ? { ...this.boss } : null;
    return g;
  }

  // ---------- reading the board ----------
  get left() { return this.moves + this.extra - this.used; }
  get lost() { return !this.done && (this.left <= 0 || this.stuck); }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H && this.mask[y * this.W + x] === 1; }
  // the colour a cell takes part in matches with, or -1
  mc(i) { return this.mask[i] && COLORED(this.kind[i]) ? this.color[i] : -1; }
  canSwap(i) { return this.mask[i] === 1 && MOVABLE(this.kind[i]) && !this.lock[i]; }
  neighbours(i) {
    const x = i % this.W, y = (i / this.W) | 0, out = [];
    if (x > 0 && this.mask[i - 1]) out.push(i - 1);
    if (x < this.W - 1 && this.mask[i + 1]) out.push(i + 1);
    if (y > 0 && this.mask[i - this.W]) out.push(i - this.W);
    if (y < this.H - 1 && this.mask[i + this.W]) out.push(i + this.W);
    return out;
  }
  adjacent(a, b) {
    const W = this.W, ax = a % W, bx = b % W;
    return (Math.abs(a - b) === 1 && ((a / W) | 0) === ((b / W) | 0)) || (Math.abs(a - b) === W && ax === bx);
  }

  // is cell i part of a match (a line of 3 or a square) right now?
  matchAt(i) {
    const c = this.mc(i);
    if (c < 0) return false;
    const W = this.W, x = i % W, y = (i / W) | 0;
    const same = (xx, yy) => xx >= 0 && yy >= 0 && xx < W && yy < this.H && this.mc(yy * W + xx) === c;
    let h = 1, v = 1;
    for (let k = 1; same(x - k, y); k++) h++;
    for (let k = 1; same(x + k, y); k++) h++;
    if (h >= 3) return true;
    for (let k = 1; same(x, y - k); k++) v++;
    for (let k = 1; same(x, y + k); k++) v++;
    if (v >= 3) return true;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (same(x + dx, y) && same(x, y + dy) && same(x + dx, y + dy)) return true;
    return false;
  }
  anyMatch() { for (let i = 0; i < this.N; i++) if (this.matchAt(i)) return true; return false; }

  swapCells(a, b) {
    for (const k of ['kind', 'color', 'hp', 'id']) { const t = this[k][a]; this[k][a] = this[k][b]; this[k][b] = t; }
  }
  // is the swap a move (makes a match or moves a special)?
  validSwap(a, b) {
    if (!this.canSwap(a) || !this.canSwap(b) || !this.adjacent(a, b)) return false;
    if (SPECIAL(this.kind[a]) || SPECIAL(this.kind[b])) return true;
    if (this.color[a] === this.color[b] && this.kind[a] === this.kind[b]) return false;
    this.swapCells(a, b);
    const ok = this.matchAt(a) || this.matchAt(b);
    this.swapCells(a, b);
    return ok;
  }
  // every move there is: swaps [a, b] and taps [a]
  allMoves() {
    const out = [], W = this.W;
    for (let i = 0; i < this.N; i++) {
      if (!this.canSwap(i)) continue;
      if (SPECIAL(this.kind[i])) out.push([i]);
      if (i % W < W - 1 && this.validSwap(i, i + 1)) out.push([i, i + 1]);
      if (i + W < this.N && this.validSwap(i, i + W)) out.push([i, i + W]);
    }
    return out;
  }
  hasMove() {
    const W = this.W;
    for (let i = 0; i < this.N; i++) {
      if (!this.canSwap(i)) continue;
      if (SPECIAL(this.kind[i])) return true;
      if ((i % W < W - 1 && this.validSwap(i, i + 1)) || (i + W < this.N && this.validSwap(i, i + W))) return true;
    }
    return false;
  }

  // ---------- a move ----------
  // swap(a, b) or tap(a); returns { ok, steps } — steps for the picture (empty when not recording)
  swap(a, b) {
    if (this.done || this.lost || !this.validSwap(a, b)) return { ok: false, steps: [] };
    this.begin();
    this.swapCells(a, b);
    this.used++;
    this.push({ type: 'swap', a, b });
    const ka = this.kind[a], kb = this.kind[b];   // after the swap: what was at b is now at a
    if (SPECIAL(ka) && SPECIAL(kb)) this.combo(b, a);
    else if (SPECIAL(kb) || SPECIAL(ka)) {
      const s = SPECIAL(kb) ? b : a, o = s === b ? a : b;
      if (this.kind[s] === K.RAINBOW) this.fireOne(s, this.kind[o] === K.BTN ? this.color[o] : -1);
      else this.fireOne(s);
    }
    this.settle([a, b]);
    return this.end();
  }
  tap(a) {
    if (this.done || this.lost || !this.canSwap(a) || !SPECIAL(this.kind[a])) return { ok: false, steps: [] };
    this.begin();
    this.used++;
    this.fireOne(a);
    this.settle([]);
    return this.end();
  }
  // a move given as the bot and the hint give it
  play(m) { return m.length === 1 ? this.tap(m[0]) : this.swap(m[0], m[1]); }

  begin() { this.steps = []; this.burrTaken = false; this.cur = null; }
  push(step) { if (this.record) this.steps.push(step); }
  end() {
    this.checkDone();
    const steps = this.steps;
    this.steps = null;
    return { ok: true, steps, done: this.done, lost: this.lost };
  }
  checkDone() { if (!this.done && this.goals.every((g) => g.got >= g.n)) this.done = true; }

  snap() {
    return { kind: this.kind.slice(), color: this.color.slice(), hp: this.hp.slice(), lock: this.lock.slice(), patch: this.patch.slice(), id: this.id.slice(), goals: this.goals.map((g) => g.got), left: this.left, boss: this.boss ? { hp: this.boss.hp, timer: this.boss.timer } : null };
  }

  // the clear step being built: what is hit, when, and what the specials draw
  open() {
    if (!this.cur) this.cur = { type: 'clear', hits: [], fx: [], made: [], end: 0 };
    return this.cur;
  }
  close() {
    const st = this.cur;
    this.cur = null;
    if (!st) return;
    if (this.record) { st.snap = this.snap(); this.steps.push(st); }
  }
  goal(k, n = 1) {
    for (const g of this.goals) if (g.k === k && g.got < g.n) { g.got = Math.min(g.n, g.got + n); return; }
  }

  // ---------- hitting a cell ----------
  // how: 'match' (the button was matched), 'near' (a match next to it), 'blast' (a special); t: when, for the picture
  hit(i, how, t) {
    if (!this.mask[i]) return;
    const st = this.open(), k = this.kind[i], rec = this.record;
    if (t > st.end) st.end = t;
    if (this.lock[i] && how !== 'near') {
      this.lock[i] = 0; this.goal('lock');
      if (rec) st.hits.push({ i, t, what: 'lock', id: this.id[i] });
      if (how === 'blast') return;
    }
    if (k === K.EMPTY) {
      if (how === 'blast' && !(this.worn && this.worn.has(i))) this.wear(i, t);
      return;
    }
    if (k === K.BTN) {
      if (how === 'near') return;
      this.take(i, t, 'pop');
      this.goal('c' + this.color[i]);
      this.wear(i, t);
      this.clearCell(i);
    } else if (SPECIAL(k)) {
      if (how === 'near') return;
      this.fireOne(i, -1, t + T_CHAIN);
    } else if (k === K.BOX) {
      this.hp[i]--;
      if (this.hp[i] > 0) { if (rec) st.hits.push({ i, t, what: 'dent', id: this.id[i] }); return; }
      this.take(i, t, 'box'); this.goal('box'); this.wear(i, t); this.clearCell(i);
    } else if (k === K.STONE) {
      if (how !== 'blast') return;
      this.hp[i]--;
      if (this.hp[i] > 0) { if (rec) st.hits.push({ i, t, what: 'dent', id: this.id[i] }); return; }
      this.take(i, t, 'stone'); this.goal('stone'); this.wear(i, t); this.clearCell(i);
    } else if (k === K.BURR) {
      this.take(i, t, 'burr'); this.goal('burr'); this.burrTaken = true; this.wear(i, t); this.clearCell(i);
    } else if (k === K.BOSS) {
      this.hurt(i, t);
    }
  }
  // the boss loses a hit point; at none it leaves the board
  hurt(i, t) {
    const b = this.boss, st = this.cur;
    if (!b || b.hp <= 0) return;
    b.hp--;
    this.goal('boss');
    if (this.record) st.hits.push({ i, t, what: 'boss', left: b.hp });
    if (b.hp > 0) return;
    const t1 = t + 0.25;
    if (t1 > st.end) st.end = t1;
    for (let j = 0; j < this.N; j++) if (this.kind[j] === K.BOSS) { this.take(j, t1, 'bossout'); this.clearCell(j); }
    this.findEdges();
  }
  take(i, t, what) { if (this.record) this.cur.hits.push({ i, t, what, id: this.id[i], kind: this.kind[i], color: this.color[i] }); }
  wear(i, t) {
    if (!this.patch[i]) return;
    this.patch[i]--;
    if (this.record) this.cur.hits.push({ i, t, what: 'patch', left: this.patch[i] });
    if (!this.patch[i]) this.goal('patch');
  }
  clearCell(i) { this.kind[i] = K.EMPTY; this.color[i] = -1; this.hp[i] = 0; this.id[i] = 0; }

  // ---------- specials ----------
  xy(i) { return [i % this.W, (i / this.W) | 0]; }
  // a special at i goes off on its own (tapped, moved, matched or hit); colour: the rainbow's colour if it was swapped
  fireOne(i, colour = -1, t = 0) {
    const k = this.kind[i], c = this.color[i], st = this.open(), [x, y] = this.xy(i);
    if (!SPECIAL(k)) return;
    if (this.record) st.hits.push({ i, t, what: 'fire', id: this.id[i], kind: k, color: c });
    this.clearCell(i);
    this.wear(i, t);
    if (k === K.LINE_H || k === K.LINE_V) this.beam(x, y, k === K.LINE_H ? 'h' : 'v', t);
    else if (k === K.BOMB) this.blast(x, y, 2, t);
    else if (k === K.FLY) this.fly(i, t, null);
    else if (k === K.RAINBOW) this.rainbow(i, colour >= 0 ? colour : this.commonColour(), t, null);
  }
  beam(x, y, dir, t) {
    if (this.record) this.cur.fx.push({ type: 'line', x, y, dir, t });
    const n = dir === 'h' ? this.W : this.H;
    const cells = [];
    for (let k = 0; k < n; k++) {
      const xx = dir === 'h' ? k : x, yy = dir === 'h' ? y : k;
      if (this.inside(xx, yy) && !(xx === x && yy === y)) cells.push([yy * this.W + xx, Math.abs(dir === 'h' ? xx - x : yy - y)]);
    }
    for (const [j, d] of cells) this.hit(j, 'blast', t + d * T_LINE);
  }
  blast(x, y, r, t) {
    if (this.record) this.cur.fx.push({ type: 'bomb', x, y, r, t });
    for (let d = 0; d <= r; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d || (Math.abs(dx) === r && Math.abs(dy) === r)) continue;
      if ((dx || dy) && this.inside(x + dx, y + dy)) this.hit((y + dy) * this.W + x + dx, 'blast', t + d * T_BOMB);
    }
  }
  // takes its four neighbours, then flies to the cell that helps the goals most and hits it (or sets off what it
  // carries there)
  fly(i, t, carry) {
    const [x, y] = this.xy(i);
    for (const j of this.neighbours(i)) this.hit(j, 'blast', t);
    const to = this.flyTarget(i);
    if (to < 0) return;
    const [tx, ty] = this.xy(to), t1 = t + T_FLY;
    if (this.record) this.cur.fx.push({ type: 'fly', x, y, tx, ty, t, t1, carry });
    this.hit(to, 'blast', t1);
    if (carry === K.LINE_H || carry === K.LINE_V) this.beam(tx, ty, carry === K.LINE_H ? 'h' : 'v', t1);
    else if (carry === K.BOMB) this.blast(tx, ty, 2, t1);
  }
  // what a hit on a cell is worth to the goals left
  worth(i) {
    if (!this.mask[i]) return 0;
    const want = (k) => this.goals.some((g) => g.k === k && g.got < g.n);
    const k = this.kind[i];
    let v = 0;
    if (this.lock[i] && want('lock')) v += 3;
    if (this.patch[i] && want('patch') && (k === K.BTN || k === K.EMPTY)) v += 3;
    if (k === K.BOX && want('box')) v += 3 + (this.hp[i] === 1 ? 1 : 0);
    if (k === K.STONE && want('stone')) v += 4;
    if (k === K.BURR) v += want('burr') ? 4 : 2;
    if (k === K.BOSS) v += 5;
    if (k === K.BTN && want('c' + this.color[i])) v += 1;
    if (want('thimble')) {   // under a thimble: it falls
      const W = this.W;
      for (let j = i - W; j >= 0 && this.mask[j]; j -= W) if (this.kind[j] === K.THIMBLE) { v += 3; break; }
    }
    return v;
  }
  flyTarget(from) {
    let best = -1, bestV = 0, n = 0;
    for (let i = 0; i < this.N; i++) {
      if (!this.mask[i] || i === from || this.kind[i] === K.EMPTY || this.kind[i] === K.THIMBLE) continue;
      const v = this.worth(i);
      if (v > bestV) { bestV = v; best = i; n = 1; } else if (v === bestV && v > 0 && this.rnd.int(++n) === 0) best = i;
    }
    if (best >= 0) return best;
    // nothing helps: any button
    const any = [];
    for (let i = 0; i < this.N; i++) if (i !== from && this.kind[i] === K.BTN) any.push(i);
    return any.length ? any[this.rnd.int(any.length)] : -1;
  }
  commonColour() {
    const n = new Array(this.colors).fill(0);
    for (let i = 0; i < this.N; i++) if (this.kind[i] === K.BTN) n[this.color[i]]++;
    let best = 0;
    for (let c = 1; c < this.colors; c++) if (n[c] > n[best]) best = c;
    return best;
  }
  // takes every button of colour c; with make, turns them into that special first, and they all go off
  rainbow(i, c, t, make) {
    const [x, y] = this.xy(i), targets = [];
    for (let j = 0; j < this.N; j++) if (this.kind[j] === K.BTN && this.color[j] === c && !(make && this.lock[j])) {
      const [jx, jy] = this.xy(j);
      targets.push([j, Math.hypot(jx - x, jy - y)]);
    }
    targets.sort((p, q) => p[1] - q[1]);
    if (this.record) this.cur.fx.push({ type: 'rainbow', x, y, t, color: c, to: targets.map(([j, d]) => [j % this.W, (j / this.W) | 0, t + d * T_RAINBOW]), make });
    if (!make) { for (const [j, d] of targets) this.hit(j, 'blast', t + d * T_RAINBOW); return; }
    const t1 = t + 0.35 + (targets.length ? targets[targets.length - 1][1] * T_RAINBOW : 0);
    for (const [j] of targets) {
      this.kind[j] = make === 'line' ? (this.rnd.int(2) ? K.LINE_H : K.LINE_V) : make;
      if (this.record) this.cur.made.push({ i: j, id: this.id[j], kind: this.kind[j], color: c, t: t + 0.2, conv: true });
    }
    targets.forEach(([j], n) => { if (SPECIAL(this.kind[j])) this.fireOne(j, -1, t1 + n * 0.06); });
  }

  // two specials swapped: a is where the moved one came from, b where they met
  combo(a, b) {
    const ka = this.kind[a], kb = this.kind[b], st = this.open(), [x, y] = this.xy(b);
    const isLine = (k) => k === K.LINE_H || k === K.LINE_V;
    const t = 0;
    for (const i of [a, b]) {
      if (this.record) st.hits.push({ i, t, what: 'fire', id: this.id[i], kind: this.kind[i], color: this.color[i] });
    }
    this.clearCell(a); this.clearCell(b);
    this.wear(a, t); this.wear(b, t);
    this.worn = new Set([a, b]);   // their patches have had their layer: the combo's own blasts pass them by
    if (this.record) st.fx.push({ type: 'combo', x, y, t });
    const has = (k) => ka === k || kb === k;
    if (ka === K.RAINBOW && kb === K.RAINBOW) {
      // everything on the board, from the middle out
      for (let i = 0; i < this.N; i++) if (this.mask[i] && i !== a && i !== b) { const [ix, iy] = this.xy(i); this.hit(i, 'blast', 0.1 + Math.hypot(ix - x, iy - y) * 0.04); }
      if (this.record) st.fx.push({ type: 'wave', x, y, t });
    } else if (has(K.RAINBOW)) {
      const other = ka === K.RAINBOW ? kb : ka;
      this.rainbow(b, this.commonColour(), t, isLine(other) ? 'line' : other);
    } else if (isLine(ka) && isLine(kb)) {
      this.beam(x, y, 'h', t); this.beam(x, y, 'v', t);
    } else if (has(K.BOMB) && (isLine(ka) || isLine(kb))) {
      for (let d = -1; d <= 1; d++) {
        if (y + d >= 0 && y + d < this.H) this.beam(x, y + d, 'h', t + Math.abs(d) * 0.04);
        if (x + d >= 0 && x + d < this.W) this.beam(x + d, y, 'v', t + Math.abs(d) * 0.04);
      }
    } else if (ka === K.BOMB && kb === K.BOMB) {
      this.blast(x, y, 4, t);
    } else if (ka === K.FLY && kb === K.FLY) {
      this.fly(b, t, null); this.fly(b, t + 0.08, null); this.fly(b, t + 0.16, null);
    } else {
      // a fly and a line or a bomb: the fly carries it
      const carry = ka === K.FLY ? kb : ka;
      this.fly(b, t, carry);
    }
    this.worn = null;
  }

  // ---------- after a move: matches, falling, again until still ----------
  // turn: a move was made (not the scissors) — burrs may grow and the boss counts it
  settle(moved, { turn = true } = {}) {
    let landed = moved;
    // (counted before the move's steps are recorded, so the picture shows the moves left as they are)
    const strike = turn && !!this.boss && this.boss.hp > 0 && --this.boss.timer <= 0;
    for (let round = 0; round < 60; round++) {
      const groups = this.findGroups();
      if (groups.length) this.clearGroups(groups, landed);
      this.close();
      const fell = this.fall();
      const out = this.thimblesOut();
      if (!groups.length && !fell.length && !out) break;
      landed = fell;
    }
    if (turn && !this.burrTaken) this.grow();
    this.checkDone();
    if (strike) { this.boss.timer = this.boss.every; if (!this.done && this.boss.hp > 0) this.attack(); }
    if (!this.done && this.left > 0 && !this.hasMove()) this.shuffle();
  }

  // the matches on the board: groups of cells joined by lines of 3+ and squares, and what each makes
  findGroups() {
    const { W, H, N } = this;
    const parent = new Int32Array(N).map((_, i) => i);
    const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
    const inMatch = new Uint8Array(N);
    const runs = [], squares = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; ) {
      const c = this.mc(y * W + x);
      let e = x + 1;
      while (c >= 0 && e < W && this.mc(y * W + e) === c) e++;
      if (c >= 0 && e - x >= 3) runs.push({ dir: 'h', cells: Array.from({ length: e - x }, (_, k) => y * W + x + k) });
      x = e;
    }
    for (let x = 0; x < W; x++) for (let y = 0; y < H; ) {
      const c = this.mc(y * W + x);
      let e = y + 1;
      while (c >= 0 && e < H && this.mc(e * W + x) === c) e++;
      if (c >= 0 && e - y >= 3) runs.push({ dir: 'v', cells: Array.from({ length: e - y }, (_, k) => (y + k) * W + x) });
      y = e;
    }
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x, c = this.mc(i);
      if (c >= 0 && this.mc(i + 1) === c && this.mc(i + W) === c && this.mc(i + W + 1) === c) squares.push([i, i + 1, i + W, i + W + 1]);
    }
    if (!runs.length && !squares.length) return [];
    for (const r of runs) { for (const i of r.cells) inMatch[i] = 1; for (let k = 1; k < r.cells.length; k++) join(r.cells[0], r.cells[k]); }
    for (const s of squares) { for (const i of s) inMatch[i] = 1; for (let k = 1; k < 4; k++) join(s[0], s[k]); }
    const byRoot = new Map();
    for (let i = 0; i < N; i++) if (inMatch[i]) {
      const r = find(i);
      if (!byRoot.has(r)) byRoot.set(r, { cells: [], runs: [], squares: [] });
      byRoot.get(r).cells.push(i);
    }
    for (const r of runs) byRoot.get(find(r.cells[0])).runs.push(r);
    for (const s of squares) byRoot.get(find(s[0])).squares.push(s);
    const groups = [...byRoot.values()];
    for (const g of groups) {
      const longest = g.runs.reduce((a, r) => (r.cells.length > (a ? a.cells.length : 0) ? r : a), null);
      const hasH = g.runs.some((r) => r.dir === 'h'), hasV = g.runs.some((r) => r.dir === 'v');
      if (longest && longest.cells.length >= 5) g.make = K.RAINBOW;
      else if (hasH && hasV) g.make = K.BOMB;
      else if (longest && longest.cells.length === 4) g.make = longest.dir === 'h' ? K.LINE_V : K.LINE_H;
      else if (g.squares.length) g.make = K.FLY;
      else g.make = 0;
      g.longest = longest;
      g.hasH = hasH; g.hasV = hasV;
      g.color = this.color[g.cells[0]];
    }
    return groups;
  }

  // where a group's special goes: a cell the player moved, else where the lines cross, else one that just landed,
  // else the middle of the longest line
  makeAt(g, landed) {
    const inG = new Set(g.cells);
    for (const i of landed) if (inG.has(i)) return i;
    if (g.make === K.BOMB) {
      const h = new Set(g.runs.filter((r) => r.dir === 'h').flatMap((r) => r.cells));
      for (const r of g.runs) if (r.dir === 'v') for (const i of r.cells) if (h.has(i)) return i;
    }
    if (g.longest) return g.longest.cells[(g.longest.cells.length - 1) >> 1];
    return g.squares[0][0];
  }

  clearGroups(groups, landed) {
    const st = this.open(), made = [];
    for (const g of groups) if (g.make) made.push({ at: this.makeAt(g, landed), kind: g.make, color: g.make === K.RAINBOW ? -1 : g.color });
    // all matched cells at once, then the cells next to each group
    for (const g of groups) for (const i of g.cells) this.hit(i, 'match', 0);
    for (const g of groups) {
      const inG = new Set(g.cells), near = new Set();
      for (const i of g.cells) for (const j of this.neighbours(i)) if (!inG.has(j)) near.add(j);
      for (const j of near) this.hit(j, 'near', 0.02);
    }
    for (const m of made) {
      if (this.kind[m.at] !== K.EMPTY) continue;   // a blast took the cell's place first: rare, the special is lost
      this.kind[m.at] = m.kind; this.color[m.at] = m.color; this.id[m.at] = this.nextId++;
      if (this.record) st.made.push({ i: m.at, id: this.id[m.at], kind: m.kind, color: m.color, t: 0.12 });
    }
  }

  // things fall one cell at a time, straight down, else slanting past what stays put; new buttons come in at the top
  fall() {
    const { W, N } = this;
    const moved = new Set(), spawned = [], from = new Map();
    const free = (j) => this.mask[j] && this.kind[j] === K.EMPTY;
    const falls = (j) => this.mask[j] && MOVABLE(this.kind[j]) && !this.lock[j];
    const spawnN = new Map();
    for (let pass = 0; pass < 200; pass++) {
      let any = false;
      for (let i = N - 1; i >= 0; i--) {
        if (!free(i)) continue;
        const x = i % W, up = i - W;
        if (this.top[i]) { this.spawn(i); any = true; moved.add(i); const n = spawnN.get(i) || 0; spawnN.set(i, n + 1); spawned.push({ id: this.id[i], at: i, k: n }); continue; }
        if (falls(up)) { this.move(up, i, from); moved.add(i); moved.delete(up); any = true; continue; }
        if (free(up)) continue;   // it will come from above
        // slanting: from up-left or up-right, if that one can't fall straight
        for (const dx of [-1, 1]) {
          const xx = x + dx;
          if (xx < 0 || xx >= W) continue;
          const j = up + dx;
          if (falls(j) && !free(j + W)) { this.move(j, i, from); moved.add(i); moved.delete(j); any = true; break; }
        }
      }
      if (!any) break;
    }
    if (this.record && (moved.size || spawned.length)) {
      const path = {};
      for (const [id, f] of from) path[id] = f;
      this.steps.push({ type: 'fall', spawned, from: path, snap: this.snap() });
    }
    return [...moved].filter((i) => this.mask[i] && this.kind[i] !== K.EMPTY);
  }
  move(a, b, from) {
    if (this.record && !from.has(this.id[a])) from.set(this.id[a], a);
    this.kind[b] = this.kind[a]; this.color[b] = this.color[a]; this.hp[b] = this.hp[a]; this.id[b] = this.id[a];
    this.clearCell(a);
  }
  spawn(i) {
    const g = this.goals.find((x) => x.k === 'thimble');
    let onBoard = 0;
    if (g) for (let j = 0; j < this.N; j++) if (this.kind[j] === K.THIMBLE) onBoard++;
    // a thimble is due more and more with every new button since the last one: they come evenly, not by luck
    const due = g && this.thimblesMade < g.n && onBoard < (this.level.thimbles || 1);
    if (due) this.sinceThimble = (this.sinceThimble || 0) + 1;
    if (due && this.rnd.next() < Math.min(1, 0.03 * this.sinceThimble)) {
      this.kind[i] = K.THIMBLE; this.color[i] = -1; this.thimblesMade++; this.sinceThimble = 0;
    } else { this.kind[i] = K.BTN; this.color[i] = this.rnd.int(this.colors); }
    this.hp[i] = 0;
    this.id[i] = this.nextId++;
  }
  thimblesOut() {
    let n = 0;
    for (let i = 0; i < this.N; i++) if (this.bottom[i] && this.kind[i] === K.THIMBLE) {
      this.open();
      this.take(i, 0, 'out');
      this.clearCell(i); this.goal('thimble'); n++;
    }
    if (n) this.close();
    return n;
  }

  // a move that took no burr lets one grow onto a neighbouring button
  grow() {
    const opts = [];
    for (let i = 0; i < this.N; i++) if (this.kind[i] === K.BURR) for (const j of this.neighbours(i)) if (this.kind[j] === K.BTN && !this.lock[j]) opts.push([i, j]);
    if (!opts.length) return;
    const [i, j] = opts[this.rnd.int(opts.length)];
    const rec = this.record && this.steps;
    if (rec) this.steps.push({ type: 'grow', from: i, to: j, id: this.id[j], color: this.color[j] });
    this.kind[j] = K.BURR; this.color[j] = -1; this.hp[j] = 1;
    if (rec) this.steps[this.steps.length - 1].snap = this.snap();
    // a grown burr counts toward a burr goal
    const g = this.goals.find((x) => x.k === 'burr');
    if (g) g.n++;
  }

  // the boss's mischief: some loose buttons (not where new ones come in) get knotted, or become boxes or burrs
  attack() {
    const b = this.boss, cells = [], from = [];
    for (let i = 0; i < this.N; i++) {
      if (this.kind[i] === K.BOSS) from.push(i);
      else if (this.kind[i] === K.BTN && !this.lock[i] && !this.top[i]) cells.push(i);
    }
    const to = [];
    for (let k = 0; k < b.count && cells.length; k++) to.push(cells.splice(this.rnd.int(cells.length), 1)[0]);
    if (!to.length) return;
    const rec = this.record && this.steps;
    if (rec) this.steps.push({ type: 'attack', what: b.type, from, to });
    for (const j of to) {
      if (b.type === 'cat') this.lock[j] = 1;
      else if (b.type === 'mouse') { this.kind[j] = K.BOX; this.color[j] = -1; this.hp[j] = 1; }
      else { this.kind[j] = K.BURR; this.color[j] = -1; this.hp[j] = 1; }
    }
    if (rec) this.steps[this.steps.length - 1].snap = this.snap();
  }

  // no move left: the loose buttons are mixed until there is a move and no match
  shuffle() {
    const cells = [];
    for (let i = 0; i < this.N; i++) if (this.kind[i] === K.BTN && !this.lock[i]) cells.push(i);
    const cols = cells.map((i) => this.color[i]);
    for (let tries = 0; tries < 200; tries++) {
      for (let k = cols.length - 1; k > 0; k--) { const j = this.rnd.int(k + 1); [cols[k], cols[j]] = [cols[j], cols[k]]; }
      if (tries > 100) for (let k = 0; k < cols.length; k++) cols[k] = this.rnd.int(this.colors);   // the colours themselves can't make one
      cells.forEach((i, k) => { this.color[i] = cols[k]; });
      if (!this.anyMatch() && this.hasMove()) break;
    }
    if (!this.hasMove()) this.stuck = true;
    this.shuffles++;
    if (this.record && this.steps) this.steps.push({ type: 'shuffle', snap: this.snap() });
  }

  // ---------- the end of a won level: every move left becomes a line that goes off ----------
  finale() {
    this.begin();
    const n = Math.max(0, this.left);
    for (let k = 0; k < n; k++) {
      const btns = [];
      for (let i = 0; i < this.N; i++) if (this.kind[i] === K.BTN && !this.lock[i]) btns.push(i);
      if (!btns.length) break;
      const i = btns[this.rnd.int(btns.length)];
      this.kind[i] = this.rnd.int(2) ? K.LINE_H : K.LINE_V;
      this.used++;
      const st = this.open();
      // (the picture shows the move leaving the counter for this cell: 'bonus', then the button turns, then it goes off)
      if (this.record) {
        st.fx.push({ type: 'bonus', x: i % this.W, y: (i / this.W) | 0, t: 0, left: this.left });
        st.made.push({ i, id: this.id[i], kind: this.kind[i], color: this.color[i], t: 0.2, conv: true });
      }
      this.fireOne(i, -1, 0.45);
      this.close();
      this.fall();
    }
    // specials still on the board go off too, and the matches that fall into place, until nothing is left
    for (let round = 0; round < 20; round++) {
      const sp = [];
      for (let i = 0; i < this.N; i++) if (SPECIAL(this.kind[i])) sp.push(i);
      const g = sp.length ? [] : this.findGroups();
      if (!sp.length && !g.length) break;
      sp.forEach((i, k) => { if (SPECIAL(this.kind[i])) this.fireOne(i, -1, k * 0.08); });
      if (g.length) this.clearGroups(g, []);
      this.close();
      this.fall();
    }
    const steps = this.steps;
    this.steps = null;
    return { steps, bonus: n };
  }

  // a cell broken without a move (the hammer bought with coins)
  hammer(i) {
    if (!this.mask[i] || this.done || this.lost) return { ok: false, steps: [] };
    const k = this.kind[i];
    if (k === K.EMPTY || k === K.THIMBLE) return { ok: false, steps: [] };
    this.begin();
    if (k === K.BOX || k === K.STONE) this.hp[i] = 1;
    this.open();
    this.hit(i, 'blast', 0);
    if (this.record) this.cur.fx.push({ type: 'hammer', x: i % this.W, y: (i / this.W) | 0, t: 0 });
    this.settle([], { turn: false });   // no move was made: no burr grows, the boss does not count it
    return this.end();
  }
  // moves bought after the level was lost; a board left with no move is mixed (its steps returned for the picture)
  addMoves(n) {
    this.extra += n;
    this.begin();
    if (!this.done && !this.hasMove()) this.shuffle();
    const steps = this.steps;
    this.steps = null;
    return steps;
  }

  // a special put on the board before the level starts (bought with coins): on a random loose button
  place(kind) {
    const btns = [];
    for (let i = 0; i < this.N; i++) if (this.kind[i] === K.BTN && !this.lock[i]) btns.push(i);
    if (!btns.length) return -1;
    const i = btns[this.rnd.int(btns.length)];
    this.kind[i] = kind;
    if (kind === K.RAINBOW) this.color[i] = -1;
    return i;
  }
}
