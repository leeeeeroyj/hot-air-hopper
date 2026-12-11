// The player's balloon on screen: the pixel sprite, its mooring ropes and the burner's glow.
import Phaser from 'phaser';
import { addGlow, DEPTH } from './backdrop';
import { BASKET_BOTTOM } from './config';

/** The mooring ropes: twisted, in a light and a dark tone, so they read on any sky. */
const ROPE = [0xe0c088, 0x5a3a24];
/** How far they hang below the basket, how fast they drop or reel in, and how much slack lies on a roof. */
const ROPES = { length: 6, reel: 30, slack: 3 };

/** The burner's glow, and its dull red on an empty tank. */
const BURNER = 0xffb050, EMBERS = 0xa08070;

export class BalloonView {
  private sprite: Phaser.GameObjects.Image;
  private ropes: Phaser.GameObjects.Graphics;
  private glow: Phaser.GameObjects.Image;
  /** How far the ropes hang (they reel in and out), and their swing: the ends' offset and its speed. */
  private hang = 0;
  private swing = 0;
  private swingV = 0;
  private lastX: number | undefined;
  private t = 0;
  /** Where each rope ended on the last frame, for tests. */
  ends: { x: number; y: number }[] = [];

  constructor(private scene: Phaser.Scene) {
    this.ropes = scene.add.graphics().setDepth(DEPTH.sprites);
    // The basket's bottom row sits just above BASKET_BOTTOM, whatever the sprite's height.
    this.sprite = scene.add.image(0, 0, 'balloon').setDepth(DEPTH.sprites + 1);
    this.sprite.setOrigin(0.5, (this.sprite.height - BASKET_BOTTOM) / this.sprite.height);
    this.glow = addGlow(scene, 0, 0, 10, BURNER, 0, DEPTH.light);
  }

  /**
   * Draws the balloon at (x, y), on whole game pixels; `heat` (0 to 1) lights the burner. `gear` lowers the ropes,
   * which swing as the balloon moves and lie slack on `ground` (the top of whatever is under the basket) when they
   * reach it. `hidden` blanks it (blinking while safe, or popped), `white` flashes it, `empty` dulls the burner.
   */
  draw(x: number, y: number, gear: boolean, heat: number, { hidden = false, white = false, empty = false, ground = Infinity } = {}) {
    const X = Math.round(x), Y = Math.round(y);
    this.sprite.setPosition(X, Y).setVisible(!hidden);
    if (white) this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);

    // The ropes trail behind the way the balloon moves, on a spring, with a slow sway of their own.
    const dt = Math.min(0.05, this.scene.game.loop.delta / 1000);
    const vx = this.lastX === undefined || dt <= 0 ? 0 : Phaser.Math.Clamp((x - this.lastX) / dt, -60, 60);
    this.lastX = x;
    this.t += dt;
    this.swingV += ((-vx * 0.05 - this.swing) * 60 - this.swingV * 7) * dt;
    this.swing = Phaser.Math.Clamp(this.swing + this.swingV * dt, -3, 3);
    this.hang = Phaser.Math.Clamp(this.hang + (gear ? 1 : -1) * ROPES.reel * dt, 0, ROPES.length);

    const g = this.ropes.clear();
    this.ends = [];
    const n = Math.round(this.hang);
    if (hidden || n === 0) return this.drawGlow(x, y, heat, hidden, empty);
    for (const [side, from] of [[-1, X - 3], [1, X + 2]] as const) {
      const sway = this.swing + Math.sin(this.t * 2.4 + side) * 0.5;
      let px = from, py = Y + 8, i = 0;
      for (; i < n; i++) {
        py = Y + 8 + i;
        if (py >= ground) break;
        px = from + Math.round(sway * ((i + 1) / ROPES.length) ** 1.5);
        g.fillStyle(ROPE[i % 2], 1).fillRect(px, py, 1, 1);
      }
      // What's left lies on the roof, outward.
      for (let k = 0; k < Math.min(n - i, ROPES.slack); k++) {
        px += side;
        py = ground - 1;
        g.fillStyle(ROPE[(i + k) % 2], 1).fillRect(px, py, 1, 1);
      }
      this.ends.push({ x: px, y: py });
    }
    this.drawGlow(x, y, heat, hidden, empty);
  }

  private drawGlow(x: number, y: number, heat: number, hidden: boolean, empty: boolean) {
    const r = 10 + heat * 10;
    this.glow.setPosition(x, y + 1).setDisplaySize(r * 2, r * 2).setTint(empty ? EMBERS : BURNER).setAlpha(heat > 0.05 && !hidden ? 0.42 * heat : 0);
  }

  destroy() {
    this.sprite.destroy();
    this.ropes.destroy();
    this.glow.destroy();
  }
}
