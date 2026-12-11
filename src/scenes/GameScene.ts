import Phaser from 'phaser';
import { ATTRACT, DEMO, DEMO_SECS, seeded } from '../attract';
import { Music } from '../audio/music';
import { Sfx } from '../audio/sfx';
import { Synth, toggleMute } from '../audio/synth';
import { Backdrop, DEPTH } from '../backdrop';
import { boxOf, hurt, knock, meet, newBalloon, stepBalloon, toggleLegs, refuel, type Balloon, type FlightEvent, type Thrust } from '../balloon';
import { BalloonView } from '../balloonView';
import { Bubble } from '../bubble';
import { BAR, BASKET_BOTTOM, CROWN, FLIGHT, HALF_WIDTH, GAS, GATE, GEESE, HEIGHT, HULL, KINDS, LANDING, LEGS_DROP, PICKUPS, RENDER_SCALE, ROCKET, RUN, SHIFT_END, TEXT, WIDTH, type FareKind } from '../config';
import { Controls, type Device } from '../controls';
import { colour, Effects } from '../effects';
import { Fares, streakMul, type Dest, type FareEvent, type Wallet } from '../fares';
import { hitBy, makeHazards, moveHazards, type Air, type Flyer, type HazardEvent } from '../hazards';
import { loadHi, saveHi } from '../hi';
import type { Palette } from '../palettes';
import { Pilot } from '../pilot';
import { blockAt, SHIFTS, solidsOf, waterAt, type Pad, type Shift, type Solid } from '../shifts';
import { label } from '../text';
import { touchControls } from '../touch';
import { fitCamera, reducedMotion } from '../view';

/** One frame's input to the simulation: the thrust, and whether the legs button went down. */
export interface Input extends Thrust {
  legs: boolean;
}

interface Pickup {
  kind: 'coin' | 'patch';
  x: number;
  y: number;
  img: Phaser.GameObjects.Image;
}

/** A menu over the game: pause, game over, or the festival's end. The HUD draws it; the scene works it. */
export interface Menu {
  title: string;
  sub: string;
  items: { text: string; act: () => void }[];
  sel: number;
}

const IDLE: Input = { up: false, down: false, left: false, right: false, legs: false };
/** The shifts a demo opens on (indexes into SHIFTS), picked by its seed: all three times of day, and the shifts the
 * pilot flies well. */
export const DEMO_SHIFTS = [0, 1, 4, 5, 8, 10];
const STEP = 1 / 60;
const four = (n: number) => String(Math.max(0, Math.floor(n))).padStart(4, '0');
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Words over the balloon rise from this far above it: clear of the passenger's bubble. */
const WORDS = 36;
const INK = 0x120d24;

/**
 * Draws a fare kind's badge with its top left at (x, y): a double chevron for a courier, a wave for a baker. White on
 * a dark plate, so it reads by shape.
 */
export function drawBadge(g: Phaser.GameObjects.Graphics, kind: FareKind, x: number, y: number) {
  const badge = KINDS[kind].badge;
  if (!badge) return;
  x = Math.round(x);
  y = Math.round(y);
  g.fillStyle(INK, 1).fillRect(x - 1, y - 1, 7, 5);
  g.fillStyle(0xffffff, 1);
  if (badge === 'fast') for (const ox of [0, 3]) g.fillRect(x + ox, y, 1, 1).fillRect(x + ox + 1, y + 1, 1, 1).fillRect(x + ox, y + 2, 1, 1);
  else g.fillRect(x, y + 1, 1, 1).fillRect(x + 1, y, 2, 1).fillRect(x + 3, y + 1, 1, 1).fillRect(x + 4, y, 1, 1);
}

/** Sheets on the washing lines: white, rose and sky blue. */
const SHEETS = [0xffffff, 0xf7d6e0, 0xcfe6ff];

/** One shift on one fixed screen: fly the balloon, pick fares up from the roofs and land them on theirs. */
export class GameScene extends Phaser.Scene {
  shiftIndex = 0;
  shift!: Shift;
  palette!: Palette;
  balloon!: Balloon;
  readonly wallet: Wallet = { coins: 0, streak: 0 };
  /** Balloons left, counting the one in the air. */
  lives = RUN.lives;
  /** The town clock: seconds into this shift. It stops once the shift is ending. */
  shiftClock = 0;
  /** Seconds into this shift for the things that move with it (the ferry, the wheel, the tide, the gusts): never stops. */
  shiftT = 0;
  /** The gust blowing now, px/s² (negative to the left), and how strongly the sheets feel it, -1 to 1. */
  wind = 0;
  windSheets = 0;
  /** The run: playing, over (no balloons left), or done (the festival is over). */
  mode: 'play' | 'over' | 'done' = 'play';
  paused = false;
  menu: Menu | null = null;
  fares!: Fares;
  hazards: Flyer[] = [];
  pickups: Pickup[] = [];
  solids: Solid[] = [];
  pads = new Map<number, Pad>();
  device: Device = touchControls.coarse ? 'touch' : 'keys';
  /** The cloud gap is open for the last fare, and how far its puffs have parted (0 to 1). */
  gateOpen = false;
  gateT = 0;
  /** Counting down to the next shift after SHIFT CLEAR, s; 0 while the shift runs. */
  endT = 0;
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
  private rig!: Phaser.GameObjects.Graphics;
  private flashRect!: Phaser.GameObjects.Rectangle;
  private props: Phaser.GameObjects.GameObject[] = [];
  /** Each hazard's sprites: one, or three for the geese. */
  private flyers: Phaser.GameObjects.Image[][] = [];
  private riders = new Map<number, Phaser.GameObjects.Image>();
  private bubbles = new Map<number, Bubble>();
  private riderBubble: Bubble | null = null;
  private banner: Phaser.GameObjects.Text[] = [];
  private bannerT = 0;
  private respawnT = 0;
  private flashT = 0;
  /** A firework's flash over the whole screen, 0 to 1. */
  private flash = 0;
  /** Through the clouds: the balloon has left the screen. */
  private through = false;
  private fanT = 0;
  private ventT = 0;
  private glugT = 0;
  private lowGasT = 0;
  private gasAcc = { gas: 0 };
  private still = false;
  private leaving = false;
  private nextExtra = RUN.extraEvery;
  /** A menu waiting to open once the game over or the festival's end has sunk in. */
  private pending: { t: number; menu: () => Menu; hi: boolean } | null = null;
  /** The solids of blocks that move. */
  private movers: Solid[] = [];
  /** The sea's solid, if the shift has one. */
  private sea: Solid | null = null;
  /** Pads the tide has covered, so their fares wade off once. */
  private flooded = new Set<number>();
  /** The gust cycle the last warning was for. */
  private gustCycle = -1;
  /** Smoke behind each stunt plane, by hazard index. */
  private smoke = new Map<number, { x: number; y: number; t: number }[]>();
  /** Fireworks over the festival's end, s left. */
  private finaleT = 0;
  private finaleNext = 0;

  /** The demo's seed, in attract mode. */
  attract: number | undefined;
  /** Demos started since the page loaded (the attract test counts them). */
  static demos = 0;
  private pilot: Pilot | null = null;
  /** The shift's randomness: seeded in a demo, so a seed repeats it. */
  private rng: () => number = Math.random;
  /** A demo's time on the wall clock, its unspent frame time (it runs in fixed steps), and the wait after its end. */
  private demoT = 0;
  private demoAcc = 0;
  private demoEnd = 0;

  constructor() {
    super('game');
  }

  init(data: { shift?: number; attract?: number }) {
    this.attract = ATTRACT ? (data.attract ?? 0) : undefined;
    this.shiftIndex = this.attract !== undefined ? DEMO_SHIFTS[this.attract % DEMO_SHIFTS.length] : (data.shift ?? 0);
  }

  create() {
    this.leaving = false;
    this.frozen = false;
    this.clock = 0;
    this.still = reducedMotion();
    this.wallet.coins = 0;
    this.wallet.streak = 0;
    this.log.length = 0;
    this.lives = RUN.lives;
    this.nextExtra = RUN.extraEvery;
    this.mode = 'play';
    this.paused = false;
    this.menu = null;
    this.pending = null;
    // A restart from the pause menu must never leave the clocks stopped.
    this.time.paused = false;
    this.tweens.resumeAll();
    fitCamera(this, RENDER_SCALE);
    this.synth = Synth.of(this);
    this.music = this.synth ? new Music(this.synth) : null;
    this.sfx = new Sfx(this.synth, this.music);
    this.controls = ATTRACT ? null : new Controls(this);
    const demo = this.attract !== undefined;
    this.rng = demo ? seeded(this.attract!) : Math.random;
    this.pilot = demo ? new Pilot(this.rng) : null;
    this.demoT = this.demoAcc = this.demoEnd = 0;
    if (demo) GameScene.demos++;
    this.fx = new Effects(this, this.still);
    this.marks = this.add.graphics().setDepth(DEPTH.sprites + 4);
    this.rig = this.add.graphics().setDepth(DEPTH.sprites - 1);
    this.flashRect = this.add.rectangle(0, 0, WIDTH, HEIGHT, 0xffe8c0, 0).setOrigin(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.light);
    this.loadShift(this.shiftIndex);
    // A demo opens mid-flight: its first seconds are flown unseen.
    if (demo) {
      for (let t = 0; t < DEMO.preroll; t += STEP) this.tick(STEP, this.pilot!.fly(this));
      this.bannerT = 0;
    }
    this.music?.start();
    this.scene.launch('hud');
    // Hiding the tab pauses the game, and so does turning a phone upright.
    const hidden = () => document.hidden && this.setPaused(true);
    const upright = window.matchMedia?.('(orientation: portrait)');
    const turned = () => upright?.matches && touchControls.coarse && this.setPaused(true);
    if (!ATTRACT) {
      document.addEventListener('visibilitychange', hidden);
      upright?.addEventListener('change', turned);
      touchControls.armed = true;
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', hidden);
      upright?.removeEventListener('change', turned);
      touchControls.armed = false;
      touchControls.show(false);
      this.clear();
      this.fx.destroy();
      this.synth?.burner(false, 0, false);
      this.music?.destroy();
      this.scene.stop('hud');
    });
    this.cameras.main.fadeIn(250);
  }

  /** Sets up shift `i` (an index into SHIFTS) with the balloon on roof 1 and a full tank. Coins and streak carry on. */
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
    this.movers = this.solids.filter((x) => x.block);
    this.sea = this.solids.find((x) => x.water) ?? null;
    this.flooded.clear();
    this.gustCycle = -1;
    this.wind = this.windSheets = 0;
    this.smoke.clear();
    this.shiftT = 0;
    this.gateOpen = false;
    this.gateT = 0;
    this.endT = 0;
    this.shiftClock = 0;
    this.through = false;
    this.flash = 0;
    const gas = this.pads.get(0)!;
    this.props.push(this.add.image(gas.x1 - 7, gas.y - 8, 'gas').setDepth(DEPTH.sprites));
    this.view = new BalloonView(this);
    this.spawnBalloon(true);
    this.fares = new Fares(this.pads, shift.kinds, shift.maxWait, undefined, this.rng, (pad) => this.tideCovers(pad, 14));
    this.hazards = makeHazards(shift.hazards, this.rng);
    const sprites = (h: Flyer) => (h.type === 'geese' ? GEESE.map(() => 'goose') : h.type === 'diver' ? ['gull'] : h.type === 'stunt' ? ['plane'] : h.type === 'sheet' || h.type === 'sails' ? [] : [h.type]);
    this.flyers = this.hazards.map((h) => sprites(h).map((key) => this.add.image(h.x, h.y, key).setDepth(DEPTH.sprites)));
    const pick = (kind: Pickup['kind'], [x, y]: [number, number]): Pickup => ({ kind, x, y, img: this.add.image(x, y, kind).setDepth(DEPTH.sprites) });
    this.pickups = [...shift.coins.map((c) => pick('coin', c)), ...shift.patches.map((c) => pick('patch', c))];
    this.riderBubble = new Bubble(this);
    this.music?.set(shift.tod, shift.music.tr, shift.music.bpm);
    this.showBanner(`SHIFT ${shift.n} · ${shift.name}`, this.palette.label, 2.4);
    this.hintT = this.attract !== undefined ? 0 : 7;
  }

  /** Big words in the sky, behind the sprites, fading after `t` s. */
  private showBanner(text: string, sub: string, t: number) {
    for (const x of this.banner) x.destroy();
    const ink = this.palette.plateInk;
    this.banner = [
      label(this, WIDTH / 2, 92, text, 22, this.palette.accent, { title: true, align: 'center', stroke: ink, strokeWidth: 3 }),
      label(this, WIDTH / 2, 112, sub, 10, TEXT.ink, { align: 'center', stroke: ink, strokeWidth: 3 }),
    ].map((x) => x.setOrigin(0.5).setDepth(DEPTH.banner));
    this.bannerT = t;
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
    if (this.attract !== undefined) return this.demoFrame(dt, delta / 1000);
    // The touch controls show only while flying, and the ROPES button shows the ropes.
    touchControls.show(!ATTRACT && this.mode === 'play' && !this.paused && !this.menu && !this.leaving);
    touchControls.legsDown = this.balloon.gear;
    const c = this.controls?.read();
    // A press that works a menu doesn't also fly: Enter on RESUME mustn't toggle the legs.
    let input: Input = IDLE;
    if (c) {
      this.device = c.device;
      if (c.mute) toggleMute(this);
      if (this.menu) this.menuInput(c);
      else if ((c.pause || c.back) && this.mode === 'play') this.setPaused(true);
      else if (this.mode === 'play') input = c;
    }
    if (!this.frozen && !this.paused) this.tick(dt, input);
    this.draw(this.paused ? 0 : dt);
  }

  /**
   * A demo's frame: the pilot flies in fixed steps (so a seed repeats), and the next demo starts after this one ends
   * or has run DEMO_SECS on the wall clock.
   */
  private demoFrame(dt: number, wall: number) {
    this.demoT += wall;
    if (this.demoEnd > 0 && (this.demoEnd -= dt) <= 0) return this.nextDemo();
    if (this.demoT > DEMO_SECS) return this.nextDemo();
    this.demoAcc = Math.min(this.demoAcc + dt, STEP * 4);
    while (this.demoAcc >= STEP && !this.leaving) {
      this.demoAcc -= STEP;
      this.tick(STEP, this.pilot!.fly(this));
    }
    this.draw(dt);
  }

  private nextDemo() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(200);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ attract: (this.attract! + 1) % 2 ** 31 }));
  }

  private menuInput(c: { nav: number; confirm: boolean; pause: boolean; back: boolean }) {
    const m = this.menu!;
    if (c.nav) {
      m.sel = (m.sel + c.nav + m.items.length) % m.items.length;
      this.sfx.step();
    }
    if (c.confirm) this.choose(m.sel);
    else if (this.paused && c.pause) this.setPaused(false);
    else if (c.back) this.leaveRun();
  }

  /** Picks menu item `i` (from the keys, a controller, or a click on the HUD). */
  choose(i: number) {
    const item = this.menu?.items[i];
    if (!item) return;
    this.menu!.sel = i;
    this.sfx.select();
    item.act();
  }

  /** The II: pauses a flight, resumes a pause. */
  togglePause() {
    this.setPaused(!this.paused);
  }

  /** Pauses or resumes. The frame clock keeps running; the scene's clocks, tweens, band and burner stop. */
  setPaused(on: boolean) {
    if (on === this.paused || (on && this.mode !== 'play') || this.leaving) return;
    this.paused = on;
    this.time.paused = on;
    if (on) this.tweens.pauseAll();
    else this.tweens.resumeAll();
    this.sfx.pause(on);
    if (on) {
      this.music?.stop();
      this.synth?.burner(false, 0, false);
      const items = [{ text: 'RESUME', act: () => this.setPaused(false) }, { text: 'TITLE', act: () => this.leaveRun() }];
      this.menu = { title: 'PAUSED', sub: `SHIFT ${this.shift.n} · ${this.shift.name}`, items, sel: 0 };
    } else {
      this.music?.start();
      this.menu = null;
    }
    this.note(on ? 'pause' : 'resume');
  }

  /** Back to the title, keeping the score if it's the best. */
  private leaveRun() {
    saveHi(this.wallet.coins);
    this.toTitle();
  }

  private restartAt(i: number) {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(200);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ shift: i }));
  }

  /** The last balloon popped. */
  private gameOver() {
    this.mode = 'over';
    this.fares.closeShift();
    this.gateOpen = false;
    // A demo has no game-over panel: the next one starts.
    if (this.attract !== undefined) return void (this.demoEnd = DEMO.end);
    const coins = this.wallet.coins, hi = saveHi(coins);
    this.note('game-over', { coins, hi });
    // The band stops for the stinger.
    this.music?.stop();
    this.synth?.burner(false, 0, false);
    this.sfx.over();
    const sub = `COINS ${four(coins)} · ${hi ? 'NEW HIGH SCORE!' : `HI ${four(loadHi())}`}`;
    this.pending = {
      t: 1.6, hi,
      menu: () => ({ title: 'GAME OVER', sub, sel: 0, items: [{ text: `RETRY SHIFT ${this.shift.n}`, act: () => this.restartAt(this.shiftIndex) }, { text: 'TITLE', act: () => this.toTitle() }] }),
    };
  }

  /** The last shift is over: the festival is done. */
  private festivalOver() {
    this.mode = 'done';
    this.fares.closeShift();
    if (this.attract !== undefined) return void (this.demoEnd = DEMO.end + 2);
    const coins = this.wallet.coins, hi = saveHi(coins);
    this.note('festival-over', { coins, hi });
    this.music?.stop();
    this.sfx.festival();
    const sub = `COINS ${four(coins)} · ${hi ? 'NEW HIGH SCORE!' : `HI ${four(loadHi())}`}`;
    this.pending = {
      t: this.finaleT > 0 ? 2.2 : 0.4, hi,
      menu: () => ({ title: 'WHAT A FESTIVAL!', sub, sel: 0, items: [{ text: 'PLAY AGAIN', act: () => this.restartAt(0) }, { text: 'TITLE', act: () => this.toTitle() }] }),
    };
  }

  /** The town clock strikes: the shift is over, and the fares go home. It costs no balloon. */
  private clockStrikes() {
    this.note('clock');
    this.showBanner('THE CLOCK STRIKES', 'the shift is over', SHIFT_END);
    this.endT = SHIFT_END;
    this.fares.closeShift();
    this.gateOpen = false;
    this.sfx.clock();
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
    this.flash = Math.max(0, this.flash - dt * 3);
    this.gateT = Math.max(0, Math.min(1, this.gateT + (this.gateOpen ? dt : -dt) * 1.4));
    if (input.legs && b.alive) {
      toggleLegs(b);
      this.sfx.legs(b.gear);
      this.note('legs', { down: b.gear });
    }
    this.shiftT += dt;
    this.moveBlocks(dt);
    this.moveTide();
    this.blowGust();
    const n = FLIGHT.substeps;
    for (let i = 0; i < n && b.alive; i++) for (const e of stepBalloon(b, input, dt / n, this.solids, this.gateOpen, this.wind)) this.onFlight(e);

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
    const air: Air = { wind: this.windSheets, target: b.alive && !this.through ? b : null };
    for (const e of moveHazards(this.hazards, dt, this.rng, air)) this.onHazard(e);
    if (b.alive && b.safe <= 0) {
      const hit = hitBy(this.hazards, b);
      if (hit) {
        const e = knock(b, hit.x, hit.y);
        if (e) this.onFlight(e);
      }
    }
    // Pickups: a lucky coin, or a sewing kit that mends a patch.
    if (b.alive) {
      for (const p of [...this.pickups]) {
        if (Math.hypot(p.x - b.x, p.y - (b.y - PICKUPS.rise)) >= PICKUPS.radius) continue;
        this.pickups.splice(this.pickups.indexOf(p), 1);
        p.img.destroy();
        if (p.kind === 'coin') {
          this.wallet.coins += PICKUPS.coin;
          this.fx.float(p.x, p.y - 8, `+${PICKUPS.coin}`, P.accent);
          this.sfx.coin();
        } else {
          b.patches = Math.min(HULL.patches, b.patches + 1);
          this.fx.float(p.x, p.y - 8, 'PATCHED', P.ink);
          this.sfx.mend();
        }
        this.fx.burst(p.x, p.y, 10, [0xffffff, colour(P.glow)], 35, 0.5);
        this.note(`pickup-${p.kind}`);
      }
    }
    if (!b.alive && !this.through && this.mode === 'play' && (this.respawnT -= dt) <= 0) {
      this.spawnBalloon(false);
      this.note('respawn');
      this.sfx.respawn();
      this.fx.ring(this.balloon.x, this.balloon.y, 16, [0xffffff, colour(P.glow)], 22, 0.45);
    }
    if (b.alive && !b.landed && b.gas < GAS.low && (this.lowGasT -= dt) <= 0) {
      this.lowGasT = 1.6;
      this.sfx.lowGas();
    }
    // Each new 500 coins in the purse is another balloon.
    while (this.mode === 'play' && this.wallet.coins >= this.nextExtra) {
      this.nextExtra += RUN.extraEvery;
      this.lives++;
      this.fx.float(b.x, b.y - WORDS - 18, 'EXTRA BALLOON', P.ink);
      this.sfx.extra();
      this.note('extra', { lives: this.lives });
    }
    if (this.mode === 'play' && this.endT <= 0 && !this.through) {
      this.shiftClock += dt;
      if (this.shiftClock >= RUN.day) this.clockStrikes();
    }
    if (this.pending && (this.pending.t -= dt) <= 0) {
      this.menu = this.pending.menu();
      if (this.pending.hi) this.sfx.hi();
      this.pending = null;
    }
    if (this.mode === 'play' && this.endT > 0 && (this.endT -= dt) <= 0) {
      this.endT = 0;
      if (this.shiftIndex === SHIFTS.length - 1) this.festivalOver();
      else {
        this.loadShift(this.shiftIndex + 1);
        this.note('next-shift', { shift: this.shift.n });
        return;
      }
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
        if (Math.random() < 0.3) this.fx.part(b.x + rand(-2, 2), b.y - 14, rand(-6, 6), rand(-20, -10), 0.4, 0xffffff);
        if ((this.ventT -= dt) <= 0) {
          this.ventT = 0.14;
          this.sfx.vent();
        }
      }
    }
    // Hazards' own trails: a biplane's exhaust, a stunt plane's smoke, a firework's sparks.
    this.hazards.forEach((h, i) => {
      if (h.type !== 'stunt') return;
      const trail = this.smoke.get(i) ?? [];
      for (const p of trail) p.t += dt;
      trail.push({ x: h.x, y: h.y, t: 0 });
      this.smoke.set(i, trail.filter((p) => p.t < 1.6));
    });
    if (this.finaleT > 0) {
      this.finaleT -= dt;
      if ((this.finaleNext -= dt) <= 0) {
        this.finaleNext = rand(0.18, 0.4);
        const x = rand(40, WIDTH - 40), y = rand(BAR + 20, 110), sparks = [0xffffff, 0xffd27a, 0xe2574a, 0x9fc3ff, 0xb9ffb0, colour(P.accent)];
        this.fx.burst(x, y, 24, sparks, rand(30, 50), 1, true);
        this.fx.burst(x, y, 12, sparks, 40, 0.8);
        this.sfx.burst();
        if (!this.still) this.flash = Math.max(this.flash, 0.5);
      }
    }
    for (const h of this.hazards) {
      if (h.type === 'plane' && h.state === 'fly' && Math.random() < 0.5) this.fx.part(h.x - h.dir * 9, h.y + rand(-1, 1), -h.dir * 10, rand(-3, 3), 0.6, 0xffffff);
      if (h.type === 'rocket') {
        if (h.state === 'warn' && Math.random() < 0.6) this.fx.part(h.x + rand(-2, 2), h.def.base - 4, rand(-20, 20), rand(-30, -5), 0.3, Math.random() < 0.5 ? 0xffffff : 0xffd27a, 1, 40);
        if (h.state === 'fly') this.fx.part(h.x, h.y + 7, rand(-5, 5), rand(10, 30), 0.4, Math.random() < 0.5 ? 0xffd27a : 0xff7a3d);
      }
    }
    this.fx.update(dt);
    this.music?.follow({ approach: this.approaching(), lowTip: this.lowTip(), streak: streakMul(this.wallet.streak) > 1 });
    this.synth?.burner(b.alive && b.burning, b.heat, b.gas <= 0);
  }

  /** Moves the blocks that move, carrying a balloon parked on one and the fares standing on it. */
  private moveBlocks(dt: number) {
    const b = this.balloon;
    for (const s of this.movers) {
      const at = blockAt(s.block!, this.shiftT), dx = at.x - s.x, dy = at.y - s.y;
      s.x = at.x;
      s.y = at.y;
      const pad = s.pad !== undefined ? this.pads.get(s.pad) : undefined;
      if (pad) Object.assign(pad, { x0: s.x, x1: s.x + s.w, y: s.y, cx: s.x + s.w / 2 });
      if (pad) for (const f of this.fares.list) if (f.pad === pad.id) {
        f.x += dx;
        f.y += dy;
      }
      if (!b.alive) continue;
      if (b.landed && b.on === s) {
        b.x += dx;
        b.y += dy;
        continue;
      }
      // It moved into the balloon: push the balloon out the shortest way, moving with the block.
      const box = boxOf(b);
      if (!(box.l < s.x + s.w && box.r > s.x && box.t < s.y + s.h && box.b > s.y)) continue;
      const v = (d: number) => d / Math.max(dt, 1e-3);
      const out = [box.b - s.y, s.y + s.h - box.t, box.r - s.x, s.x + s.w - box.l], least = Math.min(...out);
      if (least === out[0]) {
        // Rising under the balloon: it lands, graded on how fast they met. A balloon climbing away is only lifted.
        if (b.vy >= v(dy)) for (const e of meet(b, s, b.vy - v(dy), Math.abs(b.vx - v(dx)))) this.onFlight(e);
        else b.y = s.y - BASKET_BOTTOM - (b.gear ? LEGS_DROP : 0) - 0.01;
      } else if (least === out[1]) [b.y, b.vy] = [s.y + s.h + CROWN + 0.01, Math.max(b.vy, v(dy))];
      else if (least === out[2]) [b.x, b.vx] = [s.x - HALF_WIDTH - 0.01, Math.min(b.vx, v(dx))];
      else [b.x, b.vx] = [s.x + s.w + HALF_WIDTH + 0.01, Math.max(b.vx, v(dx))];
    }
  }

  /** Whether the tide covers roof `pad` now, or will within `ahead` s. */
  tideCovers(pad: number, ahead: number) {
    const w = this.shift?.water, p = this.pads.get(pad);
    if (!w?.tide || !p) return false;
    for (let k = 0; k <= ahead; k += 2) if (waterAt(w, this.shiftT + k) < p.y + 2) return true;
    return false;
  }

  /** The tide rises and falls. Rising onto the balloon splashes it; covering a roof sends its fares wading off. */
  private moveTide() {
    const w = this.shift.water, sea = this.sea, b = this.balloon;
    if (!w?.tide || !sea) return;
    sea.y = waterAt(w, this.shiftT);
    if (b.alive && boxOf(b).b > sea.y) {
      b.landed = false;
      b.on = null;
      b.y = sea.y - BASKET_BOTTOM - (b.gear ? LEGS_DROP : 0) - 0.01;
      b.vy = -40;
      const e = hurt(b, 'SPLASH!');
      if (e) this.onFlight(e);
    }
    for (const pad of this.pads.values()) {
      const covered = this.tideCovers(pad.id, 0);
      if (covered && !this.flooded.has(pad.id)) {
        this.flooded.add(pad.id);
        this.note('flood', { pad: pad.id });
        this.fx.float(pad.cx, pad.y - 20, 'HIGH TIDE', this.palette.ink);
        this.sfx.wash();
      } else if (!covered && this.flooded.delete(pad.id)) this.note('ebb', { pad: pad.id });
      if (covered) for (const e of this.fares.flooded(pad.id)) this.onFare(e);
    }
  }

  /**
   * A gust: for `warn` s the sheets start to flutter, streaks show which way it will blow and a whoosh rises; then it
   * pushes the balloon sideways, swelling and dying away. Gusts take turns blowing right and left.
   */
  private blowGust() {
    const g = this.shift.gust;
    this.wind = this.windSheets = 0;
    if (!g) return;
    const t = this.shiftT + g.off, cycle = Math.floor(t / g.period), u = t - cycle * g.period;
    const dirOf = (c: number) => (c % 2 ? -1 : 1);
    if (u > g.period - g.warn) {
      const dir = dirOf(cycle + 1);
      if (this.gustCycle !== cycle) {
        this.gustCycle = cycle;
        this.note('gust-warn', { dir });
        this.sfx.whoosh();
        this.fx.float(dir > 0 ? 40 : WIDTH - 40, 56, 'GUST!', this.palette.ink);
      }
      this.windSheets = dir * Math.max(0.15, 0.3 * (u - (g.period - g.warn)) / g.warn);
    } else if (u < g.dur && this.gustCycle === cycle - 1) {
      const env = Math.sin((Math.PI * u) / g.dur), dir = dirOf(cycle);
      this.wind = g.force * dir * env;
      this.windSheets = dir * Math.max(0.3, env);
    }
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
      if (e.reason === 'BASKET BUMP') this.sfx.bump();
      else if (e.reason === 'OUCH!') this.sfx.knock();
      else if (e.reason === 'SPLASH!') {
        this.sfx.splash();
        fx.burst(b.x, b.y + 10, 14, [0xffffff, colour(P.seaHi)], 40, 0.6);
      } else this.sfx.scrape();
      fx.burst(e.x, e.y, 5, [0xffffff, 0xffd27a], 40, 0.3);
      fx.float(b.x, b.y - WORDS, e.reason, P.ink);
      fx.kick(2);
      if (!this.still) this.flashT = 0.2;
      this.wallet.streak = 0;
      for (const f of this.fares.shaken()) this.onFare(f);
    } else if (e.type === 'pop') {
      this.note('pop');
      this.sfx.pop();
      fx.burst(e.x, e.y - 2, 34, [colour(P.awA), 0xe2574a, colour(P.glow), 0xffffff], 70, 1.1);
      fx.burst(e.x, e.y - 2, 18, [0xffffff], 50, 0.5, true);
      fx.kick(5);
      fx.rollBy(0.035);
      if (!this.still) this.flash = Math.max(this.flash, 0.8);
      this.respawnT = HULL.respawn;
      this.wallet.streak = 0;
      this.lives--;
      const up = this.fares.carry?.dest === 'UP';
      for (const f of this.fares.popped()) this.onFare(f);
      // The last fare is back on their roof, so the clouds close until they're aboard again.
      if (up) this.gateOpen = false;
      if (this.lives <= 0) this.gameOver();
    } else if (e.type === 'gate') this.shiftClear();
    else if (e.type === 'liftoff') this.note('liftoff');
  }

  /** Up through the gap: the shift is done. The last fare pays, and the gas and the time left are a bonus. */
  private shiftClear() {
    const b = this.balloon, P = this.palette;
    b.alive = false;
    this.through = true;
    const pay = this.fares.wentUp(this.wallet) + Math.round(b.gas / 2 + Math.max(0, RUN.day - this.shiftClock) * RUN.timeBonus);
    this.wallet.coins += pay;
    this.note('shift-clear', { pay });
    this.showBanner('SHIFT CLEAR', `+${pay}`, SHIFT_END);
    this.endT = SHIFT_END;
    this.sfx.clear();
    // The last gap opens into the fireworks.
    if (this.shift.finale) {
      this.finaleT = SHIFT_END + 2.6;
      this.finaleNext = 0.3;
    }
    this.fx.burst(b.x, 16, 26, [0xffffff, colour(P.glow), colour(P.clock)], 60, 1);
  }

  private onFare(e: FareEvent) {
    const f = e.fare, P = this.palette;
    this.note(`fare-${e.type}`, { id: f.id, kind: f.kind, pad: f.pad, dest: f.dest });
    if (e.type === 'appear') this.fx.burst(f.x, f.y, 10, [0xffffff, colour(P.glow)], 30, 0.5, true);
    else if (e.type === 'hail') this.sfx.babble(f.kind, 2, f.dest === 'UP', e.again ? 0.5 : 1);
    else if (e.type === 'fine') {
      this.sfx.babble(f.kind, 1, true);
      this.fx.float(f.x, f.y - 12, `-2`, P.dim);
    } else if (e.type === 'board') {
      this.sfx.babble(f.kind, 3, f.dest === 'UP');
      if (f.dest === 'UP') {
        this.gateOpen = true;
        // Not a banner: their own bubble says it, and this points at the gap.
        this.fx.float((GATE.x0 + GATE.x1) / 2, BAR + 26, 'THE CLOUDS PART', P.accent);
        this.sfx.gate();
      }
    } else if (e.type === 'paid') {
      this.note('paid', { pay: e.pay, grade: e.grade, streak: e.streak, kind: f.kind });
      this.fx.float(e.x, e.y - WORDS - 9, `+${e.pay}${e.streak > 1 ? `  ×${e.streak}` : ''}`, P.accent);
      this.sfx.babble(f.kind, 2, false);
      this.sfx.paid();
    } else if (e.type === 'squash') {
      this.fx.float(this.balloon.x, this.balloon.y - WORDS - 9, 'SQUASHED!', P.ink);
      this.sfx.squash();
    } else if (e.type === 'parachute') {
      const home = this.pads.get(f.pad)!;
      this.fx.float(home.cx, home.y - 24, 'parachuted home', P.ink);
      this.sfx.parachute();
    } else if (e.type === 'giveup') this.sfx.giveup(f.kind);
  }

  private onHazard(e: HazardEvent) {
    const h = e.h;
    this.note(`hazard-${e.type}`, { kind: h.type });
    if (e.type === 'warn') {
      if (h.type === 'plane') this.sfx.drone();
      else if (h.type === 'geese') this.sfx.honk();
      else if (h.type === 'diver') this.sfx.squawk();
      else this.sfx.fizz();
    } else if (e.type === 'honk') this.sfx.honk(true);
    else if (e.type === 'creak') this.sfx.creak();
    else if (e.type === 'loop') this.sfx.zoom();
    else if (e.type === 'launch') this.sfx.launch();
    else if (e.type === 'burst') {
      this.sfx.burst();
      if (!this.still) this.flash = 1;
      const sparks = [0xffffff, 0xffd27a, 0xe2574a, 0x9fc3ff, 0xb9ffb0];
      this.fx.burst(h.x, h.y, 22, sparks, ROCKET.ring, 0.9, true);
      this.fx.burst(h.x, h.y, 16, sparks, ROCKET.ring * 1.2, 0.7);
    }
  }

  private draw(dt: number) {
    const b = this.balloon, t = this.clock, P = this.palette;
    const cam = this.cameras.main, s = this.fx.shake;
    cam.centerOn(WIDTH / 2 + s.x, HEIGHT / 2 + s.y).setRotation(this.fx.roll);
    this.backdrop?.layout(this.shiftT);
    this.backdrop?.update(this.still || this.frozen ? 0 : dt, this.still ? 0 : t, this.gateT);
    const blink = b.safe > 0 && Math.floor(t * 14) % 2 === 0;
    // The top of whatever is under the basket, for the ropes to lie on.
    let ground = Infinity;
    for (const s of this.solids) if (s.x < b.x + 4 && s.x + s.w > b.x - 4 && s.y >= b.y + BASKET_BOTTOM - 1) ground = Math.min(ground, Math.round(s.y));
    this.view?.draw(b.x, b.y, b.gear, b.alive ? b.heat : 0, { hidden: !b.alive || blink, white: this.flashT > 0, empty: b.gas <= 0, ground });
    this.bannerT = Math.max(0, this.bannerT - dt);
    for (const x of this.banner) x.setAlpha(this.menu ? 0 : Math.min(0.95, this.bannerT * 2));
    this.flashRect.setAlpha(0.12 * this.flash);
    const flicker = (hz: number) => this.still || Math.floor(t * hz) % 2 === 0;

    // Pickups bob; hazards fly, with their strings, launchers and warnings.
    for (const p of this.pickups) p.img.setPosition(Math.round(p.x), Math.round(p.y + Math.sin(t * (p.kind === 'coin' ? 3 : 2.4) + p.x) * 1.5));
    const g = this.rig.clear();
    this.hazards.forEach((h, i) => {
      const imgs = this.flyers[i];
      if (h.type === 'kite') {
        imgs[0].setPosition(Math.round(h.x), Math.round(h.y));
        // The string sags from its anchor to the kite's tail, drawn a pixel at a time like the sprites.
        g.fillStyle(colour(P.string), 1);
        const { ax, ay } = h.def, cx = (ax + h.x) / 2, cy = Math.max(ay, h.y) + 6, ex = h.x, ey = h.y + 6;
        const steps = Math.ceil(Math.hypot(ex - ax, ey - ay) * 1.2);
        for (let k = 0; k <= steps; k++) {
          const u = k / steps, v = 1 - u;
          g.fillRect(Math.round(v * v * ax + 2 * v * u * cx + u * u * ex), Math.round(v * v * ay + 2 * v * u * cy + u * u * ey), 1, 1);
        }
      } else if (h.type === 'gull') {
        imgs[0].setPosition(Math.round(h.x), Math.round(h.y)).setFlipX(h.dir > 0).setScale(1, 0.85 + 0.15 * Math.abs(Math.sin(h.ph * 7)));
      } else if (h.type === 'plane' || h.type === 'geese') {
        if (h.state === 'warn' && flicker(8)) this.edgeArrow(g, h.dir > 0, h.def.y);
        imgs.forEach((img, k) => {
          const [ox, oy] = h.type === 'geese' ? GEESE[k] : [0, 0];
          img.setVisible(h.state === 'fly').setPosition(Math.round(h.x - h.dir * ox), Math.round(h.y + oy)).setFlipX(h.dir > 0);
          if (h.type === 'geese') img.setScale(1, 0.85 + 0.15 * Math.abs(Math.sin(h.ph * 6 + ox)));
        });
      } else if (h.type === 'rocket') {
        const d = h.def;
        // The launcher, and while it fizzes a dotted column up its path and a ! sign.
        g.fillStyle(colour(P.woodDk), 1).fillRect(d.x - 3, d.base - 5, 6, 5);
        g.fillStyle(colour(P.plank), 1).fillRect(d.x - 3, d.base - 5, 6, 1);
        if (h.state === 'warn') {
          if (flicker(10)) {
            g.fillStyle(0xffffff, 1);
            for (let y = d.base - 16; y > d.top; y -= 6) g.fillRect(d.x, y, 1, 2);
          }
          g.fillStyle(colour(P.plateInk), 1).fillRect(d.x - 3, d.base - 31, 7, 9);
          g.fillStyle(0xffffff, 1).fillRect(d.x - 2, d.base - 30, 5, 7);
          g.fillStyle(colour(P.plateInk), 1).fillRect(d.x, d.base - 29, 1, 3).fillRect(d.x, d.base - 25, 1, 1);
        }
        const img = imgs[0].setVisible(h.state !== 'burst').setPosition(Math.round(h.x), Math.round(h.y));
        if (h.state === 'warn' && !this.still && Math.floor(t * 12) % 2 === 0) img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      } else if (h.type === 'diver') {
        // Eyeing the balloon, it flashes under a ! sign; diving, it folds its wings.
        const img = imgs[0].setPosition(Math.round(h.x), Math.round(h.y)).setFlipX(h.dir > 0).setScale(1, h.state === 'dive' ? 0.7 : 0.85 + 0.15 * Math.abs(Math.sin(h.ph * 7)));
        if (h.state === 'warn') {
          const x = Math.round(h.x), y = Math.round(h.y) - 19;
          g.fillStyle(colour(P.plateInk), 1).fillRect(x - 3, y, 7, 9);
          g.fillStyle(0xffffff, 1).fillRect(x - 2, y + 1, 5, 7);
          g.fillStyle(colour(P.plateInk), 1).fillRect(x, y + 2, 1, 3).fillRect(x, y + 6, 1, 1);
        }
        if (h.state === 'warn' && !this.still && Math.floor(t * 12) % 2 === 0) img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        else img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      } else if (h.type === 'stunt') {
        // Smoke you can see through, then the plane, nose along its loop.
        for (const p of this.smoke.get(i) ?? []) g.fillStyle(0xffffff, 0.2 * (1 - p.t / 1.6)).fillCircle(p.x, p.y, 1.2 + p.t * 2.2);
        imgs[0].setPosition(Math.round(h.x), Math.round(h.y)).setRotation(h.heading - Math.PI);
      } else if (h.type === 'sheet') {
        const { w, h: ht } = h.def, lean = h.sw * ht * 0.8, flap = this.still ? 0 : Math.sin(h.ph * 9) * Math.abs(h.sw) * 1.5;
        const x = h.x, y = h.y;
        g.fillStyle(SHEETS[i % SHEETS.length], 1).beginPath().moveTo(x, y).lineTo(x + w, y).lineTo(x + w + lean, y + ht + flap).lineTo(x + lean, y + ht - flap).closePath().fillPath();
        g.fillStyle(colour(P.shade), 0.25).beginPath().moveTo(x + w * 0.55, y).lineTo(x + w, y).lineTo(x + w + lean, y + ht + flap).lineTo(x + w * 0.55 + lean, y + ht).closePath().fillPath();
        g.fillStyle(colour(P.woodDk), 1).fillRect(x + 1, y - 1, 1, 2.5).fillRect(x + w - 2, y - 1, 1, 2.5);
      } else if (h.type === 'sails') {
        const cloth = 0xfbf6ee, wood = colour(P.woodDk), len = h.def.len;
        for (let k = 0; k < 4; k++) {
          const th = h.a + (k * Math.PI) / 2, c = Math.cos(th), sn = Math.sin(th);
          const pt = (r: number, o: number) => [h.x + r * c - o * sn, h.y + r * sn + o * c] as const;
          const [ax, ay] = pt(len, 0);
          g.lineStyle(1.3, wood, 1).lineBetween(h.x, h.y, ax, ay);
          const corners = [pt(8, 0.6), pt(len, 0.6), pt(len, 5.5), pt(8, 5.5)];
          g.fillStyle(cloth, 0.92).beginPath().moveTo(...corners[0]);
          for (const q of corners.slice(1)) g.lineTo(...q);
          g.closePath().fillPath();
          g.lineStyle(0.5, wood, 0.9);
          for (let r = 8; r <= len; r += 6) g.lineBetween(...pt(r, 0), ...pt(r, 5.5));
          g.lineBetween(...pt(8, 5.5), ...pt(len, 5.5));
        }
        g.fillStyle(wood, 1).fillCircle(h.x, h.y, 2.6);
        g.fillStyle(colour(P.accent), 1).fillCircle(h.x, h.y, 1);
      }
    });

    // A gust: streaks across the sky the way it blows (faint while it warns).
    if (this.windSheets && !this.still) {
      const dir = Math.sign(this.windSheets), a = 0.15 + 0.3 * Math.abs(this.windSheets);
      for (let k = 0; k < 12; k++) {
        const x = ((((t * 170 * dir + k * 61) % (WIDTH + 60)) + WIDTH + 60) % (WIDTH + 60)) - 30, y = 30 + ((k * 37) % 160);
        g.fillStyle(0xffffff, a).fillRect(Math.round(x), y, 12, 0.6);
      }
    }

    // Passengers on the roofs, with their kind's badge and, for the last fare, an arrow pointing up.
    const m = this.marks.clear();
    const seen = new Set<number>();
    for (const f of this.fares.list) {
      seen.add(f.id);
      let img = this.riders.get(f.id);
      if (!img) this.riders.set(f.id, (img = this.add.image(0, 0, f.kind).setDepth(DEPTH.sprites)));
      const bob = f.state === 'walk' ? -Math.abs(Math.sin(f.t * 12)) * 1.5 : Math.sin(f.t * 3) * 0.7;
      img.setPosition(Math.round(f.x), Math.round(f.y + bob + (f.duck > 0 ? 3 : 0))).setAlpha(Math.max(0, f.alpha)).setScale(1, f.duck > 0 ? 0.6 : 1);
      if (f.alpha > 0.5) {
        drawBadge(m, f.kind, f.x + 7, f.y - 9);
        if (f.dest === 'UP' && f.state !== 'leave') m.fillStyle(0xffffff, 1).fillRect(Math.round(f.x) - 1, Math.round(f.y) - 20, 2, 5).fillRect(Math.round(f.x) - 2, Math.round(f.y) - 19, 4, 1);
      }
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
    if (r && b.alive) this.riderBubble?.show(b.x, b.y - 20, r.text, r.roof);
    else this.riderBubble?.hide();
    if (b.alive && this.fares.carry && !blink) drawBadge(m, this.fares.carry.kind, b.x + 8, b.y - 15);

    // Descent chevrons beside a falling balloon with its legs down: one, two or three by speed, and a ! when it's hard.
    if (b.alive && b.gear && !b.landed && b.vy > 0) {
      const count = b.vy < LANDING.feather ? 1 : b.vy < LANDING.soft ? 2 : 3, x = Math.round(b.x) + 10, y0 = Math.round(b.y) - 2;
      for (let i = 0; i < count; i++) {
        const y = y0 + i * 4;
        m.fillStyle(INK, 1).fillRect(x - 1, y - 1, 7, 4);
        m.fillStyle(0xffffff, 1).fillRect(x, y, 1, 1).fillRect(x + 1, y + 1, 1, 1).fillRect(x + 2, y + 2, 1, 1).fillRect(x + 3, y + 1, 1, 1).fillRect(x + 4, y, 1, 1);
      }
      if (b.vy >= LANDING.bump && flicker(10)) m.fillStyle(0xffffff, 1).fillRect(x + 7, y0, 1, 7).fillRect(x + 7, y0 + 9, 1, 1);
    }
  }

  /** A blinking arrow at the screen's edge, on the lane something is about to cross: from the left if `fromLeft`. */
  private edgeArrow(g: Phaser.GameObjects.Graphics, fromLeft: boolean, lane: number) {
    const x = fromLeft ? 3 : WIDTH - 4, y = Math.round(lane);
    g.fillStyle(INK, 1).fillRect(fromLeft ? x - 1 : x - 7, y - 5, 9, 11);
    g.fillStyle(0xffffff, 1);
    for (let i = 0; i < 4; i++) g.fillRect(fromLeft ? x + i : x - i, y - 3 + i, 1, 7 - i * 2);
    g.fillRect(fromLeft ? x + 5 : x - 6, y - 3, 1, 4).fillRect(fromLeft ? x + 5 : x - 6, y + 2, 1, 1);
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
    for (const o of [...this.props, ...this.banner, ...this.flyers.flat(), ...this.pickups.map((p) => p.img), ...this.riders.values()]) o.destroy();
    for (const bub of this.bubbles.values()) bub.destroy();
    this.backdrop = this.view = this.riderBubble = null;
    this.props = [];
    this.banner = [];
    this.flyers = [];
    this.pickups = [];
    this.riders.clear();
    this.bubbles.clear();
    this.fx?.clear();
    this.marks?.clear();
    this.rig?.clear();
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
    /** A fare of `kind` on roof `pad` for `dest` (a roof, or 'UP'), already waiting. Returns its id. */
    fare: (kind: FareKind, pad: number, dest: Dest) => {
      const f = this.fares.spawn(this.balloon, kind, pad, dest);
      if (f) Object.assign(f, { state: 'wait', alpha: 1, t: 0 });
      return f?.id ?? null;
    },
    /** Puts a fare straight into the basket. */
    carry: (kind: FareKind, pad: number, dest: Dest) => {
      const f = this.fares.spawn(this.balloon, kind, pad, dest)!;
      this.fares.list = this.fares.list.filter((x) => x !== f);
      this.fares.carry = Object.assign(f, { alpha: 1 });
      if (dest === 'UP') this.gateOpen = true;
      return f.id;
    },
    /** Clears the sky of hazards and pickups, for tests of flight alone. */
    calm: () => {
      for (const o of [...this.flyers.flat(), ...this.pickups.map((p) => p.img)]) o.destroy();
      this.flyers = [];
      this.hazards = [];
      this.pickups = [];
      this.rig.clear();
    },
    /** Sets the town clock to `secs` into the shift. */
    clockTo: (secs: number) => (this.shiftClock = secs),
    /** Moves what moves with the shift (blocks, tide, gusts) to `secs` into it. */
    shiftAt: (secs: number) => {
      this.shiftT = secs;
      this.moveBlocks(1 / 60);
      this.moveTide();
      this.blowGust();
    },
    /** Sets the purse, or the balloons left. */
    coins: (n: number) => (this.wallet.coins = n),
    lives: (n: number) => (this.lives = n),
    /** The middle of the cloud gap, for flying through it. */
    gate: () => ({ x: (GATE.x0 + GATE.x1) / 2, y: BAR + 2 }),
  };
}
