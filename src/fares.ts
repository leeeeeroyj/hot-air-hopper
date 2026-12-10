// Fares: they appear on a roof and hail, walk to the balloon when it parks on their roof, ride to their numbered roof,
// and pay on landing: a base fare plus a tip that drains in the air, scaled by the landing and the streak. Couriers'
// tips drain fast; bakers carry a cake that a bump or scrape squashes. After the shift's quota, one last fare asks to
// go up, and the cloud gap opens for them. A fare that waits too long gives up; one passed too fast ducks and fines
// you. Pure logic: the scene turns the events into sound and effects.
import type { Balloon, Grade } from './balloon';
import { FARES, KINDS, type FareKind } from './config';
import type { Pad } from './shifts';

export type FareState = 'arrive' | 'wait' | 'walk' | 'leave';
/** A roof's number, or up through the clouds. */
export type Dest = number | 'UP';

export interface Fare {
  id: number;
  kind: FareKind;
  /** The roof it waits on, and where it's going. */
  pad: number;
  dest: Dest;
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
  | { type: 'paid'; fare: Fare; pay: number; grade: Grade; streak: number; x: number; y: number }
  | { type: 'squash'; fare: Fare }
  | { type: 'parachute'; fare: Fare };

/** The run's purse and streak: fares pay into it, the gas stand and fines take from it. */
export interface Wallet {
  coins: number;
  /** Clean deliveries in a row. */
  streak: number;
}

/** The pay multiplier for a streak: ×2 from the 2nd clean delivery in a row, ×3 from the 4th, ×4 from the 6th. */
export const streakMul = (streak: number) => Math.min(FARES.streakMax, 1 + Math.floor(streak / FARES.streakEvery));

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Fares {
  /** Fares on the roofs: arriving, waiting, walking to the balloon, or leaving. */
  list: Fare[] = [];
  /** The fare in the basket. */
  carry: Fare | null = null;
  /** What the passenger in the basket is saying: words, after a roof's number if `roof` is set. */
  rider: { text: string; roof?: number; t: number } | null = null;
  /** Fares put on roofs this shift (one that gives up doesn't count), and whether the last one has been. */
  spawned = 0;
  upSpawned = false;
  /** No more fares: the shift is ending. */
  closed = false;
  private next = FARES.first;
  private ids = 0;

  constructor(
    private readonly pads: Map<number, Pad>,
    private readonly kinds: FareKind[],
    private readonly maxWait: number,
    private readonly quota: number = FARES.quota,
    private readonly rng: () => number = Math.random,
    /** A roof no fare should wait on or ask for just now: the tide is covering it, or soon will. */
    private readonly avoid: (pad: number) => boolean = () => false,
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
  spawn(b: Balloon | null, kind?: FareKind, pad?: number, dest?: Dest): Fare | null {
    const busy = new Set(this.list.filter((f) => f.state !== 'leave').map((f) => f.pad));
    const parked = b?.landed ? b.on?.pad : undefined;
    const free = [1, 2, 3].filter((id) => !busy.has(id) && id !== parked && this.pads.has(id) && !this.avoid(id));
    const at = pad ?? (free.length ? this.pick(free) : undefined);
    if (at === undefined) return null;
    const P = this.pads.get(at)!;
    const side = this.rng() < 0.5 ? 1 : -1;
    const k = kind ?? this.pick(this.kinds);
    const fare: Fare = {
      id: ++this.ids, kind: k, pad: at, dest: dest ?? this.pick([1, 2, 3].filter((d) => d !== at && this.pads.has(d) && !this.avoid(d))),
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
    if (!this.upSpawned && !this.closed) {
      if (this.spawned >= this.quota) {
        // The quota is done: once the roofs are clear and the basket empty, the last fare asks to go up. Any kind will do.
        if (!waiting && !this.carry && (this.next -= dt) <= 0) {
          const f = this.spawn(b, this.pick(['tourist', 'courier', 'baker'] as FareKind[]), undefined, 'UP');
          if (f) {
            this.upSpawned = true;
            out.push({ type: 'appear', fare: f });
          }
          this.next = 1.5;
        }
      } else if (waiting < this.maxWait && (this.next -= dt) <= 0) {
        const f = this.spawn(b);
        if (f) {
          this.spawned++;
          out.push({ type: 'appear', fare: f });
        }
        this.next = FARES.gap[0] + this.rng() * (FARES.gap[1] - FARES.gap[0]);
      }
    }
    if (this.carry) this.carry.tip = Math.max(0, this.carry.tip - KINDS[this.carry.kind].drain * dt);
    if (this.rider && (this.rider.t -= dt) <= 0) this.rider = null;
    const parkedHere = (f: Fare) => b.alive && b.landed && b.on?.pad === f.pad;
    const call = (f: Fare) => (f.dest === 'UP' ? 'Up, please!' : 'Taxi!');
    for (const f of this.list) {
      f.t += dt;
      if (f.say && (f.say.t -= dt) <= 0) f.say = null;
      if (f.duck > 0) f.duck -= dt;
      if (f.state === 'arrive') {
        f.alpha = Math.min(1, f.t / 0.5);
        if (f.t > 0.5) {
          f.state = 'wait';
          f.t = 0;
          say(f, call(f));
          out.push({ type: 'hail', fare: f, again: false });
        }
      } else if (f.state === 'wait') {
        f.wait += dt;
        if (f.t > 4.5) {
          f.t = 0;
          say(f, call(f));
          out.push({ type: 'hail', fare: f, again: true });
        }
        // The last fare waits as long as it takes.
        if (f.dest !== 'UP' && f.wait > FARES.patience) {
          f.state = 'leave';
          f.t = 0;
          say(f, '...', 1);
          this.spawned--;
          out.push({ type: 'giveup', fare: f });
          continue;
        } else if (f.dest !== 'UP' && f.wait > FARES.patience - 6 && !f.say) say(f, '...', 0.8);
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
          this.rider = f.dest === 'UP' ? { text: 'Up, please!', t: 2.4 } : { text: 'please', roof: f.dest, t: 2.4 };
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

  /** The balloon has landed on `pad`: the fare in the basket pays if it's theirs. A bump anywhere else shakes them. */
  landed(b: Balloon, grade: Grade, pad: number | undefined, wallet: Wallet): FareEvent[] {
    const f = this.carry;
    if (!f) return [];
    if (f.dest !== pad) {
      if (grade === 'BUMP') {
        wallet.streak = 0;
        return this.shaken();
      }
      return [];
    }
    const k = KINDS[f.kind], fragile = k.badge === 'fragile';
    let mul = grade === 'FEATHER' && fragile ? FARES.bakerFeather : FARES.grade[grade];
    if (fragile && (grade === 'BUMP' || f.hurt)) mul = 0;
    // A clean delivery adds to the streak and is paid at the new multiplier; a rough one ends it.
    const clean = grade !== 'BUMP' && !f.hurt;
    wallet.streak = clean ? wallet.streak + 1 : 0;
    const sm = streakMul(wallet.streak);
    const pay = FARES.base + Math.round(f.tip * mul) * sm;
    wallet.coins += pay;
    this.carry = null;
    this.rider = { text: 'Thanks!', t: 1.4 };
    const P = this.pads.get(pad)!;
    this.list.push({ ...f, state: 'leave', x: b.x, y: P.y - 8, alpha: 1, t: 0, pad, say: null });
    return [{ type: 'paid', fare: f, pay, grade, streak: sm, x: b.x, y: b.y }];
  }

  /** A scrape, knock or hard landing shakes the passenger up, and squashes a baker's cake (and their tip). */
  shaken(): FareEvent[] {
    const f = this.carry;
    if (!f) return [];
    f.hurt = true;
    if (KINDS[f.kind].badge === 'fragile' && f.tip > 0) {
      f.tip = 0;
      return [{ type: 'squash', fare: f }];
    }
    return [];
  }

  /** Through the cloud gap with the last fare: they pay as if landed clean. Returns the pay. */
  wentUp(wallet: Wallet): number {
    const f = this.carry;
    this.closed = true;
    if (!f) return 0;
    wallet.streak = f.hurt ? 0 : wallet.streak + 1;
    const sm = streakMul(wallet.streak);
    this.carry = null;
    this.rider = null;
    return FARES.base + Math.round(KINDS[f.kind].badge === 'fragile' && f.hurt ? 0 : f.tip) * sm;
  }

  /** The shift is over (the clock struck, or the run ended): no more fares, and the waiting ones walk home. */
  closeShift() {
    this.closed = true;
    this.carry = null;
    this.rider = null;
    for (const f of this.list) if (f.state !== 'leave') Object.assign(f, { state: 'leave', t: 0, say: null });
  }

  /**
   * The tide has covered roof `pad`: anyone waiting there wades off, and doesn't count toward the quota. The last fare
   * comes back when it's clear. Returns those who left.
   */
  flooded(pad: number): FareEvent[] {
    const out: FareEvent[] = [];
    for (const f of this.list) {
      if (f.pad !== pad || f.state === 'leave') continue;
      Object.assign(f, { state: 'leave', t: 0 });
      f.say = { text: 'Eek!', t: 1 };
      if (f.dest === 'UP') this.upSpawned = false;
      else this.spawned--;
      out.push({ type: 'giveup', fare: f });
    }
    return out;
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
