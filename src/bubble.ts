// A speech bubble over a passenger or the basket: rounded, with a tail, in Fredoka. A roof's number is drawn as a
// digit in a ring (the same mark as the HUD's), so "② please" reads the same without colour.
import type Phaser from 'phaser';
import { BAR, WIDTH } from './config';
import { DEPTH } from './backdrop';
import { colour } from './effects';
import { label } from './text';

const INK = '#120d24', PAPER = '#fbf3e4';

/** Draws a roof number as a digit in a ring of radius `r`, centred on (x, y). The digit is `text`, positioned here. */
export function ringDigit(g: Phaser.GameObjects.Graphics, text: Phaser.GameObjects.Text, n: number, x: number, y: number, r: number, ink: string, width = 0.8) {
  g.lineStyle(width, colour(ink), 1).strokeCircle(x, y, r);
  text.setText(String(n)).setPosition(x, y + 0.2).setOrigin(0.5);
}

export class Bubble {
  private g: Phaser.GameObjects.Graphics;
  private words: Phaser.GameObjects.Text;
  private digit: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH.text);
    this.words = label(scene, 0, 0, '', 7, INK).setOrigin(0, 0.5).setDepth(DEPTH.text + 1);
    this.digit = label(scene, 0, 0, '', 6, INK).setDepth(DEPTH.text + 1);
  }

  /** Shows `text` (after roof `roof`'s number, if given) with its tail pointing at (x, y). */
  show(x: number, y: number, text: string, roof?: number) {
    this.words.setText(text).setVisible(true);
    const tag = roof ? 9 : 0, w = Math.ceil(this.words.width) + 8 + tag, h = 11;
    x = Math.max(w / 2 + 3, Math.min(WIDTH - w / 2 - 3, x));
    y = Math.max(BAR + h / 2 + 2, y - 4);
    const g = this.g.clear();
    g.fillStyle(colour(INK), 1).fillRoundedRect(x - w / 2 - 0.75, y - h / 2 - 0.75, w + 1.5, h + 1.5, 3.5);
    g.fillStyle(colour(PAPER), 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 3);
    g.fillTriangle(x - 2.5, y + h / 2 - 0.5, x + 2.5, y + h / 2 - 0.5, x, y + h / 2 + 3);
    const left = x - w / 2 + 4;
    if (roof) ringDigit(g, this.digit.setVisible(true), roof, left + 3.5, y + 0.2, 3.7, INK);
    else this.digit.setVisible(false);
    this.words.setPosition(left + tag, y + 0.3);
  }

  hide() {
    this.g.clear();
    this.words.setVisible(false);
    this.digit.setVisible(false);
  }

  destroy() {
    this.g.destroy();
    this.words.destroy();
    this.digit.destroy();
  }
}
