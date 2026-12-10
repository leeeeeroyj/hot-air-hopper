import Phaser from 'phaser';
import { BASKET_BOTTOM, LEGS_DROP, RENDER_SCALE, TEXT, WIDTH } from '../config';
import { Backdrop, DEPTH } from '../backdrop';
import { BalloonView } from '../balloonView';
import { SHIFTS } from '../shifts';
import { label } from '../text';
import { fitCamera, reducedMotion } from '../view';

/** One shift on one fixed screen. Milestone 1: the scenery, the gas stand and the balloon parked on roof 1. */
export class GameScene extends Phaser.Scene {
  shiftIndex = 0;
  /** The balloon's centre in game px, and whether its legs are down. */
  readonly balloon = { x: 0, y: 0, gear: true };
  private backdrop: Backdrop | null = null;
  private view: BalloonView | null = null;
  private props: Phaser.GameObjects.GameObject[] = [];
  private banner: Phaser.GameObjects.Text[] = [];
  private bannerT = 0;
  private clock = 0;
  private still = false;
  private leaving = false;

  constructor() {
    super('game');
  }

  init(data: { shift?: number }) {
    this.shiftIndex = data.shift ?? 0;
  }

  create() {
    this.leaving = false;
    this.clock = 0;
    this.still = reducedMotion();
    fitCamera(this, RENDER_SCALE);
    this.loadShift(this.shiftIndex);
    this.input.keyboard?.on('keydown-ESC', () => this.toTitle());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.clear());
    this.cameras.main.fadeIn(250);
  }

  /** Sets up shift `i` (an index into SHIFTS) with the balloon on roof 1. */
  loadShift(i: number) {
    this.clear();
    this.shiftIndex = (i + SHIFTS.length) % SHIFTS.length;
    const shift = SHIFTS[this.shiftIndex];
    const backdrop = (this.backdrop = new Backdrop(this, shift, this.still));
    const gas = backdrop.pads.get(0)!, home = backdrop.pads.get(1)!;
    this.props.push(this.add.image(gas.x1 - 7, gas.y - 8, 'gas').setDepth(DEPTH.sprites));
    this.view = new BalloonView(this);
    Object.assign(this.balloon, { x: home.cx, y: home.y - BASKET_BOTTOM - LEGS_DROP, gear: true });
    const ink = backdrop.palette.plateInk;
    this.banner = [
      label(this, WIDTH / 2, 92, `SHIFT ${shift.n} · ${shift.name}`, 22, backdrop.palette.accent, { title: true, align: 'center', stroke: ink, strokeWidth: 3 }),
      label(this, WIDTH / 2, 112, backdrop.palette.label, 10, TEXT.ink, { align: 'center', stroke: ink, strokeWidth: 3 }),
    ].map((t) => t.setOrigin(0.5).setDepth(DEPTH.banner));
    this.bannerT = 2.4;
  }

  update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    this.clock += dt;
    this.backdrop?.update(this.still ? 0 : dt, this.still ? 0 : this.clock, 0);
    this.view?.draw(this.balloon.x, this.balloon.y, this.balloon.gear, 0);
    this.bannerT = Math.max(0, this.bannerT - dt);
    for (const t of this.banner) t.setAlpha(Math.min(0.95, this.bannerT * 2));
  }

  private toTitle() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('title'));
  }

  private clear() {
    this.backdrop?.destroy();
    this.view?.destroy();
    for (const o of [...this.props, ...this.banner]) o.destroy();
    this.backdrop = this.view = null;
    this.props = [];
    this.banner = [];
  }
}
