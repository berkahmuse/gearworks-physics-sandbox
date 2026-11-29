# GEARWORKS — Rube Goldberg Physics Sandbox

[![Make.fun competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/berkahmuse/gearworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/berkahmuse/gearworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox game that runs offline in a desktop browser.
Build Rube Goldberg machines on a workbench — motor gears that mesh and spin
their neighbours, domino chains, funnels, portals, conveyor belts, springs,
ropes and bombs — then tip the first domino and watch the chain reaction.

## Play it

```sh
node serve.ts --port 8083
# open http://localhost:8083/
```

No build step, no network requests: `game/index.html` and its ES modules
are the whole game.

## What's inside

- **A physics engine written from scratch** (`game/src/physics.js`):
  Verlet particles, rod / spring / rope constraints, circle collision,
  static segments, wind, gravity, explosions, meshing gears that trade
  angular velocity, conveyor belts and paired portals.
- **A sandbox of parts** (`game/src/parts.js`, `game/src/world.js`): steel
  and bouncy balls, crates, planks, motor gears, dominoes, wheels, funnels,
  conveyors, portals, springs, ropes, bombs, pourable sand, pins and an
  eraser — 17 tools, plus gravity flip, wind, pause and single-step.
- **Four challenges** (`game/src/challenges.js`): *Domino Rally* (bridge the
  gap, ring the bell), *Gear Train* (mesh gears to raise the lift), *Marble
  Maze* (funnel the marble into the cup) and *Tower Takedown* (knock the
  golden gear off its pedestal). Wins earn up to 3 stars against a parts
  budget and the clock.
- **Chain-reaction feel** (`game/src/render.js`, `game/src/audio.js`): a
  live chain meter, screen shake, dust, sparks, smoke and confetti,
  synthesised WebAudio thuds, bells and fanfares — no audio files.
- **Deterministic staged shots** (`game/src/scenes.js`): open
  `?shot=cover|domino|gears|marble&seed=…` for a reproducible mid-action
  tableau, the source of the screenshots.

## Controls

| Key | Action |
|-----|--------|
| 1–9, 0, P, S, R, B, N, X, E | Switch tool |
| Space | Pause |
| G | Flip gravity |
| W | Wind on/off |
| C | Clear |
| . | Step one frame while paused |
| M | Mute |

Shift-click while placing a gear to start it with its motor on; click any
gear to toggle its motor.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library (`vendor/makefun-game.ts`, the kit's copy,
unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
