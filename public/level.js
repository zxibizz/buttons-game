// A level by its number, the stars for a win and the prices. After the last level of the table (levels.js) the levels
// go on without end: the tuned levels from 41 on again, mirrored every other round and with the goal colours turned,
// so they keep the share of wins they were tuned for (the bot played them with many seeds; a mirror or other colours
// change nothing for it).
import { LEVELS } from './levels.js';
import { parseShape } from './core.js';

export const COUNT = LEVELS.length;
const LOOP_FROM = 41;

export function levelAt(n) {
  let L = LEVELS[n - 1], mirror = false, turn = 0;
  if (!L) {
    const span = COUNT - LOOP_FROM + 1, k = n - COUNT - 1;
    L = LEVELS[LOOP_FROM - 1 + (k % span)];
    mirror = Math.floor(k / span) % 2 === 0;
    turn = n % L.colors;
  }
  const goals = L.goals.map(([k, c]) => (k[0] === 'c' && turn ? ['c' + ((Number(k.slice(1)) + turn) % L.colors), c] : [k, c]));
  return {
    n, kind: L.kind, hard: L.kind === 'hard', boss: L.boss || null,
    tip: L.boss ? 'boss.' + L.boss.type : n <= COUNT ? L.tip || null : null,   // (a boss's ways are told every time)
    shape: parseShape({ rows: L.rows, patch: L.patch }, mirror),
    colors: L.colors, goals, moves: L.moves, stars: L.stars, thimbles: L.thimbles,
  };
}

// stars for a win with `left` moves to spare
export const starsFor = (level, left) => (left >= level.stars[1] ? 3 : left >= level.stars[0] ? 2 : 1);

// coins: a win gives BASE, every move left a little (the finale turns them into lines), the first win of a level more,
// a boss more again
export const COINS = { base: 10, perMove: 2, first: 10, boss: 20, start: 150 };
export const PRICE = { more: 60, scissors: 40, bomb: 50, rainbow: 90 };
export const BOOSTS_FROM = 11;   // the boosters before a level, after the levels that teach the specials
export const MORE_MOVES = 5;

// what the map shows of a level without building its board: 'boss:<type>', 'hard' or ''
export function markOf(n) {
  let L = LEVELS[n - 1];
  if (!L) { const span = COUNT - LOOP_FROM + 1; L = LEVELS[LOOP_FROM - 1 + ((n - COUNT - 1) % span)]; }
  return L.boss ? 'boss:' + L.boss.type : L.kind === 'hard' ? 'hard' : '';
}
