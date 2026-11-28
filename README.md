# Buttons (buttons-game)

Match the buttons, three or more in a row: no ads, works offline.

A match-3 game for the family, on a sewing box theme. Buttons of six colours, told apart by their shape too (round,
flower, square, heart, drop, hexagon). A move swaps two neighbours — a finger pushes one onto the other, or two taps;
a swap that makes no match comes back and costs nothing. Matches: three or more in a line, or a 2 × 2 square.
No timer and no lives: a level has a number of moves; lost, it is played again at once.

What long matches make (and two of them swapped together make one bigger effect):

| Match | Special | Effect |
|---|---|---|
| 4 in a line | spool | clears the column across a row match, the row across a column match |
| 2 × 2 square | butterfly | takes its four neighbours, then flies to the cell that helps the goals most |
| L or T of 5 | ball of yarn | 5 × 5 without the corners |
| 5 in a line | rainbow button | swapped with a button, takes every button of its colour |

Combos: spool + spool — a cross; spool + yarn — three rows and three columns; yarn + yarn — 9 × 9; butterfly + another —
the butterfly carries it to its target; rainbow + a special — every button of the commonest colour becomes that special
and goes off; rainbow + rainbow — the whole board.

Goals and obstacles, introduced one at a time: collect buttons of a colour; fabric patches under the cells (1–2 layers,
worn by what is taken on them); boxes (1–3 layers, broken by a match beside them); thread knots (the button can't move);
tins (1–2 layers, only specials break them); burrs (a move that takes none lets one grow onto a neighbour); thimbles
(brought down to the bottom). A level has at most four kinds of obstacle.

Every tenth level is a boss: it sits over the board (4 × 2 cells in a band above the play rows; new buttons come in
from under it) with hit points — every hit on one of its cells, by a match right under it or a blast, takes one — and
every few moves does its mischief: the kitten knots buttons, the mouse packs them into boxes, the burr king throws
burrs. At no hit points it runs off and the level is won.

The home screen is the map: the levels are knots on a stitched path that winds up over pieces of fabric, ten levels a
fabric, the boss at its end. The path is sewn as far as the player has come, a pin marks the level to play; the map is
dragged with a finger, a tap on an open level plays it again. After a win the pin walks on to the next level.

Between levels: 1–3 stars for the moves to spare when the goals are met (two thresholds a level, set by the bot; told
on the level's card, shown as three stars under the move counter that go out as the moves run down, and on the win
card; a level can be played again for more) and
coins (a win, the moves left — they turn into spools that go off — and a first win). Coins buy +5 moves once per try,
scissors (snip one cell) and, from level 11, a ball of yarn or a rainbow button on the board at the start. Every level
can be won without them. After level 120 the levels go on without end (41–120 again, mirrored, other goal colours).
(Rooms done up with the stars were in 0.4; the owner found them not worth it and they went in 0.5.0. The map and the
bosses came in 0.6.0, at his wish: "a map and bosses".)

## Layout

- `public/` — the game, served as it is (no build step):
  - `core.js` — the rules, with no browser: the board, a move and everything it sets off (matches, specials, combos,
    obstacles, falling, mixing a board with no move), the goals, saving. A move returns its steps for the picture;
  - `bot.js` — players (random, greedy, casual, smart) for the tuner, the tests, the hint and `?bot`;
  - `levels.js` — the 120 levels, **written by `tools/tune.mjs`**; `level.js` — a level by number (and the endless ones),
    stars, prices;
  - `view.js` — the board on the canvas: plays a move's steps back (swap, clear with the specials' effects, fall, a burr
    growing, the boss and its mischief, mixing); `art.js` — every thing drawn by code into sprites; `map.js` — the
    map of the home screen;
  - `client.js` — screens, input, the progress between levels; `sounds.js` — sounds; `music/` — two music-box tracks
    (made for the game by a script: synthesized, no samples);
  - `hubnav.js` — the phone's back inside the hub (from the hub; not part of the kit): in a level the pause, on the
    home screen the hub;
  - `lang.js` and `lang/<code>.js` — the game's words in 13 languages; `version.js`, `sw.js` — the version and the
    offline cache (`tools/release.mjs` writes both);
  - `kit/` — the shell from [game-kit](https://github.com/zxibizz/game-kit): screen and canvas, sound, saving,
    updates, languages, settings. **Not edited here**: change it in game-kit and run `tools/kit-sync.mjs`.
- `tools/plan.mjs` — the levels as a plan: board shapes, obstacle patterns (mirrored left-right), the table in order,
  the rules a level must keep (`problems()`); `tools/tune.mjs` — tunes them with the bots; `tools/tune-report.md` —
  its last report; `tools/icons.py` — the icons from the game's own drawings.
- `server/` — Node 22 without dependencies: static files and `/healthz`.
- `test/` — `node --test test/*.test.js`: `core.test.js` (rules, levels, bot), `kit.test.js` comes from game-kit.
- `e2e/play.py` — the game in Chromium (`pwpy e2e/play.py`), screenshots in `~/tmp/e2e/buttons/`.

## Levels and difficulty

A level is a shape and obstacles placed by patterns (`tools/plan.mjs`). Its moves are not chosen by hand: the casual
bot (it takes any of the three best moves — a person sees a good move, not always the best one) plays it 240 times
with no move limit, and the limit is the smallest that gives the share of wins its kind aims at: teach 97 %, easy 88 %,
normal 75 %, hard 50 % (hard levels are marked, one or two in ten, never two in a row), boss 70 %. The tuner also flags a level when
luck decides it (casual hardly beats random), when the board often has to be mixed, when the goals come all at the start
or the end, or when lost games end far from the goal.

```sh
node tools/tune.mjs              # all levels (about 10 minutes on 4 cores): public/levels.js, tools/tune-report.md
node tools/tune.mjs 57,61,67     # some levels; the others keep their last result (tools/tune-results.json)
```

After a change of the rules or the bot, tune again: the moves of every level depend on them.

## Develop

```sh
npm start                      # http://localhost:8080 (?seed=N fixes the level's luck, ?bot lets the bot play)
node --test test/*.test.js
node tools/release.mjs --assets   # after adding or removing a file in public/
```

## Release

Every change in `public/` needs a new version, or devices stay on the old one:

```sh
node tools/release.mjs X.Y.Z   # version.js, sw.js, package.json and the offline file list
git commit -am "release: X.Y.Z" && git tag vX.Y.Z && git push origin main vX.Y.Z
```

The tag builds `ghcr.io/zxibizz/buttons-game:X.Y.Z` (GitHub Actions, after the tests).

## game-kit

`kit.lock.json` records the version of game-kit and the hashes of its files. To move to another version:

```sh
node tools/kit-sync.mjs ../game-kit --ref vX.Y.Z
node --test test/*.test.js && node tools/release.mjs <next version>
```
