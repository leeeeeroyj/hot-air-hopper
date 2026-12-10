// The demo's pilot, from the concept sheet's autopilot: it flies the real balloon through the real game, with the
// same input a player gives. It takes the best fare (tips over distance, the last fare up worth most), lands it with
// a descent of its own choosing, tops up at the gas stand, grabs coins on the way, and takes the last fare up through
// the clouds. It dodges what's in the air, waits above a gull's beat for it to pass, and settles low under a live
// biplane or geese lane.
import type { Balloon } from './balloon';
import { BASKET_BOTTOM, CROWN, FLIGHT, GATE, HALF_WIDTH, KINDS, LEGS_DROP } from './config';
import type { Fares } from './fares';
import type { Flyer } from './hazards';
import type { Pad, Shift, Solid } from './shifts';

/** What the pilot looks at: the game scene has all of it. */
export interface World {
  balloon: Balloon;
  shift: Shift;
  pads: Map<number, Pad>;
  solids: Solid[];
  fares: Fares;
  hazards: Flyer[];
  pickups: { kind: 'coin' | 'patch'; x: number; y: number }[];
  wallet: { coins: number };
  gateOpen: boolean;
}

export interface PilotInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** The legs button, pressed this frame. */
  legs: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Pilot {
  /** On a final descent, and how slowly it means to touch down (px/s). */
  private desc = false;
  private style = 12;
  /** Frames left before it may press the legs again, so a toggle has landed before the next. */
  private legsWait = 0;

  constructor(private readonly rng: () => number) {}

  fly(w: World): PilotInput {
    const want = this.decide(w), b = w.balloon;
    let legs = false;
    if (this.legsWait > 0) this.legsWait--;
    else if (b.alive && want.gear !== b.gear) {
      legs = true;
      this.legsWait = 8;
    }
    return { up: want.up, down: want.down, left: want.left, right: want.right, legs };
  }

  /** Nothing solid (but water and the clouds) in the column the balloon would rise through at x, from y0 to y1. */
  private clear(w: World, x: number, y0: number, y1: number) {
    for (const s of w.solids) {
      if (s.water || s.gate) continue;
      if (x + HALF_WIDTH + 2 > s.x && x - HALF_WIDTH - 2 < s.x + s.w && s.y < y1 && s.y + s.h > y0) return false;
    }
    return true;
  }

  private decide(w: World) {
    const f = w.balloon, o = { up: false, down: false, left: false, right: false, gear: f.gear };
    if (!f.alive) return o;
    const cruise = w.shift.cruise, carry = w.fares.carry, purse = w.wallet.coins, pad = (id: number) => w.pads.get(id)!;
    let P: Pad | null = null, pax: { x: number } | null = null, gate = false, point: { x: number; y: number } | null = null;
    const onGas = f.landed && f.on?.pad === 0, topUp = purse > 0 ? 96 : 29;
    if ((carry && f.gas < 16 && carry.dest !== 'UP') || (onGas && f.gas < topUp)) P = pad(0);
    else if (carry) {
      if (carry.dest === 'UP') gate = true;
      else P = pad(carry.dest);
    } else if (f.gas < 30) P = pad(0);
    else {
      let best = -1;
      for (const p of w.fares.list) {
        if (p.state !== 'wait' && p.state !== 'walk') continue;
        const Q = pad(p.pad), d = Math.abs(Q.cx - f.x) + Math.abs(Q.y - f.y);
        const score = (KINDS[p.kind].tip + 20) / (60 + d) * (p.dest === 'UP' ? 3 : 1);
        if (score > best) [best, pax, P] = [score, p, Q];
      }
      const coins = w.pickups.filter((c) => c.kind === 'coin');
      if (!P && coins.length) {
        const c = coins.reduce((a, c) => (Math.hypot(a.x - f.x, a.y - f.y) < Math.hypot(c.x - f.x, c.y - f.y) ? a : c));
        if (this.clear(w, c.x, cruise, c.y)) point = c;
      }
    }
    if (!P && !gate && !point) {
      if (f.landed) return { ...o, gear: true };
      P = [...w.pads.values()].reduce((a, c) => (Math.abs(a.cx - f.x) < Math.abs(c.cx - f.x) ? a : c));
    }
    // A crossing lane (biplane or geese) that's live and coming this way.
    const lanes = w.hazards.filter((h): h is Extract<Flyer, { type: 'plane' | 'geese' }> =>
      (h.type === 'plane' || h.type === 'geese') && h.state !== 'idle' && (h.state === 'warn' || (h.dir > 0 ? h.x < f.x + 40 : h.x > f.x - 40)));
    // When a crosser reaches the balloon's column (s), and whether the balloon can cross its lane before then.
    const eta = (h: (typeof lanes)[number]) => (h.state === 'warn' ? h.st : 0) + Math.max(0, (f.x - h.x) * h.dir - 30) / h.def.sp;
    const beats = (h: (typeof lanes)[number]) => eta(h) > Math.abs(h.def.y - f.y) / 40 + 1.2;
    const gulls = w.hazards.filter((h) => h.type === 'gull' || h.type === 'diver');
    if (f.landed) {
      if (P && f.on?.pad === P.id) return { ...o, gear: true };
      if (lanes.some((h) => f.y > h.def.y && f.y - h.def.y < 70 && !beats(h))) return { ...o, gear: true };
      if (gulls.some((h) => h.y < f.y && f.y - h.y < 64 && Math.abs(h.x - f.x) < 28)) return { ...o, gear: true };
      return { ...o, up: true, gear: true };
    }
    const tx = gate ? (GATE.x0 + GATE.x1) / 2 : point ? point.x : this.landX(P!, pax);
    const dx = tx - f.x;
    let dvx = 0, dvy = 0, settle = false;
    const avoid = () => {
      for (const h of w.hazards) {
        if (h.type === 'plane' || h.type === 'geese') continue;
        if (h.type === 'rocket') {
          const live = h.state !== 'idle';
          if (live && Math.abs(h.x - f.x) < (h.state === 'burst' ? 26 : 18) && f.y > h.def.top - 22) dvx = (f.x < h.x ? -1 : 1) * 70;
          else if (live && Math.sign(h.x - f.x) === Math.sign(dx) && Math.abs(h.x - f.x) < 46) dvx = 0;
          continue;
        }
        const rx = h.x - f.x, ry = h.y - f.y;
        if (h.type === 'gull' || h.type === 'diver') {
          if (Math.abs(rx) < 34 && Math.abs(ry) < 28) dvy = ry < -4 ? Math.max(dvy, 18) : f.y > 44 ? -45 : dvy;
          continue;
        }
        if (Math.abs(rx) < 34 && Math.abs(ry) < 22 && rx * (f.vx || dx) >= -40) {
          if (f.y > 44 && ry > -4) dvy = -45;
          else dvx = clamp(-rx * 3, -60, 60);
        }
      }
    };
    const avoidLanes = () => {
      for (const h of lanes) {
        const lane = h.def.y, m = h.type === 'plane' ? 20 : 24;
        // Above the lane with time to spare, it carries on; only a near crosser holds it up there.
        if (f.y <= lane) {
          if (eta(h) < 2.5) dvy = f.y > lane - m ? -40 : Math.min(dvy, 0);
        }
        else if (f.y < lane + m) {
          dvy = 40;
          settle = true;
        } else {
          dvy = Math.max(dvy, 6);
          settle = true;
        }
      }
    };
    if (gate) {
      o.gear = false;
      dvx = clamp(dx * 1.4, -85, 85);
      dvy = Math.abs(dx) < 8 && w.gateOpen ? -75 : clamp((cruise - f.y) * 2, -65, 65);
      if (f.y > cruise + 14 && Math.abs(dx) >= 8) dvx = 0;
      avoid();
      avoidLanes();
    } else if (point) {
      o.gear = false;
      dvx = f.y < cruise + 14 || Math.abs(dx) < 10 ? clamp(dx * 1.4, -80, 80) : 0;
      dvy = Math.abs(dx) < 10 ? clamp((point.y - f.y) * 2, -50, 50) : clamp((cruise - f.y) * 2, -65, 65);
      avoid();
      avoidLanes();
    } else {
      const Pd = P!;
      if (!this.desc && Math.abs(dx) < 6 && Math.abs(f.vx) < 12) {
        this.desc = true;
        this.style = [9, 11, 13, 16, 24, 32][Math.floor(this.rng() * 6)];
      }
      if (this.desc && Math.abs(dx) > 18) this.desc = false;
      if (this.desc) {
        o.gear = true;
        dvy = clamp((Pd.y - (f.y + BASKET_BOTTOM + LEGS_DROP)) * 1.1, this.style, 60);
        dvx = clamp(dx * 2.5, -20, 20);
        for (const h of w.hazards) {
          if (h.type === 'plane' || h.type === 'geese') continue;
          if (h.type === 'gull') {
            // Wait above the gull's beat until it has passed, then drop through the band briskly.
            if (f.x < h.def.x0 - 16 || f.x > h.def.x1 + 16) continue;
            const top = h.def.y - 27, bot = h.def.y + 22, d = Math.abs(h.x - f.x), coming = Math.sign(h.dir) === Math.sign(f.x - h.x);
            if (f.y < top && (coming ? d < 46 : d < 16)) dvy = Math.min(dvy, 0);
            else if (f.y >= top && f.y <= bot) dvy = Math.max(dvy, 42);
            continue;
          }
          const hy = h.type === 'rocket' ? (h.state === 'fly' ? h.y : 999) : h.y;
          if (Math.abs(h.x - f.x) < 24 && hy > f.y - 8 && hy < Pd.y + 4) dvy = Math.min(dvy, -8);
        }
        // A lane between it and the roof: drop through briskly if there's time, otherwise wait above it.
        for (const h of lanes) {
          if (f.y >= h.def.y + 12 || Pd.y <= h.def.y - 10) continue;
          if (beats(h)) dvy = Math.max(dvy, 45);
          else dvy = Math.min(dvy, f.y > h.def.y - 24 ? -30 : -4);
        }
      } else {
        o.gear = false;
        dvy = clamp((cruise - f.y) * 2, -65, 65);
        dvx = f.y < cruise + 14 ? clamp(dx * 1.4, -85, 85) : 0;
        if (f.y >= cruise + 14 && !this.clear(w, f.x, cruise - 4, f.y - CROWN)) dvx = clamp(dx * 0.6, -30, 30);
        avoid();
        avoidLanes();
      }
    }
    if (settle) o.gear = true;
    // The burner lags, so judge by where the climb rate is heading.
    const vyp = f.vy + (FLIGHT.gravity - f.heat * FLIGHT.lift) * 0.14;
    o.up = vyp > dvy + 2;
    o.down = f.vy < dvy - 30;
    const ax = dvx - f.vx;
    if (ax > 3) o.right = true;
    else if (ax < -3) o.left = true;
    return o;
  }

  /** Where on pad P to land: a little off its centre (the gas stand's hose side), or beside a waiting fare. */
  private landX(P: Pad, pax: { x: number } | null) {
    let tx = P.cx + (P.id === 0 ? -5 : 0);
    if (pax) tx = pax.x < P.cx ? P.cx + 8 : P.cx - 8;
    return clamp(tx, P.x0 + 8, P.x1 - 8);
  }
}
