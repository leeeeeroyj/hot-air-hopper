<div align="center">

# Hot Air Hopper

**Pilot the taxi at the seaside balloon festival.**

An arcade game about flying a hot-air balloon taxi over a harbour town on festival day. It runs in the browser.

### [▶ Play it now](https://leeeeeroyj.github.io/hot-air-hopper/)

[![Deploy](https://github.com/leeeeeroyj/hot-air-hopper/actions/workflows/deploy.yml/badge.svg)](https://github.com/leeeeeroyj/hot-air-hopper/actions/workflows/deploy.yml)
![Phaser 4](https://img.shields.io/badge/Phaser-4-8a5cf6)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

![Hot Air Hopper's title over Harbour Wall on a festival morning: a pastel harbour town under a bank of cloud, a red-and-white beacon, bunting strung between the rooftops, festival balloons drifting in a lilac sky, and the player's red balloon taxi floating in front of the town. Numbered signs mark the three houses you land on, and a striped kiosk marked GAS stands on the quay](docs/screenshot.png)

</div>

## About

Hot Air Hopper is an original arcade game inspired by the mechanics of *Space Taxi* (John F. Kutcher, Muse Software, 1984). The game is being built in the open; this is how it plays today.

- **A balloon, not a rocket.** The burner heats the envelope, so the balloon answers it a moment late: you fire early to stop a fall, and ease off early to stop a climb. Two little fans push you sideways and a vent lets air out.
- **Landing legs that trim the fans.** Lower the legs to land; with them down the fans only nudge you, so line up first. Come down with them up and you bump the basket.
- **Graded landings.** Chevrons beside the basket count your falling speed. A feather landing pays the tip half again; a soft one pays it all; a bump pays three quarters; a hard landing bounces you off and costs a patch.
- **Fares on the roofs.** A passenger appears on a numbered roof and hails you. Land on their roof and they walk to the basket and ask for another roof by number. Their tip drains while they ride, so fly straight there. Keep someone waiting too long and they give up; whizz past them and they duck and fine you 2 coins.
- **Three kinds of passenger.** Tourists are easy-going. Couriers tip big, but their tip drains three times as fast. Bakers carry a cake: a feather landing doubles their tip, and a bump or a scrape on the way squashes it to nothing.
- **Streaks.** Clean deliveries in a row multiply the tip: ×2 from the second, ×3 from the fourth, ×4 from the sixth. A bump, a scrape or a knock ends the streak.
- **Up, please.** After six fares, one last passenger asks to go up. The clouds part above the town: fly them through the gap to clear the shift, with a bonus for the gas you have left.
- **Things in the air.** Kites sway on their strings and gulls work the rooftops. A biplane or a V of geese crosses on its lane after an arrow blinks at the edge it will come from; fireworks fizz on the pier with a dotted line up their path before they launch and burst. Lucky coins and sewing kits float over the town for the taking.
- **Patches and gas.** A scrape, a hard landing or a knock from anything in the air costs one of three patches, and a sewing kit mends one; with none left, the next knock pops the balloon. Your fare parachutes home, and a new balloon waits on roof 1. The burner uses gas: land on the gas stand to fill up, at a coin for every 5 gas (free up to a third of a tank if you're broke). An empty tank still lifts, weakly.
- **A harbour town on festival day.** One fixed screen per shift, painted in code: the sky, the sea, two rows of houses, the quay, the beach and the pier, with drifting clouds and festival balloons, glittering sea and bunting in the breeze.
- **A lounge band on the basket radio.** Rhodes, walking bass, brushed drums and vibes, all played live in the browser. The drums hush on a final approach and a shaker comes in when a tip runs low. Every action has its sound, and the passengers babble.
- **Read by shape, not colour.** Roofs carry big numbered signs, and passengers ask for a roof by the same number in a ring, or an arrow for up. Couriers wear a double chevron and bakers a wave. Patches are filled or hollow diamonds, the gas gauge blinks with a ! when low, the chevrons count your speed, and every warning is an arrow, a ! or a dotted line, with a sound.

## How to play

Press START on the title and you start Harbour Wall, shift 1, on a festival morning, with your balloon parked on roof 1. Pick fares up and land them on the roof they ask for. The bar along the top shows your coins, the fare you're carrying (their roof and their draining tip) or who's hailing, your gas and your patches. Clear a shift through the cloud gap and the next one starts, keeping your coins. Three shifts are in so far (Harbour Wall in the morning, Lighthouse Point in the afternoon, Firework Pier in the evening), and they loop; the town clock, your three balloons and the other nine shifts arrive in the next milestone. Esc (or Back on a controller) returns to the title.

If your system asks for reduced motion, the screen doesn't shake, there are fewer sparks, the bunting doesn't sway, the sun's rays are left out and the title's balloon stays put.

## Controls

| | Keyboard | Controller |
| --- | --- | --- |
| Burner | ↑ or W | Left stick up or D-pad up |
| Fans | ← → or A D | Left stick or D-pad |
| Vent | ↓ or S | Left stick down or D-pad down |
| Legs up and down | Space, X or Enter | A |
| Sound on and off | M, or click the speaker | Y |
| Start | Enter or Space, or click **START** | A or Start |
| Back to the title | Esc | Back |

Controllers show up once you press a button. Touch controls aren't in yet.

## Run it locally

You need [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build to dist/
```

Every push to `main` builds the game and deploys it to GitHub Pages.

## Project layout

```
src/
  main.ts            game setup and fonts
  config.ts          sizes, fonts and the sprite list
  palettes.ts        the colours of morning, afternoon and evening
  shifts.ts          each shift's houses, pads, bunting and the rest
  balloon.ts         the flight model: heat lag, legs, collisions, landings, patches
  fares.ts           passengers: hailing, boarding, riding, paying
  hazards.ts         kites, gulls, biplanes, geese and fireworks, with their warnings
  controls.ts        keyboard and controller input
  effects.ts         sparks, flame, puffs, rising words and shake
  bubble.ts          speech bubbles
  audio/             the synth voices, the band and the sound effects
  paint.ts           paints a shift's scenery onto canvases, once per shift
  backdrop.ts        shows the painted scenery and draws what moves over it
  balloonView.ts     the balloon, its landing legs and its burner's glow
  text.ts            crisp text in the game's fonts
  view.ts            camera fitting and the reduced-motion check
  scenes/            the title, the game and the HUD
assets/sprites/      the game's 16 × 16 sprites
assets/fonts/        Mochiy Pop One and Fredoka, with their licences
design/              concept sheet and build plan
tools/sprites.py     sprite search and export script
tools/cdp.mjs        shared headless Chrome harness for the tests
tools/*-test.mjs     headless Chrome checks
```

## Credits

- **Sprites:** from the CC0 [Angais/pixel-art-atlas-1.4m](https://huggingface.co/datasets/Angais/pixel-art-atlas-1.4m) collection of AI-generated pixel art, found with [Pixel Search](https://huggingface.co/spaces/cfahlgren1/pixel-search).
- **Fonts:** [Mochiy Pop One](https://fonts.google.com/specimen/Mochiy+Pop+One) by the Mochiypop Project Authors and [Fredoka](https://fonts.google.com/specimen/Fredoka) by the Fredoka Project Authors (both SIL Open Font License; the game ships Latin subsets).
- **Engine:** [Phaser](https://phaser.io/).
- **Inspiration:** *Space Taxi* by John F. Kutcher (Muse Software). Hot Air Hopper is an original game and isn't affiliated with or endorsed by the original's rights holders.

## License

The code is released under the [MIT License](LICENSE). The sprites in `assets/sprites/` and `design/` are CC0 (public domain), and the fonts in `assets/fonts/` are under the SIL Open Font License.
