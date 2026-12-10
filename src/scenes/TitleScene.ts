import Phaser from 'phaser';
import { ATTRACT, attractSeed } from '../attract';
import { Music } from '../audio/music';
import { Sfx } from '../audio/sfx';
import { restoreMute, Synth, toggleMute } from '../audio/synth';
import { RENDER_SCALE, SPRITES, TEXT, WIDTH } from '../config';
import { Backdrop, DEPTH } from '../backdrop';
import { BalloonView } from '../balloonView';
import { loadHi } from '../hi';
import { SHIFTS } from '../shifts';
import { label } from '../text';
import { fitCamera, reducedMotion } from '../view';

/** The name over the harbour on a festival morning, with the balloon drifting across on a gentle burn, and the theme. */
export class TitleScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private balloon!: BalloonView;
  private start!: Phaser.GameObjects.Text;
  private music: Music | null = null;
  private sfx!: Sfx;
  private clock = 0;
  private still = false;
  private leaving = false;

  constructor() {
    super('title');
  }

  preload() {
    for (const key of SPRITES) this.load.image(key, `sprites/${key}.png`);
  }

  create() {
    // A demo goes straight into play, once the sprites are loaded.
    if (ATTRACT) return void this.scene.start('game', { attract: attractSeed() });
    this.leaving = false;
    this.clock = 0;
    this.still = reducedMotion();
    fitCamera(this, RENDER_SCALE);
    this.backdrop = new Backdrop(this, SHIFTS[0], this.still);
    this.balloon = new BalloonView(this);
    restoreMute(this);
    // The theme: the whole band. It starts once the browser lets audio play (the first click or key).
    const synth = Synth.of(this);
    this.music = synth ? new Music(synth) : null;
    if (this.music) this.music.theme = true;
    this.music?.start();
    this.sfx = new Sfx(synth, this.music);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.backdrop.destroy();
      this.balloon.destroy();
      this.music?.destroy();
    });

    const cx = WIDTH / 2, ink = this.backdrop.palette.plateInk;
    const text = (y: number, s: string, size: number, color: string, title = false) =>
      label(this, cx, y, s, size, color, { title, align: 'center', stroke: ink, strokeWidth: title ? 5 : size < 9 ? 2 : 3, spacing: title ? 0 : size * 0.06 }).setDepth(DEPTH.text);
    text(34, 'Hot Air Hopper', 34, TEXT.accent, true);
    text(80, 'PILOT THE TAXI AT THE SEASIDE BALLOON FESTIVAL', 9, TEXT.ink);
    this.start = text(104, '> START <', 14, TEXT.accent);
    const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    text(124, touch ? 'TAP TO START' : 'PRESS ENTER, OR CLICK', 7, TEXT.ink);
    const hi = loadHi();
    if (hi > 0) text(138, `HI ${String(hi).padStart(4, '0')}`, 8, TEXT.ink);

    this.input.keyboard?.on('keydown-ENTER', () => this.begin());
    this.input.keyboard?.on('keydown-SPACE', () => this.begin());
    this.input.keyboard?.on('keydown-M', () => toggleMute(this));
    this.input.on('pointerdown', () => this.begin());
    this.cameras.main.fadeIn(250);
  }

  update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    this.clock += dt;
    this.backdrop.update(this.still ? 0 : dt, this.still ? 0 : this.clock, 0);
    // The balloon drifts across every 32 s, rising and sinking on a slow burn.
    const t = this.clock, x = this.still ? 70 : -20 + ((t * 14) % (WIDTH + 40)), heat = this.still ? 0.4 : Math.max(0, Math.sin(t * 1.1)) ** 2;
    this.balloon.draw(x, 146 + Math.sin(t * 0.55) * 6, false, heat);
    this.start.setAlpha(this.still || this.clock % 1 < 0.6 ? 1 : 0.55);
    // A controller starts with A or Start (controllers show up once a button is pressed).
    const pad = this.input.gamepad?.pad1;
    if (pad?.connected && (pad.A || pad.buttons[9]?.pressed)) this.begin();
  }

  private begin() {
    if (this.leaving) return;
    this.leaving = true;
    this.sfx.select();
    // On a phone, ask for the whole screen, sideways (Android allows both; iPhone ignores them).
    if (window.matchMedia?.('(pointer: coarse)').matches) {
      document.documentElement.requestFullscreen?.().then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
    }
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('game'));
  }
}
