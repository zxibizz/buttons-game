#!/usr/bin/env node
// Tunes the levels of tools/plan.mjs with the bots and writes public/levels.js and tools/tune-report.md.
//
//   node tools/tune.mjs              all levels, in a thread per core (a few minutes)
//   node tools/tune.mjs 21 30        levels 21 to 30 only (or a list: 29,57,67); the others keep their last result
//                                    (tools/tune-results.json)
//
// For each level the casual bot (bot.js) plays it many times with no move limit; how many moves each game needed gives the
// share of wins for every move limit at once. The limit is the smallest with the share the level's kind aims at
// (plan.mjs TARGET). Stars: two for the moves the bot had left in half of its wins, three for a fifth of them.
// A level is flagged (and the report says why) when luck decides it rather than the player (casual hardly beats
// random), when the board often has to be mixed, when the goals come all at once at the start or the end, or when
// lost games end far from the goal.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN, TARGET, build, elementsOf, problems } from './plan.mjs';
import { Game, parseShape, rng } from '../public/core.js';
import { pick } from '../public/bot.js';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const CAP = 120;                         // moves a bot may take at most in one game
const RUNS = { casual: 240, random: 120, greedy: 80 };
const MIN_MOVES = 10, MAX_MOVES = 40;

const progress = (g) => g.goals.reduce((a, x) => a + Math.min(1, x.got / Math.max(1, x.n)), 0) / g.goals.length;

// one game of a bot with no move limit: the moves it needed (Infinity if never) and its progress after each move
export function playOut(level, seed, how) {
  const g = new Game({ ...level, moves: CAP }, seed, { record: false });
  const r = rng(seed ^ 0x9e3779b9), prog = [0];
  while (!g.done && !g.lost) {
    const m = pick(g, how, r.next);
    if (!m) break;
    g.play(m);
    prog.push(progress(g));
  }
  return { need: g.done ? g.used : Infinity, prog, shuffles: g.shuffles };
}

export function gameLevel(L) {
  const t = build(L);
  return { shape: parseShape(t), colors: L.colors, goals: L.goals, thimbles: L.thimbles, boss: L.boss, t };
}

function tuneOne(L) {
  const level = gameLevel(L), res = {};
  for (const how of Object.keys(RUNS)) res[how] = Array.from({ length: RUNS[how] }, (_, k) => playOut(level, 1000 + k * 7919 + L.n * 104729, how));
  const share = (runs, M) => runs.filter((x) => x.need <= M).length / runs.length;
  const target = TARGET[L.kind];
  let M = MIN_MOVES;
  while (M < MAX_MOVES && share(res.casual, M) < target) M++;
  const lefts = res.casual.filter((x) => x.need <= M).map((x) => M - x.need).sort((a, b) => a - b);
  const q = (p) => (lefts.length ? lefts[Math.min(lefts.length - 1, Math.floor(p * lefts.length))] : 0);
  const s2 = Math.max(1, q(0.5)), s3 = Math.max(s2 + 1, q(0.8));
  const at = (runs, m) => runs.map((x) => x.prog[Math.min(m, x.prog.length - 1)]).sort((a, b) => a - b);
  const mid = at(res.casual, M >> 1), half = mid[mid.length >> 1];
  const losses = res.casual.filter((x) => x.need > M), farLoss = losses.length ? losses.reduce((a, x) => a + x.prog[Math.min(M, x.prog.length - 1)], 0) / losses.length : 1;
  const out = {
    n: L.n, kind: L.kind, moves: M, stars: [s2, s3],
    casual: share(res.casual, M), random: share(res.random, M), greedy: share(res.greedy, M),
    half, farLoss, shuffles: res.casual.reduce((a, x) => a + x.shuffles, 0) / res.casual.length,
    elements: elementsOf(level.t), flags: [],
  };
  if (out.casual < target - 0.02) out.flags.push(`too hard: ${pct(out.casual)} at ${MAX_MOVES} moves`);
  if (L.kind !== 'teach' && out.casual - out.random < 0.2) out.flags.push(`luck: random wins ${pct(out.random)}`);
  if (out.greedy < out.casual - 0.08) out.flags.push(`greedy below casual (${pct(out.greedy)})`);
  if (out.shuffles > 1) out.flags.push(`mixed ${out.shuffles.toFixed(1)} times a game`);
  if (half < 0.2) out.flags.push(`slow start: ${pct(half)} done at half the moves`);
  if (half > 0.85 && (L.kind === 'normal' || L.kind === 'hard')) out.flags.push(`early: ${pct(half)} done at half the moves`);
  if (farLoss < 0.5 && losses.length >= 5) out.flags.push(`losses end far from the goal (${pct(farLoss)} done)`);
  out.flags.push(...problems(L));
  return out;
}
const pct = (v) => Math.round(v * 100) + '%';

const direct = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (!isMainThread) {
  parentPort.on('message', (n) => parentPort.postMessage(tuneOne(PLAN[n - 1])));
} else if (direct) {
  // levels: none (all), "21 30" (a range) or "29,57,67" (a list)
  const arg = process.argv.slice(2), list = arg[0] && arg[0].includes(',') ? arg[0].split(',').map(Number) : null;
  const [a, b] = list ? [] : arg.map(Number);
  const partial = !!(list || a);
  const todo = PLAN.filter((L) => (list ? list.includes(L.n) : L.n >= (a || 1) && L.n <= (b || a || PLAN.length))).map((L) => L.n);
  const results = new Map();
  const t0 = Date.now();
  await new Promise((done) => {
    const workers = Array.from({ length: Math.min(os.cpus().length, todo.length) }, () => new Worker(fileURLToPath(import.meta.url)));
    let next = 0, left = todo.length;
    const feed = (w) => { if (next < todo.length) w.postMessage(todo[next++]); else w.terminate(); };
    for (const w of workers) {
      w.on('message', (r) => {
        results.set(r.n, r);
        process.stderr.write(`\r${results.size}/${todo.length} levels, ${Math.round((Date.now() - t0) / 1000)} s`);
        feed(w);
        if (--left === 0) done();
      });
      w.on('error', (e) => { console.error(e); process.exit(1); });
      feed(w);
    }
  });
  process.stderr.write('\n');
  // every level's last result is kept in tools/tune-results.json; a run of some levels updates theirs
  const RES = path.join(ROOT, 'tools/tune-results.json');
  const all = fs.existsSync(RES) ? JSON.parse(fs.readFileSync(RES, 'utf8')) : {};
  for (const [n, r] of results) all[n] = r;
  fs.writeFileSync(RES, JSON.stringify(all, null, 0).replace(/},"/g, '},\n"') + '\n');
  const rows = todo.map((n) => results.get(n));
  const line = (r) => `| ${r.n} | ${r.kind} | ${r.moves} | ${r.stars.join('/')} | ${pct(r.random)} | ${pct(r.casual)} | ${pct(r.greedy)} | ${pct(r.half)} | ${r.elements.join(', ') || '—'} | ${r.flags.join('; ') || ''} |`;
  const table = ['| № | kind | moves | stars | random | casual | greedy | at half | obstacles | flags |', '|---|---|---|---|---|---|---|---|---|---|', ...rows.map(line)].join('\n');
  console.log(table);
  const flagged = rows.filter((r) => r.flags.length);
  console.log(`\n${flagged.length} of ${rows.length} flagged`);
  const missing = PLAN.filter((L) => !all[L.n]).map((L) => L.n);
  if (missing.length) { console.log(`not tuned yet: ${missing.join(' ')} — levels.js not written`); process.exit(partial ? 0 : 1); }
  for (const L of PLAN) results.set(L.n, all[L.n]);
  const allRows = PLAN.map((L) => all[L.n]);
  const allTable = ['| № | kind | moves | stars | random | casual | greedy | at half | obstacles | flags |', '|---|---|---|---|---|---|---|---|---|---|', ...allRows.map(line)].join('\n');
  const allFlagged = allRows.filter((r) => r.flags.length);
  // public/levels.js: the boards written out, so the game needs nothing of the plan
  const levels = PLAN.map((L) => {
    const r = results.get(L.n), t = build(L);
    const o = { n: L.n, kind: L.kind, rows: t.rows };
    if (t.patch) o.patch = t.patch;
    Object.assign(o, { colors: L.colors, goals: L.goals, moves: r.moves, stars: r.stars });
    if (L.thimbles) o.thimbles = L.thimbles;
    if (L.boss) o.boss = L.boss;
    if (L.tip) o.tip = L.tip;
    return o;
  });
  const js = `// Written by tools/tune.mjs from tools/plan.mjs — do not edit by hand; change the plan and run the tuner.
// Each level: its board (rows, and patch layers), colours, goals, the move limit and the moves left for 2 and 3 stars.
export const LEVELS = [\n${levels.map((o) => '  ' + JSON.stringify(o)).join(',\n')},\n];\n`;
  fs.writeFileSync(path.join(ROOT, 'public/levels.js'), js);
  const report = `# Level tuning\n\nWritten by \`node tools/tune.mjs\` (${new Date().toISOString().slice(0, 10)}): each level played ${RUNS.casual} times by the casual bot (the moves are tuned on it), ${RUNS.random} by random, ${RUNS.greedy} by greedy; shares are wins within the move limit. "at half" — the median share of the goals done at half the moves.\n\n${allTable}\n\n${allFlagged.length} of ${allRows.length} flagged.\n`;
  fs.writeFileSync(path.join(ROOT, 'tools/tune-report.md'), report);
  console.log(`public/levels.js: ${levels.length} levels, ${Math.round((Date.now() - t0) / 1000)} s`);
}
