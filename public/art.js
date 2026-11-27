// The drawings: every thing on the board drawn by code into a sprite of S × S device pixels, once per size.
// The theme is a sewing box: buttons of six shapes and colours (told apart by shape too, not only colour), spools of
// thread (lines), butterfly brooches (flies), balls of yarn (bombs), a rainbow button; little boxes with ribbons,
// tins, thread knots, burrs, thimbles; fabric patches under the cells.
import { K } from './core.js';

export const COLORS = ['#e8505b', '#f5bd2f', '#4fb35a', '#3f8ee0', '#9a62d6', '#f07f2e'];
export const LIGHT = ['#ffb0b4', '#ffe9a6', '#b7efb7', '#b5d8ff', '#dcc2ff', '#ffc89a'];
export const DARK = ['#9e2632', '#a87400', '#23722f', '#1d579a', '#5c2d99', '#a5470d'];

const TAU = Math.PI * 2;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (c, to, k) => { const a = hex(c), b = hex(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`; };

// the outline of each button shape, in a box of size s around (0, 0)
function shapePath(ctx, c, s) {
  const r = s / 2;
  ctx.beginPath();
  if (c === 0) ctx.arc(0, 0, r, 0, TAU);                                 // round
  else if (c === 1) {                                                    // flower
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.34, 0, TAU); }
    ctx.moveTo(r * 0.75, 0); ctx.arc(0, 0, r * 0.75, 0, TAU);
  } else if (c === 2) ctx.roundRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8, r * 0.42);   // square
  else if (c === 3) {                                                    // heart
    const k = r * 1.02;
    ctx.moveTo(0, k * 0.92);
    ctx.bezierCurveTo(-k * 1.25, k * 0.05, -k * 0.95, -k * 1.0, 0, -k * 0.42);
    ctx.bezierCurveTo(k * 0.95, -k * 1.0, k * 1.25, k * 0.05, 0, k * 0.92);
  } else if (c === 4) {                                                  // drop / leaf
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 0.95, -r * 0.2, r * 0.85, r, 0, r);
    ctx.bezierCurveTo(-r * 0.85, r, -r * 0.95, -r * 0.2, 0, -r);
  } else {                                                               // hexagon, rounded
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6, x = Math.cos(a) * r, y = Math.sin(a) * r; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.closePath();
  }
}

function holes(ctx, s, n, color, thread) {
  const d = s * 0.11, hr = s * 0.055;
  const pts = n === 2 ? [[-d, 0], [d, 0]] : [[-d, -d], [d, -d], [-d, d], [d, d]];
  if (thread) {
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = s * 0.035; ctx.lineCap = 'round';
    ctx.beginPath();
    if (n === 4) { ctx.moveTo(-d, -d); ctx.lineTo(d, d); ctx.moveTo(d, -d); ctx.lineTo(-d, d); } else { ctx.moveTo(-d, 0); ctx.lineTo(d, 0); }
    ctx.stroke();
  }
  for (const [x, y] of pts) {
    ctx.fillStyle = mix(color, '#000000', 0.55);
    ctx.beginPath(); ctx.arc(x, y, hr, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.arc(x + hr * 0.25, y + hr * 0.35, hr * 0.45, 0, TAU); ctx.fill();
  }
}

// a sprite canvas of S device pixels; draw gets the context with (0, 0) at the middle and the unit of S
function sprite(S, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.translate(S / 2, S / 2);
  draw(ctx, S);
  return cv;
}

function shadow(ctx, S, w = 0.36, dy = 0.06) {
  ctx.fillStyle = 'rgba(20,10,5,.28)';
  ctx.beginPath(); ctx.ellipse(0, S * dy + S * 0.02, S * w, S * w * 0.95, 0, 0, TAU); ctx.fill();
}

export function drawButton(ctx, S, c) {
  const s = S * 0.8, col = COLORS[c];
  ctx.save(); ctx.translate(S * 0.01, S * 0.05); shapePath(ctx, c, s); ctx.fillStyle = 'rgba(20,10,5,.3)'; ctx.fill(c === 1 ? 'nonzero' : 'nonzero'); ctx.restore();
  shapePath(ctx, c, s);
  const g = ctx.createRadialGradient(-s * 0.18, -s * 0.22, s * 0.05, 0, 0, s * 0.62);
  g.addColorStop(0, LIGHT[c]); g.addColorStop(0.45, col); g.addColorStop(1, DARK[c]);
  ctx.fillStyle = g; ctx.fill();
  // the rim and the dish in the middle
  ctx.save();
  shapePath(ctx, c, s * 0.7);
  ctx.fillStyle = mix(col, '#000000', 0.12); ctx.fill();
  ctx.strokeStyle = mix(col, '#ffffff', 0.35); ctx.lineWidth = S * 0.02; ctx.stroke();
  ctx.restore();
  holes(ctx, S, c === 1 || c === 4 ? 2 : 4, col, c === 0 || c === 3);
  // a shine on the top left
  ctx.fillStyle = 'rgba(255,255,255,.45)';
  ctx.beginPath(); ctx.ellipse(-s * 0.2, -s * 0.28, s * 0.13, s * 0.06, -0.6, 0, TAU); ctx.fill();
}

// a spool of thread: the wound thread in the colour between two wooden ends; arrows show which way it clears
export function drawSpool(ctx, S, c, vertical) {
  ctx.save();
  if (!vertical) ctx.rotate(Math.PI / 2);
  const w = S * 0.56, h = S * 0.78, end = S * 0.1;
  ctx.fillStyle = 'rgba(20,10,5,.28)';
  ctx.beginPath(); ctx.roundRect(-w / 2 + S * 0.03, -h / 2 + S * 0.05, w, h, S * 0.08); ctx.fill();
  // thread
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, DARK[c]); g.addColorStop(0.35, LIGHT[c]); g.addColorStop(0.6, COLORS[c]); g.addColorStop(1, DARK[c]);
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.4, -h / 2 + end, w * 0.8, h - 2 * end);
  ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = S * 0.012;
  for (let y = -h / 2 + end + S * 0.04; y < h / 2 - end; y += S * 0.045) { ctx.beginPath(); ctx.moveTo(-w * 0.4, y); ctx.lineTo(w * 0.4, y + S * 0.015); ctx.stroke(); }
  // wooden ends
  for (const y of [-h / 2, h / 2 - end]) {
    const wg = ctx.createLinearGradient(0, y, 0, y + end);
    wg.addColorStop(0, '#f0c98f'); wg.addColorStop(1, '#b07b3e');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.roundRect(-w / 2, y, w, end, end * 0.45); ctx.fill();
  }
  // arrows out of both ends
  ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(60,30,10,.45)'; ctx.lineWidth = S * 0.018;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, sgn * S * 0.5); ctx.lineTo(-S * 0.09, sgn * S * 0.4); ctx.lineTo(S * 0.09, sgn * S * 0.4); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// a butterfly brooch
export function drawButterfly(ctx, S, c, flap = 1) {
  ctx.save();
  ctx.translate(0, S * 0.02);
  shadow(ctx, S, 0.3, 0.1);
  for (const sgn of [-1, 1]) {
    ctx.save(); ctx.scale(sgn * flap, 1);
    const g = ctx.createRadialGradient(S * 0.15, -S * 0.1, S * 0.02, S * 0.2, -S * 0.05, S * 0.32);
    g.addColorStop(0, LIGHT[c]); g.addColorStop(1, COLORS[c]);
    ctx.fillStyle = g; ctx.strokeStyle = DARK[c]; ctx.lineWidth = S * 0.025;
    ctx.beginPath(); ctx.ellipse(S * 0.2, -S * 0.12, S * 0.2, S * 0.17, -0.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(S * 0.15, S * 0.15, S * 0.14, S * 0.12, 0.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.arc(S * 0.24, -S * 0.14, S * 0.05, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#4a3020';
  ctx.beginPath(); ctx.ellipse(0, 0, S * 0.045, S * 0.24, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#4a3020'; ctx.lineWidth = S * 0.02; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -S * 0.2); ctx.quadraticCurveTo(-S * 0.08, -S * 0.36, -S * 0.13, -S * 0.36); ctx.moveTo(0, -S * 0.2); ctx.quadraticCurveTo(S * 0.08, -S * 0.36, S * 0.13, -S * 0.36); ctx.stroke();
  ctx.fillStyle = '#ffe9a6';
  ctx.beginPath(); ctx.arc(0, -S * 0.06, S * 0.03, 0, TAU); ctx.arc(0, S * 0.06, S * 0.03, 0, TAU); ctx.fill();
  ctx.restore();
}

// a ball of yarn
export function drawYarn(ctx, S, c) {
  const r = S * 0.38;
  shadow(ctx, S, 0.37, 0.07);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, LIGHT[c]); g.addColorStop(0.55, COLORS[c]); g.addColorStop(1, DARK[c]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip();
  ctx.lineWidth = S * 0.022; ctx.strokeStyle = mix(COLORS[c], '#ffffff', 0.35);
  for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(k * r * 0.18, 0, r * 0.5, r * 1.1, 0.5, 0, TAU); ctx.stroke(); }
  ctx.strokeStyle = mix(COLORS[c], '#000000', 0.25);
  for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(0, k * r * 0.22, r * 1.1, r * 0.35, -0.3, 0, Math.PI); ctx.stroke(); }
  ctx.restore();
  // the loose end
  ctx.strokeStyle = COLORS[c]; ctx.lineWidth = S * 0.03; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r * 0.6, r * 0.7); ctx.bezierCurveTo(r * 1.0, r * 0.9, r * 0.9, r * 1.2, r * 1.25, r * 1.15); ctx.stroke();
}

export function drawRainbow(ctx, S) {
  const r = S * 0.4;
  shadow(ctx, S, 0.4, 0.06);
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = COLORS[k];
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, (k / 6) * TAU - Math.PI / 2, ((k + 1) / 6) * TAU - Math.PI / 2); ctx.closePath(); ctx.fill();
  }
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = S * 0.025; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, TAU); ctx.stroke();
  holes(ctx, S, 4, '#b08060', false);
}

// a little cardboard box; a ribbon at 2 layers, a bow too at 3
export function drawBox(ctx, S, hp) {
  const w = S * 0.84, r = S * 0.1;
  ctx.fillStyle = 'rgba(20,10,5,.3)'; ctx.beginPath(); ctx.roundRect(-w / 2 + S * 0.02, -w / 2 + S * 0.05, w, w, r); ctx.fill();
  const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  g.addColorStop(0, '#e9c48e'); g.addColorStop(1, '#c39058');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, w, w, r); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-w / 2 + r * 0.5, -w / 2 + S * 0.2, w - r, S * 0.03);
  ctx.strokeStyle = 'rgba(90,50,20,.35)'; ctx.lineWidth = S * 0.02;
  ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, w, w, r); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-w / 2, -w / 2 + S * 0.2); ctx.lineTo(w / 2, -w / 2 + S * 0.2); ctx.stroke();
  if (hp >= 2) {
    ctx.fillStyle = hp >= 3 ? '#d94c74' : '#e57fa0';
    ctx.fillRect(-S * 0.06, -w / 2, S * 0.12, w);
    ctx.fillRect(-w / 2, -S * 0.06, w, S * 0.12);
  }
  if (hp >= 3) {
    ctx.fillStyle = '#c23560';
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sgn * S * 0.13, -S * 0.02, S * 0.13, S * 0.08, sgn * 0.5, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, S * 0.07, 0, TAU); ctx.fill();
  }
}

// a heavy tin: only a blast moves it
export function drawTin(ctx, S, hp) {
  const w = S * 0.82, r = S * 0.2;
  ctx.fillStyle = 'rgba(20,10,5,.35)'; ctx.beginPath(); ctx.roundRect(-w / 2 + S * 0.02, -w / 2 + S * 0.05, w, w, r); ctx.fill();
  const g = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  g.addColorStop(0, hp > 1 ? '#a7b1bd' : '#d6dde5'); g.addColorStop(0.5, hp > 1 ? '#7d8896' : '#aeb8c4'); g.addColorStop(1, hp > 1 ? '#5c6672' : '#87929f');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, w, w, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = S * 0.025;
  ctx.beginPath(); ctx.roundRect(-w / 2 + S * 0.08, -w / 2 + S * 0.08, w - S * 0.16, w - S * 0.16, r * 0.6); ctx.stroke();
  if (hp > 1) { ctx.fillStyle = '#4b5561'; ctx.fillRect(-w / 2, -S * 0.05, w, S * 0.1); }
  ctx.fillStyle = 'rgba(40,45,55,.55)';
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.arc(x * w * 0.32, y * w * 0.32, S * 0.03, 0, TAU); ctx.fill(); }
}

// a thread knot over a button
export function drawKnot(ctx, S) {
  ctx.lineCap = 'round';
  for (const [col, wdt] of [['rgba(60,30,10,.35)', 0.075], ['#fff4dc', 0.05]]) {
    ctx.strokeStyle = col; ctx.lineWidth = S * wdt;
    ctx.beginPath();
    ctx.moveTo(-S * 0.42, -S * 0.3); ctx.quadraticCurveTo(0, -S * 0.05, S * 0.42, S * 0.32);
    ctx.moveTo(S * 0.42, -S * 0.3); ctx.quadraticCurveTo(0, -S * 0.05, -S * 0.42, S * 0.32);
    ctx.moveTo(-S * 0.44, S * 0.02); ctx.quadraticCurveTo(0, S * 0.12, S * 0.44, S * 0.0);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff4dc'; ctx.strokeStyle = 'rgba(60,30,10,.4)'; ctx.lineWidth = S * 0.02;
  ctx.beginPath(); ctx.arc(0, S * 0.02, S * 0.09, 0, TAU); ctx.fill(); ctx.stroke();
}

// a burr: a green ball of hooks with a cheeky face
export function drawBurr(ctx, S) {
  const r = S * 0.3;
  shadow(ctx, S, 0.34, 0.07);
  ctx.strokeStyle = '#2f6b1e'; ctx.lineWidth = S * 0.035; ctx.lineCap = 'round';
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU, a2 = a + 0.25;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.quadraticCurveTo(Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45, Math.cos(a2) * r * 1.35, Math.sin(a2) * r * 1.35); ctx.stroke();
  }
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#9ad35a'); g.addColorStop(1, '#3f8a24');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff';
  for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sgn * r * 0.35, -r * 0.1, r * 0.2, r * 0.24, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#1d3a10';
  for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.arc(sgn * r * 0.3, -r * 0.05, r * 0.1, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#1d3a10'; ctx.lineWidth = S * 0.025;
  ctx.beginPath(); ctx.arc(0, r * 0.25, r * 0.22, 0.2, Math.PI - 0.2); ctx.stroke();
}

export function drawThimble(ctx, S) {
  shadow(ctx, S, 0.32, 0.12);
  const top = -S * 0.36, bot = S * 0.32;
  const g = ctx.createLinearGradient(-S * 0.3, 0, S * 0.3, 0);
  g.addColorStop(0, '#9aa6b2'); g.addColorStop(0.35, '#f3f6f9'); g.addColorStop(0.7, '#c2cbd4'); g.addColorStop(1, '#7c8894');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-S * 0.3, bot); ctx.lineTo(-S * 0.24, top + S * 0.12);
  ctx.quadraticCurveTo(0, top - S * 0.06, S * 0.24, top + S * 0.12);
  ctx.lineTo(S * 0.3, bot); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(70,80,95,.45)';
  for (let row = 0; row < 5; row++) for (let k = -3; k <= 3; k++) {
    const y = top + S * 0.12 + row * S * 0.07, wdt = S * (0.24 + row * 0.012);
    const x = (k + (row % 2) * 0.5) * wdt * 0.26;
    if (Math.abs(x) < wdt * 0.85) { ctx.beginPath(); ctx.arc(x, y, S * 0.018, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = '#e0b84f';
  ctx.beginPath(); ctx.roundRect(-S * 0.33, bot - S * 0.08, S * 0.66, S * 0.1, S * 0.04); ctx.fill();
}

// a fabric patch under a cell: gingham at 1 layer, denim at 2; stitches around
export function drawPatch(ctx, S, layers) {
  const w = S * 0.96, h = w / 2;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-h, -h, w, w, S * 0.12); ctx.clip();
  if (layers === 1) {
    ctx.fillStyle = '#fbe3e8'; ctx.fillRect(-h, -h, w, w);
    ctx.fillStyle = 'rgba(226,92,124,.38)';
    const n = 5, st = w / n;
    for (let k = 0; k < n; k += 2) { ctx.fillRect(-h + k * st, -h, st, w); ctx.fillRect(-h, -h + k * st, w, st); }
  } else {
    ctx.fillStyle = '#4a6fa5'; ctx.fillRect(-h, -h, w, w);
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = S * 0.02;
    for (let k = -w; k < w; k += S * 0.06) { ctx.beginPath(); ctx.moveTo(-h + k, -h); ctx.lineTo(-h + k + w, h); ctx.stroke(); }
  }
  ctx.restore();
  ctx.setLineDash([S * 0.06, S * 0.05]);
  ctx.strokeStyle = layers === 1 ? '#d94c74' : '#f5d58c'; ctx.lineWidth = S * 0.03;
  ctx.beginPath(); ctx.roundRect(-h + S * 0.07, -h + S * 0.07, w - S * 0.14, w - S * 0.14, S * 0.08); ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- the sprite sheet: every drawing at one size ----------
export function makeSprites(S) {
  const sp = { S, btn: [], spoolH: [], spoolV: [], fly: [], yarn: [], box: [], tin: [], patch: [] };
  for (let c = 0; c < 6; c++) {
    sp.btn.push(sprite(S, (ctx) => drawButton(ctx, S, c)));
    sp.spoolH.push(sprite(S, (ctx) => drawSpool(ctx, S, c, false)));
    sp.spoolV.push(sprite(S, (ctx) => drawSpool(ctx, S, c, true)));
    sp.fly.push(sprite(S, (ctx) => drawButterfly(ctx, S, c)));
    sp.yarn.push(sprite(S, (ctx) => drawYarn(ctx, S, c)));
  }
  sp.rainbow = sprite(S, (ctx) => drawRainbow(ctx, S));
  for (let hp = 1; hp <= 3; hp++) sp.box.push(sprite(S, (ctx) => drawBox(ctx, S, hp)));
  for (let hp = 1; hp <= 2; hp++) sp.tin.push(sprite(S, (ctx) => drawTin(ctx, S, hp)));
  for (let l = 1; l <= 2; l++) sp.patch.push(sprite(S, (ctx) => drawPatch(ctx, S, l)));
  sp.knot = sprite(S, (ctx) => drawKnot(ctx, S));
  sp.burr = sprite(S, (ctx) => drawBurr(ctx, S));
  sp.thimble = sprite(S, (ctx) => drawThimble(ctx, S));
  return sp;
}

// the sprite of a thing on the board
export function spriteOf(sp, kind, color, hp) {
  switch (kind) {
    case K.BTN: return sp.btn[color];
    case K.LINE_H: return sp.spoolH[color];
    case K.LINE_V: return sp.spoolV[color];
    case K.FLY: return sp.fly[color];
    case K.BOMB: return sp.yarn[color];
    case K.RAINBOW: return sp.rainbow;
    case K.BOX: return sp.box[Math.max(0, Math.min(2, hp - 1))];
    case K.STONE: return sp.tin[Math.max(0, Math.min(1, hp - 1))];
    case K.BURR: return sp.burr;
    case K.THIMBLE: return sp.thimble;
    default: return null;
  }
}

// a goal's picture (for the goal chips): 'c3', 'box'…
export function goalSprite(sp, k) {
  if (k[0] === 'c') return sp.btn[Number(k.slice(1))];
  return { box: sp.box[0], stone: sp.tin[0], burr: sp.burr, lock: sp.knot, patch: sp.patch[0], thimble: sp.thimble }[k];
}

// an image (data URL) of a drawing, for the page's own elements
export function icon(draw, px = 96) {
  const cv = sprite(px, (ctx) => draw(ctx, px));
  return cv.toDataURL();
}

// scissors (the tool that snips one cell) and a coin
export function drawScissors(ctx, S) {
  ctx.save(); ctx.rotate(-0.6);
  ctx.fillStyle = '#c9d2dc'; ctx.strokeStyle = '#7c8894'; ctx.lineWidth = S * 0.02;
  for (const sgn of [-1, 1]) {
    ctx.save(); ctx.rotate(sgn * 0.22);
    ctx.beginPath(); ctx.moveTo(-S * 0.04, -S * 0.05); ctx.lineTo(0, -S * 0.46); ctx.lineTo(S * 0.04, -S * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  for (const sgn of [-1, 1]) {
    ctx.save(); ctx.rotate(sgn * 0.4);
    ctx.strokeStyle = '#e8505b'; ctx.lineWidth = S * 0.07;
    ctx.beginPath(); ctx.ellipse(0, S * 0.26, S * 0.1, S * 0.13, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#4a3020'; ctx.beginPath(); ctx.arc(0, 0, S * 0.04, 0, TAU); ctx.fill();
  ctx.restore();
}
export function drawCoin(ctx, S) {
  const r = S * 0.42;
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#fff1a8'); g.addColorStop(0.6, '#f5bd2f'); g.addColorStop(1, '#c98a00');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#a87400'; ctx.lineWidth = S * 0.05; ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.stroke();
  holes(ctx, S, 4, '#d9a400', false);
}
