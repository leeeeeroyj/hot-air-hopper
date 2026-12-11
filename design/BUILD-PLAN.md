# Hot Air Hopper: build plan

**The only taxi at the seaside festival is a hot-air balloon.** An original arcade game inspired by the mechanics of *Space Taxi* (John F. Kutcher, Muse Software, 1984). You fly a festival balloon on one fixed screen per shift, set the basket down on numbered rooftops, and carry tourists, couriers and bakers across a harbour town before their tip drains away. Gulls, geese, biplanes, kites and fireworks share the sky. When the last fare of a shift asks to go up, the clouds part and you take them through.

Status: **All eight milestones built and verified** (see Status at the end). The concept sheet is `design/concept-sheet.html` (built from `concept-sheet.template.html` by `python3 -I tools/sprites.py build`) and is published as a private artifact: https://claude.ai/artifact/HmZXnynAfENG2fYmXttPGh

## The original, researched (A2)

Sources: [Wikipedia](https://en.wikipedia.org/wiki/Space_Taxi), [C64-Wiki](https://www.c64-wiki.com/wiki/Space_Taxi).

- **Platform:** Commodore 64, 1984. Single-screen levels, 24 of them, in three shift modes (Morning, Day and Night, 8 levels each), or all 24 in order or at random.
- **Controls:** the joystick thrusts in the direction pushed. Fire extends the landing gear. Extended gear disables the side thrusters. Landing without gear destroys the taxi.
- **The loop:** a customer appears on a numbered pad and calls "Hey taxi!". You land beside them (not on them), they board and call a pad number, and you fly them there while the fare counts down.
- **Ending a level:** clear a level's customers. The last one says "Up please", a gate at the top opens, and you fly out to the next level.
- **Money:** a countdown fare for speed and smooth landing, plus $5 or $10 per delivery. Refuelling on the F pad costs money and the tip drains while you refuel. Knocking a customer over costs $10.
- **Fuel** burns by time aloft, not by thrust, so fast flying is also fuel-efficient. It resets each level.
- **Crashes:** touching walls or obstacles, a hard landing, a landing with one leg off the pad, or a landing without gear. Hazards include a bouncing ball, comets, snowflakes, radar masts that disturb the controls, and teleports.
- **Character:** sampled speech in varied pitches ("Hey taxi!", "Pad 1 please", "Thanks", "Up please"). Reviewers praise the handling and say the later levels are very hard.
- **Later versions:** an authorised sequel, Space Taxi 2 (2004), and several fan remakes. None changes the core loop, so there's no version choice to make.

## The fun, deconstructed (A3)

**The essence:**
1. **Inertia flight that ends in a soft landing on a small target.** Gravity, momentum and a narrow pad make every touchdown a small skill test.
2. **The gear is a commitment.** Lowering it steadies the landing but takes away side thrust, so *when* you drop it is the real decision.
3. **A fare that drains while you fly.** Fast flying earns more and burns less fuel but crashes more. That's the risk/reward loop, and it runs every few seconds.
4. **Characterful passengers and a new trick on every screen.**

**What frustrates today's players:** one touch of any wall ends the taxi; a hard landing is a crash, with no middle ground; running dry is a death; hitting a passenger is a heavy penalty for an easy mistake; later levels are punishing; and the speech is iconic but carries information only by sound.

**Why a balloon fits:** a balloon really does fly this way. The burner heats the envelope, so lift builds a moment after you press and fades a moment after you let go. That lag makes the original's "inertia plus soft landing" more natural, and more readable: you can see the flame, and you learn to burn early.

**Where the risk and reward sit, and how we move them closer:**
- Speed against landing quality: kept, and made **graded** (feather, soft, bump, hard) so a near-miss costs a little, not everything.
- The gear's timing: kept, and the legs **trim** the side fans instead of removing them.
- **Player-chosen stakes:** two fares can wait at once, and each kind has its own risk: a tourist (safe), a courier (triple tip, drains three times as fast) or a baker (any scrape or bump squashes the cake; a feather landing doubles the tip).
- **A streak multiplier** for clean deliveries, up to ×4.
- **Coins hung beside hazards.**

**A beginner's path:** drop the legs early (the fans go gentle and the air holds you back), sink onto the big roofs, take tourists, refuel when the gas gauge blinks. Patches absorb mistakes, so every shift can be finished this way.

**An expert's path:** fly legs-up and fast, feather the burner just above the roof, drop the legs a breath before touchdown, take couriers and bakers, collect coins, keep the streak at ×4, clear the shift long before the clock strikes.

## Philosophy checklist (1.7), at the review gate, checked again at milestone 8

- [x] **A beginner within a minute:** one stick and one button. The first shift has two kites, one gull and big roofs; falling with the ropes down and no vent is never fatal (terminal speed 62 / 0.9 ≈ 69 px/s, under the 75 hard-landing line), and the bubble always says where to go.
- [x] **Depth for experts:** burner timing against the lag, rope timing, feather landings, fare choice, streaks, coin routes, finishing before the clock.
- [x] **Risk and reward close together:** every fare is a 5–15 second bet between speed and landing quality; couriers and bakers make the stakes the player's choice.
- [x] **Simple controls, open to mastery:** burner, fans, vent, ropes. The mastery is in timing.
- [x] **Rebuilt, not copied:** new setting, characters, layouts and music, and a taxi balloon drawn for the game; the burner lag, graded landings, trim ropes, fare kinds, streaks, the town clock and patches replace the original's one-touch deaths.
- [x] **Every system serves the player:** descent chevrons, the ropes and the fare HUD show the state; everything that flies in warns first with an edge arrow and a sound; the clock ends a shift without costing a balloon.
- [x] **Feels good:** the burner roar and glow, a chime on a feather landing, a band that hushes on final approach, babble voices. The mockup already has the sound.
- [x] **Failure is quick and fair:** a scrape costs a patch and blinks you safe for 1.2 s; a pop respawns you on roof 1; the fare parachutes home rather than being lost.

## Scope

**In v1:**
- Twelve shifts over one festival day: four in the morning, four in the afternoon, four in the evening (the list is on the sheet). Each shift is one 416×228 screen with three numbered roofs, a gas stand, the cloud gap, and one trick.
- Six fares per shift, then the "Up, please" fare through the cloud gap.
- Three fare kinds (tourist, courier, baker); at most one waiting on shift 1, two from shift 2.
- Hazards: gull, geese, biplane, firework, kite, plus each shift's trick (washing lines in a gust, a bobbing ferry deck, the tide, windmill sails, stunt planes, the big wheel's cabins).
- Graded landings, patches, gas, coins, sewing kits, streaks, the town clock, three balloons plus one every 500 coins.
- Title, game and HUD scenes; pause; high score; attract mode; keyboard + mouse, controller and touch.
- A lounge band with a mood for each time of day, reactive layers, and a sound for every action and event.

**Later:**
- Random shift order and a "time of day" select once all twelve are played.
- A time-attack mode per shift.

**Dropped from the original, and why:**
- **Sampled speech.** Recorded speech would mean recording or licensing voices, and it carries the destination only by sound. Babble plus speech bubbles keeps the character, readable without sound or colour.
- **One-touch wall deaths and crash-on-hard-landing.** These are the frustrations listed above; patches and graded landings replace them.
- **The secret bonus world** built from other games' characters.
- **Radar masts that scramble the controls.** Hidden control changes are the kind of rule players can't read; gusts and the evening shifts give the same "harder late shift" without taking control away.

## Design numbers (mockup values, to become `config.ts`)

| Thing | Value |
|---|---|
| Gravity | 62 px/s² |
| Burner lift at full heat | 160 px/s² |
| Burner lag | heat rises with a 0.16 s time constant and falls with 0.3 s |
| Side fans / vent | 112 / 45 px/s² |
| Side fans with legs down (Trim) | 42 px/s² |
| Drag, legs up / down | 0.35 / 0.9 per s |
| Top speed | 150 px/s |
| Landing grades (falling speed) | feather < 22, soft < 45, bump < 75, hard ≥ 75 px/s |
| Pop | any impact at 115 px/s or more, or any hit with no patches left |
| Scrape | a wall hit over 18 px/s into the wall costs a patch; gentler touches are free |
| Patches / balloons | 3 patches / 3 balloons, +1 balloon per 500 coins |
| Gas | 100, burns 1.5/s aloft (about 65 s); refills 32/s at the gas stand, 1 coin per 5 gas; an empty tank still gives weak lift |
| Fares | 10 + tip: tourist 30 (−1/s), courier 90 (−3/s), baker 50 (−1/s, squashed by a bump or scrape) |
| Tip multiplier | feather ×1.5 (baker ×2), soft ×1, bump ×0.75 (baker ×0) |
| Streak | ×2 after 2, ×3 after 4, ×4 after 6 |
| Ducking passengers | 2 coins and a "Hey!" when the basket brushes past a waiting fare at over 25 px/s |
| Shift | 6 fares (3 in the mockup), clock at 150 s, patience 24 s per waiting fare |
| Lanes | biplane 130 px/s after a 1.5 s warning; geese 40 px/s after a 1.4 s warning |

**Balance probe (2026-12-09):** the mockup's demo pilot was run headlessly through each sample shift nine times (three shifts, three runs each). It reached SHIFT CLEAR in every run, in 74–134 s for three fares, with one popped balloon in nine runs and gas never below 9. That is the pilot, not a person: real tuning waits for the user's play (milestone 8). Six fares at 150 s will probably be tight; watch for it.

## Architecture

- **Stack:** Phaser `^4.3.0`, Vite `^8.4.2`, TypeScript `^7.0.2` (checked 2026-12-10). Copy `package.json`, `tsconfig.json`, `vite.config.ts` (`base: './'`, `publicDir: 'assets'`), `index.html`, `src/main.ts`, `src/view.ts` and `.github/workflows/deploy.yml` from **Warlift**, the newest Phaser build (`checkout@v7`, `setup-node@v7`, `upload-pages-artifact@v5`, `deploy-pages@v5`; recheck each when copying).
- **Scenes:** `Title`, `Game`, `Hud` (HUD at half the game's zoom, B3).
- **World model:** one fixed screen per shift, no camera movement. No arcade physics: the balloon is integrated in substeps with x then y collision against axis-aligned blocks, exactly as the mockup does, so the drawn edge and the collision edge come from the same block list (B4, like Mars Patrol and Overtone).
- **Rendering:** the mockup paints each shift's sky, town, roofs and ground at full resolution into two baked layers (behind and in front of the live smooth layers: sea glints, festival balloons, clouds, bunting). Sprites, legs and particles are drawn pixel-crisp at 1× and scaled. Keep that split in Phaser: baked `RenderTexture`s for the painted layers, nearest-neighbour sprites on top.
- **Modules:**
  - `config.ts`: every number above.
  - `shifts.ts`: the twelve layouts as data (blocks with styles, pads, the gas stand, hazards and lanes, coins, kits, cruise height, time of day, music mood, fare mix, trick parameters). Pure, testable from the dev server.
  - `balloon.ts`: a pure `stepBalloon(balloon, input, dt, blocks)` with the heat lag, returning events (touchdown with grade, scrape, pop, basket bump). The core of the tests.
  - `fares.ts`: spawning, hailing, boarding, delivery, pay, streak, the "Up, please" fare.
  - `hazards.ts`: gull, geese, biplane, firework, kite, with their warnings, plus the per-shift tricks.
  - `pilot.ts`: the mockup's autopilot, returning the same `ControlState` as the controls. Demo, attract mode and balance probe. It waits out gulls, keeps clear of active lanes, and tops up its gas.
  - `palettes.ts`: the three time-of-day palettes, from the concept sheet.
  - `paint.ts`: paints each shift's sky, sea, town, roofs, ground and cloud ceiling onto canvases once per shift (the concept sheet's `bake()`, ported), and lays out the pieces that move. No Phaser in it.
  - `backdrop.ts`: shows the painted layers as textures and draws the live pieces over them: drifting clouds and festival balloons, sea and water glitter, far birds, sun rays, bunting, window and lamp glows, the cloud gap's puffs and light, and the pad numbers.
  - `balloonView.ts`: the balloon sprite, its legs coloured from the basket, and the burner's glow.
  - `controls.ts`, `touch.ts` (floating stick left, LEGS button right), `effects.ts`, `text.ts`, `hi.ts`, `attract.ts`.
  - `audio/synth.ts`, `audio/music.ts`, `audio/sfx.ts`.
- **Copy map:** project files and harness (`tools/cdp.mjs` with `--bypass-lock`, `attract-test.mjs`, `pause-hi-test.mjs`) from **Warlift**; live synthesis and the lookahead sequencer from **Overtone** (`synth.ts`, `music.ts`); floating stick from **Overtone**; effects kit from **Sentinel**/**Overtone**; `hi.ts` and `attract.ts` from any. Copy, never import across repos.
- **Dev hooks** (dev builds only, `window.__hotAirHopper`): load a shift, spawn a fare of a kind at a pad, set the balloon's position, velocity, heat, gas and patches, open the gap, grant coins, step the simulation, and skip to the clock.

## Sound and music plan (B6)

**Direction: the basket radio** (user's choice: keep the lounge band). The band chosen for the earlier concept carries over: Rhodes (FM), walking bass (triangle through a lowpass), brushed drums (filtered noise), vibes for the tune, a shaker. Swung eighths. All composed for the game; nothing from the original.

- **A mood for each time of day:** morning an easy bossa in B♭ at 104 BPM; afternoon an up-tempo swing in E♭ at 116; evening a slow ballad in A♭ at 96. The title theme is the B♭ tune with every layer in.
- **Reactive layers, changed on the next bar:** drums hush on final approach (legs down, over a pad, close above it); a shaker comes in when a carried tip runs low; the vibes take the tune while the streak is ×2 or better.
- **The balloon tells you what it's doing:** a burner roar whose brightness follows the heat, so you hear the lag as well as see it; a whirr from the side fans.
- **Stingers:** fare paid (an arpeggio of the current chord), clouds parting, shift clear, the clock striking, game over, new high score.
- **Effects, all in key where they're pitched:** burner, fans, vent, legs down and up, four landing grades, scrape, basket bump, pop, passenger babble per kind (formant-filtered saw syllables: tourist easy, courier fast and clipped, baker low and slow), coin, sewing kit, gas hiss, low-gas beep, biplane drone, geese honks, rocket fizz, launch and burst, extra balloon, menu step and select, pause and resume.
- **Mix:** warnings (drone, honks, fizz, low gas) are buzzes, honks and high beeps that cut through the band; the band sits under every effect.
- **Mute:** M, or the speaker in the HUD; stored as `hot-air-hopper-muted`. Pause holds the band; attract mode makes no `AudioContext`.

Most of this already plays in the concept sheet and can be ported.

## Readable without colour

- Pads carry a big digit on a sign; the fare HUD and bubbles use the same circled digits.
- Fare kinds differ by sprite shape and a badge (none, a double chevron, a wave).
- Patches are filled versus hollow diamonds; the gas gauge blinks and shows a ! when low; balloons left are a count, not a colour.
- Descent speed is shown by the number of chevrons, with a ! when hard.
- The legs show under the basket, and the LEGS button is filled or empty on touch.
- Everything that flies in announces itself by shape and motion: a blinking edge arrow, then the sprite, plus a sound.
- Awnings, bunting and the lighthouse stripes pair a light colour with a dark one, so they read by brightness. Roofs are told apart by their numbers, not their wall colours.
- **Flag for the user:** the roof wall colours (peach, blue, yellow, lilac in the morning) differ partly by hue. Nothing depends on them, because the numbers carry the meaning, but say if any roof is hard to pick out from the town behind it.

## Milestones

Each ends playable, tested (its test and all earlier ones), screenshots looked at, Status and README updated, C2 checks clean, committed, pushed and deployed.

1. **Skeleton and publishing.** Vite + Phaser, self-hosted fonts (Mochiy Pop One, DotGothic16, OFL files), title scene, the Harbour Wall backdrop baked, the balloon sprite on screen. `tools/cdp.mjs` and `m1-test`. Create and secure `leeeeeroyj/hot-air-hopper` (C3–C4), Pages, MIT licence, README. First push.
2. **First playable.** Balloon physics with the heat lag and the legs, graded landings, patches and pops, gas and the gas stand, tourists (hail, board, deliver, pay), one kite and one gull, the HUD's coins, fare and patches. Sound from the start: burner, legs, landings, scrape, pop, babble, coin, and a rough band loop. Philosophy checklist again.
3. **Full roster.** Couriers and bakers, streaks, all five hazards with their warnings, coins and sewing kits, the cloud gap and the "Up, please" fare, with their sounds.
4. **Structure.** Twelve shifts and their tricks, the town clock, three balloons and extras, game over and retry, pause and the high score (B9). Reachability check: every pad reachable and landable at the slowest and fastest sensible speeds (B8).
5. **HUD, music and feedback.** The full band with three moods and reactive layers, every stinger, every sound wired and counted, descent chevrons, banners, effects, reduced motion.
6. **Touch and mobile.** Floating stick, LEGS button, II and speaker targets, landscape lock, CDP touch tests at two phone sizes, then a real phone (needs the user).
7. **Attract mode and Arcadia.** `?attract` with the pilot, `attract-test.mjs` passing, the Arcadia entry (accent `#ffb547`, font Mochiy Pop One), still and phone loop.
8. **Polish.** Balance from the user's play, the checklist one last time, final README and hero screenshot.

## Testing

- `node tools/mN-test.mjs . <out>/mN` per milestone, on the shared harness. Ports: Vite from 5401, Chrome debugging from 9601, clear of the other games.
- `balloon.ts` and `fares.ts` are tested as pure modules from the dev server: the heat lag, landing grades at the boundaries, scrape versus pop, weak lift on an empty tank, pay maths, streaks, baker squashes.
- The pilot runs every shift headlessly as a balance probe: fares delivered, pops, scrapes, gas left and time to the clock per shift.
- The concept sheet was checked the same way on 2026-12-09: no page errors; the balance probe above; click to take over, keys, Space for the legs, the trimmed fans, the burner lag, P, Esc, Copy my picks, and touch (stick, LEGS tap, release) all pass.

## Decisions

- **2026-12-09 Concept: a hot-air balloon taxi** (user's choice, replacing the lantern ferry: "a lantern picking up a tea pot doesn't make sense"). Planes, birds and fireworks are the obstacles.
- **2026-12-09 Setting: a seaside festival day** (user's choice). Twelve shifts run from morning to the evening fireworks, echoing the original's Morning, Day and Night modes; each time of day has its own palette and music mood.
- **2026-12-09 Name: Hot Air Hopper** (user's choice over Wicker Wings, Updraft Express and Puffbasket). Web searches for "Hot Air Hopper" as a game, trademark, app or toy found nothing under that exact name. The nearest results were unrelated: Nitrome's *Hot Air* browser series (2005–2012), Ninja Kiwi's *Hot Air Bloon* (2008), two itch.io jam games (*Hot Air Hustle*, *Hot Air Inc.*), and unrelated "Hopper" marks (TOYHOPPER, cancelled in 2018; HAPPY HOPPERZ; HOPPER and others). Aggregator results only; the authoritative check is USPTO's Trademark Search. An earlier pick, Emberferry, was dropped because "Ember Ferry" is a game in development on GitHub.
- **2026-12-09 Folder and repo: `hot-air-hopper`**, remote `git@github-leeeeeroyj:leeeeeroyj/hot-air-hopper.git`, local identity and hooks per C1. Nothing is committed yet.
- **2026-12-09 Fonts:** Mochiy Pop One (display) and DotGothic16 (HUD), both SIL OFL and unused by the other games. Nunito is used for the concept sheet's body text only.
- **2026-12-09 Legs trim the fans** (user's choice: Trim). Legs down cuts side thrust to 42, not 0.
- **2026-12-09 Twelve shifts** (user's choice).
- **2026-12-09 The clock starts at 150 s per shift** (user: "let's start at 150s and see how it plays").
- **2026-12-09 Keep the 2-coin fine** for passing low over a waiting fare (user's choice).
- **2026-12-09 The legs take the basket's colours** (user: the gear looked black and should match the outer colour). They are coloured from the chosen balloon sprite's basket rows, so they follow any pick.
- **2026-12-09 Time-of-day palettes replace the Look choice.** The earlier Indigo Night pick became the evening palette; the Look toggle is gone.
- **2026-12-09 Painted backgrounds** (user: "I want it to look beautiful"). Town, roofs, sea, beach, pier and clouds are painted at full resolution in code, with a far and a near row of houses, cast shadows and haze, so the numbered roofs stand out.
- **2026-12-09 Lanes warn first.** Biplanes and geese fly fixed lanes after a blinking edge arrow and a sound; a firework shows a dotted column before it launches.
- **2026-12-09 Sprites** (user's picks): balloon 623311, tourist 1290910, courier 747549, baker 50504, gull 1073625, goose 891756 (a pelican; the V still reads as geese), biplane 967009, rocket 451709, kite 140111, coin 270001, sewing kit 257440 (a cloth patch), gas 966325. The gull, goose and plane all face left, so the flip rule holds; the legs take this balloon's brown basket colours.
- **2026-12-09 Music: keep the lounge band** (user's choice over accordion, ukulele or brass).
- **2026-12-09 Three time-of-day palettes** (user: "3 palettes work"): morning, afternoon and evening.
- **2026-12-09 Screen:** 416×228, 16 px sprites, top bar 13 px; the bottom corners stay clear for touch.
- **2026-12-10 Phaser `^4.3.0`.** 4.3.0 came out after the plan's check; `^4.2.1` would have installed it anyway.
- **2026-12-10 Fonts are Latin subsets** made with fontTools from the google/fonts TTFs: Basic Latin, Latin-1, dashes and quotes, the bullet and ellipsis, arrows and the circled digits ①–⑨. Neither font declares a Reserved Font Name, so subsetting is allowed. `m1-test` checks both fonts draw every character themselves.
- **2026-12-10 The scenery is the concept sheet's painter, ported** (`paint.ts`), with one change: every random choice comes from the shift's seed (the sheet picked some colours with `Math.random`), so a shift looks the same every time and screenshots compare.
- **2026-12-10 The live pieces are Phaser objects:** canvases as textures for clouds and festival balloons, Graphics for glitter, birds, bunting and the gap's light, and one soft-dot texture, tinted and added, for every glow (the same as the sheet's `lighter` blending).
- **2026-12-10 The cloud ceiling is closed above the gap.** The title has no HUD bar, so the sheet's gap showed a straight-sided notch of bare sky. A strip of cloud with a scalloped underside now closes its top (under the HUD bar in play); the banks' flat fill reaches 9 px, and their shading falls only on cloud.
- **2026-12-10 Title:** Harbour Wall on a festival morning, the name in Mochiy Pop One, the balloon drifting across on a slow burn every 32 s. Enter, Space, a click or a tap starts shift 1.
- **2026-12-10 GitHub answers HTTP 500 to some settings on an empty repo.** The description, homepage, features, Pages, alerts, workflow permissions and the ruleset applied anyway (read back to check); topics and the Actions allow-list didn't, so they're applied after the first push.
- **2026-12-10 Test ports:** Vite 5401 and Chrome 9601 for `m1-test`; each later test takes the next pair.
- **2026-12-10 Keep building** (user: "commit/push after each milestone and continue building"). Each verified milestone is committed, pushed and deployed without asking; stop only for questions and direction (taste decisions, the real-phone test).
- **2026-12-10 Text font: Fredoka, everywhere** (user's choice from four candidates rendered on the title, over Baloo 2, Sniglet and Silkscreen; "not a fan" of DotGothic16). A static semi-bold (600) instance, subset to Latin (15 KB), with its OFL file; no Reserved Font Name. DotGothic16 is gone. Fredoka has no circled digits or arrows, so roof numbers are drawn as a digit in a ring (bubbles and HUD) and the hint strip's arrows are drawn shapes. Small capitals get a little letter spacing and a thinner outline on the title.
- **2026-12-10 Tagline: "PILOT THE TAXI AT THE SEASIDE BALLOON FESTIVAL"** (user's wording, in capitals; "at" added with their OK). The README's tagline matches.
- **2026-12-10 Milestone 2 takes a little from later milestones** where play needs it: the descent chevrons (milestone 5) so landings can be judged, the sheet's whole band with its reactive layers (one tune, transposed per shift; the three moods are still milestone 5), and a title theme. A shift has no clock or quota yet, pops respawn without limit, and only tourists appear (milestone 3 and 4).
- **2026-12-10 Every frame the game steps by Phaser's smoothed delta.** Phaser clamps it to 1/60 s while the window lacks focus, which headless Chrome always does, so tests drive the simulation through `dev.step` (60 Hz, synchronous) and read scene time, never wall time.
- **2026-12-10 The vent hisses** (the sheet had no vent sound; B6 wants one for every action).
- **2026-12-10 Streaks count as the sheet does:** a clean delivery adds to the streak and is paid at the new multiplier, so the second clean delivery in a row is already ×2. Any scrape, knock or hard landing ends the streak, with or without a passenger aboard.
- **2026-12-10 The quota counts fares that stay:** six fares appear (one that gives up is replaced), and once the roofs are clear and the basket empty the last fare appears, of any kind, and waits as long as it takes. A pop with them aboard closes the gap until they're picked up again. Going through the gap pays their fare and half the gas left; the time bonus comes with the clock (milestone 4). Until then the three built shifts loop.
- **2026-12-10 A firework's burst hits only as far as its ring has spread** (4 px, growing at 40 px/s to 14 px), so it never hits outside what's drawn. Lane crossers and fireworks can't hit while warning.
- **2026-12-10 The clouds parting is a word under the gap, not a banner:** the banner sat behind the passenger's "Up, please!" bubble. The bubble, the sound and the shaft of light through the gap say the rest.
- **2026-12-10 Pause follows B9:** P, Esc, a controller's Start or Back, or a hidden tab. Esc no longer goes straight to the title; from the pause menu it does. The menu's buttons are filled when chosen and outlined otherwise.
- **2026-12-10 The run:** three balloons, one more each time the purse passes another 500 coins. The town clock strikes at 150 s and ends the shift without the gap's bonus; it costs no balloon, and the next shift loads (after shift 12, the festival ends). Clearing a shift pays a third of a coin per second left on the clock. RETRY restarts the shift with a fresh run (three balloons, no coins), so a high score can't be farmed by retrying.
- **2026-12-10 The twelve tricks, as built:**
  - *Fish Market:* two gulls circle; one rested 3 s that sees the balloon within 70 px below it squawks and flashes under a ! for 0.75 s, then dives at where it saw it (120 px/s for 90 px) and climbs back. "Anything shiny" is the balloon's burner.
  - *Washing Lines:* sheets on two lines knock like any hazard. Every 12 s a gust warns for 1.6 s (whoosh, faint streaks, the sheets stir, GUST! upwind), then blows 50 px/s² for 2.6 s, swelling and dying away. Gusts alternate direction. With the legs down the fans give only 42 px/s², so a gust can carry you off a careful approach: wait it out.
  - *Ferry Slip:* roof 3 is a ferry deck that drifts ±22 px over 16 s and bobs ±2 px over 3.2 s. The pier stops short of the slip, so the sea is open there: touching it splashes (a patch and a bounce; never a landing).
  - *Sandcastle Beach:* the tide rises from below the sand to 6 px over the beach hut (roof 3) and back every 46 s, covering it for about 14 s. Fares neither wait on nor ask for a roof covered now or within 14 s; anyone already waiting wades off ("Eek!") and isn't counted toward the six. A balloon parked there is splashed off.
  - *Windmill Hill:* four sails 44 px long turn at 0.5 rad/s about the tower's cap, with a creak each quarter turn. The tower is solid; the sails knock.
  - *Air Show:* two stunt planes loop on ellipses once every eight beats of the shift's 120 bpm (4 s), in opposite directions, with an engine swell each loop. Their smoke is drawn faint and never hits.
  - *Promenade:* two lanes of geese, at heights that can't touch a balloon parked on any roof.
  - *Big Wheel:* roofs 2 and 3 are cabins hung level on a wheel of radius 46 that turns once in 40 s. The wheel's frame isn't solid; only the cabins are.
  - *Grand Finale:* three fireworks, geese, a biplane and a kite; clearing it sets off fireworks over the town before WHAT A FESTIVAL!
- **2026-12-10 Moving pads carry what's on them.** A parked balloon and the fares standing on a moving pad move with it. A block that moves into a flying balloon pushes it out the shortest way; one rising under a descending balloon lands it, graded on the speed between them (without that, a rising ferry deck held a balloon hovering just above it).
- **2026-12-10 Tests address shifts by index, so shifts 5 and 11 moved** from 1 and 2 to 4 and 10 in `m1-test` and `m3-test`. `m4-test` takes Vite 5405 and Chrome 9605.
- **2026-12-10 Three songs, one per time of day** (milestone 5): the morning bossa in B♭ (the sheet's tune, now with a bossa bass, a rim click on the clave and nearly straight eighths), a new up-tempo swing in E♭ (walking bass, the ride's "ding, ding-a", hi-hat on 2 and 4, heavier swing) and a new ballad in A♭ (bass on 1 and 3, a brush sweep each beat, held Rhodes). A shift's `music.tr` is now semitones from its song's key, and effects written in B♭ are moved into the key playing (`Music.key`), so stingers stay in tune.
- **2026-12-10 Layers move on the band's beat or bar.** The plan said "on the next bar"; the drums' hush and the Rhodes' dip come on the next beat instead, because a bar (up to 2.6 s) could arrive after the touchdown. The vibes, shaker and bass wait for the bar.
- **2026-12-10 Every hurt has its own sound:** a scrape, a basket bump (wicker thud), a knock from the air (a thwack), a hard landing (thump and scrape) and a splash. New too: a fare giving up (a sigh in their voice), the parachute (a slide whistle), a squashed cake, a new balloon (a rising run, with a ring of sparks closing in), and the festival's stinger. Game over and the festival's end stop the band for their stingers.
- **2026-12-10 Touch** (milestone 6), from Overtone's floating stick: a touch anywhere in the left 45% centres the stick there, and it follows a thumb that wanders past its rim (as in the concept sheet). Up past 0.4 of the reach burns, the sides past 0.4 spin the fans, and down needs 0.6, the same thresholds as a controller. A tap anywhere in the right 45% works the legs; the LEGS button (filled when down) sits in the side bar or over the bottom-right corner. The II (a play triangle while paused) and the speaker are page-level targets 44 CSS px tall, the II reaching into the right bar, so the HUD's click zones ignore touches. Turning the phone upright pauses.
- **2026-12-10 Touch, second layout, after the user's real-phone test** (Android: "really difficult to use on mobile"; full screen worked). As the user suggested: the stick only steers (the sides for the fans, a firmer push down for the vent; up does nothing), a BURN button is held for the burner, and a LEGS button is tapped. Both sit under the right thumb, LEGS above BURN and a little in; a touch anywhere in the right 45% takes the nearer (measured in each button's radii), and a thumb that lands on BURN burns until it lifts, wherever it slides. Each is filled while on.
- **2026-12-10 Attract mode** (milestone 7), per runbook B9. The pilot is the concept sheet's autopilot ported to the game's own state (`pilot.ts`), flying through the same `tick` as a player in fixed 1/60 s steps, with the shift's fares and hazards on a seeded generator, so `?attract&seed=<n>` repeats a demo. A seed picks one of six shifts (`DEMO_SHIFTS`: 1, 2, 5, 6, 9, 11, two per time of day). Air Show is left out: its stunt planes cost the pilot a balloon a minute. A 2.5 s preroll is flown unseen, and the shift banner is dropped, so a demo opens mid-flight. Game over and the festival's end start the next demo instead of a menu; so does 40 s on the wall clock.
- **2026-12-10 The pilot crosses goose and biplane lanes when it has time.** The concept's pilot waited above any live lane, and on Promenade and Grand Finale one nearly always is, so it hovered at the ceiling for up to 35 s. Now it holds only if the crosser would reach its column before it's through the lane (at 40 px/s, with 1.2 s to spare). A 60 s probe of each demo shift: 2 to 5 deliveries, at most one pop, and no stop longer than 4 s, all of them parked on a roof while a fare boards or a goose lane is about to cross. So `attract-test`'s still limit is 4.5 s, not Overtone's 2.5.
- **2026-12-10 A demo renders at 2× instead of 4×.** In headless Chrome's software rendering, uploading the painted scenery took 1.15–1.4 s, and play showed at 2.0–2.1 s against the 2 s rule. A demo only shows in Arcadia's small TV (or as the 416 × 228 still and an 832 × 456 loop), so 2× is plenty; it shows play at 1.8–1.9 s on the dev server and about 1.6 s from the production build. Real GPUs are far faster. Vite's module warm-up made no difference, so it wasn't kept.
- **2026-12-10 A pop flashes the screen and rolls the camera** (about 2°, gone in 0.3 s), as the runbook's death row asks; reduced motion drops both with the shake.
- **2026-12-10 The balloon is a taxi** (milestone 8, the user's call): yellow gores, a checker band, a chrome crown, ropes and rim, and a black basket, drawn by `tools/draw_sprites.py` at 16 × 22 in the library sprites' style (a 1 px outline, four tones per colour, lit from the upper left). The patch is a 10 × 10 square of the same cloth with its checker strip. The basket's bottom stays where it was, so landings don't move; the hitbox's crown grows from 8 to 12 px to cover the taller envelope (the reachability check still passes), and pickups are measured from 3 px higher. `sprites.py build` skips the two drawn slots.
- **2026-12-10 Mooring ropes instead of landing legs** (the user's call: "more like what a real hot air balloon would have"). Only the look and the words change: the control is ROPES on the hint strip, the touch button and in the README, while the code keeps `gear` and `LEGS_DROP` (the ropes still add 3 px to the hitbox's bottom). Two twisted ropes, light and dark so they read on any sky, reel out 6 px below the basket in 0.2 s, trail behind on a spring as the balloon moves sideways with a slow sway of their own, and stop at whatever is under the basket, the rest lying slack on the roof, one each way. The legs' colour picker went with them; `m1-test` checks instead that a parked balloon's ropes lie on its roof.
- **2026-12-10 Tower fixes from the user's screenshot:** a tower's bands and shading are painted edge to edge (a 1 px strip of sky showed down each side), and the bunting ties to a lighthouse's gallery rail, 8 px below its top, and to a roof's corner.
- **2026-12-10 `pause-hi-test` waits for a reload to finish:** `Page.reload` answers before the old page goes, so a check could run on the new page before the game existed. It failed that way on the first run after a source change, when Vite is slower. It now marks the old page and waits for a fresh one.

## Open questions

None at the moment. Balance (the clock, six fares at 150 s) is tuned from the user's play in milestone 8.

## Checklist at milestone 2

- **A beginner within a minute:** the hint strip names every control for 7 s; with the legs down and no vent the balloon falls at 69 px/s at most, under the 75 hard line, so a beginner who just holds the legs down never lands hard. A fare's bubble names their roof by number, and the HUD repeats it.
- **Depth for experts:** the burner lag and the trimmed fans already reward timing; feather landings pay half again.
- **Risk and reward close together:** each fare is a few seconds between hurrying (the tip drains) and landing well (the grade multiplies it).
- **Failure is quick and fair:** a scrape blinks you safe for 1.2 s; a pop puts a new balloon on roof 1 after 1.8 s, and the fare parachutes home instead of being lost.
- **Feels good:** burner flame and roar that follow the heat, fan puffs, vent hiss, a chime in the band's chord on a feather, dust on a bump, a shake on a pop, passengers who babble.
- **Not yet:** the clock and game over (milestone 4).

At milestone 3: every hazard that isn't always on screen warns by shape and sound before it can hit (an arrow at the lane's edge for the biplane and the geese, a dotted column and a ! for a firework), and a burst only hits as far as its ring has visibly spread. Fare kinds read by badge shape as well as sprite. The streak shows as ×2 to ×4 in the HUD and brings in the vibes.

At milestone 4: every new hazard warns or is always in view. The diving gull squawks and flashes under a ! before it dives; a gust whooshes, streaks the sky and stirs the sheets before it blows; the sails, the stunt planes and the tide move slowly and in plain sight. Splashing in the sea costs a patch, not a balloon. The clock costs no balloon, only the shift's bonus, so a slow shift is a smaller score rather than a loss. The reachability check proves every pad on every shift can be reached from roof 1 and landed on at a feather and at a 60 px/s free fall.

## Status (2026-12-10: milestone 8 built and verified)

- **Done (milestone 1 and 2):** the skeleton, publishing, the flight model, tourists, kites and gulls, the HUD, sound and the band; see the Decisions above and the git history.
- **Done (milestone 3):** couriers (fast-draining tips) and bakers (a doubled tip for a feather, squashed by a bump or scrape) with badges; streaks to ×4, shown in the HUD; the biplane and the geese on their lanes after an edge arrow, a drone and honks; fireworks that fizz with a dotted column, launch and burst; lucky coins (+5) and sewing kits (mend a patch); the quota of six and the "Up, please" fare; the cloud gap opening and closing; SHIFT CLEAR with the gas bonus, and the next shift. New sounds: coin, mend, drone, honk, fizz, launch, burst, the clouds parting, shift clear. Dev hooks `dev.carry` and `dev.gate`.
- **Verified:** `m1-test` 13/13, `m2-test` 34/34 and `m3-test` 25/25. Fares as a pure module: the streak multipliers, three deliveries in a row (40, 70, 70), a courier's tip after 10 s, a baker's feather, bump and scrape, a tourist's bump ending the streak. In the game: a coin and a kit picked up; the biplane warns, can't hit while warning, then knocks a balloon on its lane; the geese honk, warn and knock; a firework fizzes, launches and bursts, missing a balloon 12 px away at first and hitting it once the ring has spread; the HUD's streak; after six fares the last one asks to go up, boards, and the gap opens; a pop closes it; through the gap, SHIFT CLEAR pays and the next shift loads with the coins kept; every new sound played. Screenshots of each warning, the biplane, the geese, a burst, the badges, the last fare and SHIFT CLEAR were looked at. `npm run build` passes and `dist` holds no local paths or the dev handle.
- **Done (milestone 4):** all twelve shifts with their tricks (see Decisions); the town clock; three balloons and an extra every 500 coins; the time bonus; game over with RETRY; the festival's end with fireworks; pause (P, Esc, Start, Back, a hidden tab) and its menu; the high score, saved and shown on the title. New sounds: menu step, pause and resume, the clock, game over, extra balloon, new high score, squawk, whoosh, the tide, creak, the stunt planes' loop. Dev hooks `dev.shiftAt`, `dev.clockTo`, `dev.coins`, `dev.lives`.
- **Verified (milestone 4):** `m4-test` 21/21 and `pause-hi-test` 20/20, with `m1-test` 13/13, `m2-test` 34/34 and `m3-test` 25/25 still passing. B8: a search over balloon positions against each shift's solids (sampled through the shift for moving pads and the tide) finds a path from roof 1 to every pad; a slow drop lands a feather and a 60 px/s drop lands on every pad of every shift (96 landings). Each trick's warning, hit and sound; the ferry and the wheel carrying a parked balloon and fares; the sea's splash; the tide's fares and splash; the clock; extras at 500 and 1000; the time bonus; the finale. Screenshots of all twelve shifts and each trick were looked at. `npm run build` passes and `dist` holds no local paths or the dev handle.
- **Done (milestone 5):** three songs by time of day; layers on the beat or bar; distinct sounds for every hurt; a fare's sigh, the parachute, the squash, the respawn and the festival stinger; the band stopping for game over and the festival's end; the pop's flash and roll and the respawn's ring; reduced motion dropping roll and flash too.
- **Verified (milestone 5):** `m5-test` 20/20, with `m1` 13/13, `m2` 34/34 (its sound list now names `bump` and `knock`, which used to play `scrape`), `m3` 25/25, `m4` 21/21 and `pause-hi` 20/20. Every one of the game's 43 sounds, read from `sfx.ts`, is played by a real game event; each time of day plays its song in its key and tempo; the layers move on the beat and the bar with the audio context running; game over stops the band; with `prefers-reduced-motion` a pop has no flash, shake or roll and half the sparks. `npm run build` passes and `dist` is clean. Nobody has listened to the new songs yet: the user's ears are the test.
- **Done (milestone 6, all but the real phone):** `touch.ts` with the steering stick, the BURN and LEGS buttons and the II and speaker targets; touch mode from the start on a touch screen, with touch hints on the strip and the menus; controls hidden on menus, the pause and game over; a pause when the phone turns upright; II and speaker clickable with a mouse too.
- **Verified (milestone 6, second layout):** `m6-test` 26/26 at 844×390 and at 932×430 with CDP touch emulation (start by tap; BURN held, slid and lifted; stick up doing nothing, left, right and down, a light push doing nothing; steering, burning and tapping LEGS with three fingers at once; a tap near LEGS; speaker; II pause and resume; tapped menu buttons; portrait pause; game over), with `m1` 13/13, `m2` 34/34 and `pause-hi` 20/20.
- **Real phone (milestone 6):** the user tested on Android: the first layout was hard to use; the second (BURN and LEGS buttons) is "much better". Full screen works.
- **Done (milestone 7):** `?attract` demos flown by the pilot, seeded; `attract-test` passing; the Arcadia entry with its still and phone loop.
- **Verified (milestone 7):** `attract-test` 14/14 twice (play at 1.8–1.9 s; the burner lit near a hazard at 3.9 s; at most 2 s still; a second demo started; no sound or AudioContext; keys, a click and a gamepad change nothing, and the gamepad is never read; localStorage untouched; heap +7.5 % from 10 s to 60 s; the full game at 320 × 176 and 832 × 456), with `m1` 13/13, `m2` 34/34, `m3` 25/25, `m4` 21/21, `m5` 20/20, `m6` 26/26 and `pause-hi` 20/20.
- **Milestone 8 so far:** the user is happy with the music. The taxi balloon and patch, mooring ropes for the legs, and the tower fixes (see Decisions); all suites pass (`m1` 13/13, `m2` 34/34, `m3` 25/25, `m4` 21/21, `m5` 20/20, `m6` 26/26, `pause-hi` 20/20, `attract` 14/14).
- **Done (milestone 8):** the philosophy checklist checked again (it all holds; the numbers are unchanged, and the legs are ropes now); the README current, with a new hero screenshot of the title and the taxi; Arcadia's still and loop re-recorded with the taxi and its ropes. Balance: the user played through the polish and asked for no changes ("things look good"), so the clock (150 s) and six fares per shift stay.
- **Left for the user, if wanted:** Arcadia's live demo on a desktop browser (headless Chrome couldn't trigger its mouse-only path); a parked basket sitting right on the roof instead of 3 px up on its ropes (the landing tests' numbers would need retuning).
- **Known flake:** `m6-test`'s "pushed left" check gives the fans 0.5 s of real time, so it can fail on the first run after a source change, when Vite is slower; it passes on a rerun.
