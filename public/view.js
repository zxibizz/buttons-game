// The picture of a level: where the board is on the screen, and the playing back of a move's steps (core.js) one
// after another — the swap, what a match or a special takes (with its effects), the falling, a burr growing, the
// mixing. The rules have already happened; this only shows them, at its own pace. Lengths are CSS px.
//
// Each step has the board as it is after it (snap); during a step the picture goes from the board before to the board
// after: things keep their ids, so a button is followed from where it was to where it lands.
import { K, SPECIAL } from './core.js';
import { makeSprites, spriteOf, bossThrows, COLORS, LIGHT } from './art.js';

const TAU = Math.PI * 2;
const SWAP = 0.16, BOUNCE = 0.26, POP = 0.26, MADE = 0.22, GROW = 0.4, SHUFFLE = 0.8, ATTACK = 0.8, G = 70;   // G: cells/s² of the fall
const ease = (k) => 1 - (1 - k) * (1 - k);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const WOOD_A = '#d9a066', WOOD_B = '#b97a45', FELT = '#2f6a69', FELT_CELL_A = '#3c7c7a', FELT_CELL_B = '#367472';

export function createView(hooks = {}) {
  const L = { w: 0, h: 0, cell: 40, bx: 0, by: 0, bw: 0, bh: 0, top: 0 };
  let sp = null, spritePx = 0, game = null, W = 8, H = 9;
  let shown = null;                       // the board as drawn when no step plays
  let queue = [], step = null, st = 0, speed = 1;
  let parts = [], floats = [];
  let select = -1, hint = null, hintAt = 0, wiggle = null;
  let boardLayer = null, layerKey = '';
  let time = 0, bossHitAt = -9;

  function layout(c, win, hudH) {
    L.w = win.w; L.h = win.h;
    const pad = 10, top = win.top + hudH, bottom = win.h - win.insets.b - pad - 64 * win.ui;
    const left = win.insets.l + pad, right = win.w - win.insets.r - pad;
    const gw = game ? game.W : 8, gh = game ? game.H : 9;
    L.cell = Math.floor(Math.min((right - left) / gw, (bottom - top) / (gh + 0.3), 72));
    L.bw = L.cell * gw; L.bh = L.cell * gh;
    L.bx = Math.round(left + (right - left - L.bw) / 2);
    L.by = Math.round(top + Math.max(0, (bottom - top - L.bh) * 0.4));
    const px = Math.max(16, Math.round(L.cell * c.dpr));
    if (px !== spritePx) { spritePx = px; sp = makeSprites(px); }
    layerKey = '';
    return L;
  }

  // ---------- the level ----------
  function setGame(g) {
    game = g; W = g.W; H = g.H;
    shown = g.snap();
    queue = []; step = null; parts = []; floats = []; select = -1; hint = null; wiggle = null;
    layerKey = '';
  }
  const busy = () => !!step || queue.length > 0;
  const lively = () => busy() || parts.length > 0 || floats.length > 0 || !!hint || select >= 0 || !!wiggle;
  function play(steps, fast = 1) {
    speed = fast;
    for (const s of steps) queue.push(s);
  }
  function bounce(a, b) { queue.push({ type: 'bounce', a, b }); }

  // the cell under a point, or -1
  function cellAt(x, y) {
    const cx = Math.floor((x - L.bx) / L.cell), cy = Math.floor((y - L.by) / L.cell);
    if (!game || cx < 0 || cy < 0 || cx >= W || cy >= H) return -1;
    const i = cy * W + cx;
    return game.mask[i] ? i : -1;
  }
  const cx = (i) => L.bx + ((i % W) + 0.5) * L.cell, cy = (i) => L.by + (((i / W) | 0) + 0.5) * L.cell;

  // ---------- steps ----------
  function begin(s) {
    step = s; st = 0;
    if (s.type === 'swap') { s.dur = SWAP; hooks.swap?.(); }
    else if (s.type === 'bounce') { s.dur = BOUNCE; hooks.bounce?.(); }
    else if (s.type === 'clear') {
      s.dur = Math.max(0.3, s.end + POP + 0.06);
      s.gone = new Map(); s.dents = new Map(); s.locks = new Map(); s.patches = new Map(); s.sounds = [];
      for (const h of s.hits) {
        if (h.what === 'dent') { if (!s.dents.has(h.id)) s.dents.set(h.id, []); s.dents.get(h.id).push(h.t); }
        else if (h.what === 'lock') s.locks.set(h.i, h.t);
        else if (h.what === 'patch') { if (!s.patches.has(h.i)) s.patches.set(h.i, []); s.patches.get(h.i).push(h.t); }
        else if (h.id) s.gone.set(h.id, h);
        s.sounds.push(h);
      }
      for (const m of s.made) { if (m.t + MADE > s.dur) s.dur = m.t + MADE + 0.05; }
      for (const f of s.fx) { const e = (f.t1 ?? f.t) + 0.3; if (e > s.dur) s.dur = e; }
      s.sounds.sort((a, b) => a.t - b.t); s.si = 0;
      s.fxi = 0; s.fx.sort((a, b) => a.t - b.t);
      hooks.clear?.(s);
    } else if (s.type === 'fall') {
      // where each thing starts: where it was, or above the top of its column for new ones
      s.start = new Map();
      let longest = 0;
      for (let i = 0; i < W * H; i++) {
        const id = s.snap.id[i];
        if (!id) continue;
        let fx = i % W, fy = (i / W) | 0;
        if (id in s.from) { const f = s.from[id]; fx = f % W; fy = (f / W) | 0; }
        const born = s.spawned.find((q) => q.id === id);
        if (born) { fx = born.at % W; fy = ((born.at / W) | 0) - 1 - born.k; }   // above its column, or from under the boss
        const d = Math.hypot((i % W) - fx, ((i / W) | 0) - fy);
        s.start.set(id, [fx, fy, Math.sqrt((2 * d) / G)]);
        if (Math.sqrt((2 * d) / G) > longest) longest = Math.sqrt((2 * d) / G);
      }
      s.dur = longest + 0.07;
      s.landed = false;
    } else if (s.type === 'grow') { s.dur = GROW; hooks.grow?.(); }
    else if (s.type === 'attack') { s.dur = ATTACK + s.to.length * 0.08; hooks.attack?.(s); }
    else if (s.type === 'shuffle') { s.dur = SHUFFLE; hooks.shuffle?.(); }
    else s.dur = 0;
  }
  function finish() {
    const s = step;
    if (s.type === 'swap') {
      const n = { ...shown };
      for (const k of ['kind', 'color', 'hp', 'id']) { n[k] = shown[k].slice(); const t = n[k][s.a]; n[k][s.a] = n[k][s.b]; n[k][s.b] = t; }
      shown = n;
    } else if (s.snap) shown = s.snap;
    if (s.type === 'fall') hooks.land?.();
    step = null;
    hooks.after?.(s, shown);
  }

  function update(dt) {
    time += dt;
    if (!step && queue.length) begin(queue.shift());
    while (step) {
      st += dt * speed;
      if (step.type === 'clear') {
        // effects and sounds as their moment comes
        while (step.si < step.sounds.length && step.sounds[step.si].t <= st) {
          const h = step.sounds[step.si++];
          if (h.what === 'boss') bossHitAt = time;
          hooks.hit?.(h, step);
        }
        while (step.fxi < step.fx.length && step.fx[step.fxi].t <= st) { const f = step.fx[step.fxi++]; hooks.fx?.(f); burstFx(f); }
        for (const [id, h] of step.gone) if (!h.burst && h.t <= st) { h.burst = true; popParts(h); }
      }
      if (st < step.dur) break;
      dt = 0;
      finish();
      if (queue.length) begin(queue.shift());
    }
    parts = parts.filter((p) => time < p.at + p.life);
    floats = floats.filter((f) => time < f.at + f.life);
  }

  // ---------- particles ----------
  function popParts(h) {
    const x = cx(h.i), y = cy(h.i), c = h.color >= 0 ? COLORS[h.color] : h.what === 'box' ? '#d8b07a' : h.what === 'burr' ? '#5fa83a' : h.what === 'stone' ? '#aeb8c4' : '#ffffff';
    const n = h.what === 'pop' ? 5 : h.what === 'bossout' ? 14 : 8;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU, v = L.cell * (1.2 + Math.random() * 2.2);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - L.cell * 1.5, at: time, life: 0.45 + Math.random() * 0.25, c, r: L.cell * (0.05 + Math.random() * 0.05), kind: h.what === 'pop' ? 'thread' : 'bit' });
    }
    parts.push({ x, y, at: time, life: 0.3, kind: 'ring', c: h.color >= 0 ? LIGHT[h.color] : '#fff' });
  }
  function burstFx(f) {
    const x = L.bx + (f.x + 0.5) * L.cell, y = L.by + (f.y + 0.5) * L.cell;
    if (f.type === 'line') parts.push({ x, y, at: time, life: 0.35, kind: 'beam', dir: f.dir, c: '#fff7e0' });
    else if (f.type === 'bomb') parts.push({ x, y, at: time, life: 0.4, kind: 'wave', r: f.r, c: '#fff3c4' });
    else if (f.type === 'fly') parts.push({ x, y, tx: L.bx + (f.tx + 0.5) * L.cell, ty: L.by + (f.ty + 0.5) * L.cell, at: time, life: (f.t1 - f.t) / speed, kind: 'fly', carry: f.carry });
    else if (f.type === 'rainbow') for (const [tx, ty, t] of f.to) parts.push({ x, y, tx: L.bx + (tx + 0.5) * L.cell, ty: L.by + (ty + 0.5) * L.cell, at: time + (t - f.t) / speed, life: 0.3, kind: 'ray', c: COLORS[f.color] });
    else if (f.type === 'combo' || f.type === 'wave') parts.push({ x, y, at: time, life: 0.5, kind: 'wave', r: f.type === 'wave' ? 9 : 3, c: '#ffffff' });
    else if (f.type === 'hammer') parts.push({ x, y, at: time, life: 0.35, kind: 'wave', r: 1, c: '#ffe08a' });
  }
  function float(text, x, y, color = '#fff', size = 0.62) { floats.push({ text, x, y, color, size, at: time, life: 1 }); }
  // a spark from a point of the screen to another (a move left over flying from its counter to the board)
  function spark(x, y, tx, ty) { parts.push({ kind: 'spark', x, y, tx, ty, at: time, life: 0.2 / speed }); }

  // ---------- the board's still layer: the table, the felt, the cells, the patches ----------
  function boardKey(c, patch) { return `${c.W}x${c.H}:${L.cell}:${Array.from(patch).join('')}`; }
  function drawLayer(c, patch) {
    const key = boardKey(c, patch);
    if (key === layerKey && boardLayer) return;
    layerKey = key;
    if (!boardLayer) boardLayer = document.createElement('canvas');
    boardLayer.width = c.W; boardLayer.height = c.H;
    const ctx = boardLayer.getContext('2d'), dpr = c.dpr, cell = L.cell;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    table(ctx, L.w, L.h);
    // the felt: each cell grown a little, so neighbours join
    const m = cell * 0.16;
    ctx.fillStyle = 'rgba(40,20,5,.35)';
    ctx.beginPath();
    for (let i = 0; i < W * H; i++) if (game.mask[i]) ctx.roundRect(L.bx + (i % W) * cell - m + 2, L.by + ((i / W) | 0) * cell - m + 4, cell + 2 * m, cell + 2 * m, cell * 0.28);
    ctx.fill();
    ctx.fillStyle = FELT;
    ctx.beginPath();
    for (let i = 0; i < W * H; i++) if (game.mask[i]) ctx.roundRect(L.bx + (i % W) * cell - m, L.by + ((i / W) | 0) * cell - m, cell + 2 * m, cell + 2 * m, cell * 0.28);
    ctx.fill();
    for (let i = 0; i < W * H; i++) {
      if (!game.mask[i]) continue;
      const x = i % W, y = (i / W) | 0;
      ctx.fillStyle = (x + y) % 2 ? FELT_CELL_A : FELT_CELL_B;
      ctx.beginPath(); ctx.roundRect(L.bx + x * cell + cell * 0.04, L.by + y * cell + cell * 0.04, cell * 0.92, cell * 0.92, cell * 0.16); ctx.fill();
      if (patch[i]) ctx.drawImage(sp.patch[Math.min(2, patch[i]) - 1], L.bx + x * cell, L.by + y * cell, cell, cell);
    }
    // where thimbles leave: little arrows under the bottom cells
    if (game.goals.some((g) => g.k === 'thimble')) {
      ctx.fillStyle = 'rgba(255,240,200,.85)';
      for (let i = 0; i < W * H; i++) if (game.bottom[i]) {
        const x = L.bx + (i % W + 0.5) * cell, y = L.by + (((i / W) | 0) + 1) * cell + m * 0.4;
        ctx.beginPath(); ctx.moveTo(x - cell * 0.14, y); ctx.lineTo(x + cell * 0.14, y); ctx.lineTo(x, y + cell * 0.14); ctx.closePath(); ctx.fill();
      }
    }
  }
  function table(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
    g.addColorStop(0, WOOD_A); g.addColorStop(1, WOOD_B);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // the grain: long soft stripes
    ctx.strokeStyle = 'rgba(120,70,30,.12)'; ctx.lineWidth = 2;
    for (let k = 0; k < 18; k++) {
      const y = (k / 18) * h * 1.1;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 40) ctx.lineTo(x, y + Math.sin(x / 90 + k) * 6);
      ctx.stroke();
    }
  }

  // ---------- drawing ----------
  function put(ctx, img, x, y, s, alpha = 1, rot = 0) {
    if (!img) return;
    ctx.globalAlpha = alpha;
    if (rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.drawImage(img, -s / 2, -s / 2, s, s); ctx.restore(); }
    else ctx.drawImage(img, x - s / 2, y - s / 2, s, s);
    ctx.globalAlpha = 1;
  }

  function draw(c) {
    const { ctx, dpr } = c, cell = L.cell;
    const base = shown;
    // the patches as they are at this moment of the step
    let patch = base.patch;
    if (step && step.type === 'clear' && step.patches.size) {
      patch = base.patch.slice();
      for (const [i, ts] of step.patches) for (const t of ts) if (t <= st) patch[i] = Math.max(0, patch[i] - 1);
    }
    drawLayer(c, patch);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(boardLayer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // pieces may be drawn outside their cell while falling in; clip to the felt
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < W * H; i++) if (game.mask[i]) ctx.rect(L.bx + (i % W) * cell - 1, L.by + ((i / W) | 0) * cell - 1, cell + 2, cell + 2);
    ctx.clip();
    const s = step;
    if (s && s.type === 'fall') drawFall(ctx, s);
    else if (s && s.type === 'shuffle') drawShuffle(ctx, s);
    else drawStill(ctx, base, s);
    ctx.restore();

    // the knots over the buttons
    for (let i = 0; i < W * H; i++) {
      if (!base.lock[i]) continue;
      if (s && s.type === 'clear' && s.locks.has(i) && s.locks.get(i) <= st) continue;
      if (s && s.type === 'fall' && !s.snap.lock[i]) continue;
      put(ctx, sp.knot, cx(i), cy(i), cell);
    }
    drawBoss(ctx, s && s.type === 'fall' ? s.snap : base, s);
    if (s && s.type === 'attack') drawAttack(ctx, s);
    // the selected cell and the hint
    if (select >= 0 && !s) {
      ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = Math.max(2, cell * 0.06);
      ctx.beginPath(); ctx.roundRect(cx(select) - cell * 0.47, cy(select) - cell * 0.47, cell * 0.94, cell * 0.94, cell * 0.2); ctx.stroke();
    }
    drawParts(ctx);
  }

  // The boss: one picture over its cells, its hit points on a bar and the moves until its next mischief in a badge.
  // A hit shakes it; at no hit points it puffs away.
  function drawBoss(ctx, b, s) {
    if (!game.boss || !b.boss) return;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let i = 0; i < W * H; i++) if (b.kind[i] === K.BOSS) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return;
    const cell = L.cell, w = (x1 - x0 + 1) * cell, h = (y1 - y0 + 1) * cell, mx = L.bx + x0 * cell + w / 2, my = L.by + y0 * cell + h / 2;
    let hp = b.boss.hp, out = -1;
    if (s && s.type === 'clear') for (const q of s.hits) {
      if (q.what === 'boss' && q.t <= st) hp--;
      else if (q.what === 'bossout' && q.t <= st) out = Math.max(out, clamp01((st - q.t) / 0.35));
    }
    const type = game.boss.type, since = time - bossHitAt;
    const shake = since < 0.3 ? Math.sin(since * 60) * cell * 0.07 * (1 - since / 0.3) : 0;
    const breathe = 1 + Math.sin(time * 2.2) * 0.012;
    ctx.save();
    ctx.translate(mx + shake, my);
    if (out >= 0) { ctx.globalAlpha = 1 - out; ctx.scale(1 + out * 0.5, 1 + out * 0.5); ctx.rotate(out * 0.5); }
    else ctx.scale(breathe * (since < 0.12 ? 0.95 : 1), breathe);
    ctx.drawImage(sp.boss[type], -w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.globalAlpha = 1;
    if (out >= 0) return;
    // the bar of hit points
    const bw = w * 0.5, bh = Math.max(10, cell * 0.24), bx = mx - bw / 2, by = L.by + (y1 + 1) * cell - bh - cell * 0.06, k = Math.max(0, hp) / game.boss.max;
    ctx.fillStyle = 'rgba(40,20,10,.75)'; ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, bh + 4, bh / 2 + 2); ctx.fill();
    if (k > 0) { ctx.fillStyle = k > 0.5 ? '#6fcf5f' : k > 0.25 ? '#f5bd2f' : '#e8505b'; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, bw * k), bh, bh / 2); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = `800 ${bh * 0.95}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, hp)), mx, by + bh / 2 + 1);
    // moves until the next mischief, with what it will throw
    const timer = s && s.type === 'attack' ? 0 : b.boss.timer, r = cell * 0.3, tx = L.bx + (x1 + 1) * cell - r * 0.7, ty = L.by + y0 * cell + r * 1.05;
    const soon = timer <= 1 ? 1 + 0.1 * Math.sin(time * 9) : 1;
    ctx.fillStyle = timer <= 1 ? '#e8505b' : '#fffaf0'; ctx.strokeStyle = 'rgba(40,20,10,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tx, ty, r * soon, 0, TAU); ctx.fill(); ctx.stroke();
    put(ctx, bossThrows(sp, type), tx - r * 0.25, ty - r * 0.15, r * 1.3);
    ctx.fillStyle = timer <= 1 ? '#fff' : '#3b2414'; ctx.font = `900 ${r * 0.95}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText(String(Math.max(0, timer)), tx + r * 0.42, ty + r * 0.42);
  }
  // its mischief: what it throws flies in arcs from it to the buttons it picked
  function drawAttack(ctx, s) {
    const cell = L.cell, img = bossThrows(sp, s.what);
    let fx = 0, fy = 0;
    for (const i of s.from) { fx += cx(i); fy += cy(i); }
    fx /= s.from.length || 1; fy /= s.from.length || 1;
    s.to.forEach((j, n) => {
      const q = clamp01((st - 0.15 - n * 0.08) / 0.5), tx = cx(j), ty = cy(j);
      if (q <= 0) return;
      const k = ease(q), x = fx + (tx - fx) * k, y = fy + (ty - fy) * k - Math.sin(q * Math.PI) * cell * 1.2;
      put(ctx, img, x, y, cell * (q < 1 ? 0.7 + 0.3 * k : 1 + 0.2 * Math.sin(clamp01((st - 0.65 - n * 0.08) / 0.2) * Math.PI)), 1, q < 1 ? q * 6 : 0);
    });
  }

  // the pieces where they are, with a step's changes as their moment comes
  function drawStill(ctx, b, s) {
    const cell = L.cell;
    let dx = [0, 0], swapA = -1, swapB = -1, k = 0;
    if (s && (s.type === 'swap' || s.type === 'bounce')) {
      swapA = s.a; swapB = s.b;
      k = s.type === 'swap' ? ease(clamp01(st / s.dur)) : Math.sin(clamp01(st / s.dur) * Math.PI) * 0.45;
      dx = [cx(s.b) - cx(s.a), cy(s.b) - cy(s.a)];
    }
    const hw = hint && !s ? hintWiggle() : null;
    for (let i = 0; i < W * H; i++) {
      const kind = b.kind[i];
      if (!kind) continue;
      const id = b.id[i];
      let x = cx(i), y = cy(i), size = cell, alpha = 1, hp = b.hp[i];
      if (i === swapA) { x += dx[0] * k; y += dx[1] * k; }
      else if (i === swapB) { x -= dx[0] * k; y -= dx[1] * k; }
      if (s && s.type === 'clear') {
        const g = s.gone.get(id);
        if (g && g.t <= st) {
          const q = clamp01((st - g.t) / POP);
          if (q >= 1) continue;
          size = cell * (q < 0.3 ? 1 + q * 0.6 : 1.18 * (1 - (q - 0.3) / 0.7));
          alpha = 1 - q * q;
        }
        const d = s.dents.get(id);
        if (d) for (const t of d) if (t <= st) hp--;
        // a button turned into a special (rainbow combos, the finale)
        const conv = s.made.find((m) => m.conv && m.id === id && m.t <= st);
        if (conv) { put(ctx, spriteOf(sp, conv.kind, conv.color, 0), x, y, size * (1 + 0.15 * Math.sin(clamp01((st - conv.t) / MADE) * Math.PI)), alpha); continue; }
      }
      if (s && s.type === 'grow' && i === s.to) continue;
      if (hw && (i === hw.a || i === hw.b)) { x += hw.dx * (i === hw.a ? 1 : -1); y += hw.dy * (i === hw.a ? 1 : -1); }
      const sel = i === select && !s ? 1.08 : 1;
      const bob = SPECIAL(kind) ? Math.sin(time * 3 + i) * cell * 0.015 : 0;
      put(ctx, spriteOf(sp, kind, b.color[i], hp), x, y + bob, size * sel, alpha);
    }
    if (s && s.type === 'clear') {
      for (const m of s.made) {
        if (m.conv || m.t > st) continue;
        const q = clamp01((st - m.t) / MADE);
        put(ctx, spriteOf(sp, m.kind, m.color, 0), cx(m.i), cy(m.i), cell * (0.3 + 0.7 * ease(q) + 0.15 * Math.sin(q * Math.PI)));
      }
    }
    if (s && s.type === 'grow') {
      const q = ease(clamp01(st / s.dur));
      put(ctx, sp.btn[s.color] || null, cx(s.to), cy(s.to), cell * (1 - q), 1 - q);
      put(ctx, sp.burr, cx(s.to), cy(s.to), cell * q);
    }
  }

  function drawFall(ctx, s) {
    const b = s.snap, cell = L.cell;
    for (let i = 0; i < W * H; i++) {
      const kind = b.kind[i];
      if (!kind) continue;
      const id = b.id[i], [fx, fy, dur] = s.start.get(id) || [i % W, (i / W) | 0, 0];
      const tx = i % W, ty = (i / W) | 0;
      let x = tx, y = ty, squash = 1;
      if (dur > 0) {
        const q = clamp01(st / dur);
        const k = q * q;    // falling: faster and faster
        x = fx + (tx - fx) * k; y = fy + (ty - fy) * k;
        if (q >= 1) { const after = st - dur; squash = 1 - 0.08 * Math.sin(clamp01(after / 0.07) * Math.PI); }
      }
      const px = L.bx + (x + 0.5) * cell, py = L.by + (y + 0.5) * cell;
      const img = spriteOf(sp, kind, b.color[i], b.hp[i]);
      if (!img) continue;
      if (squash !== 1) { ctx.save(); ctx.translate(px, py + cell * 0.5); ctx.scale(1 + (1 - squash), squash); ctx.drawImage(img, -cell / 2, -cell, cell, cell); ctx.restore(); }
      else put(ctx, img, px, py, cell);
    }
  }

  function drawShuffle(ctx, s) {
    const q = clamp01(st / s.dur), from = q < 0.5 ? shown : s.snap, k = q < 0.5 ? 1 - ease(q * 2) : ease((q - 0.5) * 2);
    const mx = L.bx + L.bw / 2, my = L.by + L.bh / 2;
    for (let i = 0; i < W * H; i++) {
      const kind = from.kind[i];
      if (!kind) continue;
      const x = cx(i), y = cy(i);
      const moving = kind === K.BTN && !from.lock[i];
      put(ctx, spriteOf(sp, kind, from.color[i], from.hp[i]), moving ? mx + (x - mx) * k : x, moving ? my + (y - my) * k : y, L.cell * (moving ? 0.6 + 0.4 * k : 1));
    }
  }

  function drawParts(ctx) {
    const cell = L.cell;
    for (const p of parts) {
      const q = clamp01((time - p.at) / p.life);
      if (time < p.at) continue;
      if (p.kind === 'thread' || p.kind === 'bit') {
        const t = time - p.at, x = p.x + p.vx * t, y = p.y + p.vy * t + 0.5 * cell * 9 * t * t;
        ctx.globalAlpha = 1 - q;
        ctx.fillStyle = p.c;
        if (p.kind === 'thread') { ctx.strokeStyle = p.c; ctx.lineWidth = p.r * 0.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + p.r * 2, y - p.r * 2, x + p.r * 3, y + p.r); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill(); }
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = 0.7 * (1 - q); ctx.strokeStyle = p.c; ctx.lineWidth = cell * 0.08 * (1 - q);
        ctx.beginPath(); ctx.arc(p.x, p.y, cell * (0.25 + 0.4 * q), 0, TAU); ctx.stroke();
      } else if (p.kind === 'beam') {
        ctx.globalAlpha = 0.85 * (1 - q);
        const len = Math.max(L.bw, L.bh) * 1.2 * ease(clamp01(q * 2.5)), w = cell * 0.36 * (1 - q * 0.6);
        const g = p.dir === 'h' ? ctx.createLinearGradient(0, p.y - w, 0, p.y + w) : ctx.createLinearGradient(p.x - w, 0, p.x + w, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, p.c); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        if (p.dir === 'h') ctx.fillRect(p.x - len, p.y - w, len * 2, w * 2); else ctx.fillRect(p.x - w, p.y - len, w * 2, len * 2);
      } else if (p.kind === 'wave') {
        ctx.globalAlpha = 0.8 * (1 - q); ctx.strokeStyle = p.c; ctx.lineWidth = cell * 0.22 * (1 - q);
        ctx.beginPath(); ctx.arc(p.x, p.y, cell * (0.4 + (p.r + 0.6) * ease(q)), 0, TAU); ctx.stroke();
        ctx.globalAlpha = 0.25 * (1 - q); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, cell * (0.3 + p.r * 0.8 * ease(q)), 0, TAU); ctx.fill();
      } else if (p.kind === 'fly') {
        // the butterfly on a curve from where it was to its target
        const k = ease(q), mx = (p.x + p.tx) / 2, my = Math.min(p.y, p.ty) - cell * 2;
        const x = (1 - k) * (1 - k) * p.x + 2 * (1 - k) * k * mx + k * k * p.tx, y = (1 - k) * (1 - k) * p.y + 2 * (1 - k) * k * my + k * k * p.ty;
        ctx.globalAlpha = 1;
        put(ctx, sp.fly[0], x, y, cell * (1 + 0.25 * Math.sin(q * Math.PI)), 1, Math.sin(time * 30) * 0.15);
        if (p.carry) put(ctx, spriteOf(sp, p.carry, 3, 0), x, y + cell * 0.35, cell * 0.6);
      } else if (p.kind === 'spark') {
        const k = ease(q), x = p.x + (p.tx - p.x) * k, y = p.y + (p.ty - p.y) * k, x0 = p.x + (p.tx - p.x) * Math.max(0, k - 0.25), y0 = p.y + (p.ty - p.y) * Math.max(0, k - 0.25);
        ctx.globalAlpha = 0.9; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = cell * 0.14; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(x, y, cell * 0.13, 0, TAU); ctx.fill();
      } else if (p.kind === 'ray') {
        ctx.globalAlpha = 0.9 * (1 - q); ctx.strokeStyle = p.c; ctx.lineWidth = cell * 0.12 * (1 - q * 0.5); ctx.lineCap = 'round';
        const k = ease(clamp01(q * 2));
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (p.tx - p.x) * k, p.y + (p.ty - p.y) * k); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // words floating up: the chain, the finale's bonus
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const f of floats) {
      const q = clamp01((time - f.at) / f.life), size = cell * (f.size || 0.62) * (q < 0.15 ? 0.6 + (0.4 * q) / 0.15 : 1);
      ctx.font = `900 ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      ctx.globalAlpha = q < 0.6 ? 1 : 1 - (q - 0.6) / 0.4;
      const y = f.y - cell * 0.9 * ease(q);
      ctx.lineWidth = size * 0.22; ctx.strokeStyle = 'rgba(60,30,10,.8)'; ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
  }

  // the hint: the two cells lean toward each other now and then
  function setHint(m) { hint = m; hintAt = time; }
  function hintWiggle() {
    const m = hint;
    if (!m) return null;
    const ph = ((time - hintAt) % 1.6) / 1.6, amp = ph < 0.4 ? Math.sin((ph / 0.4) * Math.PI * 2) * L.cell * 0.12 : 0;
    if (m.length === 1) return { a: m[0], b: -1, dx: 0, dy: -Math.abs(amp) };
    const ddx = Math.sign(cx(m[1]) - cx(m[0])), ddy = Math.sign(cy(m[1]) - cy(m[0]));
    return { a: m[0], b: m[1], dx: ddx * Math.abs(amp), dy: ddy * Math.abs(amp) };
  }

  return {
    L, layout, setGame, play, bounce, update, draw, busy, lively, cellAt, float, spark, hurry: (k) => { speed = Math.max(speed, k); },
    select: (i) => { select = i; }, get selected() { return select; }, setHint, clearHint: () => { hint = null; },
    cellXY: (i) => [cx(i), cy(i)], sprites: () => sp, table,
  };
}
