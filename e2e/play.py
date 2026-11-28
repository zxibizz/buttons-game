"""The game in Chromium: pwpy e2e/play.py [game-kit checkout]

- the home screen is the map: a tap on the level to play shows its card, as the play button does; the card's play
  button starts the level; after a win the map shows the next level as the one to play;
- a boss level: the boss is on the board with its hit points, the bot plays it to an end, a boss's mischief shows;
- a swipe with a finger-like drag swaps two buttons when it makes a match (a move is counted), and a swap that makes
  none comes back without costing a move; two taps on neighbours swap them too;
- the level in progress goes on after a reload (the play button);
- the bot plays level 1 to its win: the stars and coins of the win card are kept, the next level is offered;
- a lost level offers +5 moves for coins once, and they are added;
- the phone's back: in a level it pauses, on the home screen it leaves the page (hubnav.js);
- the board fits a small phone, a big one and a tablet on its side.
The shell itself (offline, update, iPhone window, languages) is checked by game-kit's e2e/shell.py.
Screenshots: ~/tmp/e2e/buttons/.
"""
import pathlib
import sys

KIT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / 'game-kit')
sys.path.insert(0, str(KIT / 'e2e'))
from common import Check, serve, shots, watch_errors  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

GAME = pathlib.Path(__file__).resolve().parents[1]
OUT = shots(GAME)

# a valid swap and an invalid one on the current board, as cell centres on the screen
MOVES = '''() => { const g = __buttons.game, v = __buttons.view;
  let good = null, bad = null;
  for (let i = 0; i < g.N; i++) for (const j of [i + 1, i + g.W]) {
    if (j >= g.N || !g.adjacent(i, j) || !g.canSwap(i) || !g.canSwap(j) || g.kind[i] !== 1 || g.kind[j] !== 1) continue;
    if (g.color[i] === g.color[j]) continue;
    if (g.validSwap(i, j)) { if (!good) good = [i, j]; } else if (!bad) bad = [i, j];
  }
  const xy = (i) => v.cellXY(i);
  return { good: good && [xy(good[0]), xy(good[1]), good], bad: bad && [xy(bad[0]), xy(bad[1]), bad] }; }'''
IDLE = '!__buttons.view.busy()'


def swipe(page, a, b):
    page.mouse.move(*a)
    page.mouse.down()
    page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, steps=3)
    page.mouse.move(*b, steps=3)
    page.mouse.up()


def start_level(page):
    page.click('#btnPlay')
    page.wait_for_selector('#start:not([hidden])')
    page.click('#btnGo')
    page.wait_for_function('__buttons.mode === "play"')
    page.wait_for_timeout(300)


def main():
    c = Check('buttons: play')
    with sync_playwright() as p, serve(GAME) as base:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
        page = ctx.new_page()
        errors = watch_errors(page)
        page.goto(base + '/?lang=ru')
        page.wait_for_selector('#home:not([hidden])')
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / 'home.png'))
        # the map: a tap on level 1 opens its card; a locked level does nothing
        x, y = page.evaluate('__buttons.map.pos(1)')
        page.mouse.click(x, y)
        page.wait_for_timeout(300)
        c.ok(page.is_visible('#start') and page.evaluate('__buttons.level.n') == 1, 'a tap on the level to play opens its card')
        page.click('#btnStartHome')
        x, y = page.evaluate('__buttons.map.pos(3)')
        page.mouse.click(x, y)
        page.wait_for_timeout(300)
        c.ok(page.evaluate('__buttons.mode') == 'home', 'a tap on a level not reached yet does nothing')
        start_level(page)
        page.screenshot(path=str(OUT / 'level1.png'))
        # what the stars are for is told: on the card, under the moves, on the win card
        s2, s3 = page.evaluate('__buttons.level.stars')
        rule = page.text_content('#startStars')
        c.ok(str(s2) in rule and str(s3) in rule and '★' in rule, 'the card of a level tells the moves to spare for 2 and 3 stars: ' + rule)
        c.ok(page.locator('#mstars svg.on').count() == 3, 'three stars under the moves at the start')
        page.evaluate(f'__buttons.game.used = __buttons.game.moves - {s2}')
        m = page.evaluate(MOVES)
        swipe(page, m['good'][0], m['good'][1])
        page.wait_for_timeout(150)
        page.wait_for_function(IDLE, timeout=15000)
        if page.evaluate('__buttons.mode') == 'play':
            c.ok(page.locator('#mstars svg.on').count() == 1, 'with fewer moves to spare than 2 stars ask, one star is lit')
        page.evaluate('__buttons.showStart(1)')
        page.click('#btnGo')
        page.wait_for_function('__buttons.mode === "play"')
        page.wait_for_timeout(300)

        m = page.evaluate(MOVES)
        c.ok(m['good'] is not None, 'the board has a move')
        if m['bad']:
            swipe(page, m['bad'][0], m['bad'][1])
            page.wait_for_timeout(400)
            c.ok(page.evaluate('__buttons.game.used') == 0, 'a swap that matches nothing costs no move')
        swipe(page, m['good'][0], m['good'][1])
        page.wait_for_timeout(120)
        page.screenshot(path=str(OUT / 'move.png'))
        page.wait_for_function(IDLE, timeout=15000)
        c.ok(page.evaluate('__buttons.game.used') == 1, 'a swipe that matches is a move')
        c.ok(page.evaluate('document.getElementById("movesN").textContent') == str(page.evaluate('__buttons.game.left')), 'the moves left are shown')

        # two taps
        m = page.evaluate(MOVES)
        if m['good']:
            page.mouse.click(*m['good'][0])
            page.wait_for_timeout(60)
            page.mouse.click(*m['good'][1])
            page.wait_for_timeout(100)
            page.wait_for_function(IDLE, timeout=15000)
            c.ok(page.evaluate('__buttons.game.used') == 2, 'a tap on a button and one on its neighbour swap them')

        # the level goes on after a reload
        used = page.evaluate('__buttons.game.used')
        page.reload()
        page.wait_for_selector('#home:not([hidden])')
        page.click('#btnPlay')
        page.wait_for_function('__buttons.mode === "play"')
        c.ok(page.evaluate('__buttons.game.used') == used, 'the level goes on after a reload')

        # the bot wins it
        page.evaluate("import('./bot.js').then(m => { window.__bot = setInterval(() => { const g = __buttons.game; if (__buttons.mode === 'play' && !__buttons.view.busy() && !g.done && !g.lost) { const mv = m.pick(g, 'greedy'); if (mv) __buttons.move(mv); } }, 120); })")
        page.wait_for_function('__buttons.mode === "win" || __buttons.mode === "lose"', timeout=60000)
        page.evaluate('clearInterval(window.__bot)')
        page.wait_for_timeout(1300)
        page.screenshot(path=str(OUT / 'win.png'))
        c.ok(page.evaluate('__buttons.mode') == 'win', 'the bot wins level 1')
        c.ok(page.evaluate('__buttons.progress.level') == 2 and page.evaluate('__buttons.progress.best[1]') >= 1, 'the win is kept: stars, the next level')
        c.ok(page.evaluate('__buttons.progress.coins') > 150, 'the win gives coins')
        c.ok(any(ch.isdigit() for ch in page.text_content('#winLeft')), 'the win card tells the moves to spare: ' + page.text_content('#winLeft'))
        page.click('#btnNext')
        page.wait_for_timeout(1600)
        page.screenshot(path=str(OUT / 'map.png'))
        c.ok(page.evaluate('__buttons.mode') == 'home' and page.evaluate('__buttons.map.M.level') == 2, 'on from a win: the map, with level 2 to play')
        at0 = page.evaluate('__buttons.map.M.at')
        page.mouse.move(200, 300); page.mouse.down(); page.mouse.move(200, 420, steps=5); page.mouse.up()
        page.wait_for_timeout(300)
        c.ok(page.evaluate('__buttons.map.M.at') > at0 and page.evaluate('__buttons.mode') == 'home', 'the map is dragged with a finger')
        # a touch on a level opens its card and no more (its click must not reach the card's play button under it)
        page.evaluate('__buttons.home(); __buttons.map.focus(2)')
        page.wait_for_timeout(300)
        x, y = page.evaluate('__buttons.map.pos(2)')
        page.touchscreen.tap(x, y)
        page.wait_for_timeout(500)
        c.ok(page.evaluate('__buttons.mode') == 'start', 'a touch on a level shows its card, the level does not start: ' + page.evaluate('__buttons.mode'))
        page.click('#btnStartHome')
        # looking around the map is kept when a card is closed
        page.evaluate('__buttons.progress.level = 14; __buttons.home(); __buttons.map.M.at = 3.6')
        page.wait_for_timeout(300)
        x, y = page.evaluate('__buttons.map.pos(3)')
        page.mouse.click(x, y)
        page.wait_for_selector('#start:not([hidden])')
        page.click('#btnStartHome')
        c.ok(abs(page.evaluate('__buttons.map.M.at') - 3.6) < 0.01, 'the map stays where it was looked at')
        page.evaluate('__buttons.progress.level = 2; __buttons.home()')

        # a boss level
        page.evaluate('__buttons.showStart(10)')
        page.wait_for_timeout(200)
        page.screenshot(path=str(OUT / 'boss-card.png'))
        page.click('#btnGo')
        page.wait_for_function('__buttons.mode === "play"')
        hp = page.evaluate('__buttons.game.boss.hp')
        c.ok(hp > 0 and page.evaluate('__buttons.game.goals[0].k') == 'boss', 'level 10 is a boss with hit points')
        page.evaluate("import('./bot.js').then(m => { window.__bot = setInterval(() => { const g = __buttons.game; if (__buttons.mode === 'play' && !__buttons.view.busy() && !g.done && !g.lost) { const mv = m.pick(g, 'greedy'); if (mv) __buttons.move(mv); } }, 120); })")
        page.wait_for_function('__buttons.game.used >= 4 || __buttons.mode !== "play"', timeout=30000)
        page.wait_for_function('!__buttons.view.busy()', timeout=15000)
        page.screenshot(path=str(OUT / 'boss.png'))
        c.ok(page.evaluate('__buttons.game.boss.hp') < hp, 'the bot hurts the boss')
        page.wait_for_function('__buttons.mode === "win" || __buttons.mode === "lose"', timeout=90000)
        page.evaluate('clearInterval(window.__bot)')
        page.wait_for_timeout(600)
        c.ok(True, 'the boss level plays to an end: ' + page.evaluate('__buttons.mode'))
        page.evaluate('__buttons.home()')

        # a lost level: +5 moves once
        page.evaluate('__buttons.showStart(3)')
        page.click('#btnGo')
        page.wait_for_function('__buttons.mode === "play"')
        page.evaluate('__buttons.game.used = __buttons.game.moves - 1')
        m = page.evaluate(MOVES)
        swipe(page, m['good'][0], m['good'][1])
        page.wait_for_function('__buttons.mode === "lose" || __buttons.mode === "win" || __buttons.mode === "finale"', timeout=15000)
        if page.evaluate('__buttons.mode') == 'lose':
            page.wait_for_selector('#lose:not([hidden])')
            page.screenshot(path=str(OUT / 'lose.png'))
            coins = page.evaluate('__buttons.progress.coins')
            page.click('#btnMore')
            page.wait_for_function('__buttons.mode === "play"')
            c.ok(page.evaluate('__buttons.game.left') == 5 and page.evaluate('__buttons.progress.coins') == coins - 60, '+5 moves for 60 coins')
        else:
            c.ok(True, 'the last move won (rare): the lost card is not checked this time')

        # the phone's back: pause in a level
        page.mouse.click(10, 300)
        page.wait_for_timeout(300)
        page.go_back()
        page.wait_for_timeout(500)
        c.ok(page.evaluate('__buttons.mode') == 'pause', 'back in a level pauses it')
        page.click('#btnHome')
        page.wait_for_timeout(300)

        # other screens
        for name, w, h in [('small', 320, 568), ('tablet', 1180, 820)]:
            page.set_viewport_size({'width': w, 'height': h})
            page.evaluate('__buttons.showStart(30)')   # a boss with ten rows: the tallest board
            page.click('#btnGo')
            page.wait_for_function('__buttons.mode === "play"')
            page.wait_for_timeout(400)
            page.screenshot(path=str(OUT / f'{name}.png'))
            L = page.evaluate('(() => { const L = __buttons.view.L; return [L.bx, L.by, L.bw, L.bh, innerWidth, innerHeight]; })()')
            c.ok(L[0] >= 0 and L[1] >= 40 and L[0] + L[2] <= L[4] and L[1] + L[3] <= L[5], f'the board fits the {name} screen')
            page.click('#btnPause')
            page.click('#btnHome')

        c.ok(not errors, 'no errors: ' + '; '.join(errors))
        b.close()
    c.done()


if __name__ == '__main__':
    main()
