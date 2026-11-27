// The map: the home screen. The levels are knots on a stitched path that winds up over pieces of fabric — a chapter
// is ten levels on one fabric, and its last level is a boss. The path is sewn as far as the player has come; a pin
// marks the level to play. The map is dragged with a finger (or the wheel); a tap on a level that is open plays it.
//
// Drawn by code on the game's canvas; lengths are CSS px. Nothing moves on its own for long: after a touch or a walk
// of the pin the map is alive for a few seconds (the pulse of the current level), then still, and no frame is drawn.
import { markOf } from './level.js';

const TAU = Math.PI * 2;
const CHAPTER = 10, ALIVE = 6;
const ease = (k) => 1 - (1 - k) * (1 - k);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// the fabrics of the chapters, in order, then again: [ground, pattern colour, pattern, accent of the knots]
const FABRICS = [
  ['#f6e3c5', '#e9a9a0', 'gingham', '#a8703c'],
  ['#cfe9dc', '#ffffff', 'dots', '#2f8f72'],
  ['#cfe2f7', '#9dc3ee', 'stripes', '#3f78c4'],
  ['#e9d9f5', '#c9a6e6', 'flowers', '#8a55c4'],
  ['#5f84b8', '#7fa0cc', 'denim', '#f5d58c'],
  ['#fbeab0', '#f2c95a', 'zigzag', '#c98a00'],
  ['#f9d4dc', '#f2a3b6', 'hearts', '#a8559a'],
  ['#cfe6b8', '#9cc97a', 'tartan', '#4f8f2f'],
  ['#fbd9bd', '#ffffff', 'dots', '#d9742a'],
  ['#bfe3e3', '#8fcaca', 'knit', '#2f6a69'],
  ['#ddd3f2', '#b9a8e6', 'stripes', '#6a55b8'],
  ['#3a4f7f', '#f5d58c', 'stars', '#f5bd2f'],
];

function tile(fab) {
  const [ground, col, kind] = fab, T = 96, cv = document.createElement('canvas');
  cv.width = cv.height = T;
  const c = cv.getContext('2d');
  c.fillStyle = ground; c.fillRect(0, 0, T, T);
  c.fillStyle = col; c.strokeStyle = col;
  if (kind === 'gingham') { c.globalAlpha = 0.45; c.fillRect(0, 0, T / 2, T); c.fillRect(0, 0, T, T / 2); }
  else if (kind === 'dots') { for (const [x, y] of [[24, 24], [72, 72]]) { c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); } }
  else if (kind === 'stripes') { c.fillRect(0, 0, 20, T); c.fillRect(48, 0, 20, T); }
  else if (kind === 'flowers') { for (const [x, y] of [[24, 24], [72, 72]]) { for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; c.beginPath(); c.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 7, 0, TAU); c.fill(); } c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.fillStyle = col; } }
  else if (kind === 'denim') { c.lineWidth = 3; c.globalAlpha = 0.5; for (let k = -T; k < T * 2; k += 12) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + T, T); c.stroke(); } }
  else if (kind === 'zigzag') { c.lineWidth = 8; c.lineJoin = 'miter'; for (const y of [20, 68]) { c.beginPath(); c.moveTo(-4, y + 12); for (let x = 0; x <= T; x += 24) { c.lineTo(x + 12, y - 12); c.lineTo(x + 24, y + 12); } c.stroke(); } }
  else if (kind === 'hearts') { for (const [x, y] of [[24, 26], [72, 74]]) { c.beginPath(); c.moveTo(x, y + 12); c.bezierCurveTo(x - 18, y - 2, x - 10, y - 16, x, y - 6); c.bezierCurveTo(x + 10, y - 16, x + 18, y - 2, x, y + 12); c.fill(); } }
  else if (kind === 'tartan') { c.globalAlpha = 0.5; c.fillRect(0, 16, T, 20); c.fillRect(16, 0, 20, T); c.globalAlpha = 0.9; c.fillRect(0, 70, T, 4); c.fillRect(70, 0, 4, T); }
  else if (kind === 'knit') { c.lineWidth = 5; c.lineCap = 'round'; for (let y = 0; y < T; y += 24) for (let x = 0; x < T; x += 24) { c.beginPath(); c.moveTo(x + 3, y + 4); c.lineTo(x + 12, y + 18); c.lineTo(x + 21, y + 4); c.stroke(); } }
  else if (kind === 'stars') { for (const [x, y, r] of [[22, 20, 7], [70, 60, 9], [36, 78, 5]]) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU - Math.PI / 2, q = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); } }
  c.globalAlpha = 0.3; c.fillStyle = ground; c.fillRect(0, 0, T, T);   // softer: the path and the levels come first
  return cv;
}
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU - Math.PI / 2, q = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath();
}
// a small seeded generator for the things lying about
function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createMap({ sprites }) {
  const M = { w: 0, h: 0, ui: 1, step: 84, amp: 100, anchor: 300, at: 1, to: null, vel: 0, level: 1 };
  const patterns = new Map();
  let aliveUntil = 0, time = 0, press = null, walk = null;

  function layout(win) {
    M.w = win.w; M.h = win.h; M.ui = win.ui || 1;
    M.step = 84 * M.ui;
    M.amp = Math.min(win.w * 0.27, 150 * M.ui);
    M.anchor = win.h * 0.54;
    patterns.clear();
  }
  const px = (t) => M.w / 2 + M.amp * Math.sin(t * 0.82 + 0.6);
  const py = (t) => M.anchor - (t - M.at) * M.step;
  const last = () => Math.ceil(M.level / CHAPTER) * CHAPTER + 3;   // a look into the next chapter
  const bound = (t) => clamp(t, 1.4, Math.max(1.4, last() - 1.5));
  const wake = () => { aliveUntil = time + ALIVE; };

  // the level the map shows as the one to play; jump: at once, else it glides there
  function focus(level, jump = true) {
    M.level = level;
    if (jump) { M.at = bound(level + 0.6); M.to = null; M.vel = 0; } else M.to = bound(level + 0.6);
    wake();
  }
  // the level to play as the page knows it: the map moves there only when it has changed (a look around the map is
  // kept when a card is closed or the window turns)
  function setLevel(level) { if (level !== M.level || !M.ready) { focus(level); M.ready = true; } else M.at = bound(M.at); }
  // the pin walks from a level just won to the next
  function walkTo(from, to) { walk = { from, to, at: time + 0.35 }; wake(); }

  function update(dt) {
    time += dt;
    if (press) return;
    if (M.to != null) {
      M.at += (M.to - M.at) * Math.min(1, dt * 5);
      if (Math.abs(M.to - M.at) < 0.005) { M.at = M.to; M.to = null; }
      wake();
    } else if (Math.abs(M.vel) > 0.05) {
      M.at = bound(M.at + M.vel * dt);
      M.vel *= Math.pow(0.04, dt);
      wake();
    } else M.vel = 0;
    if (walk && time > walk.at + 1.1) walk = null;
  }
  const live = () => time < aliveUntil || !!walk;

  // ---------- the finger ----------
  function down(x, y) { press = { x, y, y0: y, at0: M.at, moved: 0, t: time, lastY: y, lastT: time, v: 0 }; M.to = null; M.vel = 0; wake(); }
  function move(x, y) {
    if (!press) return;
    press.moved = Math.max(press.moved, Math.hypot(x - press.x, y - press.y0));
    M.at = bound(press.at0 + (y - press.y0) / M.step);
    const dt = time - press.lastT;
    if (dt > 0.001) { press.v = (y - press.lastY) / M.step / dt; press.lastY = y; press.lastT = time; }
    wake();
  }
  // returns the level tapped (an open one), 0 for none
  function up(x, y) {
    const p = press;
    press = null;
    if (!p) return 0;
    wake();
    if (p.moved > 8) { if (time - p.lastT < 0.08) M.vel = clamp(p.v, -30, 30); return 0; }
    return levelAt(x, y);
  }
  function wheel(dy) { M.to = null; M.vel = 0; M.at = bound(M.at - dy / M.step); wake(); }
  const radius = (n) => (markOf(n).startsWith('boss') ? 34 : 23) * M.ui;
  function levelAt(x, y) {
    const t = M.at + (M.anchor - y) / M.step;
    for (const n of [Math.round(t), Math.round(t) - 1, Math.round(t) + 1]) {
      if (n < 1 || n > M.level) continue;
      if (Math.hypot(x - px(n), y - py(n)) <= radius(n) + 12) return n;
    }
    return 0;
  }

  // ---------- drawing ----------
  function pattern(ctx, c) {
    const k = c % FABRICS.length;
    if (!patterns.has(k)) {
      const p = ctx.createPattern(tile(FABRICS[k]), 'repeat');
      if (p.setTransform) p.setTransform(new DOMMatrix().scale(0.5));
      patterns.set(k, p);
    }
    return patterns.get(k);
  }
  function draw(ctx, { best = {} } = {}) {
    const { w, h } = M, sp = sprites(), ui = M.ui, level = M.level;
    const tLo = M.at - (h - M.anchor) / M.step - 1, tHi = M.at + M.anchor / M.step + 1;
    // the fabrics, a chapter each
    const c0 = Math.max(0, Math.floor((tLo - 0.5) / CHAPTER)), c1 = Math.floor((tHi - 0.5) / CHAPTER);
    for (let c = c0; c <= c1; c++) {
      const top = py(c * CHAPTER + CHAPTER + 0.5), bottom = c === 0 ? h + 10 : py(c * CHAPTER + 0.5);
      ctx.save();
      ctx.translate(0, top);
      ctx.fillStyle = pattern(ctx, c); ctx.fillRect(0, 0, w, bottom - top + 1);
      ctx.restore();
      if (c * CHAPTER + 1 > level) { ctx.fillStyle = 'rgba(60,45,40,.3)'; ctx.fillRect(0, top, w, bottom - top + 1); }   // not reached yet
      // the seam to the next fabric
      ctx.fillStyle = 'rgba(60,30,10,.22)'; ctx.fillRect(0, top - 3, w, 6);
      ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 2.5; ctx.setLineDash([9, 7]);
      ctx.beginPath(); ctx.moveTo(0, top - 7); ctx.lineTo(w, top - 7); ctx.moveTo(0, top + 7); ctx.lineTo(w, top + 7); ctx.stroke();
      ctx.setLineDash([]);
      // things lying about, away from the path
      if (sp) {
        const r = rnd(c * 7919 + 13), kinds = [sp.btn, sp.btn, sp.btn, sp.spoolV, sp.yarn, sp.fly];
        for (let k = 0; k < 7; k++) {
          const t = c * CHAPTER + 1.2 + k * 1.33 + r() * 0.4, y = py(t), side = px(t) > w / 2 ? -1 : 1;
          const x = clamp(px(t) + side * (95 + r() * 60) * ui, 26 * ui, w - 26 * ui), set = kinds[Math.floor(r() * kinds.length)];
          const img = set[Math.floor(r() * 6)], size = (34 + r() * 16) * ui, rot = (r() - 0.5) * 1.2;
          if (y < -60 || y > h + 60) continue;
          ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = 0.92; ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    }
    // the path: its bed, then the stitches as far as the player has come, faint beyond
    const line = (a, b) => { ctx.beginPath(); for (let t = a; t <= b + 0.001; t += 0.08) ctx.lineTo(px(t), py(t)); ctx.stroke(); };
    const from = Math.max(0.4, tLo), sewn = clamp(walk ? walkT() : level, from, tHi);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(60,30,10,.2)'; ctx.lineWidth = 15 * ui; line(from, Math.min(tHi, last() + 1));
    ctx.setLineDash([11 * ui, 9 * ui]);
    ctx.strokeStyle = 'rgba(255,250,240,.45)'; ctx.lineWidth = 3.5 * ui; line(sewn, Math.min(tHi, last() + 1));
    ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 6 * ui; if (sewn > from) line(from, sewn);
    ctx.setLineDash([]);
    // the levels
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let n = Math.max(1, Math.floor(tLo)); n <= Math.min(Math.ceil(tHi), last()); n++) {
      const x = px(n), y = py(n), mark = markOf(n), boss = mark.startsWith('boss') ? mark.slice(5) : null;
      const r = radius(n), done = n < level, cur = n === level, open = n <= level;
      const accent = FABRICS[Math.floor((n - 1) / CHAPTER) % FABRICS.length][3];
      if (cur) {   // a pulse around the level to play
        const q = (time * 0.8) % 1;
        ctx.strokeStyle = `rgba(255,210,63,${0.8 * (1 - q)})`; ctx.lineWidth = 5 * ui;
        ctx.beginPath(); ctx.arc(x, y, r + 5 * ui + q * 16 * ui, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(40,20,5,.3)'; ctx.beginPath(); ctx.arc(x + 1, y + 4 * ui, r, 0, TAU); ctx.fill();
      ctx.fillStyle = !open ? '#b9b2ab' : cur ? '#ffd23f' : '#fffaf0';
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.lineWidth = 4 * ui; ctx.strokeStyle = !open ? '#8f8882' : mark === 'hard' ? '#d23a3a' : cur ? '#d9a900' : accent;
      ctx.beginPath(); ctx.arc(x, y, r - 2 * ui, 0, TAU); ctx.stroke();
      if (boss && sp) {
        const s = r * 2.5;
        ctx.globalAlpha = open ? 1 : 0.45;
        ctx.drawImage(sp.face[boss], x - s / 2, y - s / 2 - r * 0.08, s, s);
        ctx.globalAlpha = 1;
        // its number on a tag below
        ctx.fillStyle = open ? '#3b2414' : '#6f6862'; ctx.beginPath(); ctx.roundRect(x - 17 * ui, y + r - 7 * ui, 34 * ui, 18 * ui, 9 * ui); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 ${12 * ui}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        ctx.fillText(String(n), x, y + r + 2.5 * ui);
      } else {
        ctx.fillStyle = !open ? '#7d7670' : mark === 'hard' ? '#c0392b' : '#3b2414';
        ctx.font = `800 ${(n > 99 ? 15 : 18) * ui}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        ctx.fillText(String(n), x, y + 1);
      }
      if (done) {   // the stars it was won with
        const got = best[n] || 0, sy = y + r + (boss ? 21 : 10) * ui;
        for (let k = 0; k < 3; k++) {
          star(ctx, x + (k - 1) * 13 * ui, sy + (k === 1 ? 2 * ui : 0), 6.5 * ui);
          ctx.fillStyle = k < got ? '#f5b400' : 'rgba(59,36,20,.25)'; ctx.fill();
          if (k < got) { ctx.strokeStyle = '#a87400'; ctx.lineWidth = 1; ctx.stroke(); }
        }
      }
    }
    // the pin over the level to play (walking there after a win)
    const t = walk ? walkT() : level, bob = Math.sin(time * 3.2) * 3 * ui, hop = walk ? Math.abs(Math.sin((t - walk.from) * Math.PI * 2)) * 10 * ui : 0;
    const x = px(t), y = py(t) - radius(Math.round(t)) - 6 * ui + bob - hop;
    ctx.strokeStyle = '#8f98a6'; ctx.lineWidth = 3 * ui; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 24 * ui); ctx.stroke();
    const g = ctx.createRadialGradient(x - 3 * ui, y - 31 * ui, 1, x, y - 28 * ui, 10 * ui);
    g.addColorStop(0, '#ff9aa0'); g.addColorStop(1, '#d23a48');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 28 * ui, 9 * ui, 0, TAU); ctx.fill();
    // shade under the title and the play button, so they read on any fabric
    let sh = ctx.createLinearGradient(0, 0, 0, 170 * ui);
    sh.addColorStop(0, 'rgba(50,25,10,.5)'); sh.addColorStop(1, 'rgba(50,25,10,0)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, w, 170 * ui);
    sh = ctx.createLinearGradient(0, h - 230 * ui, 0, h);
    sh.addColorStop(0, 'rgba(50,25,10,0)'); sh.addColorStop(1, 'rgba(50,25,10,.55)');
    ctx.fillStyle = sh; ctx.fillRect(0, h - 230 * ui, w, 230 * ui);
  }
  const walkT = () => walk.from + (walk.to - walk.from) * ease(clamp((time - walk.at) / 0.8, 0, 1));

  return { M, layout, focus, setLevel, walkTo, update, live, down, move, up, wheel, draw, levelAt, pos: (n) => [px(n), py(n)] };
}
