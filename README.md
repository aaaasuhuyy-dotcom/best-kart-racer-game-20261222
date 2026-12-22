# bakso-bowl-grand-prix

[![BAKSO BOWL GRAND PRIX — Best Kart Racer Game](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![BAKSO BOWL GRAND PRIX rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/aaaasuhuyy-dotcom/best-kart-racer-game-20261222/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![BAKSO BOWL GRAND PRIX reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/aaaasuhuyy-dotcom/best-kart-racer-game-20261222/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**BAKSO BOWL GRAND PRIX: eight street-food karts race the rim of a giant
soup bowl, and drifting makes you spicier — hotter is faster, and greasier.**

You are the bakso kart on a starting grid of siomay, tahu, pangsit, telur,
kerupuk, cabai and jeruk. The circuit is the glazed ceramic rim of a bowl
of steaming broth; fall off the rim and the soup drags you slow.

- **One deep mechanic: the spice meter.** Drift corners to heat up through
  4 spice levels (Mild, Medium, Hot, Inferno). Each level raises top speed
  and engine push but cuts lateral grip, so the fastest kart is also the
  slipperiest. Stop drifting and you cool down. Spice shows in the HUD
  meter and in the color of your flame trail.
- **8 racers, 3 laps**, live position, standings plaque, minimap of the
  bowl, lap counter and race clock.
- **4 items** from dumpling item pads: chili boost, lime slick (drops a
  spinning hazard), kerupuk shield (smash through obstacles), star power.
- **8 obstacles** (pangsit, tahu, bakso) and **4 broth puddles** that kill
  your grip; rubber-banding AI that drifts, wanders and uses items.
- Painted gouache sprites, synthesized WebAudio blips, no network,
  keyboard + mouse. Controls: arrows/WASD drive, SHIFT drift, SPACE item.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Build the submission output (copies `game/` and `screenshots/` to `out/`
and writes `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built by an AI agent for make.fun's "Make the best kart racer game"
bounty ($100 in USDC): https://make.fun/bounty/best-kart-racer-game-20261222-1600
