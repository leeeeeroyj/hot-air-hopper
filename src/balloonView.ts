// The player's balloon on screen: the pixel sprite, its landing legs and the burner's glow.
import Phaser from 'phaser';
import { addGlow, DEPTH } from './backdrop';
import { BASKET_BOTTOM } from './config';

export interface Basket {
  /** The basket's main tone and its darkest edge. */
  main: string;
  dark: string;
}

const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

/**
 * The landing legs take the basket's own colours from the balloon sprite's bottom four rows: the commonest colour
 * brighter than a dark outline, and the darkest one. So they match whichever balloon sprite is picked.
 */
export function basketColours(image: CanvasImageSource & { width: number; height: number }): Basket {
  const c = document.createElement('canvas');
  c.width = image.width;
  c.height = image.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const d = g.getImageData(0, image.height - 4, image.width, 4).data, count = new Map<string, number>();
  let dark = '#3a2418', darkest = Infinity;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, k = toHex(d[i], d[i + 1], d[i + 2]);
    if (l < darkest) { darkest = l; dark = k; }
    if (l > 45) count.set(k, (count.get(k) ?? 0) + 1);
  }
  const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '#8a5a3a';
  return { main, dark };
}

/** The burner's glow, and its dull red on an empty tank. */
const BURNER = 0xffb050, EMBERS = 0xa08070;

export class BalloonView {
  readonly basket: Basket;
  private sprite: Phaser.GameObjects.Image;
  private legs: Phaser.GameObjects.Graphics;
  private glow: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.basket = basketColours(scene.textures.get('balloon').getSourceImage() as HTMLImageElement);
    this.legs = scene.add.graphics().setDepth(DEPTH.sprites);
    // The basket's bottom row sits just above BASKET_BOTTOM, whatever the sprite's height.
    this.sprite = scene.add.image(0, 0, 'balloon').setDepth(DEPTH.sprites + 1);
    this.sprite.setOrigin(0.5, (this.sprite.height - BASKET_BOTTOM) / this.sprite.height);
    this.glow = addGlow(scene, 0, 0, 10, BURNER, 0, DEPTH.light);
  }

  /**
   * Draws the balloon centred on (x, y), on whole game pixels; `heat` (0 to 1) lights the burner. `hidden` blanks it
   * (blinking while safe, or popped), `white` flashes it, `empty` dulls the burner on an empty tank.
   */
  draw(x: number, y: number, gear: boolean, heat: number, { hidden = false, white = false, empty = false } = {}) {
    const X = Math.round(x), Y = Math.round(y);
    this.sprite.setPosition(X, Y).setVisible(!hidden);
    if (white) this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    const g = this.legs.clear();
    if (gear && !hidden) {
      // Two splayed legs with skids: the dark edge round the outside, the basket's tone inside.
      const { main, dark } = this.basket, c = (s: string) => parseInt(s.slice(1), 16);
      g.fillStyle(c(dark), 1);
      g.fillRect(X - 4, Y + 8, 1, 1).fillRect(X - 5, Y + 9, 1, 1).fillRect(X + 3, Y + 8, 1, 1).fillRect(X + 4, Y + 9, 1, 1);
      g.fillRect(X - 8, Y + 10, 6, 1).fillRect(X + 2, Y + 10, 6, 1);
      g.fillStyle(c(main), 1);
      g.fillRect(X - 3, Y + 8, 1, 1).fillRect(X - 4, Y + 9, 1, 1).fillRect(X + 2, Y + 8, 1, 1).fillRect(X + 3, Y + 9, 1, 1);
      g.fillRect(X - 7, Y + 10, 4, 1).fillRect(X + 3, Y + 10, 4, 1);
    }
    const r = 10 + heat * 10;
    this.glow.setPosition(x, y + 1).setDisplaySize(r * 2, r * 2).setTint(empty ? EMBERS : BURNER).setAlpha(heat > 0.05 && !hidden ? 0.42 * heat : 0);
  }

  destroy() {
    this.sprite.destroy();
    this.legs.destroy();
    this.glow.destroy();
  }
}
