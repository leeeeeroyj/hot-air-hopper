import Phaser from 'phaser';
import { ATTRACT } from '../attract';
import { Music } from '../audio/music';
import { Sfx } from '../audio/sfx';
import { Synth, toggleMute } from '../audio/synth';
import { Backdrop, DEPTH } from '../backdrop';
import { knock, newBalloon, stepBalloon, toggleLegs, refuel, type Balloon, type FlightEvent, type Thrust } from '../balloon';
import { BalloonView } from '../balloonView';
import { Bubble } from '../bubble';
import { BAR, FLIGHT, GAS, GATE, GEESE, HEIGHT, HULL, KINDS, LANDING, PICKUPS, RENDER_SCALE, ROCKET, RUN, SHIFT_END, TEXT, WIDTH, type FareKind } from '../config';
import { Controls, type Device } from '../controls';
import { colour, Effects } from '../effects';
import { Fares, streakMul, type Dest, type FareEvent, type Wallet } from '../fares';
import { hitBy, makeHazards, moveHazards, type Flyer, type HazardEvent } from '../hazards';
import { loadHi, saveHi } from '../hi';
import type { Palette } from '../palettes';
import { SHIFTS, solidsOf, type Pad, type Shift, type Solid } from '../shifts';
import { label } from '../text';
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
const four = (n: number) => String(Math.max(0, Math.floor(n))).padStart(4, '0');
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Words over the balloon rise from this far above it: clear of the passenger's bubble. */
const WORDS = 30;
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

/** One shift on one fixed screen: fly the balloon, pick fares up from the roofs and land them on theirs. */
export class GameScene extends Phaser.Scene {
  shiftIndex = 0;
  shift!: Shift;
  palette!: Palette;
  balloon!: Balloon;
  readonly wallet: Wallet = { coins: 0, streak: 0 };
  /** Balloons left, counting the one in the air. */
  lives = RUN.lives;
  /** The town clock: seconds into this shift. */
  shiftClock = 0;
  /** The run: playing, over (no balloons left), or done (the festival is over). */
  mode: 'play' | 'over' | 'done' = 'play';
  paused = false;
  menu: Menu | null = null;
  fares!: Fares;
  hazards: Flyer[] = [];
  pickups: Pickup[] = [];
  solids: Solid[] = [];
  pads = new Map<number, Pad>();
  device: Device = 'keys';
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
    this.fx = new Effects(this, this.still);
    this.marks = this.add.graphics().setDepth(DEPTH.sprites + 4);
    this.rig = this.add.graphics().setDepth(DEPTH.sprites - 1);
    this.flashRect = this.add.rectangle(0, 0, WIDTH, HEIGHT, 0xffe8c0, 0).setOrigin(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.light);
    this.loadShift(this.shiftIndex);
    this.music?.start();
    this.scene.launch('hud');
    // Hiding the tab pauses the game.
    const hidden = () => document.hidden && this.setPaused(true);
    if (!ATTRACT) document.addEventListener('visibilitychange', hidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', hidden);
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
    this.fares = new Fares(this.pads, shift.kinds, shift.maxWait);
    this.hazards = makeHazards(shift.hazards);
    this.flyers = this.hazards.map((h) => (h.type === 'geese' ? GEESE : [[0, 0]]).map(() => this.add.image(h.x, h.y, h.type === 'geese' ? 'goose' : h.type).setDepth(DEPTH.sprites)));
    const pick = (kind: Pickup['kind'], [x, y]: [number, number]): Pickup => ({ kind, x, y, img: this.add.image(x, y, kind).setDepth(DEPTH.sprites) });
    this.pickups = [...shift.coins.map((c) => pick('coin', c)), ...shift.patches.map((c) => pick('patch', c))];
    this.riderBubble = new Bubble(this);
    if (this.music) {
      this.music.tr = shift.music.tr;
      this.music.bpm = shift.music.bpm;
    }
    this.showBanner(`SHIFT ${shift.n} · ${shift.name}`, this.palette.label, 2.4);
    this.hintT = 7;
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
    const coins = this.wallet.coins, hi = saveHi(coins);
    this.note('game-over', { coins, hi });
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
    const coins = this.wallet.coins, hi = saveHi(coins);
    this.note('festival-over', { coins, hi });
    const sub = `COINS ${four(coins)} · ${hi ? 'NEW HIGH SCORE!' : `HI ${four(loadHi())}`}`;
    this.pending = {
      t: 0.4, hi,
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
    const n = FLIGHT.substeps;
    for (let i = 0; i < n && b.alive; i++) for (const e of stepBalloon(b, input, dt / n, this.solids, this.gateOpen)) this.onFlight(e);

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
    for (const e of moveHazards(this.hazards, dt)) this.onHazard(e);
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
        if (Math.hypot(p.x - b.x, p.y - b.y) >= PICKUPS.radius) continue;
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
        if (Math.random() < 0.3) this.fx.part(b.x + rand(-2, 2), b.y - 8, rand(-6, 6), rand(-20, -10), 0.4, 0xffffff);
        if ((this.ventT -= dt) <= 0) {
          this.ventT = 0.14;
          this.sfx.vent();
        }
      }
    }
    // Hazards' own trails: a biplane's exhaust, a firework's sparks.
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
      this.wallet.streak = 0;
      for (const f of this.fares.shaken()) this.onFare(f);
    } else if (e.type === 'pop') {
      this.note('pop');
      this.sfx.pop();
      fx.burst(e.x, e.y - 2, 34, [colour(P.awA), 0xe2574a, colour(P.glow), 0xffffff], 70, 1.1);
      fx.kick(5);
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
    } else if (e.type === 'squash') this.fx.float(this.balloon.x, this.balloon.y - WORDS - 9, 'SQUASHED!', P.ink);
    else if (e.type === 'parachute') {
      const home = this.pads.get(f.pad)!;
      this.fx.float(home.cx, home.y - 24, 'parachuted home', P.ink);
    }
  }

  private onHazard(e: HazardEvent) {
    const h = e.h;
    this.note(`hazard-${e.type}`, { kind: h.type });
    if (e.type === 'warn') {
      if (h.type === 'plane') this.sfx.drone();
      else if (h.type === 'geese') this.sfx.honk();
      else this.sfx.fizz();
    } else if (e.type === 'honk') this.sfx.honk(true);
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
    cam.centerOn(WIDTH / 2 + s.x, HEIGHT / 2 + s.y);
    this.backdrop?.update(this.still || this.frozen ? 0 : dt, this.still ? 0 : t, this.gateT);
    const blink = b.safe > 0 && Math.floor(t * 14) % 2 === 0;
    this.view?.draw(b.x, b.y, b.gear, b.alive ? b.heat : 0, { hidden: !b.alive || blink, white: this.flashT > 0, empty: b.gas <= 0 });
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
      }
    });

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
    if (r && b.alive) this.riderBubble?.show(b.x, b.y - 14, r.text, r.roof);
    else this.riderBubble?.hide();
    if (b.alive && this.fares.carry && !blink) drawBadge(m, this.fares.carry.kind, b.x + 8, b.y - 8);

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
    /** Sets the purse, or the balloons left. */
    coins: (n: number) => (this.wallet.coins = n),
    lives: (n: number) => (this.lives = n),
    /** The middle of the cloud gap, for flying through it. */
    gate: () => ({ x: (GATE.x0 + GATE.x1) / 2, y: BAR + 2 }),
  };
}
