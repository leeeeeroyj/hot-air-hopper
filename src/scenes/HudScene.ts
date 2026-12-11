import Phaser from 'phaser';
import { isMuted, toggleMute } from '../audio/synth';
import { ringDigit } from '../bubble';
import { BAR, GAS, HEIGHT, HUD_SCALE as U, HULL, KINDS, RENDER_SCALE, RUN, WIDTH } from '../config';
import { colour } from '../effects';
import { streakMul } from '../fares';
import type { Palette } from '../palettes';
import type { Shift } from '../shifts';
import { label } from '../text';
import { fitCamera } from '../view';
import type { GameScene, Menu } from './GameScene';

/** An 'rgba(r,g,b,a)' string as a colour and an alpha. */
function rgba(s: string): [number, number] {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(s);
  if (!m) return [0, 1];
  return [(+m[1] << 16) | (+m[2] << 8) | +m[3], m[4] === undefined ? 1 : +m[4]];
}

/** The last fare's destination: an arrow pointing up through the clouds, centred on (x, y). */
function upArrow(g: Phaser.GameObjects.Graphics, x: number, y: number, color: number) {
  g.fillStyle(color, 1).fillTriangle(x - 3.4 * U, y - 0.6 * U, x + 3.4 * U, y - 0.6 * U, x, y - 4.4 * U).fillRect(x - 1.1 * U, y - 0.8 * U, 2.2 * U, 4.6 * U);
}

type Arrow = 'up' | 'down' | 'left' | 'right';
/** The hint strip per device: words, and arrows drawn as shapes. */
const HINTS: Record<'keys' | 'pad' | 'touch', (string | Arrow)[]> = {
  keys: ['up', ' BURNER   ', 'left', 'right', ' FANS   ', 'down', ' VENT   SPACE ROPES   M SOUND   P PAUSE'],
  pad: ['STICK FLIES   A ROPES   Y SOUND   START PAUSE'],
  touch: ['LEFT THUMB STEERS AND VENTS   HOLD BURN   TAP ROPES   II PAUSE'],
};
const MENU_HINTS = { keys: 'UP AND DOWN CHOOSE · ENTER PICKS', pad: 'STICK CHOOSES · A PICKS', touch: 'TAP TO PICK' };
const isArrow = (p: string): p is Arrow => p === 'up' || p === 'down' || p === 'left' || p === 'right';

/** The top bar over the game, and the controls hint. Coordinates are HUD units: half a game pixel. */
export class HudScene extends Phaser.Scene {
  private play!: GameScene;
  private g!: Phaser.GameObjects.Graphics;
  private shown: Shift | null = null;
  private texts: Phaser.GameObjects.Text[] = [];
  private coins!: Phaser.GameObjects.Text;
  private kind!: Phaser.GameObjects.Text;
  private dest!: Phaser.GameObjects.Text;
  private tip!: Phaser.GameObjects.Text;
  private hail!: Phaser.GameObjects.Text;
  private hailDigits: Phaser.GameObjects.Text[] = [];
  private bang!: Phaser.GameObjects.Text;
  private streak!: Phaser.GameObjects.Text;
  private lives!: Phaser.GameObjects.Text;
  /** The menu on show, its texts and its click targets. */
  private panel: { menu: Menu; objects: Phaser.GameObjects.GameObject[]; device: string } | null = null;
  private hint: { texts: Phaser.GameObjects.Text[]; arrows: { dir: Arrow; x: number }[]; w: number; device: string } | null = null;
  private clock = 0;

  constructor() {
    super('hud');
  }

  create() {
    // HUD units are half a game px whatever the render scale.
    fitCamera(this, RENDER_SCALE / U);
    this.play = this.scene.get('game') as GameScene;
    this.clock = 0;
    this.shown = null;
    this.hint = null;
    this.panel = null;
    this.g = this.add.graphics();
    // Click targets bigger than the speaker and the II. Taps on them are touch.ts's, which makes their targets taller.
    const click = (x: number, w: number, act: () => void) =>
      this.add.zone(x * U, (BAR / 2) * U, w * U, BAR * U).setInteractive({ useHandCursor: true }).on('pointerdown', (p: Phaser.Input.Pointer) => p.wasTouch || act());
    click(385.5, 23, () => toggleMute(this.play));
    click(407, 18, () => this.play.togglePause());
  }

  /** Rebuilds the bar's text for a shift (its name and palette). */
  private build(P: Palette, shift: Shift) {
    for (const t of [...this.texts, ...this.hailDigits]) t.destroy();
    this.hailDigits = [];
    this.clearHint();
    const t = (x: number, s: string, size: number, color: string, align: 'left' | 'center' | 'right' = 'left') => {
      const o = label(this, x * U, 7 * U, s, size * U, color, { zoom: U, align }).setOrigin(align === 'left' ? 0 : align === 'right' ? 1 : 0.5, 0.5);
      this.texts.push(o);
      return o;
    };
    this.coins = t(13, '', 8, P.ink);
    t(42, `${shift.n} ${shift.name}`, 7, P.dim);
    this.kind = t(168, '', 7, P.ink, 'right');
    this.dest = t(0, '', 6, P.ink);
    this.tip = t(229, '', 7, P.ink);
    this.hail = t(186, 'HAIL', 7, P.dim, 'right');
    this.bang = t(290, '!', 8, P.ink);
    this.lives = t(331, '', 7, P.ink);
    this.streak = t(356, '', 8, P.accent);
    this.shown = shift;
  }

  update(_time: number, delta: number) {
    const game = this.play, P = game.palette, b = game.balloon;
    if (!P || !b) return;
    this.clock += delta / 1000;
    if (this.shown !== game.shift) this.build(P, game.shift);
    const g = this.g.clear(), [bg, ba] = rgba(P.hud), W = WIDTH * U;
    g.fillStyle(bg, ba).fillRect(0, 0, W, BAR * U);
    g.fillStyle(0xffffff, 0.12).fillRect(0, (BAR - 1) * U, W, U);
    // The town clock: a line under the bar that fills as the shift runs.
    g.fillStyle(colour(P.clock), 1).fillRect(0, (BAR - 1) * U, W * Math.min(1, game.shiftClock / RUN.day), U);

    // Coins: a ringed coin and the count.
    g.lineStyle(U, colour(P.accent), 1).strokeCircle(7 * U, 6.5 * U, 3.5 * U);
    g.fillStyle(colour(P.accent), 1).fillRect(6 * U, 5.5 * U, 2 * U, 2 * U);
    this.coins.setText(String(game.wallet.coins).padStart(4, '0'));

    // The fare: who, where to (the roof's number in a ring), and the tip draining away. Or who's hailing.
    const c = game.fares.carry, hailing = game.fares.hailing;
    this.kind.setVisible(!!c);
    this.tip.setVisible(!!c);
    this.dest.setVisible(!!c);
    if (c) {
      const k = KINDS[c.kind];
      this.kind.setText(k.name);
      if (c.dest === 'UP') {
        this.dest.setVisible(false);
        upArrow(g, 176 * U, 6.8 * U, colour(P.ink));
      } else ringDigit(g, this.dest, c.dest, 176 * U, 6.8 * U, 4.2 * U, P.ink, 0.6 * U);
      g.fillStyle(0xffffff, 0.15).fillRect(184 * U, 4 * U, 42 * U, 5 * U);
      g.fillStyle(colour(P.accent), 1).fillRect(184 * U, 4 * U, 42 * U * Math.max(0, Math.min(1, c.tip / k.tip)), 5 * U);
      g.fillStyle(bg, 1);
      for (let i = 1; i < 4; i++) g.fillRect((184 + i * 10.5) * U, 4 * U, U, 5 * U);
      this.tip.setText(`TIP ${Math.ceil(c.tip)}`);
    }
    this.hail.setVisible(!c && hailing.length > 0);
    while (this.hailDigits.length < hailing.length) this.hailDigits.push(label(this, 0, 0, '', 6 * U, P.dim, { zoom: U }));
    this.hailDigits.forEach((d, i) => {
      const on = !c && i < hailing.length, up = on && hailing[i].dest === 'UP';
      d.setVisible(on && !up);
      if (up) upArrow(g, (193 + i * 10) * U, 6.8 * U, colour(P.dim));
      else if (on) ringDigit(g, d, hailing[i].pad, (193 + i * 10) * U, 6.8 * U, 4 * U, P.dim, 0.6 * U);
    });

    // Gas: a bottle and a gauge that blinks, with a !, when low.
    const low = b.gas < GAS.low, blink = Math.floor(this.clock * 4) % 2 === 0;
    g.fillStyle(colour(P.dim), 1).fillRoundedRect(253 * U, 4 * U, 4 * U, 6 * U, 1.2 * U).fillRect(254.2 * U, 2.6 * U, 1.6 * U, 1.6 * U);
    g.lineStyle(0.5 * U, colour(P.dim), 1).strokeRect(260 * U, 4 * U, 28 * U, 5 * U);
    if (!(low && blink)) g.fillStyle(colour(P.ink), 1).fillRect(260.5 * U, 4.5 * U, 27 * U * (b.gas / GAS.max), 4 * U);
    this.bang.setVisible(low);

    // Patches: filled diamonds intact, hollow ones lost.
    for (let i = 0; i < HULL.patches; i++) {
      const x = (301 + i * 8) * U, pts = [x, 3 * U, x + 3 * U, 6.5 * U, x, 10 * U, x - 3 * U, 6.5 * U];
      const path = () => {
        g.beginPath();
        g.moveTo(pts[0], pts[1]);
        for (let k = 2; k < 8; k += 2) g.lineTo(pts[k], pts[k + 1]);
        g.closePath();
      };
      if (i < b.patches) {
        g.fillStyle(colour(P.ink), 1);
        path();
        g.fillPath();
      } else {
        g.lineStyle(0.75 * U, colour(P.dim), 1);
        path();
        g.strokePath();
      }
    }

    // Balloons left: a little balloon and a count.
    g.fillStyle(colour(P.ink), 1).fillCircle(326 * U, 5.6 * U, 2.6 * U).fillRect(325.2 * U, 8.6 * U, 1.6 * U, 1.6 * U);
    g.lineStyle(0.4 * U, colour(P.ink), 1).lineBetween(324 * U, 7.4 * U, 325.4 * U, 8.8 * U).lineBetween(328 * U, 7.4 * U, 326.6 * U, 8.8 * U);
    this.lives.setText(`×${Math.max(0, game.lives)}`);

    // The streak multiplier, once there is one, after a star.
    const sm = streakMul(game.wallet.streak);
    this.streak.setVisible(sm > 1).setText(`×${sm}`);
    if (sm > 1) {
      const pts: Phaser.Math.Vector2[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 1.5 : 3.6) * U;
        pts.push(new Phaser.Math.Vector2(351.5 * U + Math.cos(a) * r, 6.8 * U + Math.sin(a) * r));
      }
      g.fillStyle(colour(P.accent), 1).fillPoints(pts, true);
    }

    this.drawHint(g, P, game);
    this.drawMenu(g, P, game);
    // A demo has no sound or pause to offer.
    if (game.attract !== undefined) return;

    // The speaker: sound waves, or a cross when muted.
    const sx = -4;
    g.fillStyle(colour(P.dim), 1).fillRect((383 + sx) * U, 5 * U, 2 * U, 3 * U).fillTriangle((385 + sx) * U, 4.6 * U, (388 + sx) * U, 3 * U, (388 + sx) * U, 10 * U).fillTriangle((385 + sx) * U, 4.6 * U, (388 + sx) * U, 10 * U, (385 + sx) * U, 8.4 * U);
    g.lineStyle(0.6 * U, colour(P.dim), 1);
    if (isMuted()) g.lineBetween((390 + sx) * U, 4.5 * U, (394 + sx) * U, 8.5 * U).lineBetween((394 + sx) * U, 4.5 * U, (390 + sx) * U, 8.5 * U);
    else {
      g.beginPath();
      g.arc((388.5 + sx) * U, 6.5 * U, 3 * U, -0.8, 0.8);
      g.strokePath();
      g.beginPath();
      g.arc((388.5 + sx) * U, 6.5 * U, 5 * U, -0.7, 0.7);
      g.strokePath();
    }
    // The II: pause. While paused it's a play triangle, the way back.
    g.fillStyle(colour(P.dim), 1);
    if (game.paused) g.fillTriangle(404.5 * U, 3.5 * U, 404.5 * U, 9.5 * U, 409.5 * U, 6.5 * U);
    else g.fillRect(404 * U, 3.5 * U, 2 * U, 6 * U).fillRect(408 * U, 3.5 * U, 2 * U, 6 * U);
  }

  /**
   * The menu over the game: a veil, a title and a line, and buttons 48 HUD units tall. The chosen button is filled,
   * the others outlined, so the choice reads by shape. A click on a button picks it.
   */
  private drawMenu(g: Phaser.GameObjects.Graphics, P: Palette, game: GameScene) {
    const m = game.menu;
    if (this.panel && (this.panel.menu !== m || this.panel.device !== game.device)) {
      for (const o of this.panel.objects) o.destroy();
      this.panel = null;
    }
    if (!m) return;
    const W = WIDTH * U, cx = W / 2, bw = 120 * U, bh = 48, top = 108 * U;
    const y = (i: number) => top + i * (bh + 8);
    if (!this.panel) {
      const objects: Phaser.GameObjects.GameObject[] = [];
      const ink = P.plateInk;
      objects.push(label(this, cx, 70 * U, m.title, 22 * U, P.accent, { title: true, zoom: U, align: 'center', stroke: ink, strokeWidth: 3 * U }).setOrigin(0.5));
      objects.push(label(this, cx, 90 * U, m.sub, 8 * U, P.ink, { zoom: U, align: 'center', stroke: ink, strokeWidth: 2 * U }).setOrigin(0.5));
      m.items.forEach((it, i) => {
        objects.push(label(this, cx, y(i) + bh / 2, it.text, 9 * U, P.ink, { zoom: U, align: 'center' }).setOrigin(0.5));
        objects.push(this.add.zone(cx, y(i) + bh / 2, bw, bh).setInteractive({ useHandCursor: true }).on('pointerdown', () => game.choose(i)));
      });
      const hint = MENU_HINTS[game.device];
      objects.push(label(this, cx, y(m.items.length) + 12 * U, hint, 7 * U, P.ink, { zoom: U, align: 'center', stroke: ink, strokeWidth: 2 * U }).setOrigin(0.5));
      this.panel = { menu: m, objects, device: game.device };
    }
    g.fillStyle(0x060412, 0.62).fillRect(0, BAR * U, W, (HEIGHT - BAR) * U);
    m.items.forEach((_, i) => {
      const on = i === m.sel, text = this.panel!.objects[2 + i * 2] as Phaser.GameObjects.Text;
      if (on) g.fillStyle(colour(P.ink), 1).fillRoundedRect(cx - bw / 2, y(i), bw, bh, 6 * U);
      else {
        g.fillStyle(colour(P.plateInk), 0.9).fillRoundedRect(cx - bw / 2, y(i), bw, bh, 6 * U);
        g.lineStyle(U, colour(P.ink), 1).strokeRoundedRect(cx - bw / 2, y(i), bw, bh, 6 * U);
      }
      text.setColor(on ? P.plateInk : P.ink);
    });
  }

  /** The controls for the device in use, on a dark strip at the bottom, for the first seconds of a shift. */
  private drawHint(g: Phaser.GameObjects.Graphics, P: Palette, game: GameScene) {
    const show = game.hintT > 0 && !game.menu && Math.floor(this.clock * 1.2) % 4 !== 3;
    if (this.hint && (this.hint.device !== game.device || !show)) this.clearHint();
    if (!show) return;
    if (!this.hint) {
      const parts = HINTS[game.device], texts: Phaser.GameObjects.Text[] = [], arrows: { dir: Arrow; x: number }[] = [];
      let x = 0;
      for (const p of parts) {
        if (isArrow(p)) {
          arrows.push({ dir: p, x: x + 3.5 * U });
          x += 7 * U;
        } else {
          const t = label(this, x, 221.5 * U, p, 7 * U, P.ink, { zoom: U }).setOrigin(0, 0.5);
          texts.push(t);
          x += t.width;
        }
      }
      const left = (WIDTH * U - x) / 2;
      for (const t of texts) t.x += left;
      for (const a of arrows) a.x += left;
      this.hint = { texts, arrows, w: x, device: game.device };
    }
    const h = this.hint, y = 221.5 * U;
    g.fillStyle(0x060412, 0.7).fillRect((WIDTH * U - h.w) / 2 - 5 * U, 216 * U, h.w + 10 * U, 10 * U);
    g.fillStyle(colour(P.ink), 1);
    for (const a of h.arrows) {
      const s = 2.6 * U, x = a.x;
      if (a.dir === 'up') g.fillTriangle(x - s, y + s * 0.7, x + s, y + s * 0.7, x, y - s);
      else if (a.dir === 'down') g.fillTriangle(x - s, y - s * 0.7, x + s, y - s * 0.7, x, y + s);
      else if (a.dir === 'left') g.fillTriangle(x + s * 0.7, y - s, x + s * 0.7, y + s, x - s, y);
      else g.fillTriangle(x - s * 0.7, y - s, x - s * 0.7, y + s, x + s, y);
    }
  }

  private clearHint() {
    for (const t of this.hint?.texts ?? []) t.destroy();
    this.hint = null;
  }
}
