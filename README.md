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

![Hot Air Hopper's title over Harbour Wall on a festival morning: a pastel harbour town under a bank of cloud, a red-and-white beacon, bunting strung between the rooftops, festival balloons drifting in a lilac sky, and the player's yellow balloon taxi, with a checker band round it, floating beside the beacon. Numbered signs mark the three houses you land on, and a striped kiosk marked GAS stands on the quay](docs/screenshot.png)

</div>

## About

Hot Air Hopper is an original arcade game inspired by the mechanics of *Space Taxi* (John F. Kutcher, Muse Software, 1984). The game is being built in the open; this is how it plays today.

- **A balloon, not a rocket.** The burner heats the envelope, so the balloon answers it a moment late: you fire early to stop a fall, and ease off early to stop a climb. Two little fans push you sideways and a vent lets air out.
- **Mooring ropes that trim the fans.** Drop the ropes to land; with them down the fans only nudge you, so line up first. Come down with them up and you bump the basket.
- **Graded landings.** Chevrons beside the basket count your falling speed. A feather landing pays the tip half again; a soft one pays it all; a bump pays three quarters; a hard landing bounces you off and costs a patch.
- **Fares on the roofs.** A passenger appears on a numbered roof and hails you. Land on their roof and they walk to the basket and ask for another roof by number. Their tip drains while they ride, so fly straight there. Keep someone waiting too long and they give up; whizz past them and they duck and fine you 2 coins.
- **Three kinds of passenger.** Tourists are easy-going. Couriers tip big, but their tip drains three times as fast. Bakers carry a cake: a feather landing doubles their tip, and a bump or a scrape on the way squashes it to nothing.
- **Streaks.** Clean deliveries in a row multiply the tip: ×2 from the second, ×3 from the fourth, ×4 from the sixth. A bump, a scrape or a knock ends the streak.
- **Up, please.** After six fares, one last passenger asks to go up. The clouds part above the town: fly them through the gap to clear the shift, with a bonus for the gas you have left and the time left on the town clock.
- **A trick on every shift.** Twelve shifts run from morning to the evening fireworks, and each has its own: gulls that dive, washing lines in a gust, a ferry deck that drifts and bobs, a tide that covers a roof, windmill sails, looping stunt planes, cabins on a big wheel.
- **Things in the air.** Kites sway on their strings and gulls work the rooftops. A biplane or a V of geese crosses on its lane after an arrow blinks at the edge it will come from; fireworks fizz on the pier with a dotted line up their path before they launch and burst. Lucky coins and sewing kits float over the town for the taking.
- **Patches and gas.** A scrape, a hard landing or a knock from anything in the air costs one of three patches, and a sewing kit mends one; with none left, the next knock pops the balloon. Your fare parachutes home, and a new balloon waits on roof 1 if you have one left. The burner uses gas: land on the gas stand to fill up, at a coin for every 5 gas (free up to a third of a tank if you're broke). An empty tank still lifts, weakly.
- **A harbour town on festival day.** One fixed screen per shift, painted in code: the sky, the sea, two rows of houses, the quay, the beach and the pier, with drifting clouds and festival balloons, glittering sea and bunting in the breeze.
- **A lounge band on the basket radio.** Rhodes, bass, brushed drums and vibes, all played live in the browser: an easy bossa in the morning, an up-tempo swing in the afternoon and a slow ballad in the evening. The band follows your flying: the drums hush on a final approach, a shaker comes in when a tip runs low, and the vibes take the tune while you're on a streak. Every action has its sound, and the passengers babble.
- **Read by shape, not colour.** Roofs carry big numbered signs, and passengers ask for a roof by the same number in a ring, or an arrow for up. Couriers wear a double chevron and bakers a wave. Patches are filled or hollow diamonds, the gas gauge blinks with a ! when low, the chevrons count your speed, and every warning is an arrow, a ! or a dotted line, with a sound.

## How to play

Press START on the title and you start Harbour Wall, shift 1, on a festival morning, with your balloon parked on roof 1. Pick fares up and land them on the roof they ask for.

- **The bar along the top** shows your coins, the fare you're carrying (their roof and their draining tip) or who's hailing, your gas, your patches, the balloons you have left and your streak. The thin line under it fills as the town clock runs.
- **Clear a shift** through the cloud gap and the next one starts, keeping your coins. The pay is the last fare, half the gas you have left, and a third of a coin for every second left on the clock.
- **The town clock** strikes 150 seconds into a shift. The shift ends there, the waiting fares walk home, and the next shift starts. It costs no balloon.
- **Three balloons,** and another every time your purse passes 500 coins. Pop the last one and it's game over: retry the shift with three fresh balloons and an empty purse, or go back to the title.
- **Clear all twelve shifts** and the festival ends in fireworks.
- **Your best purse is the high score,** shown on the title. It's saved whenever a run ends, and when you leave one for the title.

| Shift | Trick |
| --- | --- |
| 1. Harbour Wall | Two kites sway over the sea wall and a gull works the quay. |
| 2. Fish Market | Gulls circle the stalls. One squawks and flashes under a ! over a balloon below it, then dives. |
| 3. Washing Lines | Sheets hang on lines between the houses. A gust warns with a whoosh, streaks across the sky and stirring sheets, then pushes you sideways. Gusts take turns blowing left and right. |
| 4. Ferry Slip | Roof 3 is the ferry's deck, drifting in the slip and bobbing on the swell. Touch the sea and you splash, which costs a patch. |
| 5. Lighthouse Point | A biplane crosses on its lane, and the lighthouse stands in the middle. |
| 6. Sandcastle Beach | The tide comes in and covers the beach hut, roof 3, for a while. Fares keep off it while it's under water or about to be, and anyone waiting there wades off. |
| 7. Windmill Hill | The windmill's sails sweep slowly through the middle of town. |
| 8. Air Show | Two stunt planes loop on the band's beat, trailing smoke you can see through. |
| 9. Promenade | Geese fly home in a V on two lanes as the lights come on. |
| 10. Big Wheel | Roofs 2 and 3 are cabins on the turning big wheel. |
| 11. Firework Pier | Rockets fizz, then shoot straight up. Geese cross overhead. |
| 12. Grand Finale | Fireworks, geese, a biplane and a kite all at once, and the last gap opens into the fireworks. |

Add `?attract` to the address and the game plays itself, silently, one 40-second demo after another. An autopilot flies the real balloon: it takes fares, tops up at the gas stand, grabs coins and ducks under the geese. Each demo's shift is picked by `?seed=<n>` (or at random). It's the mode the [Arcadia](https://leeeeeroyj.github.io/arcadia/) cabinets show.

If your system asks for reduced motion, the screen doesn't shake or roll, nothing flashes, there are fewer sparks, the bunting doesn't sway, the sun's rays are left out and the title's balloon stays put.

## Controls

| | Keyboard | Controller | Touch |
| --- | --- | --- | --- |
| Burner | ↑ or W | Left stick up or D-pad up | Hold **BURN** |
| Fans | ← → or A D | Left stick or D-pad | Left thumb: push left or right |
| Vent | ↓ or S | Left stick down or D-pad down | Left thumb: push down |
| Ropes up and down | Space, X or Enter | A | Tap **ROPES** |
| Sound on and off | M, or click the speaker | Y | Tap the speaker, top right |
| Start | Enter or Space, or click **START** | A or Start | Tap the screen |
| Pause | P or Esc, or click **II** | Start or Back | Tap **II**, top right |
| Menus: choose | ↑ ↓ or W S | Left stick or D-pad | |
| Menus: pick | Enter or Space, or click the button | A | Tap the button |

On a phone, play it sideways. The stick appears wherever your left thumb lands and follows it if it wanders. BURN and ROPES sit under your right thumb: a touch anywhere on the right takes the nearer one, and a thumb on BURN keeps burning wherever it slides. Each button is filled while it's on. Switching to another tab, or turning the phone upright, pauses the game too. In the pause menu, P, Start or **II** resumes, and Esc or Back goes to the title. Controllers show up once you press a button.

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
  shifts.ts          the twelve shifts: houses, pads, tricks, bunting and the rest
  balloon.ts         the flight model: heat lag, ropes, collisions, landings, patches
  fares.ts           passengers: hailing, boarding, riding, paying
  hazards.ts         kites, gulls, biplanes, geese, fireworks, sheets, sails and stunt planes
  hi.ts              the high score
  attract.ts         the ?attract demo mode's settings
  pilot.ts           the demo's autopilot
  controls.ts        keyboard, controller and touch input
  touch.ts           the touch stick, BURN and ROPES buttons and top-bar targets
  effects.ts         sparks, flame, puffs, rising words and shake
  bubble.ts          speech bubbles
  audio/             the synth voices, the band and the sound effects
  paint.ts           paints a shift's scenery onto canvases, once per shift
  backdrop.ts        shows the painted scenery and draws what moves over it
  balloonView.ts     the balloon, its mooring ropes and its burner's glow
  text.ts            crisp text in the game's fonts
  view.ts            camera fitting and the reduced-motion check
  scenes/            the title, the game and the HUD
assets/sprites/      the game's sprites
assets/fonts/        Mochiy Pop One and Fredoka, with their licences
design/              concept sheet and build plan
tools/sprites.py     sprite search and export script
tools/draw_sprites.py  draws the taxi balloon and the patch
tools/cdp.mjs        shared headless Chrome harness for the tests
tools/*-test.mjs     headless Chrome checks
```

## Credits

- **Sprites:** from the CC0 [Angais/pixel-art-atlas-1.4m](https://huggingface.co/datasets/Angais/pixel-art-atlas-1.4m) collection of AI-generated pixel art, found with [Pixel Search](https://huggingface.co/spaces/cfahlgren1/pixel-search). The taxi balloon and the patch are drawn by `tools/draw_sprites.py`.
- **Music and sound:** composed in code for the game, and played live in the browser.
- **Fonts:** [Mochiy Pop One](https://fonts.google.com/specimen/Mochiy+Pop+One) by the Mochiypop Project Authors and [Fredoka](https://fonts.google.com/specimen/Fredoka) by the Fredoka Project Authors (both SIL Open Font License; the game ships Latin subsets).
- **Engine:** [Phaser](https://phaser.io/).
- **Inspiration:** *Space Taxi* by John F. Kutcher (Muse Software). Hot Air Hopper is an original game and isn't affiliated with or endorsed by the original's rights holders.

## License

The code is released under the [MIT License](LICENSE). The sprites in `assets/sprites/` and `design/` are CC0 (public domain), and the fonts in `assets/fonts/` are under the SIL Open Font License.
