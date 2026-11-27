// The rooms that are done up with the stars from the levels: a room has places for things; each thing costs stars
// and comes in three looks to pick from (and may be changed later for free). When every place of a room has its
// thing, the next room opens. Nothing is ever taken back.
//
// The scene is drawn by code in a box of 1 × 1.25 (width × height), scaled to the screen.
const TAU = Math.PI * 2;

// three looks per thing: the colours
const PAL = [
  { a: '#e8505b', b: '#f6b6b9', c: '#9e2632', w: '#c98f5a' },   // red and pink
  { a: '#3f8ee0', b: '#b5d8ff', c: '#1d579a', w: '#8a6a4a' },   // blue
  { a: '#4fb35a', b: '#c8eec0', c: '#23722f', w: '#e0b27a' },   // green
];
const PAL2 = [
  { a: '#f5bd2f', b: '#fff0b8', c: '#a87400', w: '#b07b3e' },   // yellow
  { a: '#9a62d6', b: '#e3d0ff', c: '#5c2d99', w: '#6e4a2e' },   // violet
  { a: '#f07f2e', b: '#ffd9b8', c: '#a5470d', w: '#d9a066' },   // orange
];

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function dots(ctx, x, y, w, h, col, step) {
  ctx.fillStyle = col;
  for (let yy = y + step / 2; yy < y + h; yy += step) for (let xx = x + step / 2 + ((yy / step) % 2) * step * 0.5; xx < x + w; xx += step) { ctx.beginPath(); ctx.arc(xx, yy, step * 0.16, 0, TAU); ctx.fill(); }
}
function stripes(ctx, x, y, w, h, col, step) {
  ctx.fillStyle = col;
  for (let xx = x; xx < x + w; xx += step * 2) ctx.fillRect(xx, y, Math.min(step, x + w - xx), h);
}

// ---------- the things: draw(ctx, x, y, w, h, look) in scene units ----------
const THINGS = {
  window(ctx, x, y, w, h, p, v) {
    rr(ctx, x + w * 0.15, y, w * 0.7, h * 0.85, w * 0.05); ctx.fillStyle = '#fff'; ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + h * 0.8); g.addColorStop(0, '#9fd3ff'); g.addColorStop(1, '#e3f4ff');
    rr(ctx, x + w * 0.19, y + h * 0.04, w * 0.62, h * 0.77, w * 0.03); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x + w * 0.49, y + h * 0.04, w * 0.02, h * 0.77); ctx.fillRect(x + w * 0.19, y + h * 0.4, w * 0.62, h * 0.02);
    for (const side of [0, 1]) {
      const cx = side ? x + w * 0.72 : x, cw = w * 0.28;
      ctx.fillStyle = p.a; ctx.beginPath();
      ctx.moveTo(cx, y - h * 0.02); ctx.lineTo(cx + cw, y - h * 0.02);
      ctx.quadraticCurveTo(cx + cw * (side ? 0.1 : 0.9), y + h * 0.5, cx + cw * (side ? 0.6 : 0.4), y + h * 0.95);
      ctx.lineTo(cx + (side ? cw : 0), y + h * 0.95); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip();
      if (v === 0) dots(ctx, cx, y, cw, h, p.b, w * 0.05); else if (v === 1) stripes(ctx, cx, y, cw, h, p.b, w * 0.03); else { ctx.fillStyle = p.b; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(cx + cw * 0.5, y + h * (0.1 + k * 0.16), w * 0.025, 0, TAU); ctx.fill(); } }
      ctx.restore();
    }
    ctx.fillStyle = p.c; rr(ctx, x - w * 0.02, y - h * 0.05, w * 1.04, h * 0.04, h * 0.02); ctx.fill();
  },
  rug(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = 'rgba(60,30,10,.18)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2 + h * 0.06, w / 2, h / 2, 0, 0, TAU); ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = [p.c, p.a, p.b, p.a][k];
      ctx.beginPath();
      if (v === 1) ctx.roundRect(x + k * w * 0.08, y + k * h * 0.12, w - k * w * 0.16, h - k * h * 0.24, h * 0.2);
      else ctx.ellipse(x + w / 2, y + h / 2, w / 2 - k * w * 0.08, h / 2 - k * h * 0.12, 0, 0, TAU);
      ctx.fill();
    }
    if (v === 2) { ctx.fillStyle = '#fff'; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; ctx.beginPath(); ctx.arc(x + w / 2 + Math.cos(a) * w * 0.3, y + h / 2 + Math.sin(a) * h * 0.3, w * 0.02, 0, TAU); ctx.fill(); } }
  },
  table(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = p.w;
    ctx.fillRect(x + w * 0.08, y + h * 0.25, w * 0.07, h * 0.75); ctx.fillRect(x + w * 0.85, y + h * 0.25, w * 0.07, h * 0.75);
    rr(ctx, x, y + h * 0.12, w, h * 0.16, h * 0.04); ctx.fill();
    if (v !== 2) { ctx.fillStyle = p.a; ctx.beginPath(); ctx.moveTo(x - w * 0.02, y + h * 0.12); ctx.lineTo(x + w * 1.02, y + h * 0.12); ctx.lineTo(x + w * 0.98, y + h * (v ? 0.5 : 0.38)); ctx.lineTo(x + w * 0.02, y + h * (v ? 0.5 : 0.38)); ctx.closePath(); ctx.fill(); ctx.save(); ctx.clip(); if (v === 0) dots(ctx, x, y, w, h, p.b, w * 0.06); else stripes(ctx, x, y, w, h, p.b, w * 0.04); ctx.restore(); }
  },
  machine(ctx, x, y, w, h, p) {
    // a sewing machine on the table
    ctx.fillStyle = p.c; rr(ctx, x, y + h * 0.78, w, h * 0.22, h * 0.06); ctx.fill();
    ctx.fillStyle = p.a;
    ctx.beginPath(); ctx.moveTo(x + w * 0.1, y + h * 0.8); ctx.lineTo(x + w * 0.1, y + h * 0.25); ctx.quadraticCurveTo(x + w * 0.1, y, x + w * 0.35, y); ctx.lineTo(x + w * 0.85, y); ctx.quadraticCurveTo(x + w, y, x + w, y + h * 0.15); ctx.lineTo(x + w, y + h * 0.5); ctx.lineTo(x + w * 0.85, y + h * 0.5); ctx.lineTo(x + w * 0.85, y + h * 0.3); ctx.lineTo(x + w * 0.3, y + h * 0.3); ctx.lineTo(x + w * 0.3, y + h * 0.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6e7c8'; ctx.fillRect(x + w * 0.4, y + h * 0.08, w * 0.35, h * 0.08);
    ctx.fillStyle = '#ccc'; ctx.fillRect(x + w * 0.88, y + h * 0.5, w * 0.04, h * 0.25);
    ctx.fillStyle = p.b; ctx.beginPath(); ctx.arc(x + w * 0.13, y + h * 0.35, w * 0.1, 0, TAU); ctx.fill();
  },
  lamp(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = '#6e4a2e'; ctx.fillRect(x + w * 0.46, y + h * 0.3, w * 0.08, h * 0.65); rr(ctx, x + w * 0.25, y + h * 0.93, w * 0.5, h * 0.07, h * 0.03); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,180,.35)'; ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.32); ctx.lineTo(x - w * 0.3, y + h); ctx.lineTo(x + w * 1.3, y + h); ctx.lineTo(x + w * 0.8, y + h * 0.32); ctx.fill();
    ctx.fillStyle = p.a; ctx.beginPath();
    if (v === 1) { ctx.arc(x + w / 2, y + h * 0.3, w * 0.4, Math.PI, 0); ctx.closePath(); }
    else { ctx.moveTo(x + w * 0.25, y); ctx.lineTo(x + w * 0.75, y); ctx.lineTo(x + w * 0.95, y + h * 0.32); ctx.lineTo(x + w * 0.05, y + h * 0.32); ctx.closePath(); }
    ctx.fill(); ctx.save(); ctx.clip(); if (v === 2) dots(ctx, x, y, w, h * 0.35, p.b, w * 0.12); else stripes(ctx, x, y, w, h * 0.35, p.b, w * 0.08); ctx.restore();
  },
  shelf(ctx, x, y, w, h, p) {
    ctx.fillStyle = p.w; for (const yy of [0.32, 0.72]) rr(ctx, x, y + h * yy, w, h * 0.06, h * 0.02), ctx.fill();
    const cols = ['#e8505b', '#f5bd2f', '#4fb35a', '#3f8ee0', '#9a62d6', '#f07f2e'];
    for (let k = 0; k < 5; k++) { // jars of buttons and spools
      const jx = x + w * (0.06 + k * 0.19), jw = w * 0.14;
      ctx.fillStyle = 'rgba(220,240,255,.7)'; rr(ctx, jx, y + h * 0.06, jw, h * 0.26, jw * 0.2); ctx.fill();
      ctx.fillStyle = cols[(k + 1) % 6]; for (let d = 0; d < 3; d++) { ctx.beginPath(); ctx.arc(jx + jw * (0.3 + 0.2 * (d % 2)), y + h * (0.27 - d * 0.06), jw * 0.18, 0, TAU); ctx.fill(); }
      ctx.fillStyle = p.c; ctx.fillRect(jx - jw * 0.05, y + h * 0.04, jw * 1.1, h * 0.03);
      ctx.fillStyle = [p.a, p.c, p.b][k % 3]; rr(ctx, jx + jw * 0.15, y + h * 0.46, jw * 0.7, h * 0.26, jw * 0.1); ctx.fill();
      ctx.fillStyle = '#e9c48e'; ctx.fillRect(jx + jw * 0.05, y + h * 0.44, jw * 0.9, h * 0.04); ctx.fillRect(jx + jw * 0.05, y + h * 0.69, jw * 0.9, h * 0.04);
    }
  },
  plant(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = p.a; ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.65); ctx.lineTo(x + w * 0.8, y + h * 0.65); ctx.lineTo(x + w * 0.7, y + h); ctx.lineTo(x + w * 0.3, y + h); ctx.fill();
    ctx.fillStyle = p.c; ctx.fillRect(x + w * 0.17, y + h * 0.62, w * 0.66, h * 0.06);
    ctx.fillStyle = '#3f8a24';
    const leaves = v === 0 ? 7 : v === 1 ? 5 : 9;
    for (let k = 0; k < leaves; k++) { const a = -Math.PI / 2 + (k - (leaves - 1) / 2) * 0.35; ctx.save(); ctx.translate(x + w / 2, y + h * 0.62); ctx.rotate(a + Math.PI / 2); ctx.beginPath(); ctx.ellipse(0, -h * 0.25, w * 0.09, h * 0.25, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    if (v === 2) { ctx.fillStyle = p.b; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x + w * (0.25 + k * 0.17), y + h * (0.2 + (k % 2) * 0.12), w * 0.06, 0, TAU); ctx.fill(); } }
  },
  chair(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = p.c; ctx.fillRect(x + w * 0.12, y + h * 0.85, w * 0.08, h * 0.15); ctx.fillRect(x + w * 0.8, y + h * 0.85, w * 0.08, h * 0.15);
    ctx.fillStyle = p.a; rr(ctx, x + w * 0.1, y, w * 0.8, h * 0.6, w * 0.18); ctx.fill();
    ctx.save(); ctx.clip(); if (v === 0) dots(ctx, x, y, w, h, p.b, w * 0.1); else if (v === 1) stripes(ctx, x, y, w, h, p.b, w * 0.06); ctx.restore();
    rr(ctx, x, y + h * 0.35, w * 0.2, h * 0.5, w * 0.08); ctx.fillStyle = p.c; ctx.fill(); rr(ctx, x + w * 0.8, y + h * 0.35, w * 0.2, h * 0.5, w * 0.08); ctx.fill();
    ctx.fillStyle = p.b; rr(ctx, x + w * 0.15, y + h * 0.55, w * 0.7, h * 0.3, w * 0.08); ctx.fill();
  },
  form(ctx, x, y, w, h, p, v) {
    // a dress form
    ctx.fillStyle = '#6e4a2e'; ctx.fillRect(x + w * 0.47, y + h * 0.7, w * 0.06, h * 0.25); rr(ctx, x + w * 0.25, y + h * 0.95, w * 0.5, h * 0.05, h * 0.02); ctx.fill();
    ctx.fillStyle = p.a; ctx.beginPath();
    ctx.moveTo(x + w * 0.3, y + h * 0.08); ctx.quadraticCurveTo(x + w * 0.5, y, x + w * 0.7, y + h * 0.08);
    ctx.quadraticCurveTo(x + w * 0.62, y + h * 0.3, x + w * 0.66, y + h * 0.42); ctx.quadraticCurveTo(x + w * (v === 1 ? 0.95 : 0.8), y + h * 0.7, x + w * 0.5, y + h * 0.72);
    ctx.quadraticCurveTo(x + w * (v === 1 ? 0.05 : 0.2), y + h * 0.7, x + w * 0.34, y + h * 0.42); ctx.quadraticCurveTo(x + w * 0.38, y + h * 0.3, x + w * 0.3, y + h * 0.08); ctx.fill();
    ctx.save(); ctx.clip(); if (v === 0) dots(ctx, x, y, w, h, p.b, w * 0.1); if (v === 2) stripes(ctx, x, y, w, h, p.b, w * 0.06); ctx.restore();
    ctx.fillStyle = '#f5d58c'; ctx.fillRect(x + w * 0.33, y + h * 0.4, w * 0.34, h * 0.03);
  },
  clock(ctx, x, y, w, h, p, v) {
    const r = Math.min(w, h) / 2;
    ctx.fillStyle = p.c; ctx.beginPath(); if (v === 1) ctx.roundRect(x + w / 2 - r, y + h / 2 - r, 2 * r, 2 * r, r * 0.3); else ctx.arc(x + w / 2, y + h / 2, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, r * 0.78, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4a3020'; ctx.lineWidth = r * 0.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + w / 2, y + h / 2); ctx.lineTo(x + w / 2, y + h / 2 - r * 0.55); ctx.moveTo(x + w / 2, y + h / 2); ctx.lineTo(x + w / 2 + r * 0.38, y + h / 2 + r * 0.1); ctx.stroke();
    if (v === 2) { ctx.fillStyle = p.a; for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; ctx.beginPath(); ctx.arc(x + w / 2 + Math.cos(a) * r * 0.9, y + h / 2 + Math.sin(a) * r * 0.9, r * 0.08, 0, TAU); ctx.fill(); } }
  },
  picture(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = p.w; rr(ctx, x, y, w, h, w * 0.04); ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);
    ctx.save(); ctx.beginPath(); ctx.rect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8); ctx.clip();
    if (v === 0) { // a sunny hill
      ctx.fillStyle = '#bfe6ff'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#7cc46b'; ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 1.0, w * 0.7, h * 0.45, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + w * 0.72, y + h * 0.3, w * 0.1, 0, TAU); ctx.fill();
    } else if (v === 1) { // a flower
      ctx.fillStyle = p.b; ctx.fillRect(x, y, w, h); ctx.fillStyle = p.a; for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; ctx.beginPath(); ctx.arc(x + w / 2 + Math.cos(a) * w * 0.14, y + h * 0.45 + Math.sin(a) * w * 0.14, w * 0.1, 0, TAU); ctx.fill(); } ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.45, w * 0.08, 0, TAU); ctx.fill();
    } else { // a cat
      ctx.fillStyle = '#ffe9c4'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#7a5a40'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.65, w * 0.25, h * 0.2, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.4, w * 0.15, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + w * 0.37, y + h * 0.33); ctx.lineTo(x + w * 0.4, y + h * 0.18); ctx.lineTo(x + w * 0.47, y + h * 0.28); ctx.moveTo(x + w * 0.63, y + h * 0.33); ctx.lineTo(x + w * 0.6, y + h * 0.18); ctx.lineTo(x + w * 0.53, y + h * 0.28); ctx.fill();
    }
    ctx.restore();
  },
  basket(ctx, x, y, w, h, p) {
    const cols = [p.a, p.b, p.c, '#f5bd2f'];
    for (let k = 0; k < 4; k++) { ctx.fillStyle = cols[k]; ctx.beginPath(); ctx.arc(x + w * (0.25 + k * 0.17), y + h * (0.35 + (k % 2) * 0.08), w * 0.17, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#c39058'; ctx.beginPath(); ctx.moveTo(x, y + h * 0.42); ctx.lineTo(x + w, y + h * 0.42); ctx.lineTo(x + w * 0.88, y + h); ctx.lineTo(x + w * 0.12, y + h); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,20,.35)'; ctx.lineWidth = h * 0.03; for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x + w * 0.05, y + h * (0.42 + k * 0.11)); ctx.lineTo(x + w * 0.95, y + h * (0.42 + k * 0.11)); ctx.stroke(); }
  },
  teaset(ctx, x, y, w, h, p) {
    ctx.fillStyle = p.a; ctx.beginPath(); ctx.ellipse(x + w * 0.35, y + h * 0.6, w * 0.25, h * 0.35, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = p.c; ctx.fillRect(x + w * 0.25, y + h * 0.18, w * 0.2, h * 0.1); ctx.beginPath(); ctx.arc(x + w * 0.35, y + h * 0.15, w * 0.05, 0, TAU); ctx.fill();
    ctx.strokeStyle = p.a; ctx.lineWidth = w * 0.05; ctx.beginPath(); ctx.moveTo(x + w * 0.6, y + h * 0.55); ctx.lineTo(x + w * 0.72, y + h * 0.35); ctx.stroke();
    ctx.fillStyle = p.b; rr(ctx, x + w * 0.7, y + h * 0.6, w * 0.25, h * 0.32, w * 0.05); ctx.fill();
    ctx.fillStyle = '#fff'; dots(ctx, x + w * 0.15, y + h * 0.4, w * 0.4, h * 0.4, '#fff', w * 0.1);
  },
  bed(ctx, x, y, w, h, p) {   // a cat's basket, with the cat
    ctx.fillStyle = p.a; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.7, w / 2, h * 0.3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = p.b; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h * 0.6, w * 0.4, h * 0.18, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2a65a'; ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.28, h * 0.18, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.7, y + h * 0.42, w * 0.12, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + w * 0.62, y + h * 0.36); ctx.lineTo(x + w * 0.64, y + h * 0.22); ctx.lineTo(x + w * 0.7, y + h * 0.32); ctx.lineTo(x + w * 0.76, y + h * 0.22); ctx.lineTo(x + w * 0.79, y + h * 0.36); ctx.fill();
    ctx.strokeStyle = '#4a3020'; ctx.lineWidth = w * 0.015; ctx.beginPath(); ctx.arc(x + w * 0.66, y + h * 0.43, w * 0.025, 0, Math.PI); ctx.arc(x + w * 0.74, y + h * 0.43, w * 0.025, 0, Math.PI); ctx.stroke();
  },
  bench(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = p.w; for (const xx of [0.08, 0.86]) ctx.fillRect(x + w * xx, y + h * 0.5, w * 0.06, h * 0.5);
    for (let k = 0; k < 3; k++) { ctx.fillStyle = k % 2 ? p.a : p.c; rr(ctx, x, y + k * h * 0.12, w, h * 0.1, h * 0.03); ctx.fill(); }
    ctx.fillStyle = p.a; rr(ctx, x, y + h * 0.42, w, h * 0.12, h * 0.04); ctx.fill();
    if (v !== 1) { ctx.fillStyle = p.b; rr(ctx, x + w * 0.1, y + h * 0.3, w * 0.25, h * 0.15, h * 0.05); ctx.fill(); if (v === 2) { rr(ctx, x + w * 0.65, y + h * 0.3, w * 0.25, h * 0.15, h * 0.05); ctx.fill(); } }
  },
  flowers(ctx, x, y, w, h, p, v) {
    ctx.fillStyle = '#8a5a3a'; rr(ctx, x, y + h * 0.6, w, h * 0.4, h * 0.05); ctx.fill();
    ctx.strokeStyle = '#3f8a24'; ctx.lineWidth = w * 0.02;
    for (let k = 0; k < 6; k++) { const fx = x + w * (0.1 + k * 0.16), fy = y + h * (0.15 + (k % 2) * 0.15); ctx.beginPath(); ctx.moveTo(fx, y + h * 0.62); ctx.lineTo(fx, fy); ctx.stroke(); ctx.fillStyle = [p.a, p.b, '#fff'][(k + v) % 3]; for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * w * 0.035, fy + Math.sin(a) * w * 0.035, w * 0.03, 0, TAU); ctx.fill(); } ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(fx, fy, w * 0.02, 0, TAU); ctx.fill(); }
  },
  birdhouse(ctx, x, y, w, h, p) {
    ctx.fillStyle = '#6e4a2e'; ctx.fillRect(x + w * 0.46, y + h * 0.6, w * 0.08, h * 0.4);
    ctx.fillStyle = p.a; ctx.fillRect(x + w * 0.2, y + h * 0.25, w * 0.6, h * 0.4);
    ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(x + w * 0.1, y + h * 0.28); ctx.lineTo(x + w * 0.5, y); ctx.lineTo(x + w * 0.9, y + h * 0.28); ctx.fill();
    ctx.fillStyle = '#3a2414'; ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.42, w * 0.08, 0, TAU); ctx.fill();
  },
  lantern(ctx, x, y, w, h, p) {
    ctx.strokeStyle = '#4a3020'; ctx.lineWidth = w * 0.03; ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h * 0.2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,150,.45)'; ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.55, w * 0.7, 0, TAU); ctx.fill();
    ctx.fillStyle = p.a; rr(ctx, x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.7, w * 0.2); ctx.fill();
    ctx.fillStyle = '#fff3c4'; rr(ctx, x + w * 0.3, y + h * 0.32, w * 0.4, h * 0.46, w * 0.12); ctx.fill();
  },
};

// ---------- the rooms ----------
// each place: the thing, where it stands (x, y, w, h in the scene box 1 × 1.25), its cost in stars; z: drawing order
export const ROOMS = [
  {
    id: 'workshop', wall: ['#f6e6c9', '#efd9b3'], paper: 'dots', floor: ['#c98f5a', '#b57a47'], pal: PAL,
    places: [
      { id: 'window', thing: 'window', x: 0.3, y: 0.12, w: 0.4, h: 0.36, cost: 2 },
      { id: 'rug', thing: 'rug', x: 0.15, y: 0.98, w: 0.7, h: 0.18, cost: 3 },
      { id: 'table', thing: 'table', x: 0.08, y: 0.68, w: 0.48, h: 0.3, cost: 3 },
      { id: 'machine', thing: 'machine', x: 0.16, y: 0.55, w: 0.28, h: 0.16, cost: 4 },
      { id: 'lamp', thing: 'lamp', x: 0.82, y: 0.48, w: 0.14, h: 0.5, cost: 4 },
      { id: 'shelf', thing: 'shelf', x: 0.72, y: 0.14, w: 0.26, h: 0.28, cost: 5 },
      { id: 'plant', thing: 'plant', x: 0.02, y: 0.48, w: 0.14, h: 0.2, cost: 5 },
      { id: 'chair', thing: 'chair', x: 0.6, y: 0.7, w: 0.22, h: 0.3, cost: 6 },
      { id: 'form', thing: 'form', x: 0.84, y: 0.82, w: 0.13, h: 0.36, z: 1, cost: 6 },
      { id: 'clock', thing: 'clock', x: 0.08, y: 0.16, w: 0.14, h: 0.14, cost: 7 },
      { id: 'basket', thing: 'basket', x: 0.4, y: 0.88, w: 0.17, h: 0.14, z: 1, cost: 7 },
      { id: 'picture', thing: 'picture', x: 0.04, y: 0.34, w: 0.2, h: 0.14, cost: 8 },
    ],
  },
  {
    id: 'tearoom', wall: ['#e7f2ee', '#d4e7e0'], paper: 'stripes', floor: ['#a8744a', '#93613b'], pal: PAL2,
    places: [
      { id: 'window', thing: 'window', x: 0.06, y: 0.12, w: 0.36, h: 0.34, cost: 4 },
      { id: 'rug', thing: 'rug', x: 0.12, y: 0.96, w: 0.76, h: 0.2, cost: 5 },
      { id: 'table', thing: 'table', x: 0.32, y: 0.72, w: 0.36, h: 0.26, cost: 5 },
      { id: 'teaset', thing: 'teaset', x: 0.4, y: 0.6, w: 0.2, h: 0.14, cost: 6 },
      { id: 'chair', thing: 'chair', x: 0.06, y: 0.68, w: 0.24, h: 0.32, cost: 6 },
      { id: 'chair2', thing: 'chair', x: 0.7, y: 0.68, w: 0.24, h: 0.32, cost: 7 },
      { id: 'lamp', thing: 'lamp', x: 0.82, y: 0.3, w: 0.12, h: 0.4, cost: 7 },
      { id: 'picture', thing: 'picture', x: 0.5, y: 0.14, w: 0.24, h: 0.18, cost: 8 },
      { id: 'clock', thing: 'clock', x: 0.56, y: 0.38, w: 0.12, h: 0.12, cost: 8 },
      { id: 'plant', thing: 'plant', x: 0.86, y: 0.78, w: 0.13, h: 0.22, z: 1, cost: 9 },
      { id: 'bed', thing: 'bed', x: 0.02, y: 1.02, w: 0.24, h: 0.16, z: 1, cost: 9 },
      { id: 'shelf', thing: 'shelf', x: 0.24, y: 0.5, w: 0.2, h: 0.18, cost: 10 },
    ],
  },
  {
    id: 'veranda', wall: ['#fdf1dc', '#f7e2bd'], paper: 'planks', floor: ['#9c7a54', '#8a6a46'], pal: PAL,
    places: [
      { id: 'window', thing: 'window', x: 0.3, y: 0.1, w: 0.4, h: 0.36, cost: 6 },
      { id: 'lantern', thing: 'lantern', x: 0.08, y: 0.06, w: 0.12, h: 0.2, cost: 6 },
      { id: 'lantern2', thing: 'lantern', x: 0.8, y: 0.06, w: 0.12, h: 0.2, cost: 7 },
      { id: 'rug', thing: 'rug', x: 0.1, y: 0.98, w: 0.8, h: 0.18, cost: 7 },
      { id: 'bench', thing: 'bench', x: 0.25, y: 0.62, w: 0.5, h: 0.32, cost: 8 },
      { id: 'flowers', thing: 'flowers', x: 0.02, y: 0.56, w: 0.22, h: 0.2, cost: 8 },
      { id: 'flowers2', thing: 'flowers', x: 0.76, y: 0.56, w: 0.22, h: 0.2, cost: 9 },
      { id: 'birdhouse', thing: 'birdhouse', x: 0.82, y: 0.3, w: 0.14, h: 0.24, cost: 9 },
      { id: 'basket', thing: 'basket', x: 0.08, y: 0.88, w: 0.17, h: 0.14, z: 1, cost: 10 },
      { id: 'plant', thing: 'plant', x: 0.84, y: 0.8, w: 0.14, h: 0.22, z: 1, cost: 10 },
      { id: 'bed', thing: 'bed', x: 0.55, y: 1.02, w: 0.24, h: 0.16, z: 1, cost: 11 },
      { id: 'clock', thing: 'clock', x: 0.06, y: 0.32, w: 0.13, h: 0.13, cost: 12 },
    ],
  },
];
export const SCENE_H = 1.25;

// the room the player is doing up: the first one with a place left, or the last
export function currentRoom(done) {
  for (let k = 0; k < ROOMS.length; k++) if (ROOMS[k].places.some((p) => !has(done, ROOMS[k], p))) return k;
  return ROOMS.length - 1;
}
const has = (done, room, place) => (done[room.id] || {})[place.id] >= 0;
export const roomDone = (done, k) => ROOMS[k].places.every((p) => has(done, ROOMS[k], p));
export const cheapest = (done, k) => Math.min(...ROOMS[k].places.filter((p) => !has(done, ROOMS[k], p)).map((p) => p.cost));

// draws a room into a box (x, y, size: the width; the height is size × SCENE_H). done: { roomId: { placeId: look } };
// marks: which empty places to show as spots (with their cost); pulse: 0..1 for the spots' glow; fresh: a place just
// bought (it grows in)
export function drawRoom(ctx, k, done, { x, y, size, stars = 0, time = 0, fresh = null, freshAt = 0 }) {
  const R = ROOMS[k], u = size, H = u * SCENE_H, got = done[R.id] || {};
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.roundRect(0, 0, u, H, u * 0.04); ctx.clip();
  // wall and floor
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62); g.addColorStop(0, R.wall[0]); g.addColorStop(1, R.wall[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, u, H * 0.62);
  if (R.paper === 'dots') dots(ctx, 0, 0, u, H * 0.62, 'rgba(200,150,90,.18)', u * 0.06);
  else if (R.paper === 'stripes') stripes(ctx, 0, 0, u, H * 0.62, 'rgba(120,170,150,.14)', u * 0.04);
  else { ctx.fillStyle = 'rgba(150,110,60,.12)'; for (let k2 = 0; k2 < 12; k2++) ctx.fillRect(k2 * u / 12, 0, u * 0.004, H * 0.62); }
  ctx.fillStyle = R.floor[0]; ctx.fillRect(0, H * 0.62, u, H * 0.38);
  ctx.fillStyle = R.floor[1];
  for (let k2 = 0; k2 < 7; k2++) ctx.fillRect(0, H * 0.62 + k2 * H * 0.055, u, u * 0.004);
  ctx.fillStyle = 'rgba(80,40,10,.25)'; ctx.fillRect(0, H * 0.62 - u * 0.012, u, u * 0.024);
  const order = [...R.places].sort((a, b) => (a.z || 0) - (b.z || 0) || a.y + a.h - (b.y + b.h));
  for (const p of order) {
    const look = got[p.id];
    const px = p.x * u, py = p.y * u, pw = p.w * u, ph = p.h * u;
    if (look >= 0) {
      ctx.save();
      if (fresh === p.id) {
        const q = Math.min(1, (time - freshAt) / 0.45), s = q < 1 ? 0.4 + 0.6 * (1 - (1 - q) * (1 - q)) + 0.12 * Math.sin(q * Math.PI) : 1;
        ctx.translate(px + pw / 2, py + ph); ctx.scale(s, s); ctx.translate(-(px + pw / 2), -(py + ph));
      }
      THINGS[p.thing](ctx, px, py, pw, ph, R.pal[look], look);
      ctx.restore();
    }
  }
  // the empty places: a dashed spot and the cost
  for (const p of order) {
    if (got[p.id] >= 0) continue;
    const px = p.x * u, py = p.y * u, pw = p.w * u, ph = p.h * u, can = stars >= p.cost;
    const glow = can ? 0.5 + 0.5 * Math.sin(time * 4) : 0;
    ctx.setLineDash([u * 0.015, u * 0.012]);
    ctx.strokeStyle = can ? `rgba(255,255,255,${0.7 + 0.3 * glow})` : 'rgba(90,60,30,.35)';
    ctx.lineWidth = u * 0.006;
    ctx.fillStyle = can ? `rgba(255,255,255,${0.15 + 0.15 * glow})` : 'rgba(90,60,30,.06)';
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, u * 0.02); ctx.fill(); ctx.stroke();
    ctx.setLineDash([]);
    const r = u * 0.042, bx = px + pw / 2, by = py + ph / 2;
    ctx.fillStyle = can ? '#ffd23f' : 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5a3a10'; ctx.font = `800 ${r * 1.05}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.cost), bx, by + r * 0.05);
  }
  ctx.restore();
}

// the place under a point of the scene box (in scene units), or null
export function placeAt(k, sx, sy) {
  const R = ROOMS[k];
  const hits = R.places.filter((p) => sx >= p.x && sx <= p.x + p.w && sy >= p.y && sy <= p.y + p.h);
  hits.sort((a, b) => a.w * a.h - b.w * b.h);   // the smallest on top wins
  return hits[0] || null;
}

// one thing alone, in a box (the look picker)
export function drawThing(ctx, k, place, look, x, y, w, h) {
  const R = ROOMS[k], s = Math.min(w / place.w, h / place.h) * 0.85, pw = place.w * s, ph = place.h * s;
  THINGS[place.thing](ctx, x + (w - pw) / 2, y + (h - ph) / 2, pw, ph, R.pal[look], look);
}
