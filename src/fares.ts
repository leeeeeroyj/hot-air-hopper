// Fares: they appear on a roof and hail, walk to the balloon when it parks on their roof, ride to their numbered roof,
// and pay on landing: a base fare plus a tip that drains in the air, scaled by the landing. A fare that waits too long
// gives up; one passed too fast ducks and fines you. Pure logic: the scene turns the events into sound and effects.
import type { Balloon, Grade } from './balloon';
import { FARES, KINDS, type FareKind } from './config';
import type { Pad } from './shifts';

export type FareState = 'arrive' | 'wait' | 'walk' | 'leave';

export interface Fare {
  id: number;
  kind: FareKind;
  /** The roof it waits on, and the roof it's going to. */
  pad: number;
  dest: number;
  state: FareState;
  x: number;
  y: number;
  /** Time in the current state, and time spent waiting, s. */
  t: number;
  wait: number;
  tip: number;
  /** A speech bubble and how long it stays. */
  say: { text: string; t: number } | null;
  /** Ducking, s. */
  duck: number;
  /** Shaken on the way: a scrape, a bump or a hard landing. */
  hurt: boolean;
  alpha: number;
}

export type FareEvent =
  | { type: 'appear'; fare: Fare }
  | { type: 'hail'; fare: Fare; again: boolean }
  | { type: 'fine'; fare: Fare }
  | { type: 'giveup'; fare: Fare }
  | { type: 'board'; fare: Fare }
  | { type: 'paid'; fare: Fare; pay: number; grade: Grade; x: number; y: number }
  | { type: 'parachute'; fare: Fare };

/** Where the shift's coins are kept: fares pay into it, the gas stand and fines take from it. */
export interface Wallet {
  coins: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Fares {
  /** Fares on the roofs: arriving, waiting, walking to the balloon, or leaving. */
  list: Fare[] = [];
  /** The fare in the basket. */
  carry: Fare | null = null;
  /** What the passenger in the basket is saying: words, after a roof's number if `roof` is set. */
  rider: { text: string; roof?: number; t: number } | null = null;
  private next = FARES.first;
  private ids = 0;

  constructor(
    private readonly pads: Map<number, Pad>,
    private readonly kinds: FareKind[],
    private readonly maxWait: number,
    private readonly rng: () => number = Math.random,
  ) {}

  private pick<T>(a: T[]) {
    return a[Math.floor(this.rng() * a.length)];
  }

  /** Waiting or walking: the fares that want a ride. */
  get hailing() {
    return this.list.filter((f) => f.state === 'wait' || f.state === 'walk');
  }

  /**
   * Puts a fare on a free roof (not one the balloon is parked on): of `kind`, at `pad`, going to `dest` if given.
   * Returns it, or null if no roof is free.
   */
  spawn(b: Balloon | null, kind?: FareKind, pad?: number, dest?: number): Fare | null {
    const busy = new Set(this.list.filter((f) => f.state !== 'leave').map((f) => f.pad));
    const parked = b?.landed ? b.on?.pad : undefined;
    const free = [1, 2, 3].filter((id) => !busy.has(id) && id !== parked && this.pads.has(id));
    const at = pad ?? (free.length ? this.pick(free) : undefined);
    if (at === undefined) return null;
    const P = this.pads.get(at)!;
    const side = this.rng() < 0.5 ? 1 : -1;
    const k = kind ?? this.pick(this.kinds);
    const fare: Fare = {
      id: ++this.ids, kind: k, pad: at, dest: dest ?? this.pick([1, 2, 3].filter((d) => d !== at && this.pads.has(d))),
      state: 'arrive', x: clamp(P.cx + side * (P.x1 - P.x0) * 0.32, P.x0 + 7, P.x1 - 7), y: P.y - 8,
      t: 0, wait: 0, tip: KINDS[k].tip, say: null, duck: 0, hurt: false, alpha: 0,
    };
    this.list.push(fare);
    return fare;
  }

  update(dt: number, b: Balloon, wallet: Wallet): FareEvent[] {
    const out: FareEvent[] = [];
    const say = (f: Fare, text: string, t = 1.6) => (f.say = { text, t });
    const waiting = this.list.filter((f) => f.state !== 'leave').length;
    if (waiting < this.maxWait) {
      this.next -= dt;
      if (this.next <= 0) {
        const f = this.spawn(b);
        if (f) out.push({ type: 'appear', fare: f });
        this.next = FARES.gap[0] + this.rng() * (FARES.gap[1] - FARES.gap[0]);
      }
    }
    if (this.carry) this.carry.tip = Math.max(0, this.carry.tip - KINDS[this.carry.kind].drain * dt);
    if (this.rider && (this.rider.t -= dt) <= 0) this.rider = null;
    const parkedHere = (f: Fare) => b.alive && b.landed && b.on?.pad === f.pad;
    for (const f of this.list) {
      f.t += dt;
      if (f.say && (f.say.t -= dt) <= 0) f.say = null;
      if (f.duck > 0) f.duck -= dt;
      if (f.state === 'arrive') {
        f.alpha = Math.min(1, f.t / 0.5);
        if (f.t > 0.5) {
          f.state = 'wait';
          f.t = 0;
          say(f, 'Taxi!');
          out.push({ type: 'hail', fare: f, again: false });
        }
      } else if (f.state === 'wait') {
        f.wait += dt;
        if (f.t > 4.5) {
          f.t = 0;
          say(f, 'Taxi!');
          out.push({ type: 'hail', fare: f, again: true });
        }
        if (f.wait > FARES.patience) {
          f.state = 'leave';
          f.t = 0;
          say(f, '...', 1);
          out.push({ type: 'giveup', fare: f });
          continue;
        } else if (f.wait > FARES.patience - 6 && !f.say) say(f, '...', 0.8);
        if (parkedHere(f) && !this.carry) f.state = 'walk';
        const near = Math.abs(b.x - f.x) < FARES.fineBox.x && Math.abs(b.y - f.y) < FARES.fineBox.y;
        if (b.alive && !b.landed && near && Math.hypot(b.vx, b.vy) > FARES.fineSpeed && f.duck <= 0) {
          f.duck = 0.8;
          say(f, 'Hey!');
          wallet.coins = Math.max(0, wallet.coins - FARES.fine);
          out.push({ type: 'fine', fare: f });
        }
      } else if (f.state === 'walk') {
        if (!parkedHere(f) || this.carry) {
          f.state = 'wait';
          continue;
        }
        const dx = b.x - f.x;
        f.x += Math.sign(dx) * Math.min(Math.abs(dx), 30 * dt);
        if (Math.abs(dx) < 2) {
          this.carry = f;
          f.hurt = false;
          f.say = null;
          this.rider = { text: 'please', roof: f.dest, t: 2.4 };
          out.push({ type: 'board', fare: f });
        }
      } else {
        f.alpha -= dt * 1.2;
        f.x += (f.x < this.pads.get(f.pad)!.cx ? -1 : 1) * 16 * dt;
      }
    }
    this.list = this.list.filter((f) => f !== this.carry && !(f.state === 'leave' && f.alpha <= 0));
    return out;
  }

  /** The balloon has landed on `pad`: the fare in the basket pays if it's theirs. */
  landed(b: Balloon, grade: Grade, pad: number | undefined, wallet: Wallet): FareEvent[] {
    const f = this.carry;
    if (!f) return [];
    if (f.dest !== pad) {
      if (grade === 'BUMP') f.hurt = true;
      return [];
    }
    const pay = FARES.base + Math.round(f.tip * FARES.grade[grade]);
    wallet.coins += pay;
    this.carry = null;
    this.rider = { text: 'Thanks!', t: 1.4 };
    const P = this.pads.get(pad)!;
    this.list.push({ ...f, state: 'leave', x: b.x, y: P.y - 8, alpha: 1, t: 0, pad, say: null });
    return [{ type: 'paid', fare: f, pay, grade, x: b.x, y: b.y }];
  }

  /** A scrape, knock or hard landing shakes up the passenger. */
  shaken() {
    if (this.carry) this.carry.hurt = true;
  }

  /** The balloon popped: the passenger parachutes home to the roof they came from, and waits again. */
  popped(): FareEvent[] {
    const f = this.carry;
    if (!f) return [];
    this.carry = null;
    this.rider = null;
    const P = this.pads.get(f.pad)!;
    this.list.push({ ...f, state: 'arrive', t: 0, alpha: 0, wait: 0, x: clamp(P.cx + 10, P.x0 + 7, P.x1 - 7), y: P.y - 8, say: null });
    return [{ type: 'parachute', fare: f }];
  }
}
