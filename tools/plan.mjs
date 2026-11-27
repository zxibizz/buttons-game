// The plan of the levels: the board shapes, where the obstacles go, and the table of levels in order. tools/tune.mjs
// turns it into public/levels.js — every level with its board written out, its moves and its stars set by the bot.
//
// The order follows the plan (my-homelab-docs plans/match3-game.md): one new thing at a time, often at first and
// more rarely later; a level has at most four kinds of obstacle; after a hard level an easy one; one or two hard levels
// in ten. A level is a shape + obstacles placed by patterns, mirrored left-right so the board looks made, not random.

// ---------- shapes: '#' is void, '.' a cell ----------
export const SHAPES = {
  full9: ['........', '........', '........', '........', '........', '........', '........', '........', '........'],
  full8: ['........', '........', '........', '........', '........', '........', '........', '........'],
  narrow: ['#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#'],
  corners: ['##....##', '#......#', '........', '........', '........', '........', '........', '#......#', '##....##'],
  bowl: ['........', '........', '........', '........', '........', '#......#', '#......#', '##....##', '###..###'],
  vase: ['##....##', '#......#', '#......#', '........', '........', '........', '#......#', '#......#', '##....##'],
  hourglass: ['........', '#......#', '##....##', '###..###', '##....##', '#......#', '........', '........', '........'],
  twins: ['...##...', '...##...', '...##...', '........', '........', '........', '........', '...##...', '...##...'],
  pillars: ['........', '........', '.##..##.', '.##..##.', '........', '........', '........', '........', '........'],
  frame: ['........', '........', '........', '...##...', '...##...', '........', '........', '........', '........'],
  steps: ['....####', '....####', '......##', '......##', '........', '........', '........', '........', '........'],
  heart: ['.##..##.', '........', '........', '........', '........', '#......#', '##....##', '###..###', '####.###'].map((r, y) => (y === 8 ? '###..###' : r)),
  arch: ['........', '........', '........', '........', '........', '........', '..####..', '..####..', '..####..'],
  cross: ['##....##', '##....##', '........', '........', '........', '........', '##....##', '##....##', '##....##'],
  diamond: ['###..###', '##....##', '#......#', '........', '........', '........', '#......#', '##....##', '###..###'],
  tower: ['##....##', '##....##', '##....##', '#......#', '#......#', '........', '........', '........', '........'],
  wide7: ['........', '........', '........', '........', '........', '........', '........'],
  tall10: ['#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#', '#......#'],
  ladder: ['........', '........', '###..###', '........', '........', '###..###', '........', '........', '........'],
  island: ['........', '........', '........', '.######.', '........', '........', '........', '........', '........'].map((r, y) => (y === 3 ? '...##...' : r)),
  fan: ['........', '........', '........', '........', '#......#', '#......#', '##....##', '##....##', '##....##'],
  spool: ['........', '........', '#......#', '##....##', '##....##', '##....##', '#......#', '........', '........'],
};

// the play rows of a boss level (the boss's band goes on top of them: build()); the first row is whole
export const BOSS_SHAPES = {
  hall: ['........', '........', '........', '........', '........', '........', '........'],
  hall8: ['........', '........', '........', '........', '........', '........', '........', '........'],
  cup: ['........', '........', '........', '........', '........', '#......#', '##....##'],
  gate: ['........', '........', '........', '...##...', '...##...', '........', '........', '........'],
  wings: ['........', '........', '........', '........', '#......#', '#......#', '##....##', '##....##'],
  posts: ['........', '........', '.##..##.', '........', '........', '........', '........'],
};
const BOSS_BAND = ['##ZZZZ##', '##ZZZZ##'];

// ---------- patterns: cells on the left half and the middle, mirrored to the right ----------
// each returns [x, y] cells (on any half; mirroring is done by place())
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
export const PATTERNS = {
  rows: (W, H, y0, y1) => range(y0, y1).flatMap((y) => range(0, W - 1).map((x) => [x, y])),
  band: (W, H, y0, y1, x0, x1) => range(y0, y1).flatMap((y) => range(x0, x1).map((x) => [x, y])),
  ring: (W, H, y0, y1, x0, x1) => range(y0, y1).flatMap((y) => range(x0, x1).filter((x) => y === y0 || y === y1 || x === x0 || x === x1).map((x) => [x, y])),
  checker: (W, H, y0, y1, odd = 0) => range(y0, y1).flatMap((y) => range(0, (W >> 1) - 1).filter((x) => (x + y) % 2 === odd).map((x) => [x, y])),
  cols: (W, H, xs, y0, y1) => xs.flatMap((x) => range(y0, y1).map((y) => [x, y])),
  dots: (W, H, list) => list,
  corners: (W, H, k, top = 0) => range(0, k - 1).flatMap((d) => range(0, k - 1 - d).map((x) => [x, top ? d : H - 1 - d])),
  diamond: (W, H, cy, r) => range(cy - r, cy + r).flatMap((y) => range(0, W - 1).filter((x) => Math.abs(x - (W - 1) / 2) + Math.abs(y - cy) <= r + 0.5).map((x) => [x, y])),
  vee: (W, H, y0) => range(0, (W >> 1) - 1).map((x) => [x, y0 + x]),
};

// the characters of each obstacle: [layer 1, layer 2, layer 3]
const CH = { box: ['b', 'B', 'D'], stone: ['s', 'S'], lock: ['l'], burr: ['r'], thimble: ['t'] };
export const ELEMENTS = ['box', 'stone', 'lock', 'burr', 'thimble', 'patch'];

// builds the rows (and the patch rows) of a level from its shape and its obstacles
export function build(L) {
  const shape = L.boss ? BOSS_SHAPES[L.shape] && [...BOSS_BAND, ...BOSS_SHAPES[L.shape]] : SHAPES[L.shape];
  if (!shape) throw new Error(`level ${L.n}: no shape ${L.shape}`);
  const H = shape.length, W = shape[0].length;
  const grid = shape.map((r) => [...r]), patch = shape.map((r) => [...r].map(() => '.'));
  for (const [what, layers, pat, ...args] of L.put || []) {
    const cells = PATTERNS[pat](W, H, ...args);
    for (const [x, y] of cells) for (const xx of new Set([x, W - 1 - x])) {
      if (y < 0 || y >= H || xx < 0 || xx >= W || grid[y][xx] === '#') continue;
      if (what === 'patch') patch[y][xx] = String(layers);
      else if (grid[y][xx] === '.') grid[y][xx] = CH[what][layers - 1];
    }
  }
  // nothing that stays put in the top cells: new buttons come in there
  const SOLID = 'bBDsSrl';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (SOLID.includes(grid[y][x]) && (y === 0 || '#Z'.includes(grid[y - 1][x]))) grid[y][x] = '.';
  // a row of obstacles from side to side leaves a way through in the middle
  for (let y = 0; y < H; y++) {
    const cells = grid[y].map((c, x) => [c, x]).filter(([c]) => c !== '#');
    if (cells.length && cells.every(([c]) => 'bBDsSr'.includes(c))) {
      const mid = (W - 1) / 2, near = cells.map(([, x]) => x).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
      for (const x of near.slice(0, 2)) grid[y][x] = '.';
    }
  }
  const rows = grid.map((r) => r.join(''));
  const out = { rows };
  if (patch.some((r) => r.some((c) => c !== '.'))) out.patch = patch.map((r, y) => r.map((c, x) => (rows[y][x] === '#' ? '.' : c)).join(''));
  return out;
}

// the cells new buttons can't reach: falling straight or slanting, through anything but void, tins and burrs (a box
// or a knot goes with a match next to it, so what is under one is cut off only for a while)
export function cutOff(t) {
  const H = t.rows.length, W = t.rows[0].length, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : t.rows[y][x]);
  const pass = (c) => !'#sSr'.includes(c);
  const ok = t.rows.map((r) => [...r].map(() => false));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!pass(at(x, y))) continue;
    if (y === 0 || '#Z'.includes(at(x, y - 1))) ok[y][x] = true;
    else if ((pass(at(x, y - 1)) && ok[y - 1][x]) || (x > 0 && ok[y - 1][x - 1]) || (x < W - 1 && ok[y - 1][x + 1])) ok[y][x] = true;
  }
  const out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (pass(at(x, y)) && !ok[y][x]) out.push([x, y]);
  return out;
}

// what is wrong with a level, if anything
export function problems(L) {
  const t = build(L), all = t.rows.join(''), out = [];
  const count = { box: /[bBD]/g, stone: /[sS]/g, burr: /r/g, lock: /l/g };
  for (const [k, n] of L.goals) {
    if (k === 'boss' && !L.boss) out.push('a boss goal without a boss');
    else if (k === 'thimble' && !(n > 0)) out.push('a thimble goal needs a number');
    else if (k[0] === 'c' && Number(k.slice(1)) >= L.colors) out.push(`a goal of colour ${k.slice(1)} with ${L.colors} colours`);
    else if (k === 'patch' && !t.patch) out.push('a patch goal without patches');
    else if (count[k] && !(all.match(count[k]) || []).length) out.push(`a ${k} goal without any on the board`);
  }
  const cut = cutOff(t);
  if (cut.length) out.push(`${cut.length} cells new buttons can't reach`);
  if (elementsOf(t).length > 4) out.push('more than 4 kinds of obstacle');
  return out;
}

// the kinds of obstacle a built level has
export function elementsOf(t) {
  const s = new Set(), all = t.rows.join('');
  if (/[bBD]/.test(all)) s.add('box');
  if (/[sS]/.test(all)) s.add('stone');
  if (/l/.test(all)) s.add('lock');
  if (/r/.test(all)) s.add('burr');
  if (/t/.test(all)) s.add('thimble');
  if (t.patch) s.add('patch');
  if (/Z/.test(all)) s.add('boss');
  return [...s];
}

// ---------- the table ----------
// fields: shape, put (obstacles), colors, goals ([kind, n] — obstacles without n count what is on the board),
// thimbles (at most on the board at once), kind: 'teach' | 'easy' | 'normal' | 'hard', tip (a word shown first)
const C = (k, n) => ['c' + k, n];
export const PLAN = [
  // 1–10: buttons only — moving, then each special
  { shape: 'full8', colors: 5, goals: [C(0, 12)], kind: 'teach', tip: 'swap' },
  { shape: 'full8', colors: 5, goals: [C(1, 15), C(3, 15)], kind: 'teach', tip: 'line' },
  { shape: 'corners', colors: 5, goals: [C(2, 18), C(4, 18)], kind: 'teach', tip: 'fly' },
  { shape: 'vase', colors: 5, goals: [C(0, 20), C(1, 20)], kind: 'teach', tip: 'bomb' },
  { shape: 'full9', colors: 5, goals: [C(3, 25), C(4, 25)], kind: 'teach', tip: 'rainbow' },
  { shape: 'bowl', colors: 5, goals: [C(0, 22), C(2, 22), C(4, 22)], kind: 'teach', tip: 'combo' },
  { shape: 'diamond', colors: 5, goals: [C(1, 25), C(3, 25)], kind: 'teach' },
  { shape: 'twins', colors: 5, goals: [C(0, 25), C(2, 25), C(3, 25)], kind: 'teach' },
  { shape: 'heart', colors: 5, goals: [C(1, 30), C(4, 30)], kind: 'teach' },
  { shape: 'spool', colors: 5, goals: [C(0, 28), C(1, 28), C(2, 28)], kind: 'easy' },
  // 11–20: patches
  { shape: 'full8', colors: 5, put: [['patch', 1, 'band', 3, 4, 2, 3]], goals: [['patch']], kind: 'teach', tip: 'patch' },
  { shape: 'bowl', colors: 5, put: [['patch', 1, 'rows', 5, 8]], goals: [['patch']], kind: 'easy' },
  { shape: 'full9', colors: 5, put: [['patch', 1, 'diamond', 4, 2]], goals: [['patch'], C(2, 20)], kind: 'easy' },
  { shape: 'corners', colors: 5, put: [['patch', 1, 'ring', 1, 7, 1, 6]], goals: [['patch']], kind: 'normal' },
  { shape: 'hourglass', colors: 5, put: [['patch', 1, 'rows', 6, 8]], goals: [['patch'], C(0, 25)], kind: 'normal' },
  { shape: 'frame', colors: 6, put: [['patch', 1, 'checker', 5, 8, 0]], goals: [['patch']], kind: 'easy' },
  { shape: 'vase', colors: 5, put: [['patch', 2, 'band', 3, 5, 2, 3]], goals: [['patch']], kind: 'normal', tip: 'patch2' },
  { shape: 'pillars', colors: 5, put: [['patch', 1, 'rows', 0, 1], ['patch', 2, 'rows', 7, 8]], goals: [['patch']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['patch', 2, 'corners', 3, 0], ['patch', 1, 'band', 3, 5, 3, 3]], goals: [['patch']], kind: 'hard' },
  { shape: 'spool', colors: 5, put: [['patch', 1, 'rows', 0, 1], ['patch', 1, 'rows', 7, 8]], goals: [['patch'], C(4, 20)], kind: 'easy' },
  // 21–30: boxes
  { shape: 'full9', colors: 5, put: [['box', 1, 'band', 4, 5, 2, 3]], goals: [['box']], kind: 'teach', tip: 'box' },
  { shape: 'full9', colors: 5, put: [['box', 1, 'rows', 7, 8]], goals: [['box']], kind: 'easy' },
  { shape: 'bowl', colors: 6, put: [['box', 1, 'ring', 4, 6, 2, 5]], goals: [['box'], C(1, 20)], kind: 'normal' },
  { shape: 'corners', colors: 5, put: [['box', 1, 'dots', [[1, 6], [2, 7], [0, 5]]], ['patch', 1, 'band', 3, 5, 3, 3]], goals: [['box'], ['patch']], kind: 'easy' },
  { shape: 'full9', colors: 6, put: [['box', 2, 'band', 5, 6, 3, 3], ['box', 1, 'band', 7, 8, 1, 3]], goals: [['box']], kind: 'normal', tip: 'box2' },
  { shape: 'twins', colors: 5, put: [['box', 1, 'rows', 3, 3]], goals: [['box'], C(3, 25)], kind: 'easy' },
  { shape: 'tower', colors: 6, put: [['box', 1, 'rows', 7, 8], ['patch', 1, 'rows', 0, 1]], goals: [['box'], ['patch']], kind: 'normal' },
  { shape: 'arch', colors: 5, put: [['box', 1, 'cols', [0, 1], 6, 8], ['patch', 1, 'rows', 4, 5]], goals: [['box'], ['patch']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['box', 2, 'checker', 6, 8, 0]], goals: [['box']], kind: 'hard' },
  { shape: 'diamond', colors: 5, put: [['box', 1, 'diamond', 4, 1]], goals: [['box'], C(0, 25)], kind: 'easy' },
  // 31–40: knots
  { shape: 'full8', colors: 5, put: [['lock', 1, 'band', 3, 4, 2, 3]], goals: [['lock']], kind: 'teach', tip: 'lock' },
  { shape: 'full9', colors: 5, put: [['lock', 1, 'band', 1, 2, 0, 1]], goals: [['lock']], kind: 'easy' },
  { shape: 'hourglass', colors: 6, put: [['lock', 1, 'dots', [[1, 7], [3, 8]]], ['box', 1, 'band', 1, 1, 1, 2]], goals: [['lock'], ['box']], kind: 'normal' },
  { shape: 'vase', colors: 5, put: [['lock', 1, 'cols', [0, 1], 3, 5], ['patch', 1, 'band', 3, 5, 3, 3]], goals: [['lock'], ['patch']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['lock', 1, 'ring', 2, 6, 1, 6], ['box', 1, 'band', 3, 5, 3, 3]], goals: [['lock'], ['box']], kind: 'hard' },
  { shape: 'spool', colors: 5, put: [['lock', 1, 'diamond', 4, 1]], goals: [['lock'], C(2, 25)], kind: 'easy' },
  { shape: 'pillars', colors: 6, put: [['lock', 1, 'band', 5, 5, 1, 2], ['box', 2, 'band', 8, 8, 0, 2]], goals: [['lock'], ['box']], kind: 'normal' },
  { shape: 'corners', colors: 5, put: [['lock', 1, 'dots', [[2, 2], [1, 3], [3, 1]]], ['patch', 1, 'band', 6, 7, 1, 3]], goals: [['lock'], ['patch']], kind: 'normal' },
  { shape: 'frame', colors: 6, put: [['lock', 1, 'checker', 0, 2, 0], ['box', 1, 'checker', 6, 8, 1], ['patch', 1, 'rows', 4, 4]], goals: [['lock'], ['box'], ['patch']], kind: 'hard' },
  { shape: 'full8', colors: 5, put: [['lock', 1, 'vee', 1]], goals: [['lock'], C(4, 30)], kind: 'easy' },
  // 41–50: stones
  { shape: 'full9', colors: 5, put: [['stone', 1, 'dots', [[2, 4]]]], goals: [['stone']], kind: 'teach', tip: 'stone' },
  { shape: 'full9', colors: 5, put: [['stone', 1, 'rows', 8, 8]], goals: [['stone']], kind: 'easy' },
  { shape: 'bowl', colors: 6, put: [['stone', 1, 'band', 5, 6, 3, 3], ['box', 1, 'rows', 4, 4]], goals: [['stone'], ['box']], kind: 'normal' },
  { shape: 'tower', colors: 5, put: [['stone', 1, 'cols', [0], 5, 8], ['patch', 1, 'rows', 0, 2]], goals: [['stone'], ['patch']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['stone', 1, 'dots', [[0, 3], [1, 4], [2, 5]]], ['stone', 2, 'dots', [[1, 7]]]], goals: [['stone']], kind: 'hard', tip: 'stone2' },
  { shape: 'spool', colors: 5, put: [['stone', 1, 'band', 7, 7, 1, 2], ['lock', 1, 'band', 1, 1, 2, 3]], goals: [['stone'], ['lock']], kind: 'easy' },
  { shape: 'diamond', colors: 6, put: [['stone', 1, 'dots', [[3, 4], [2, 6]]], ['box', 1, 'band', 2, 2, 2, 3]], goals: [['stone'], ['box']], kind: 'normal' },
  { shape: 'ladder', colors: 5, put: [['stone', 1, 'dots', [[1, 4]]], ['patch', 1, 'rows', 6, 8]], goals: [['stone'], ['patch']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['stone', 1, 'checker', 7, 8, 0], ['lock', 1, 'band', 2, 2, 1, 2]], goals: [['stone'], ['lock']], kind: 'hard' },
  { shape: 'heart', colors: 5, put: [['stone', 1, 'dots', [[1, 2], [3, 5]]]], goals: [['stone'], C(1, 25)], kind: 'easy' },
  // 51–60: burrs
  { shape: 'full9', colors: 5, put: [['burr', 1, 'dots', [[3, 8]]]], goals: [['burr']], kind: 'teach', tip: 'burr' },
  { shape: 'full9', colors: 5, put: [['burr', 1, 'dots', [[0, 8], [3, 6]]]], goals: [['burr']], kind: 'easy' },
  { shape: 'bowl', colors: 6, put: [['burr', 1, 'dots', [[2, 7]]], ['box', 1, 'band', 4, 4, 0, 2]], goals: [['burr'], ['box']], kind: 'normal' },
  { shape: 'corners', colors: 5, put: [['burr', 1, 'dots', [[1, 7]]], ['patch', 1, 'band', 2, 4, 2, 3]], goals: [['burr'], ['patch']], kind: 'easy' },
  { shape: 'full9', colors: 6, put: [['burr', 1, 'band', 7, 8, 3, 3], ['lock', 1, 'band', 1, 1, 0, 2]], goals: [['burr'], ['lock']], kind: 'hard' },
  { shape: 'spool', colors: 5, put: [['burr', 1, 'dots', [[3, 4]]]], goals: [['burr'], C(3, 25)], kind: 'easy' },
  { shape: 'pillars', colors: 6, put: [['burr', 1, 'dots', [[3, 7]]], ['box', 1, 'band', 5, 5, 1, 2]], goals: [['burr'], ['box']], kind: 'normal' },
  { shape: 'frame', colors: 5, put: [['burr', 1, 'dots', [[3, 2]]], ['box', 1, 'ring', 6, 8, 1, 6]], goals: [['burr'], ['box']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['burr', 1, 'checker', 7, 8, 0], ['box', 2, 'rows', 5, 5], ['patch', 1, 'rows', 0, 1]], goals: [['burr'], ['box'], ['patch']], kind: 'hard' },
  { shape: 'vase', colors: 5, put: [['burr', 1, 'dots', [[1, 7]]], ['lock', 1, 'band', 3, 4, 3, 3]], goals: [['burr'], ['lock']], kind: 'easy' },
  // 61–70: thimbles
  { shape: 'full8', colors: 5, put: [['thimble', 1, 'dots', [[3, 0]]]], goals: [['thimble', 2]], thimbles: 1, kind: 'teach', tip: 'thimble' },
  { shape: 'full9', colors: 5, goals: [['thimble', 3]], thimbles: 1, kind: 'easy' },
  { shape: 'bowl', colors: 6, put: [['box', 1, 'rows', 3, 3]], goals: [['thimble', 3], ['box']], thimbles: 2, kind: 'normal' },
  { shape: 'tower', colors: 5, put: [['patch', 1, 'rows', 6, 8]], goals: [['thimble', 3], ['patch']], thimbles: 1, kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['stone', 1, 'band', 5, 5, 1, 2], ['lock', 1, 'band', 7, 7, 1, 2]], goals: [['thimble', 4], ['stone'], ['lock']], thimbles: 2, kind: 'hard' },
  { shape: 'spool', colors: 5, goals: [['thimble', 3], C(0, 25)], thimbles: 2, kind: 'easy' },
  { shape: 'twins', colors: 6, put: [['box', 1, 'band', 6, 6, 0, 1]], goals: [['thimble', 2], ['box']], thimbles: 2, kind: 'normal' },
  { shape: 'diamond', colors: 5, put: [['burr', 1, 'dots', [[0, 4]]]], goals: [['thimble', 3], ['burr']], thimbles: 1, kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['lock', 1, 'checker', 3, 5, 0], ['patch', 1, 'rows', 8, 8]], goals: [['thimble', 4], ['lock'], ['patch']], thimbles: 2, kind: 'hard' },
  { shape: 'heart', colors: 5, put: [['patch', 1, 'diamond', 3, 1]], goals: [['thimble', 2], ['patch']], thimbles: 1, kind: 'easy' },
  // 71–80: thicker obstacles
  { shape: 'full9', colors: 5, put: [['box', 3, 'band', 4, 5, 3, 3]], goals: [['box']], kind: 'normal', tip: 'box3' },
  { shape: 'full9', colors: 6, put: [['box', 3, 'band', 8, 8, 2, 3], ['box', 1, 'band', 7, 7, 0, 2]], goals: [['box']], kind: 'normal' },
  { shape: 'hourglass', colors: 5, put: [['patch', 2, 'rows', 6, 8], ['stone', 1, 'dots', [[2, 6]]]], goals: [['patch'], ['stone']], kind: 'easy' },
  { shape: 'corners', colors: 6, put: [['stone', 2, 'dots', [[1, 6], [2, 7]]], ['lock', 1, 'band', 3, 5, 3, 3]], goals: [['stone'], ['lock']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['box', 2, 'ring', 3, 6, 2, 5], ['patch', 2, 'band', 4, 5, 3, 3]], goals: [['box'], ['patch']], kind: 'hard' },
  { shape: 'fan', colors: 5, put: [['box', 2, 'rows', 4, 4], ['burr', 1, 'dots', [[3, 8]]]], goals: [['box'], ['burr']], kind: 'easy' },
  { shape: 'ladder', colors: 6, put: [['box', 1, 'rows', 3, 3], ['box', 1, 'band', 6, 6, 0, 1]], goals: [['box'], C(2, 20)], kind: 'normal' },
  { shape: 'island', colors: 5, put: [['patch', 1, 'rows', 5, 8], ['lock', 1, 'band', 1, 1, 0, 1]], goals: [['patch'], ['lock']], kind: 'normal' },
  { shape: 'full9', colors: 6, put: [['stone', 1, 'band', 6, 6, 1, 2], ['burr', 1, 'dots', [[0, 8]]], ['box', 1, 'band', 3, 3, 0, 2]], goals: [['stone'], ['burr'], ['box']], kind: 'hard' },
  { shape: 'wide7', colors: 5, put: [['patch', 1, 'checker', 0, 6, 1]], goals: [['patch'], C(1, 25)], kind: 'easy' },
];

// 81–120: mixes, made by rule from the pieces above so each chapter keeps its rhythm: easy, normal…, a hard one
// at 5 and 9 of every ten, the last of ten easy
const MIX_SHAPES = ['full9', 'bowl', 'corners', 'vase', 'diamond', 'tower', 'spool', 'pillars', 'frame', 'hourglass', 'twins', 'fan', 'ladder', 'tall10', 'cross', 'steps', 'arch', 'heart', 'island', 'narrow'];
const LIGHT_PUTS = [
  [['patch', 1, 'rows', 6, 8]],
  [['box', 1, 'band', 6, 7, 1, 2]],
  [['lock', 1, 'band', 3, 4, 2, 3]],
  [['stone', 1, 'dots', [[3, 5], [1, 7]]]],
  [['burr', 1, 'dots', [[1, 4]]]],
];
const MIX_PUTS = [
  [['box', 2, 'band', 7, 8, 1, 2], ['lock', 1, 'band', 2, 2, 1, 3]],
  [['patch', 1, 'rows', 5, 8], ['stone', 1, 'dots', [[2, 3]]]],
  [['burr', 1, 'dots', [[0, 6]]], ['box', 1, 'ring', 3, 5, 2, 5]],
  [['lock', 1, 'checker', 4, 6, 0], ['patch', 1, 'band', 6, 8, 3, 3]],
  [['stone', 1, 'dots', [[2, 5]]], ['box', 1, 'band', 8, 8, 0, 2], ['patch', 1, 'rows', 1, 2]],
  [['box', 3, 'band', 6, 7, 3, 3], ['lock', 1, 'cols', [0], 2, 4]],
  [['patch', 2, 'diamond', 4, 2]],
  [['burr', 1, 'dots', [[3, 7]]], ['stone', 1, 'band', 4, 4, 2, 2]],
  [['box', 1, 'checker', 5, 8, 1]],
  [['lock', 1, 'band', 3, 4, 0, 1], ['box', 2, 'corners', 2, 0]],
];
const KINDS = ['easy', 'normal', 'normal', 'normal', 'hard', 'normal', 'normal', 'normal', 'hard', 'easy'];
for (let n = 81; n <= 120; n++) {
  const k = n - 81, kind = KINDS[k % 10];
  const thimble = kind !== 'easy' && k % 7 === 3;
  let put = kind === 'easy' ? LIGHT_PUTS[(k >> 1) % LIGHT_PUTS.length] : MIX_PUTS[(k * 3) % MIX_PUTS.length];
  if (thimble) put = put.filter((p) => p[0] !== 'burr');   // thimbles and burrs together: too much luck
  const goals = elementsOf(build({ shape: MIX_SHAPES[(k * 7) % MIX_SHAPES.length], put })).map((e) => [e]);
  if (thimble) goals.unshift(['thimble', 2]);
  else if (k % 4 === 1) goals.push(C(k % (kind === 'easy' ? 5 : 6), 20 + (k % 3) * 5));
  PLAN.push({ shape: MIX_SHAPES[(k * 7) % MIX_SHAPES.length], colors: kind === 'easy' ? 5 : 6, put, goals, thimbles: thimble ? 2 : undefined, kind });
}
// Every tenth level is a boss: it closes a chapter of the map. The kitten knots buttons, the mouse packs them into
// boxes, the burr king turns them into burrs (he comes after the levels that teach burrs). Each next one has more hit points or is
// quicker at its mischief; `put` adds what the player has met by then.
const BOSSES = [
  { shape: 'hall', colors: 5, boss: { type: 'cat', hp: 16, every: 3, count: 1 } },
  { shape: 'cup', colors: 5, boss: { type: 'mouse', hp: 20, every: 3, count: 1 } },
  { shape: 'hall8', colors: 5, boss: { type: 'cat', hp: 24, every: 3, count: 2 }, put: [['patch', 1, 'band', 6, 7, 2, 3]] },
  { shape: 'gate', colors: 5, boss: { type: 'mouse', hp: 24, every: 3, count: 2 } },
  { shape: 'wings', colors: 6, boss: { type: 'cat', hp: 24, every: 2, count: 2 } },
  { shape: 'hall', colors: 5, boss: { type: 'burr', hp: 22, every: 4, count: 1 } },
  { shape: 'posts', colors: 6, boss: { type: 'mouse', hp: 22, every: 3, count: 2 } },
  { shape: 'cup', colors: 5, boss: { type: 'burr', hp: 28, every: 3, count: 1 }, put: [['box', 1, 'band', 6, 6, 1, 2]] },
  { shape: 'hall8', colors: 6, boss: { type: 'cat', hp: 32, every: 2, count: 3 } },
  { shape: 'gate', colors: 6, boss: { type: 'mouse', hp: 26, every: 3, count: 2 } },
  { shape: 'wings', colors: 6, boss: { type: 'burr', hp: 30, every: 3, count: 1 } },
  { shape: 'hall8', colors: 6, boss: { type: 'burr', hp: 34, every: 3, count: 2 }, put: [['patch', 1, 'band', 8, 9, 0, 3]] },
];
BOSSES.forEach((B, k) => { PLAN[k * 10 + 9] = { ...B, goals: [['boss']], kind: 'boss' }; });
PLAN.forEach((L, k) => { L.n = k + 1; });

// what each kind of level aims at: the casual bot's share of wins on the first try
export const TARGET = { teach: 0.97, easy: 0.88, normal: 0.75, hard: 0.5, boss: 0.7 };
