import Phaser from 'phaser';
import { ATTRACT } from '../attract';
import { Music } from '../audio/music';
import { Sfx } from '../audio/sfx';
import { Synth, toggleMute } from '../audio/synth';
import { Backdrop, DEPTH } from '../backdrop';
import { knock, newBalloon, stepBalloon, toggleLegs, refuel, type Balloon, type FlightEvent, type Thrust } from '../balloon';
import { BalloonView } from '../balloonView';
import { Bubble } from '../bubble';
import { FLIGHT, GAS, HEIGHT, HULL, KINDS, LANDING, RENDER_SCALE, TEXT, WIDTH } from '../config';
import { Controls, type Device } from '../controls';
import { colour, Effects } from '../effects';
import { Fares, type FareEvent, type Wallet } from '../fares';
import { hitBy, makeHazards, moveHazards, type Flyer } from '../hazards';
import type { Palette } from '../palettes';
import { SHIFTS, solidsOf, type Pad, type Shift, type Solid } from '../shifts';
import { label } from '../text';
import { fitCamera, reducedMotion } from '../view';

/** One frame's input to the simulation: the thrust, and whether the legs button went down. */
export interface Input extends Thrust {
  legs: boolean;
}

const IDLE: Input = { up: false, down: false, left: false, right: false, legs: false };
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Words over the balloon rise from this far above it: clear of the passenger's bubble. */
const WORDS = 30;

/** One shift on one fixed screen: fly the balloon, pick fares up from the roofs and land them on theirs. */
export class GameScene extends Phaser.Scene {
  shiftIndex = 0;
  shift!: Shift;
  palette!: Palette;
  balloon!: Balloon;
  readonly wallet: Wallet = { coins: 0 };
  fares!: Fares;
  hazards: Flyer[] = [];
  solids: Solid[] = [];
  pads = new Map<number, Pad>();
  device: Device = 'keys';
  /** The controls hint shows for this long, s. */
  hintT = 0;
  /** Scene time, s (also the clock tests read). */
  clock = 0;
  /** Recent events, newest last, for tests and dev tools. */
  readonly log: { t: number; type: string; [k: string]: unknown }[] = [];
  /** Dev and tests: stop the simulation (drawing goes on) and step it by hand. */
  frozen = false;
  sfx!: Sfx;
  music: Music | null = null;
  private synth: Synth | null = null;
  private controls: Controls | null = null;
  private backdrop: Backdrop | null = null;
  private view: BalloonView | null = null;
  private fx!: Effects;
  private marks!: Phaser.GameObjects.Graphics;
  private strings!: Phaser.GameObjects.Graphics;
  private props: Phaser.GameObjects.GameObject[] = [];
  private flyers: Phaser.GameObjects.Image[] = [];
  private riders = new Map<number, Phaser.GameObjects.Image>();
  private bubbles = new Map<number, Bubble>();
  private riderBubble: Bubble | null = null;
  private banner: Phaser.GameObjects.Text[] = [];
  private bannerT = 0;
  private respawnT = 0;
  private flashT = 0;
  private fanT = 0;
  private ventT = 0;
  private glugT = 0;
  private lowGasT = 0;
  private gasAcc = { gas: 0 };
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
    this.frozen = false;
    this.clock = 0;
    this.still = reducedMotion();
    this.wallet.coins = 0;
    this.log.length = 0;
    fitCamera(this, RENDER_SCALE);
    this.synth = Synth.of(this);
    this.music = this.synth ? new Music(this.synth) : null;
    this.sfx = new Sfx(this.synth, this.music);
    this.controls = ATTRACT ? null : new Controls(this);
    this.fx = new Effects(this, this.still);
    this.marks = this.add.graphics().setDepth(DEPTH.sprites + 4);
    this.strings = this.add.graphics().setDepth(DEPTH.sprites - 1);
    this.loadShift(this.shiftIndex);
    this.music?.start();
    this.scene.launch('hud');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.clear();
      this.fx.destroy();
      this.synth?.burner(false, 0, false);
      this.music?.destroy();
      this.scene.stop('hud');
    });
    this.cameras.main.fadeIn(250);
  }

  /** Sets up shift `i` (an index into SHIFTS) with the balloon on roof 1 and a full tank. */
  loadShift(i: number) {
    this.clear();
    this.shiftIndex = (i + SHIFTS.length) % SHIFTS.length;
    const shift = (this.shift = SHIFTS[this.shiftIndex]);
    const backdrop = (this.backdrop = new Backdrop(this, shift, this.still));
    this.palette = backdrop.palette;
    // A shake shows the sky at the screen's edges, not the page.
    this.cameras.main.setBackgroundColor(this.palette.sky[0]);
    this.pads = backdrop.pads;
    this.solids = solidsOf(shift);
    const gas = this.pads.get(0)!;
    this.props.push(this.add.image(gas.x1 - 7, gas.y - 8, 'gas').setDepth(DEPTH.sprites));
    this.view = new BalloonView(this);
    this.spawnBalloon(true);
    // Tourists only until milestone 3 brings the couriers and bakers.
    this.fares = new Fares(this.pads, ['tourist'], shift.maxWait);
    this.hazards = makeHazards(shift.hazards);
    this.flyers = this.hazards.map((h) => this.add.image(h.x, h.y, h.type).setDepth(DEPTH.sprites));
    this.riderBubble = new Bubble(this);
    if (this.music) {
      this.music.tr = shift.music.tr;
      this.music.bpm = shift.music.bpm;
    }
    const ink = this.palette.plateInk;
    this.banner = [
      label(this, WIDTH / 2, 92, `SHIFT ${shift.n} · ${shift.name}`, 22, this.palette.accent, { title: true, align: 'center', stroke: ink, strokeWidth: 3 }),
      label(this, WIDTH / 2, 112, this.palette.label, 10, TEXT.ink, { align: 'center', stroke: ink, strokeWidth: 3 }),
    ].map((t) => t.setOrigin(0.5).setDepth(DEPTH.banner));
    this.bannerT = 2.4;
    this.hintT = 7;
  }

  /** A balloon on roof 1, legs down. A fresh shift gets a full tank; a respawn keeps at least `GAS.respawnMin`. */
  private spawnBalloon(fresh: boolean) {
    const home = this.pads.get(1)!, old = this.balloon;
    const gas = fresh || !old ? GAS.max : Math.max(old.gas, GAS.respawnMin);
    this.balloon = newBalloon(home.cx, home.y, HULL.patches, gas);
    this.balloon.on = this.solids.find((s) => s.pad === 1) ?? null;
    if (!fresh) this.balloon.safe = HULL.respawnSafe;
  }

  update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    const c = this.controls?.read();
    if (c) {
      this.device = c.device;
      if (c.mute) toggleMute(this);
      if (c.back) return this.toTitle();
    }
    if (!this.frozen) this.tick(dt, c ?? IDLE);
    this.draw(dt);
  }

  private note(type: string, extra: Record<string, unknown> = {}) {
    this.log.push({ t: +this.clock.toFixed(2), type, ...extra });
    if (this.log.length > 80) this.log.shift();
  }

  /** Advances the simulation `dt` seconds. */
  tick(dt: number, input: Input) {
    const b = this.balloon, P = this.palette;
    this.clock += dt;
    this.hintT = Math.max(0, this.hintT - dt);
    this.flashT = Math.max(0, this.flashT - dt);
    if (input.legs && b.alive) {
      toggleLegs(b);
      this.sfx.legs(b.gear);
      this.note('legs', { down: b.gear });
    }
    const n = FLIGHT.substeps;
    for (let i = 0; i < n && b.alive; i++) for (const e of stepBalloon(b, input, dt / n, this.solids)) this.onFlight(e);

    // Parked on the gas stand: fill up.
    if (b.alive && b.landed && b.on?.pad === 0) {
      const r = refuel(b, dt, this.wallet.coins, this.gasAcc);
      this.wallet.coins -= r.spent;
      if (r.filled && (this.glugT -= dt) <= 0) {
        this.glugT = 0.32;
        this.sfx.glug();
      }
    }
    for (const e of this.fares.update(dt, b, this.wallet)) this.onFare(e);
    moveHazards(this.hazards, dt);
    if (b.alive && b.safe <= 0) {
      const hit = hitBy(this.hazards, b);
      if (hit) {
        const e = knock(b, hit.x, hit.y);
        if (e) this.onFlight(e);
      }
    }
    if (!b.alive && (this.respawnT -= dt) <= 0) {
      this.spawnBalloon(false);
      this.note('respawn');
    }
    if (b.alive && !b.landed && b.gas < GAS.low && (this.lowGasT -= dt) <= 0) {
      this.lowGasT = 1.6;
      this.sfx.lowGas();
    }

    // The burner's flame, the fans' puffs and the vent's.
    if (b.alive && !b.landed) {
      const empty = b.gas <= 0;
      if (input.up && Math.random() < (this.still ? 0.3 : 0.7)) {
        const flame = empty ? [0x8a6a5a] : [0xfff2b0, colour(P.glow), 0xff7a3d];
        this.fx.part(b.x + rand(-1, 1), b.y + 2, rand(-4, 4), rand(-30, -14), empty ? 0.12 : 0.18, flame[Math.floor(Math.random() * flame.length)]);
      }
      if (input.left || input.right) {
        if ((this.fanT -= dt) <= 0) {
          this.fanT = 0.11;
          const d = input.left ? 1 : -1;
          this.fx.part(b.x + d * 6, b.y + 6, d * 34, rand(-4, 4), 0.32, 0xffffff);
          this.sfx.fan();
        }
      }
      if (input.down) {
        if (Math.random() < 0.3) this.fx.part(b.x + rand(-2, 2), b.y - 8, rand(-6, 6), rand(-20, -10), 0.4, 0xffffff);
        if ((this.ventT -= dt) <= 0) {
          this.ventT = 0.14;
          this.sfx.vent();
        }
      }
    }
    this.fx.update(dt);
    this.music?.follow({ approach: this.approaching(), lowTip: this.lowTip(), streak: false });
    this.synth?.burner(b.alive && b.burning, b.heat, b.gas <= 0);
  }

  /** Legs down, falling toward a roof close below: the band hushes. */
  approaching() {
    const b = this.balloon;
    if (!b.alive || !b.gear || b.landed) return false;
    for (const p of this.pads.values()) if (b.x > p.x0 - 4 && b.x < p.x1 + 4 && p.y > b.y && p.y - b.y < 50) return true;
    return false;
  }

  private lowTip() {
    const c = this.fares.carry;
    return !!c && c.tip / KINDS[c.kind].tip < 0.35;
  }

  private onFlight(e: FlightEvent) {
    const b = this.balloon, P = this.palette, fx = this.fx;
    if (e.type === 'land') {
      this.note('land', { grade: e.grade, pad: e.on.pad, vy: +e.vy.toFixed(1) });
      this.sfx.land(e.grade);
      if (e.grade === 'FEATHER') {
        fx.burst(b.x, b.y + 9, 12, [0xffffff, colour(P.glow)], 30, 0.6, true);
        fx.float(b.x, b.y - WORDS, 'FEATHER!', P.ink);
      } else {
        for (let i = 0; i < (e.grade === 'BUMP' ? 8 : 4); i++) fx.part(b.x + rand(-6, 6), b.y + 10, rand(-20, 20), rand(-12, -2), 0.5, 0xd8d0e0, 2, 30);
        if (e.grade === 'BUMP') {
          fx.float(b.x, b.y - WORDS, 'BUMP', P.dim);
          fx.kick(1.5);
        }
      }
      for (const f of this.fares.landed(b, e.grade, e.on.pad, this.wallet)) this.onFare(f);
    } else if (e.type === 'hurt') {
      this.note('hurt', { reason: e.reason, patches: b.patches });
      if (e.reason === 'HARD!') this.sfx.land('HARD');
      this.sfx.scrape();
      fx.burst(e.x, e.y, 5, [0xffffff, 0xffd27a], 40, 0.3);
      fx.float(b.x, b.y - WORDS, e.reason, P.ink);
      fx.kick(2);
      if (!this.still) this.flashT = 0.2;
      this.fares.shaken();
    } else if (e.type === 'pop') {
      this.note('pop');
      this.sfx.pop();
      fx.burst(e.x, e.y - 2, 34, [colour(P.awA), 0xe2574a, colour(P.glow), 0xffffff], 70, 1.1);
      fx.kick(5);
      this.respawnT = HULL.respawn;
      for (const f of this.fares.popped()) this.onFare(f);
    } else if (e.type === 'liftoff') this.note('liftoff');
  }

  private onFare(e: FareEvent) {
    const f = e.fare, P = this.palette;
    this.note(`fare-${e.type}`, { id: f.id, pad: f.pad, dest: f.dest });
    if (e.type === 'appear') this.fx.burst(f.x, f.y, 10, [0xffffff, colour(P.glow)], 30, 0.5, true);
    else if (e.type === 'hail') this.sfx.babble(f.kind, 2, false, e.again ? 0.5 : 1);
    else if (e.type === 'fine') {
      this.sfx.babble(f.kind, 1, true);
      this.fx.float(f.x, f.y - 12, '-2', P.dim);
    } else if (e.type === 'board') this.sfx.babble(f.kind, 3, false);
    else if (e.type === 'paid') {
      this.note('paid', { pay: e.pay, grade: e.grade });
      this.fx.float(e.x, e.y - WORDS - 9, `+${e.pay}`, P.accent);
      this.sfx.babble(f.kind, 2, false);
      this.sfx.paid();
    } else if (e.type === 'parachute') {
      const home = this.pads.get(f.pad)!;
      this.fx.float(home.cx, home.y - 24, 'parachuted home', P.ink);
    }
  }

  private draw(dt: number) {
    const b = this.balloon, t = this.clock, P = this.palette;
    const cam = this.cameras.main, s = this.fx.shake;
    cam.centerOn(WIDTH / 2 + s.x, HEIGHT / 2 + s.y);
    this.backdrop?.update(this.still || this.frozen ? 0 : dt, this.still ? 0 : t, 0);
    const blink = b.safe > 0 && Math.floor(t * 14) % 2 === 0;
    this.view?.draw(b.x, b.y, b.gear, b.alive ? b.heat : 0, { hidden: !b.alive || blink, white: this.flashT > 0, empty: b.gas <= 0 });
    this.bannerT = Math.max(0, this.bannerT - dt);
    for (const x of this.banner) x.setAlpha(Math.min(0.95, this.bannerT * 2));

    // Kites on their strings, gulls flapping.
    const g = this.strings.clear().fillStyle(colour(P.string), 1);
    this.hazards.forEach((h, i) => {
      const img = this.flyers[i].setPosition(Math.round(h.x), Math.round(h.y));
      if (h.type === 'kite') {
        // The string sags from its anchor to the kite's tail, drawn a pixel at a time like the sprites.
        const { ax, ay } = h.def, cx = (ax + h.x) / 2, cy = Math.max(ay, h.y) + 6, ex = h.x, ey = h.y + 6;
        const steps = Math.ceil(Math.hypot(ex - ax, ey - ay) * 1.2);
        for (let k = 0; k <= steps; k++) {
          const u = k / steps, v = 1 - u;
          g.fillRect(Math.round(v * v * ax + 2 * v * u * cx + u * u * ex), Math.round(v * v * ay + 2 * v * u * cy + u * u * ey), 1, 1);
        }
      } else img.setFlipX(h.dir > 0).setScale(1, 0.85 + 0.15 * Math.abs(Math.sin(h.ph * 7)));
    });

    // Passengers on the roofs.
    const seen = new Set<number>();
    for (const f of this.fares.list) {
      seen.add(f.id);
      let img = this.riders.get(f.id);
      if (!img) this.riders.set(f.id, (img = this.add.image(0, 0, f.kind).setDepth(DEPTH.sprites)));
      const bob = f.state === 'walk' ? -Math.abs(Math.sin(f.t * 12)) * 1.5 : Math.sin(f.t * 3) * 0.7;
      img.setPosition(Math.round(f.x), Math.round(f.y + bob + (f.duck > 0 ? 3 : 0))).setAlpha(Math.max(0, f.alpha)).setScale(1, f.duck > 0 ? 0.6 : 1);
      let bub = this.bubbles.get(f.id);
      if (f.say) {
        if (!bub) this.bubbles.set(f.id, (bub = new Bubble(this)));
        bub.show(f.x, f.y - 12, f.say.text);
      } else bub?.hide();
    }
    for (const [id, img] of this.riders) if (!seen.has(id)) {
      img.destroy();
      this.riders.delete(id);
      this.bubbles.get(id)?.destroy();
      this.bubbles.delete(id);
    }
    const r = this.fares.rider;
    if (r && b.alive) this.riderBubble?.show(b.x, b.y - 14, r.text, r.roof);
    else this.riderBubble?.hide();

    // Descent chevrons beside a falling balloon with its legs down: one, two or three by speed, and a ! when it's hard.
    const m = this.marks.clear();
    if (b.alive && b.gear && !b.landed && b.vy > 0) {
      const count = b.vy < LANDING.feather ? 1 : b.vy < LANDING.soft ? 2 : 3, x = Math.round(b.x) + 10, y0 = Math.round(b.y) - 2;
      for (let i = 0; i < count; i++) {
        const y = y0 + i * 4;
        m.fillStyle(0x120d24, 1).fillRect(x - 1, y - 1, 7, 4);
        m.fillStyle(0xffffff, 1).fillRect(x, y, 1, 1).fillRect(x + 1, y + 1, 1, 1).fillRect(x + 2, y + 2, 1, 1).fillRect(x + 3, y + 1, 1, 1).fillRect(x + 4, y, 1, 1);
      }
      if (b.vy >= LANDING.bump && (this.still || Math.floor(t * 10) % 2 === 0)) m.fillStyle(0xffffff, 1).fillRect(x + 7, y0, 1, 7).fillRect(x + 7, y0 + 9, 1, 1);
    }
  }

  private toTitle() {
    if (this.leaving) return;
    this.leaving = true;
    this.music?.stop();
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('title'));
  }

  private clear() {
    this.backdrop?.destroy();
    this.view?.destroy();
    this.riderBubble?.destroy();
    for (const o of [...this.props, ...this.banner, ...this.flyers, ...this.riders.values()]) o.destroy();
    for (const bub of this.bubbles.values()) bub.destroy();
    this.backdrop = this.view = this.riderBubble = null;
    this.props = [];
    this.banner = [];
    this.flyers = [];
    this.riders.clear();
    this.bubbles.clear();
    this.fx?.clear();
    this.marks?.clear();
    this.strings?.clear();
  }

  /** Dev and test hooks. Dev builds expose the game as `window.__hotAirHopper`; these live on its 'game' scene. */
  readonly dev = {
    /** Runs the simulation for `secs` at 60 Hz with `input` held (the legs pressed on the first frame only). */
    step: (secs: number, input: Partial<Input> = {}) => {
      const n = Math.round(secs * 60);
      for (let i = 0; i < n; i++) this.tick(1 / 60, { ...IDLE, ...input, legs: !!input.legs && i === 0 });
      return this.balloon;
    },
    /** Puts the balloon at (x, y) in flight with these overrides. */
    place: (x: number, y: number, o: Partial<Balloon> = {}) => Object.assign(this.balloon, { x, y, vx: 0, vy: 0, landed: false, on: null, alive: true, safe: 0 }, o),
    /** A fare of `kind` on roof `pad` for roof `dest`, already waiting. */
    fare: (kind: 'tourist' | 'courier' | 'baker', pad: number, dest: number) => {
      const f = this.fares.spawn(this.balloon, kind, pad, dest);
      if (f) Object.assign(f, { state: 'wait', alpha: 1, t: 0 });
      return f?.id ?? null;
    },
    /** Clears the sky of hazards, for tests of flight alone. */
    calm: () => {
      for (const o of this.flyers) o.destroy();
      this.flyers = [];
      this.hazards = [];
      this.strings.clear();
    },
  };
}
