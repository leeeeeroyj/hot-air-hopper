// What flies in the shift's air and knocks the balloon. Kites sway on their strings and gulls work a beat over the
// rooftops; both are always in view. Biplanes and geese cross on fixed lanes, and fireworks climb from their
// launchers: each of those warns first (an arrow at the edge, or a fizz and a dotted column) and makes a sound as it
// does. Pure motion, events and hit circles; the scene draws them and plays the sounds.
import { boxOf, type Balloon } from './balloon';
import { GEESE, LANES, ROCKET, WIDTH } from './config';
import type { Hazard } from './shifts';

type Def<T extends Hazard['type']> = Extract<Hazard, { type: T }>;
/** A lane crosser or a firework is idle, warning, flying, or (a firework) bursting. */
export type Phase = 'idle' | 'warn' | 'fly' | 'burst';

export interface Kite { type: 'kite'; def: Def<'kite'>; x: number; y: number; ph: number }
export interface Gull { type: 'gull'; def: Def<'gull'>; x: number; y: number; dir: number; ph: number }
export interface Crosser {
  type: 'plane' | 'geese';
  def: Def<'plane'> | Def<'geese'>;
  x: number;
  y: number;
  /** 1 flying right, -1 left; they alternate. */
  dir: number;
  next: number;
  state: Phase;
  /** Time left in this state. */
  st: number;
  ph: number;
}
export interface Rocket { type: 'rocket'; def: Def<'rocket'>; x: number; y: number; state: Phase; st: number; ph: number }

export type Flyer = Kite | Gull | Crosser | Rocket;

export type HazardEvent =
  | { type: 'warn'; h: Crosser | Rocket }
  | { type: 'launch'; h: Rocket }
  | { type: 'burst'; h: Rocket }
  /** A goose honking on the way across. */
  | { type: 'honk'; h: Crosser };

export function makeHazards(defs: Hazard[], rng: () => number = Math.random): Flyer[] {
  const out: Flyer[] = [];
  for (const def of defs) {
    const ph = rng() * 6;
    if (def.type === 'kite') out.push({ type: 'kite', def, x: def.cx, y: def.cy, ph });
    else if (def.type === 'gull') out.push({ type: 'gull', def, x: def.x0, y: def.y, dir: 1, ph });
    else if (def.type === 'plane' || def.type === 'geese') out.push({ type: def.type, def, x: -40, y: def.y, dir: 1, next: 1, state: 'idle', st: def.off, ph });
    else out.push({ type: 'rocket', def, x: def.x, y: def.base - 6, state: 'idle', st: def.off, ph });
  }
  // Put each where its phase says, so the first frame draws it (and hits) where it really is.
  moveHazards(out, 0, rng);
  return out;
}

export function moveHazards(list: Flyer[], dt: number, rng: () => number = Math.random): HazardEvent[] {
  const out: HazardEvent[] = [];
  for (const h of list) {
    h.ph += dt;
    if (h.type === 'kite') {
      const d = h.def, a = h.ph * d.w;
      h.x = d.cx + d.rx * Math.sin(a);
      h.y = d.cy + d.ry * Math.sin(2 * a);
    } else if (h.type === 'gull') {
      const d = h.def;
      h.x += h.dir * d.sp * dt;
      if (h.x > d.x1) h.dir = -1;
      if (h.x < d.x0) h.dir = 1;
      h.y = d.y + 8 * Math.sin(h.ph * 2.4);
    } else if (h.type === 'plane' || h.type === 'geese') {
      const d = h.def;
      h.st -= dt;
      if (h.state === 'idle' && h.st <= 0) {
        h.state = 'warn';
        h.st = h.type === 'plane' ? LANES.planeWarn : LANES.geeseWarn;
        h.dir = h.next;
        h.next = -h.dir;
        h.x = h.dir > 0 ? -26 : WIDTH + 26;
        h.y = d.y;
        out.push({ type: 'warn', h });
      } else if (h.state === 'warn' && h.st <= 0) h.state = 'fly';
      else if (h.state === 'fly') {
        h.x += h.dir * d.sp * dt;
        if (h.type === 'geese') {
          h.y = d.y + 3 * Math.sin(h.ph * 2);
          if (rng() < dt * 0.5) out.push({ type: 'honk', h });
        }
        if (h.dir > 0 ? h.x > WIDTH + 44 : h.x < -44) {
          h.state = 'idle';
          h.st = d.period;
        }
      }
    } else if (h.type === 'rocket') {
      const d = h.def;
      h.st -= dt;
      if (h.state === 'idle' && h.st <= 0) {
        h.state = 'warn';
        h.st = ROCKET.warn;
        out.push({ type: 'warn', h });
      } else if (h.state === 'warn' && h.st <= 0) {
        h.state = 'fly';
        out.push({ type: 'launch', h });
      } else if (h.state === 'fly') {
        h.y -= ROCKET.speed * dt;
        if (h.y <= d.top) {
          h.state = 'burst';
          h.st = ROCKET.burst;
          out.push({ type: 'burst', h });
        }
      } else if (h.state === 'burst' && h.st <= 0) {
        h.state = 'idle';
        h.st = d.period - ROCKET.warn;
        h.y = d.base - 6;
      }
    }
  }
  return out;
}

/**
 * The circles a hazard hits with, [x, y, radius], a little smaller than the sprites so a near miss is a miss. Lane
 * crossers only hit while flying, a firework while climbing (small) or bursting (as far as its ring has spread).
 */
export function hitPoints(h: Flyer): [number, number, number][] {
  if (h.type === 'kite' || h.type === 'gull') return [[h.x, h.y, 5]];
  if (h.type === 'geese') return h.state === 'fly' ? GEESE.map(([ox, oy]) => [h.x - h.dir * ox, h.y + oy, 5]) : [];
  if (h.type === 'plane') return h.state === 'fly' ? [[h.x, h.y, 7]] : [];
  const spread = Math.min(ROCKET.reach, 4 + ROCKET.ring * (ROCKET.burst - h.st));
  return h.state === 'fly' ? [[h.x, h.y, 4]] : h.state === 'burst' ? [[h.x, h.y, spread]] : [];
}

/** The first hazard touching the balloon's box, with the point it touched from, or null. */
export function hitBy(list: Flyer[], b: Balloon): { h: Flyer; x: number; y: number } | null {
  const box = boxOf(b);
  for (const h of list) {
    for (const [x, y, r] of hitPoints(h)) {
      const cx = Math.max(box.l, Math.min(box.r, x)), cy = Math.max(box.t, Math.min(box.b, y));
      if (Math.hypot(x - cx, y - cy) < r) return { h, x, y };
    }
  }
  return null;
}
