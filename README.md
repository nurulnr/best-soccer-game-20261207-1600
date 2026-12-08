# Sunset Street Cup

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/nurulnr/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/nurulnr/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A small original street soccer game, played on a rooftop pitch at dusk.
The Sunset Strikers meet the Harbor Rovers for two minutes on the clock:
four a side, a keeper each, and the most goals wins. You drive the ringed
player — it switches to whichever Striker is nearest the ball — chasing it
down, carrying it at goal, and shooting for the corners while the Rovers'
keeper guards his line.

Move with WASD or the arrow keys. Space shoots at the goal; a mouse click
shoots at the pointer. P pauses, R restarts the match. After a goal the
teams reset for kickoff, and at 00:00 the whistle blows for full time.

## Run it

Serve `game/` with any static server and open `index.html` in a desktop browser:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

No build step, no libraries, no network requests — plain Canvas 2D and the
Web Audio API for a few small sounds. The entry program `main.ts` (Node 22)
copies `game/` and `screenshots/` to `/output` and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page; `game/src/` holds one module per job:
  `config.js` (pitch, teams, tuning), `random.js` (seeded random),
  `world.js` (players, ball, goals, clock, AI), `render.js` (every pixel),
  `input.js` (keyboard and mouse), `sound.js` (small Web Audio sounds),
  `shots.js` (staged screenshot scenes and the autopilot), `main.js`
  (boot and render loop).
- `screenshots/` — real renders of the game's own code in headless Chrome.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

MIT licensed. Built for the [make.fun bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

---

<sub>Entered on [make.fun](https://make.fun/?ref=1qjw595z&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
