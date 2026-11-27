// Players for the level tuner, the tests and the hint. Each looks at every move there is:
//   random — any move (a child poking at the board);
//   greedy — plays each move on a copy and takes the one that helps the goals most right away; the copy has its own
//            seed, so it can't see what will really fall in;
//   casual — as greedy, but takes any of the three best moves: a person sees a good move, not always the best one;
//   smart  — as greedy, but each move is tried on three copies and the results averaged (less fooled by one lucky fall).
// The levels are tuned on casual (tools/tune.mjs); random and greedy check that a level depends on the player, not luck.
import { K } from './core.js';

const W_GOAL = { box: 3, stone: 4, lock: 3, patch: 3, burr: 4, thimble: 14, boss: 3 };
const W_SPECIAL = { [K.LINE_H]: 4, [K.LINE_V]: 4, [K.FLY]: 3, [K.BOMB]: 6, [K.RAINBOW]: 9 };

// how good a position is for the goals still open
export function value(g) {
  if (g.done) return 1e6 - g.used;
  let v = 0;
  for (const x of g.goals) v += (W_GOAL[x.k] || 1) * Math.min(x.got, x.n);
  const wantThimble = g.goals.some((x) => x.k === 'thimble' && x.got < x.n);
  for (let i = 0; i < g.N; i++) {
    const k = g.kind[i];
    if (W_SPECIAL[k]) v += W_SPECIAL[k];
    else if (k === K.BURR) v -= 2;
    else if (k === K.THIMBLE && wantThimble) v += ((i / g.W) | 0) * 1.5;
  }
  if (g.lost) v -= 1000;
  return v;
}

export function pick(g, how = 'greedy', r = Math.random) {
  const moves = g.allMoves();
  if (!moves.length) return null;
  if (how === 'random') return moves[Math.floor(r() * moves.length)];
  const tries = how === 'smart' ? 3 : 1, base = value(g);
  const scored = moves.map((m) => {
    let v = 0;
    for (let k = 0; k < tries; k++) {
      const c = g.clone(Math.floor(r() * 4294967296));
      c.play(m);
      v += value(c) - base;
    }
    return { m, v: v / tries + r() * 1e-6 };   // the tiny jitter breaks ties at random
  });
  scored.sort((a, b) => b.v - a.v);
  if (how === 'casual') return scored[Math.floor(r() * Math.min(3, scored.length))].m;
  return scored[0].m;
}

// the hint: the move greedy would make
export const hintMove = (g, r = Math.random) => pick(g, 'greedy', r);
