// The game's sounds, made of the kit's notes, noise bursts and knocks (kit/audio.js). A match is a wooden click with a
// note that climbs with every chain of the same move; each special has its own sound when it goes off.
import { note, burst, knock, semi, vary, haptic } from './kit/audio.js';

const LADDER = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];   // pentatonic
const step = (base, n) => semi(base, LADDER[Math.min(LADDER.length - 1, n)]);
let lastPop = 0, lastLand = 0, lastBoss = 0, lastOut = 0;
const now = () => performance.now();

export const sfx = {
  tap() { note(660, { type: 'triangle', vol: 0.12, dur: 0.1, lp: 2400 }); },
  pick() { note(880 * vary(0.02), { type: 'sine', vol: 0.06, dur: 0.05, lp: 3000 }); },
  swap() { burst({ type: 'bandpass', f0: 1800, f1: 900, q: 1.2, vol: 0.06, dur: 0.12 }); },
  bounce() { note(260, { type: 'triangle', vol: 0.1, dur: 0.14, to: 200, lp: 1200 }); },
  // chain: how many matches in a row in this move (0 for the first)
  pop(chain) {
    const t = now();
    if (t - lastPop < 40) return;   // many buttons at once: one sound
    lastPop = t;
    knock(0.45, { f: 420 * vary(0.04) });
    note(step(523, chain), { type: 'triangle', vol: 0.12, dur: 0.18, lp: 3200 });
    note(step(523, chain) * 2, { type: 'sine', vol: 0.04, dur: 0.22, delay: 0.02 });
  },
  made() {
    for (const [i, n] of [0, 7, 12].entries()) note(semi(784, n), { type: 'sine', vol: 0.08, dur: 0.25, delay: i * 0.05 });
    haptic(12);
  },
  line() { burst({ type: 'highpass', f0: 1200, f1: 5000, q: 0.6, vol: 0.14, dur: 0.28 }); note(600, { type: 'triangle', vol: 0.08, dur: 0.25, to: 1500, lp: 4000 }); haptic(15); },
  bomb() { knock(1, { f: 120 }); burst({ type: 'lowpass', f0: 900, f1: 200, vol: 0.25, dur: 0.4 }); haptic([20, 20, 30]); },
  fly() { for (let k = 0; k < 5; k++) note(1200 + k * 120, { type: 'sine', vol: 0.04, dur: 0.05, delay: k * 0.045 }); },
  rainbow() { for (let k = 0; k < 8; k++) note(step(523, k), { type: 'triangle', vol: 0.07, dur: 0.2, delay: k * 0.04, lp: 4000 }); haptic(25); },
  box() { knock(0.7, { f: 170 }); burst({ type: 'bandpass', f0: 700, q: 1, vol: 0.08, dur: 0.1 }); },
  dent() { knock(0.5, { f: 200 }); },
  tin() { note(1800 * vary(0.03), { type: 'triangle', vol: 0.06, dur: 0.3, lp: 5000 }); note(2700, { type: 'sine', vol: 0.03, dur: 0.4 }); },
  knot() { burst({ type: 'highpass', f0: 4000, q: 0.8, vol: 0.08, dur: 0.06 }); },
  patch() { burst({ type: 'bandpass', f0: 2500, f1: 1500, q: 2, vol: 0.06, dur: 0.12 }); },
  burr() { note(330, { type: 'triangle', vol: 0.1, dur: 0.12, to: 500, lp: 2000 }); },
  grow() { note(200, { type: 'sawtooth', vol: 0.05, dur: 0.25, to: 150, lp: 700 }); },
  thimble() { for (const [i, n] of [0, 4, 7, 12].entries()) note(semi(988, n), { type: 'sine', vol: 0.08, dur: 0.2, delay: i * 0.06 }); },
  land() {
    const t = now();
    if (t - lastLand < 80) return;
    lastLand = t;
    knock(0.18, { f: 300 * vary(0.05) });
  },
  shuffle() { for (let k = 0; k < 6; k++) burst({ type: 'bandpass', f0: 1500 + k * 200, q: 2, vol: 0.04, dur: 0.06, delay: k * 0.07 }); },
  win() { for (const [i, n] of [0, 4, 7, 12, 16].entries()) note(semi(523, n), { type: 'triangle', vol: 0.13, dur: 0.3, delay: i * 0.1, lp: 3000 }); haptic([20, 40, 20]); },
  star(k) { note(semi(784, [0, 4, 7][k] ?? 7), { type: 'sine', vol: 0.12, dur: 0.35 }); note(semi(1568, [0, 4, 7][k] ?? 7), { type: 'sine', vol: 0.04, dur: 0.4, delay: 0.02 }); },
  coin() { note(1568 * vary(0.02), { type: 'square', vol: 0.03, dur: 0.06, lp: 4000 }); note(2093, { type: 'square', vol: 0.03, dur: 0.1, delay: 0.05, lp: 4000 }); },
  lose() { for (const [i, n] of [7, 4, 0, -5].entries()) note(semi(330, n), { type: 'triangle', vol: 0.13, a: 0.01, dur: 0.32, delay: i * 0.15, lp: 1800 }); haptic(40); },
  // the boss: a thump and a squeak when it is hit, a whoosh when it throws, a slide down when it leaves
  bossHit() {
    const t = now();
    if (t - lastBoss < 60) return;
    lastBoss = t;
    knock(0.8, { f: 150 }); note(700 * vary(0.06), { type: 'triangle', vol: 0.08, dur: 0.12, to: 450, lp: 2600 }); haptic(10);
  },
  attack() { burst({ type: 'bandpass', f0: 500, f1: 2200, q: 1.5, vol: 0.12, dur: 0.35 }); note(300, { type: 'triangle', vol: 0.07, dur: 0.3, to: 600, lp: 1800 }); },
  bossOut() {
    const t = now();
    if (t - lastOut < 500) return;
    lastOut = t;
    note(900, { type: 'triangle', vol: 0.14, dur: 0.5, to: 180, lp: 2600 }); burst({ type: 'lowpass', f0: 1200, f1: 300, vol: 0.2, dur: 0.4 }); haptic([30, 30, 60]);
  },
  step() { for (let k = 0; k < 3; k++) knock(0.3, { f: 380 + k * 60, delay: 0.4 + k * 0.22 }); },
  buy() { for (const [i, n] of [0, 7, 12, 19].entries()) note(semi(659, n), { type: 'triangle', vol: 0.1, dur: 0.3, delay: i * 0.07, lp: 3500 }); haptic(20); },
};
