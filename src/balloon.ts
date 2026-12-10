// The balloon's flight, as pure functions of its state: the burner's heat lag, the fans and vent, the legs, collisions
// against the shift's boxes (x then y), graded landings, scrapes and pops. No Phaser here, so tests import it directly.
import { BAR, BASKET_BOTTOM, CROWN, FLIGHT, GAS, GATE, HALF_WIDTH, HULL, LANDING, LEGS_DROP } from './config';
import type { Solid } from './shifts';

export type Grade = 'FEATHER' | 'SOFT' | 'BUMP';

export interface Balloon {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The envelope's heat, 0 to 1: lift follows it, and it follows the burner with a lag. */
  heat: number;
  /** Legs down. */
  gear: boolean;
  landed: boolean;
  /** The box it's standing on while landed. */
  on: Solid | null;
  patches: number;
  gas: number;
  alive: boolean;
  /** Blinking and safe while above 0, s. */
  safe: number;
  /** The burner is firing this step. */
  burning: boolean;
}

/** What the player is asking for this step. */
export interface Thrust {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export type HurtReason = 'SCRAPE' | 'BASKET BUMP' | 'HARD!' | 'OUCH!' | 'SPLASH!';

export type FlightEvent =
  | { type: 'liftoff' }
  | { type: 'land'; grade: Grade; on: Solid; vy: number }
  | { type: 'hurt'; reason: HurtReason; x: number; y: number }
  | { type: 'pop'; x: number; y: number }
  | { type: 'gate' };

export function newBalloon(x: number, padY: number, patches = HULL.patches, gas = GAS.max): Balloon {
  return { x, y: padY - BASKET_BOTTOM - LEGS_DROP, vx: 0, vy: 0, heat: 0, gear: true, landed: true, on: null, patches, gas, alive: true, safe: 0, burning: false };
}

/** The balloon's box: crown to basket, and to the skids with the legs down. */
export function boxOf(b: Balloon, x = b.x, y = b.y) {
  return { l: x - HALF_WIDTH, r: x + HALF_WIDTH, t: y - CROWN, b: y + BASKET_BOTTOM + (b.gear ? LEGS_DROP : 0) };
}

const overlaps = (a: ReturnType<typeof boxOf>, s: Solid) => a.l < s.x + s.w && a.r > s.x && a.t < s.y + s.h && a.b > s.y;

/** Raises or lowers the legs. Parked, the basket rises onto them or settles onto the roof. */
export function toggleLegs(b: Balloon) {
  b.gear = !b.gear;
  if (b.landed) b.y += b.gear ? -LEGS_DROP : LEGS_DROP;
}

/** Costs a patch and blinks the balloon safe, or pops it with none left. Returns what happened, or nothing while safe. */
export function hurt(b: Balloon, reason: HurtReason): FlightEvent | null {
  if (b.safe > 0 || !b.alive) return null;
  if (b.patches <= 0) return pop(b);
  b.patches--;
  b.safe = HULL.invulnerable;
  return { type: 'hurt', reason, x: b.x, y: b.y };
}

export function pop(b: Balloon): FlightEvent | null {
  if (!b.alive) return null;
  b.alive = false;
  return { type: 'pop', x: b.x, y: b.y };
}

/** A wall or ceiling hit: too fast pops, a firm one scrapes, a touch is free. */
function contact(b: Balloon, normal: number, speed: number, out: FlightEvent[]) {
  const e = speed > LANDING.pop ? pop(b) : normal > LANDING.scrape ? hurt(b, 'SCRAPE') : null;
  if (e) out.push(e);
}

/** Coming down on top of a box: with the legs down, a graded landing; with them up, a bump or a pop. */
function touchdown(b: Balloon, s: Solid, vy: number, vx: number, out: FlightEvent[]) {
  if (!b.gear) {
    if (vy > LANDING.pop) return void out.push(pop(b)!);
    b.vy = -Math.max(30, vy * 0.45);
    const e = hurt(b, 'BASKET BUMP');
    if (e) out.push(e);
    return;
  }
  if (vy >= LANDING.bump) {
    if (vy > LANDING.pop) return void out.push(pop(b)!);
    b.vy = -vy * 0.35;
    const e = hurt(b, 'HARD!');
    if (e) out.push(e);
    return;
  }
  const grade: Grade = vy < LANDING.feather && vx < LANDING.featherSide ? 'FEATHER' : vy < LANDING.soft && vx < LANDING.softSide ? 'SOFT' : 'BUMP';
  b.landed = true;
  b.on = s;
  b.vx = b.vy = 0;
  out.push({ type: 'land', grade, on: s, vy });
}

/** Down into the sea: a splash costs a patch and bounces the balloon back up; too fast pops it. */
function splash(b: Balloon, s: Solid, vy: number, out: FlightEvent[]) {
  b.y = s.y - BASKET_BOTTOM - (b.gear ? LEGS_DROP : 0) - 0.01;
  b.vy = -Math.max(40, vy * 0.5);
  const e = vy > LANDING.pop ? pop(b) : hurt(b, 'SPLASH!');
  if (e) out.push(e);
}

/**
 * A moving block came up under the balloon: it sets down on top as if it had fallen onto it at `vy` (the speed between
 * them), graded the same way. Returns what happened.
 */
export function meet(b: Balloon, s: Solid, vy: number, vx: number): FlightEvent[] {
  const out: FlightEvent[] = [];
  b.y = s.y - BASKET_BOTTOM - (b.gear ? LEGS_DROP : 0) - 0.01;
  touchdown(b, s, vy, vx, out);
  return out;
}

/**
 * Advances the balloon `dt` seconds. `gateOpen` lets it through the cloud gap, and flying up through it ends the shift.
 * `wind` pushes it sideways in the air (px/s², a gust). Returns what happened, in order.
 */
export function stepBalloon(b: Balloon, input: Thrust, dt: number, solids: Solid[], gateOpen = false, wind = 0): FlightEvent[] {
  const out: FlightEvent[] = [];
  if (!b.alive) return out;
  if (b.safe > 0) b.safe = Math.max(0, b.safe - dt);
  const empty = b.gas <= 0;
  const lift = FLIGHT.lift * (empty ? FLIGHT.gutter : 1);
  b.burning = input.up;
  b.heat += ((input.up ? 1 : 0) - b.heat) * (1 - Math.exp(-dt / (input.up ? FLIGHT.heatUp : FLIGHT.heatDown)));
  if (b.landed) {
    b.vx = b.vy = 0;
    if (b.heat * lift <= FLIGHT.gravity + 6) return out;
    b.landed = false;
    b.on = null;
    b.vy = -12;
    out.push({ type: 'liftoff' });
  }
  let ax = wind, ay = FLIGHT.gravity - b.heat * lift;
  if (input.down) ay += FLIGHT.vent;
  const side = b.gear ? FLIGHT.sideTrim : FLIGHT.side;
  if (input.left) ax -= side;
  if (input.right) ax += side;
  const drag = b.gear ? FLIGHT.dragLegs : FLIGHT.dragUp;
  b.vx += (ax - b.vx * drag) * dt;
  b.vy += (ay - b.vy * drag) * dt;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > FLIGHT.maxSpeed) {
    b.vx *= FLIGHT.maxSpeed / sp;
    b.vy *= FLIGHT.maxSpeed / sp;
  }
  b.gas = Math.max(0, b.gas - GAS.burn * dt);

  const solid = (s: Solid) => !(s.gate && gateOpen);
  const vx0 = b.vx, vy0 = b.vy, speed = sp;
  b.x += b.vx * dt;
  for (const s of solids) {
    if (!solid(s) || s.water || !overlaps(boxOf(b), s)) continue;
    b.x = b.vx > 0 ? s.x - HALF_WIDTH - 0.01 : s.x + s.w + HALF_WIDTH + 0.01;
    const n = Math.abs(b.vx);
    b.vx = -b.vx * 0.4;
    b.vy *= 0.8;
    contact(b, n, speed, out);
    if (!b.alive) return out;
  }
  b.y += b.vy * dt;
  for (const s of solids) {
    if (!solid(s) || !overlaps(boxOf(b), s)) continue;
    if (s.water) splash(b, s, Math.max(0, vy0), out);
    else if (b.vy > 0) {
      b.y = s.y - BASKET_BOTTOM - (b.gear ? LEGS_DROP : 0) - 0.01;
      if (b.x < s.x || b.x > s.x + s.w) {
        // Caught on a corner: bounced off sideways, not landed.
        const n = b.vy;
        b.vy = -b.vy * 0.4;
        b.vx += b.x < s.x ? -30 : 30;
        contact(b, n, speed, out);
      } else touchdown(b, s, vy0, Math.abs(vx0), out);
    } else {
      b.y = s.y + s.h + CROWN + 0.01;
      const n = Math.abs(b.vy);
      b.vy = -b.vy * 0.4;
      contact(b, n, speed, out);
    }
    if (!b.alive || b.landed) return out;
  }
  if (gateOpen && b.y < BAR + 2 && b.x > GATE.x0 && b.x < GATE.x1) out.push({ type: 'gate' });
  return out;
}

/** A knock from a hazard at (px, py): pushed away, off any roof, and hurt. */
export function knock(b: Balloon, px: number, py: number): FlightEvent | null {
  const d = Math.hypot(b.x - px, b.y - py) || 1;
  if (b.landed) {
    b.landed = false;
    b.on = null;
  }
  b.vx += ((b.x - px) / d) * 60;
  b.vy += ((b.y - py) / d) * 60;
  return hurt(b, 'OUCH!');
}

/**
 * Parked on the gas stand: fills the tank, a coin per `GAS.perCoin` gas, or free up to `GAS.freeTo` with no coins.
 * `acc` carries part-coins between frames. Returns the coins spent and whether any gas went in.
 */
export function refuel(b: Balloon, dt: number, coins: number, acc: { gas: number }) {
  if (b.gas >= GAS.max) return { spent: 0, filled: false };
  if (coins <= 0) {
    if (b.gas >= GAS.freeTo) return { spent: 0, filled: false };
    b.gas = Math.min(GAS.freeTo, b.gas + GAS.fill * dt);
    return { spent: 0, filled: true };
  }
  const add = Math.min(GAS.fill * dt, GAS.max - b.gas);
  b.gas += add;
  acc.gas += add;
  let spent = 0;
  while (acc.gas >= GAS.perCoin && spent < coins) {
    acc.gas -= GAS.perCoin;
    spent++;
  }
  return { spent, filled: true };
}
