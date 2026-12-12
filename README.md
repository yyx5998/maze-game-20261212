# The Inkmaze Atlas

![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/yyx5998/maze-game-20261212/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/yyx5998/maze-game-20261212/reward.svg)

A maze game for the [make.fun best maze game competition](https://make.fun/bounty/best-maze-game-20261212-1200).

Chart five drowned depths before the tide takes the page. Each depth hides
brass keys in its far corners and one coral gate: find every key, then escape.
Your atlas map fills in as you walk — the fog lifts around you and charted
corridors stay inked. Chalk-mark the dead ends, pulse the compass when you are
lost (it points at your objective and inks a wide circle), pocket star shards
for score, grab hourglasses when the tide runs low, and mind the ink wraiths:
a catch drags you back to the first page and the tide steals 15 seconds.
Every run is timed and counted — time, steps, score, keys, shards and the
percentage of the map you charted all show on the atlas panel.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts`, then
http://localhost:8080). No network, no build step, no dependencies.

- **WASD / arrow keys** — walk
- **Click a tile** — chart a route and walk it
- **E / Shift** — compass pulse (limited; inkwells refill it)
- **Space** — chalk mark on this tile
- **P** pause · **R** retry depth · **M** mute · **Enter** continue

Depths grow from 17×11 to 33×19 cells, keys from one to three, and wraiths
get faster. Finish all five for a rank from Page Turner to Grand Cartographer.

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`,
  one job each: config, random, maze, world, render, input, audio, shots, main)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders of the game (`?shot=cover|title|deep|victory`)
- `serve.ts` — tiny local static server for play-testing

MIT licensed. Original idea, art (drawn in code), names and generated sounds.
