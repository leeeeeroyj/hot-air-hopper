import Phaser from 'phaser';
import { ATTRACT } from './attract';
import { BACKGROUND, HEIGHT, RENDER_SCALE, WIDTH } from './config';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { TitleScene } from './scenes/TitleScene';

/** Loads the self-hosted fonts (relative URLs, so they work under any base path). */
function loadFonts() {
  const faces = [new FontFace('Mochiy Pop One', 'url(fonts/mochiy-pop-one.woff2)'), new FontFace('Fredoka', 'url(fonts/fredoka-600.woff2)')];
  return Promise.all(faces.map((f) => f.load().then((loaded) => document.fonts.add(loaded))));
}

async function start() {
  // Phaser bakes text into textures when it's created, so the fonts must be ready first.
  // A demo on Arcadia's cabinet must show play within 2 s, so it waits less.
  await Promise.race([loadFonts(), new Promise((resolve) => setTimeout(resolve, ATTRACT ? 400 : 2000))]).catch(() => {});

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: WIDTH * RENDER_SCALE,
    height: HEIGHT * RENDER_SCALE,
    backgroundColor: BACKGROUND,
    pixelArt: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    // Two touch pointers: one per thumb. A demo has no input plugins and no audio context at all.
    input: ATTRACT ? { keyboard: false, mouse: false, touch: false, gamepad: false } : { gamepad: true, activePointers: 2 },
    audio: ATTRACT ? { noAudio: true } : {},
    scene: [TitleScene, GameScene, HudScene],
  });
  // Dev-only handle for poking at the running game from the console or a test script.
  if (import.meta.env.DEV) Object.assign(window, { __hotAirHopper: game });
}

void start();
