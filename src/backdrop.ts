// A shift's scenery in Phaser: the painted layers as textures, and the pieces that move or glow drawn live over them.
import Phaser from 'phaser';
import { FONT, GATE, RENDER_SCALE as Z, WIDTH } from './config';
import { glowCanvas, paintShift, rayCanvas, type Painted } from './paint';
import { PALETTES, type Palette } from './palettes';
import { blockAt, padsOf, waterAt, type Block, type Pad, type Shift } from './shifts';

/** Draw order. Sprites, light and text sit above the scenery; the vignette over everything but text. */
export const DEPTH = {
  back: 0, sea: 1, balloons: 2, clouds: 3, front: 10, wheel: 10.3, movers: 10.6, tide: 10.8, water: 11, rays: 12, windows: 13, bunting: 14, gate: 15,
  padLamps: 16, padNumbers: 17, beam: 18, banner: 20, sprites: 30, light: 40, vignette: 50, text: 60,
} as const;

const RAY_LENGTH = 340;
const LAMP = 0xffb060;
const colour = (hex: string) => parseInt(hex.slice(1), 16);

let made = 0;

/** Adds a glow: a tinted soft dot of radius `r` drawn with additive blending. */
export function addGlow(scene: Phaser.Scene, x: number, y: number, r: number, tint: number, alpha: number, depth: number) {
  if (!scene.textures.exists('glow')) scene.textures.addCanvas('glow', glowCanvas())!.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return scene.add.image(x, y, 'glow').setDisplaySize(r * 2, r * 2).setTint(tint).setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth);
}

export class Backdrop {
  readonly palette: Palette;
  readonly pads: Map<number, Pad>;
  private painted: Painted;
  private keys: string[] = [];
  private objects: Phaser.GameObjects.GameObject[] = [];
  private sea: Phaser.GameObjects.Graphics;
  private water: Phaser.GameObjects.Graphics;
  private bunting: Phaser.GameObjects.Graphics;
  private gateRays: Phaser.GameObjects.Graphics;
  private gateGlow: Phaser.GameObjects.Image;
  private clouds: Phaser.GameObjects.Image[] = [];
  private balloons: { img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image | null; burn: number }[] = [];
  private puffs: Phaser.GameObjects.Image[] = [];
  private rays: Phaser.GameObjects.Image[] = [];
  private lamps: { img: Phaser.GameObjects.Image; pad: Pad }[] = [];
  /** Moving blocks: the image, and its pad's number and lamp if it's a pad. */
  private movers: { block: Block; img: Phaser.GameObjects.Image; ox: number; oy: number; label: Phaser.GameObjects.Text | null }[] = [];
  private wheel: Phaser.GameObjects.Graphics | null = null;
  private tide: Phaser.GameObjects.Graphics | null = null;

  constructor(private scene: Phaser.Scene, readonly shift: Shift, private still: boolean) {
    const P = (this.palette = PALETTES[shift.tod]);
    this.pads = padsOf(shift);
    const p = (this.painted = paintShift(shift));
    const id = `bd${made++}`;
    const texture = (name: string, c: HTMLCanvasElement) => {
      const key = `${id}-${name}`;
      scene.textures.addCanvas(key, c)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.keys.push(key);
      return key;
    };
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T) => (this.objects.push(o), o);
    const layer = (name: string, c: HTMLCanvasElement, depth: number) => keep(scene.add.image(0, 0, texture(name, c)).setOrigin(0).setScale(1 / Z).setDepth(depth));

    layer('back', p.back, DEPTH.back);
    this.sea = keep(scene.add.graphics().setDepth(DEPTH.sea));
    p.balloons.forEach((b, i) => {
      const img = keep(scene.add.image(b.x, b.y, texture(`balloon${i}`, b.canvas)).setScale(1 / Z).setDepth(DEPTH.balloons));
      const glow = P.bulbs ? keep(addGlow(scene, b.x, b.y, b.size * 0.75, LAMP, 0, DEPTH.balloons)) : null;
      this.balloons.push({ img, glow, burn: 0 });
    });
    p.clouds.forEach((c, i) => this.clouds.push(keep(scene.add.image(0, 0, texture(`cloud${i}`, c.canvas)).setOrigin(0).setScale(1 / Z).setAlpha(c.a).setDepth(DEPTH.clouds))));
    layer('front', p.front, DEPTH.front);
    this.water = keep(scene.add.graphics().setDepth(DEPTH.water));
    // Sun rays fall across the town (none when motion is reduced: they sway).
    if (P.rays && !still) {
      const key = texture('ray', rayCanvas(RAY_LENGTH));
      for (let i = 0; i < 5; i++) this.rays.push(keep(scene.add.image(P.sun.x, P.sun.y, key).setOrigin(0, 0.5).setScale(1 / Z).setTint(colour(P.sun.glow)).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.rays)));
    }
    if (P.lit) for (const w of p.windows) keep(addGlow(scene, w.x, w.y, w.w * 1.6 + 2, LAMP, w.a, DEPTH.windows));
    this.bunting = keep(scene.add.graphics().setDepth(DEPTH.bunting));
    this.gateRays = keep(scene.add.graphics().setDepth(DEPTH.gate).setBlendMode(Phaser.BlendModes.ADD));
    this.gateGlow = keep(addGlow(scene, (GATE.x0 + GATE.x1) / 2, 16, 30, 0xfff3c8, 0, DEPTH.gate));
    p.puffs.forEach((c, i) => this.puffs.push(keep(scene.add.image(0, 0, texture(`puff${i}`, c.canvas)).setOrigin(0).setScale(1 / Z).setDepth(DEPTH.gate))));
    if (shift.blocks.some((b) => b.move?.type === 'wheel')) this.wheel = keep(scene.add.graphics().setDepth(DEPTH.wheel));
    if (shift.water?.tide) this.tide = keep(scene.add.graphics().setDepth(DEPTH.tide));
    const labels = new Map<number, Phaser.GameObjects.Text>();
    for (const pad of this.pads.values()) {
      if (P.bulbs) this.lamps.push({ img: keep(addGlow(scene, pad.cx, pad.y + 12, 12, LAMP, 0.3, DEPTH.padLamps)), pad });
      const gas = pad.id === 0;
      labels.set(pad.id, keep(scene.add.text(pad.cx, pad.y + 12.9, gas ? 'GAS' : String(pad.id), { fontFamily: FONT, fontSize: `${gas ? 6 : 8}px`, color: P.plateInk, resolution: Z })
        .setOrigin(0.5).setDepth(DEPTH.padNumbers)));
    }
    p.movers.forEach((m, i) => {
      const img = keep(scene.add.image(0, 0, texture(`mover${i}`, m.canvas)).setOrigin(0).setScale(1 / Z).setDepth(DEPTH.movers));
      this.movers.push({ block: m.block, img, ox: m.ox, oy: m.oy, label: m.block.pad !== undefined ? labels.get(m.block.pad) ?? null : null });
    });
    if (p.beam && P.lit) keep(addGlow(scene, p.beam[0], p.beam[1], 14, 0xffe2a0, 0.5, DEPTH.beam));
    layer('vignette', p.vignette, DEPTH.vignette);
    this.layout(0);
    this.update(0, 0, 0);
  }

  /**
   * Puts the pieces that move with the shift's clock where they are `t` s in: moving blocks with their numbers, the big
   * wheel turning, and the tide. Pads and solids follow the same `blockAt` and `waterAt`, so drawn and solid agree.
   */
  layout(t: number) {
    for (const m of this.movers) {
      const at = blockAt(m.block, t);
      m.img.setPosition(at.x + m.ox, at.y + m.oy);
      m.label?.setPosition(at.x + m.block.w / 2, at.y + 12.9);
    }
    for (const l of this.lamps) if (l.pad.block.move) l.img.setPosition(l.pad.cx, l.pad.y + 12);
    if (this.wheel) this.drawWheel(t);
    if (this.tide) {
      const P = this.palette, y = waterAt(this.shift.water!, t), g = this.tide.clear();
      if (y < 214) {
        g.fillStyle(colour(P.sea[1]), 0.88).fillRect(0, y, WIDTH, 240 - y);
        g.fillStyle(colour(P.sea[0]), 0.5).fillRect(0, y, WIDTH, 3);
        g.fillStyle(0xffffff, 0.75);
        for (let x = 0; x < WIDTH; x += 3) g.fillRect(x, y - 0.4 + Math.sin(x * 0.3 + t * 2.4) * 0.5, 2.2, 0.8);
      }
    }
  }

  /** The big wheel: legs down to the pier, a rim, spokes and lamps, turning with its cabins. */
  private drawWheel(t: number) {
    const P = this.palette, g = this.wheel!.clear();
    const m = this.shift.blocks.find((b) => b.move?.type === 'wheel')!.move as Extract<Block['move'], { type: 'wheel' }>;
    const { cx, cy, r } = m, a = (2 * Math.PI * t) / m.period, frame = colour(P.plateInk), base = 198;
    g.lineStyle(2.2, frame, 1).lineBetween(cx, cy, cx - 26, base).lineBetween(cx, cy, cx + 26, base);
    g.lineStyle(0.8, frame, 1).lineBetween(cx - 13, (cy + base) / 2, cx + 13, (cy + base) / 2);
    g.lineStyle(0.6, colour(P.dim), 0.9);
    for (let k = 0; k < 12; k++) {
      const th = a + (k * Math.PI) / 6;
      g.lineBetween(cx, cy, cx + r * Math.cos(th), cy + r * Math.sin(th));
    }
    g.lineStyle(1.4, colour(P.dim), 1).strokeCircle(cx, cy, r);
    g.lineStyle(0.6, colour(P.dim), 0.8).strokeCircle(cx, cy, r - 5);
    for (let k = 0; k < 24; k++) {
      const th = a + (k * Math.PI) / 12;
      g.fillStyle(0xffe7a8, 0.6 + 0.4 * Math.sin(t * 3 + k)).fillCircle(cx + r * Math.cos(th), cy + r * Math.sin(th), 0.8);
    }
    g.fillStyle(frame, 1).fillCircle(cx, cy, 3.5);
    g.fillStyle(colour(P.accent), 1).fillCircle(cx, cy, 1.6);
  }

  /** Moves the live pieces on by `dt` seconds; `t` is the scene clock and `gateT` how far the gap has opened (0 to 1). */
  update(dt: number, t: number, gateT: number) {
    const P = this.palette, p = this.painted;

    // Sea glitter and far birds, behind the town.
    const sea = this.sea.clear();
    const hi = colour(P.seaHi);
    for (const gl of p.glints) {
      const a = Math.max(0, Math.sin(t * gl.sp + gl.ph));
      if (a > 0.2) sea.fillStyle(hi, a * 0.9).fillRect(gl.x - gl.w / 2, gl.y, gl.w, 0.4);
    }
    sea.lineStyle(0.35, colour(P.far), 0.8);
    for (const b of p.birds) {
      b.x += b.vx * dt;
      if (b.x > WIDTH + 10) b.x = -10;
      const fl = Math.sin(t * 6 + b.ph) * 0.8;
      sea.beginPath().moveTo(b.x - b.s, b.y - fl).lineTo(b.x, b.y).lineTo(b.x + b.s, b.y - fl).strokePath();
    }

    // Festival balloons drift and bob; in the evening their burners flare now and then.
    p.balloons.forEach((b, i) => {
      b.x += b.vx * dt * 0.6;
      if (b.x > WIDTH + b.size) b.x = -b.size;
      const y = b.y + Math.sin(t * 0.4 + b.ph) * 1.5, view = this.balloons[i];
      view.img.setPosition(b.x, y);
      if (view.glow) {
        if (view.burn <= 0 && Math.random() < dt * 0.12) view.burn = 0.6 + Math.random() * 0.8;
        view.burn = Math.max(0, view.burn - dt);
        view.glow.setPosition(b.x, y - b.size * 0.1).setAlpha(0.35 * Math.min(1, view.burn * 3));
      }
    });
    p.clouds.forEach((c, i) => {
      c.x += c.vx * dt;
      if (c.x > WIDTH + 20) c.x = -c.w - c.h * 2;
      this.clouds[i].setPosition(c.x - c.h, c.y - c.h * 1.2);
    });

    // Glitter on the water under the pier.
    const water = this.water.clear();
    for (const gl of p.waterGlints) {
      const a = Math.max(0, Math.sin(t * gl.sp + gl.ph));
      if (a > 0.15) water.fillStyle(gl.warm ? 0xffc684 : hi, a * 0.7).fillRect(gl.x - gl.w / 2 + Math.sin(t + gl.ph) * 0.6, gl.y, gl.w, 0.45);
    }

    this.rays.forEach((ray, i) => {
      const a = (i - 2) * 0.22 + Math.sin(t * 0.07 + i) * 0.03 + (P.sun.x < WIDTH / 2 ? 0.55 : -0.55);
      ray.setRotation(Math.PI / 2 - a).setAlpha(P.rays * (0.6 + 0.4 * Math.sin(t * 0.3 + i * 1.7)));
    });

    this.drawBunting(t);

    // The gap in the clouds: puffs close it and part for the last fare, with light pouring through.
    const gx = (GATE.x0 + GATE.x1) / 2;
    this.gateGlow.setDisplaySize((30 + gateT * 8) * 2, (30 + gateT * 8) * 2).setAlpha(0.45 * gateT);
    const rays = this.gateRays.clear();
    if (gateT > 0) for (let i = 0; i < 5; i++) {
      rays.fillStyle(0xfff3c8, 0.06 * gateT * (0.6 + 0.4 * Math.sin(t * 2 + i)));
      rays.beginPath().moveTo(gx - 10 + i * 5, 18).lineTo(gx - 16 + i * 8, 90).lineTo(gx - 12 + i * 8, 90).lineTo(gx - 8 + i * 5, 18).closePath().fillPath();
    }
    p.puffs.forEach((c, i) => {
      const side = i === 0 ? -1 : i === 2 ? 1 : gateT > 0 ? -0.2 : 0;
      const x = gx - c.w / 2 + (i - 1) * 9 + side * gateT * 28, y = 9 + (i % 2) * 2 - gateT * (i === 1 ? 16 : 0) + Math.sin(t * 0.8 + i) * 0.5;
      this.puffs[i].setPosition(x - c.h, y - c.h * 1.2).setAlpha(1 - (i === 1 ? gateT : gateT * 0.4));
    });

    for (const { img, pad } of this.lamps) {
      const r = 12 + Math.sin(t * 2 + pad.cx);
      img.setDisplaySize(r * 2, r * 2);
    }
  }

  /** Bunting: a sagging string of triangular flags, alternating light and dark; in the evening, bulbs between them. */
  private drawBunting(t: number) {
    const P = this.palette, g = this.bunting.clear();
    for (const [x0, y0, x1, y1] of this.shift.strings) {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.floor(len / 6));
      const pt = (u: number) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * (6 + len * 0.04) + Math.sin(t * 1.3 + x0) * 0.4 * Math.sin(u * Math.PI)];
      g.lineStyle(0.4, colour(P.string), 1).beginPath();
      for (let i = 0; i <= 24; i++) {
        const [x, y] = pt(i / 24);
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.strokePath();
      for (let i = 1; i < n; i++) {
        const [x, y] = pt(i / n), sway = this.still ? 0 : Math.sin(t * 2.6 + i * 1.3 + x0) * 0.8;
        g.fillStyle(colour(i % 2 ? P.flagA : P.flagB), 1).fillTriangle(x - 1.6, y, x + 1.6, y, x + sway * 0.5, y + 3.6);
        if (P.bulbs && i % 2 === 0) g.fillStyle(0xffe7a8, 0.65 + 0.35 * Math.sin(t * 2 + i * 1.9)).fillCircle(x, y + 0.6, 0.7);
      }
    }
  }

  destroy() {
    for (const o of this.objects) o.destroy();
    for (const key of this.keys) this.scene.textures.remove(key);
    this.objects = [];
    this.keys = [];
  }
}
