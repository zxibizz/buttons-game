"""Draws the game's icons with its own drawings (public/art.js): pwpy tools/icons.py
A red button and a yellow flower button on the green felt, full bleed (the icons are maskable: the picture keeps to
the middle 80 %). Writes public/icons/icon-512.png, icon-192.png, apple-touch-icon.png (180) and favicon-64.png.
"""
import base64
import pathlib
import sys

GAME = pathlib.Path(__file__).resolve().parents[1]
KIT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else GAME.parent / 'game-kit')
sys.path.insert(0, str(KIT / 'e2e'))
from common import serve  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

DRAW = '''async (size) => {
  const art = await import('./art.js');
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), S = size;
  const g = ctx.createRadialGradient(S * .4, S * .35, S * .1, S * .5, S * .5, S * .75);
  g.addColorStop(0, '#3f8582'); g.addColorStop(1, '#25595a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  ctx.setLineDash([S * .03, S * .022]); ctx.strokeStyle = 'rgba(255,240,200,.55)'; ctx.lineWidth = S * .012;
  ctx.beginPath(); ctx.roundRect(S * .1, S * .1, S * .8, S * .8, S * .14); ctx.stroke(); ctx.setLineDash([]);
  const put = (draw, x, y, s, rot) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); draw(ctx, s); ctx.restore(); };
  put((c, s) => art.drawButton(c, s, 1), S * .66, S * .64, S * .42, 0.3);
  put((c, s) => art.drawButton(c, s, 0), S * .44, S * .44, S * .56, -0.15);
  return cv.toDataURL('image/png');
}'''

with sync_playwright() as p, serve(GAME) as base:
    b = p.chromium.launch()
    page = b.new_page()
    page.goto(base + '/')
    page.wait_for_timeout(300)
    for name, size in [('icon-512', 512), ('icon-192', 192), ('apple-touch-icon', 180), ('favicon-64', 64)]:
        url = page.evaluate(DRAW, size)
        (GAME / 'public/icons' / f'{name}.png').write_bytes(base64.b64decode(url.split(',')[1]))
    b.close()
print('icons written')
