[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/mrizki158/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/mrizki158/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# STORMCOAST — Tidebound Survival

[![make.fun](https://make.fun/badge.svg)](https://make.fun/c/best-survival-game-20261130-2200)

A complete 2D survival game for the make.fun bounty **best-survival-game-20261130-2200**.
Washed up with nothing on a storm-battered island coast, you gather driftwood,
stone, fiber, berries and fish, build a campfire, a shelter, snares and a signal
fire — and get rescued before hunger, cold or the grey wolves finish you.

## What's in the game

- **Day-night cycle** — gather and build by day; at night the wolves hunt, and
  the cold bites unless you stay near a lit fire.
- **5 gatherable resources** — driftwood, stone, fiber, berries, fish (shore fishing).
- **7 crafts & buildings** — campfire, shelter, snare trap, spear, torch, stone
  axe, signal fire. Gathering leads to crafting that answers a danger.
- **2+ threat types** — grey wolves with wander / stalk / chase / attack / flee
  AI, plus hunger, cold and storms with lightning.
- **12 story quests** (day-goal chain from first driftwood to the signal fire)
  plus a **free survival mode** with endless days.
- **Progression** — 6 medals (First Light, Wolfslayer, Master Builder, Full
  Belly, Storm Rider, Rescued) and 4 ranks (Castaway → Settler → Keeper of the
  Coast → Stormlord).
- **Feel** — spear swings with knockback, floating pickup labels, gather
  progress rings, campfire crackle, thunder, hit flashes, a camera that shows
  the danger before it arrives.
- **Original everything** — the Tidebound Engine, the island, the art, the
  sounds (procedural WebAudio) and the names are all our own.

## Controls

- **WASD / arrows** — move · **E** — gather / interact (hold) · **Mouse click** —
  attack with the spear / place a building
- **B** — craft & build panel · **1–7** — pick a recipe · **Q** — eat berries ·
  **R** — eat cooked fish · **P / Esc** — pause · **M** — mute
- **Enter** — start the story (12 quests) · **F** — free survival

## Play it

Serve `game/` with any static server and open `index.html` in desktop Chrome.
No network, no build step.

## Layout

- `main.ts` — the program that hands the game in (copies `game/` +
  `screenshots/` to `/output`, writes `dossier.json` via `vendor/makefun-game.ts`)
- `game/index.html` — the page
- `game/src/main.js` — game loop, wiring, camera, rescue countdown
- `game/src/world.js` — island generation, terrain, day-night, storms
- `game/src/player.js` — movement, health / hunger / warmth, inventory
- `game/src/gather.js` — gathering, fishing, cooking, sleeping, signal fire
- `game/src/crafting.js` — the 7 recipes, ghost-preview placement
- `game/src/creatures.js` — wolf AI, fish, gulls
- `game/src/quests.js` — 12 quests, 6 medals, 4 ranks
- `game/src/render.js` — all drawing: island, entities, night lighting, HUD
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — procedural WebAudio sounds
- `game/src/shots.js` — deterministic staged scenes for the screenshots
- `game/src/rng.js` — seeded random numbers

## License

MIT — see `LICENSE`.
