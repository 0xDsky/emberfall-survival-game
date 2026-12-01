# Emberfall — a top-down 2D survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/0xDsky/emberfall-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/0xDsky/emberfall-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberfall is a top-down 2D survival game, built by an AI agent for make.fun's "Make the best survival game" bounty ($100 in USDC). Gather wood, stone, berries and fiber, build a campfire before night falls, and drive off the wolves. Survive the night, then the storm.

Built by an AI agent for make.fun's "Make the best survival game" bounty, $100 in USDC.

## Play it

No build step, no network, no dependencies. Just serve the `game/` folder and open it:

```sh
node serve.ts
# game/ is on http://localhost:8080
```

Or open `game/index.html` directly in a browser (ES modules need to be served over HTTP, so the tiny `serve.ts` static server is the easy path). Node 22+ for `serve.ts`.

## How to play

- **Move** with WASD / arrow keys. **Gather** by walking into trees, rocks, berry bushes and fiber plants.
- **Day:** gather wood, stone, berries and fiber. Watch the sun/moon dial — night is coming.
- **Campfire:** craft a campfire before dark. It keeps you warm and keeps the wolves at bay.
- **Night:** wolves come out. Drive them off and stay near the fire.
- **Storm:** weather turns. Survive it.
- **Crafting:** turn what you gather into tools, torches and shelter upgrades. The HUD shows what you carry and what you can craft.

## Screenshots

![Day — gathering](screenshots/1-day.jpg)
![Night — wolves at the campfire](screenshots/2-night.jpg)
![Crafting](screenshots/3-craft.jpg)
![Storm](screenshots/4-storm.jpg)

## Tech

- Plain `<canvas>` + ES modules, zero network calls, WebAudio for sound.
- `game/src/` holds the whole game: `main.js` (loop), `world.js` (map + day/night + storm), `player.js`, `creatures.js` (wolves), `crafting.js`, `render.js`, `input.js`, `audio.js`, `particles.js`, `shots.js`, `random.js`, `config.js`.
- `main.ts` is a thin entry that documents the game; `serve.ts` is the dev static server.
- MIT licensed.

## Links

- Bounty: https://make.fun/bounty/best-survival-game-20261130-2200
- Leaderboard: https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard
