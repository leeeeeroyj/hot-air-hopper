<div align="center">

# Hot Air Hopper

**The only taxi at the seaside festival.**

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

Hot Air Hopper is an original arcade game inspired by the mechanics of *Space Taxi* (John F. Kutcher, Muse Software, 1984). The game is being built in the open; this is what it shows today.

- **A harbour town on festival day.** Each shift is one fixed screen: three houses with numbered roofs to land on, a gas stand, a cloud ceiling with a gap in it, and bunting strung between the rooftops.
- **Painted in code.** The sky, the sea, two rows of houses, the quay, the beach and the pier are painted when a shift loads, with every window, awning and cast shadow placed from the shift's own seed, so a shift always looks the same.
- **A day that moves.** Clouds and festival balloons drift past, the sea glitters, the bunting sways in the breeze and, in the evening, the windows and pad lamps glow.
- **Read by shape, not colour.** The houses you land on carry big numbered signs, and every two-tone pattern (awnings, bunting, the beacon's bands) pairs a light colour with a dark one.

## How to play

Press START on the title and you start Harbour Wall, shift 1, on a festival morning, with your balloon parked on roof 1, its landing legs down. Esc returns to the title.

If your system asks for reduced motion, the bunting doesn't sway, the sun's rays are left out and the title's balloon stays put.

## Controls

| | Keyboard + mouse | Touch |
| --- | --- | --- |
| Start | Enter or Space, or click | Tap |
| Back to the title | Esc | |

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
  paint.ts           paints a shift's scenery onto canvases, once per shift
  backdrop.ts        shows the painted scenery and draws what moves over it
  balloonView.ts     the balloon, its landing legs and its burner's glow
  text.ts            crisp text in the game's fonts
  view.ts            camera fitting and the reduced-motion check
  scenes/            the title and the game
assets/sprites/      the game's 16 × 16 sprites
assets/fonts/        Mochiy Pop One and DotGothic16, with their licences
design/              concept sheet and build plan
tools/sprites.py     sprite search and export script
tools/cdp.mjs        shared headless Chrome harness for the tests
tools/*-test.mjs     headless Chrome checks
```

## Credits

- **Sprites:** from the CC0 [Angais/pixel-art-atlas-1.4m](https://huggingface.co/datasets/Angais/pixel-art-atlas-1.4m) collection of AI-generated pixel art, found with [Pixel Search](https://huggingface.co/spaces/cfahlgren1/pixel-search).
- **Fonts:** [Mochiy Pop One](https://fonts.google.com/specimen/Mochiy+Pop+One) by the Mochiypop Project Authors and [DotGothic16](https://fonts.google.com/specimen/DotGothic16) by the DotGothic16 Project Authors (both SIL Open Font License; the game ships Latin subsets).
- **Engine:** [Phaser](https://phaser.io/).
- **Inspiration:** *Space Taxi* by John F. Kutcher (Muse Software). Hot Air Hopper is an original game and isn't affiliated with or endorsed by the original's rights holders.

## License

The code is released under the [MIT License](LICENSE). The sprites in `assets/sprites/` and `design/` are CC0 (public domain), and the fonts in `assets/fonts/` are under the SIL Open Font License.
