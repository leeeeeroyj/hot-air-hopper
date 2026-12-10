// What flies in the shift's air and knocks the balloon. Kites sway on their strings and gulls work a beat over the
// rooftops; both are always in view, and so are the tricks that never stop: windmill sails, stunt planes on their
// loops, and sheets on the washing lines (a gust billows them). Biplanes and geese cross on fixed lanes, fireworks
// climb from their launchers, and a market gull dives: each of those warns first (an arrow at the edge, a fizz and a
// dotted column, or a squawk and a flash) and makes a sound as it does. Pure motion, events and hit circles; the
// scene draws them and plays the sounds.
import { boxOf, type Balloon } from './balloon';
import { DIVER, GEESE, LANES, ROCKET, WIDTH } from './config';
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
/** A market gull: circling, warning (it hovers, eyeing the balloon), diving at where it saw it, or climbing back. */
export interface Diver {
  type: 'diver';
  def: Def<'diver'>;
  x: number;
  y: number;
  state: 'circle' | 'warn' | 'dive' | 'climb';
  st: number;
  ph: number;
  /** Its angle round the circle, and the dive's velocity. */
  a: number;
  vx: number;
  vy: number;
  dir: number;
}
/** A sheet on a line: `sw` is how far it billows, -1 (left) to 1 (right). */
export interface Sheet { type: 'sheet'; def: Def<'sheet'>; x: number; y: number; sw: number; ph: number }
/** `a` is the sails' angle; a creak sounds each quarter turn. */
export interface Sails { type: 'sails'; def: Def<'sails'>; x: number; y: number; a: number; ph: number; quarter: number }
/** `heading` is the way it's flying, for the sprite; a lap counts its loops. */
export interface Stunt { type: 'stunt'; def: Def<'stunt'>; x: number; y: number; heading: number; ph: number; lap: number }

export type Flyer = Kite | Gull | Crosser | Rocket | Diver | Sheet | Sails | Stunt;

/** What the air knows about the rest of the shift: the gust's strength (-1 to 1) and where the balloon is. */
export interface Air {
  wind: number;
  target: { x: number; y: number; alive: boolean } | null;
}

export type HazardEvent =
  | { type: 'warn'; h: Crosser | Rocket | Diver }
  | { type: 'dive'; h: Diver }
  | { type: 'creak'; h: Sails }
  | { type: 'loop'; h: Stunt }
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
    else if (def.type === 'rocket') out.push({ type: 'rocket', def, x: def.x, y: def.base - 6, state: 'idle', st: def.off, ph });
    else if (def.type === 'diver') out.push({ type: 'diver', def, x: def.cx + def.r, y: def.cy, state: 'circle', st: def.off, ph, a: ph, vx: 0, vy: 0, dir: 1 });
    else if (def.type === 'sheet') out.push({ type: 'sheet', def, x: def.x, y: def.y, sw: 0, ph });
    else if (def.type === 'sails') out.push({ type: 'sails', def, x: def.cx, y: def.cy, a: 0, ph: 0, quarter: 0 });
    else out.push({ type: 'stunt', def, x: def.cx, y: def.cy, heading: 0, ph: 0, lap: 0 });
  }
  // Put each where its phase says, so the first frame draws it (and hits) where it really is.
  moveHazards(out, 0, rng);
  return out;
}

const CALM: Air = { wind: 0, target: null };

export function moveHazards(list: Flyer[], dt: number, rng: () => number = Math.random, air: Air = CALM): HazardEvent[] {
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
    } else if (h.type === 'diver') moveDiver(h, dt, air, out);
    else if (h.type === 'sheet') {
      const target = air.wind + 0.08 * Math.sin(h.ph * 3);
      h.sw += (target - h.sw) * Math.min(1, dt * 4);
    } else if (h.type === 'sails') {
      h.a = h.ph * h.def.w;
      const q = Math.floor(h.a / (Math.PI / 2));
      if (q !== h.quarter) {
        h.quarter = q;
        out.push({ type: 'creak', h });
      }
    } else if (h.type === 'stunt') {
      const d = h.def, th = d.a0 + (d.dir * 2 * Math.PI * h.ph) / d.period;
      h.x = d.cx + d.rx * Math.cos(th);
      h.y = d.cy + d.ry * Math.sin(th);
      h.heading = Math.atan2(d.ry * Math.cos(th) * d.dir, -d.rx * Math.sin(th) * d.dir);
      const lap = Math.floor(h.ph / d.period);
      if (lap !== h.lap) {
        h.lap = lap;
        out.push({ type: 'loop', h });
      }
    }
  }
  return out;
}

/** A market gull circles until the balloon comes within range below it, squawks and hovers, then dives at it. */
function moveDiver(h: Diver, dt: number, air: Air, out: HazardEvent[]) {
  const d = h.def, home = () => [d.cx + d.r * Math.cos(h.a), d.cy + d.r * 0.5 * Math.sin(h.a)];
  h.st -= dt;
  if (h.state === 'circle') {
    h.a += DIVER.circle * dt;
    [h.x, h.y] = home();
    h.dir = -Math.sin(h.a) >= 0 ? 1 : -1;
    const t = air.target;
    if (h.st <= 0 && t?.alive && t.y > h.y + 10 && Math.hypot(t.x - h.x, t.y - h.y) < d.range) {
      h.state = 'warn';
      h.st = DIVER.warn;
      const dist = Math.hypot(t.x - h.x, t.y - h.y) || 1;
      h.vx = ((t.x - h.x) / dist) * DIVER.speed;
      h.vy = ((t.y - h.y) / dist) * DIVER.speed;
      h.dir = h.vx >= 0 ? 1 : -1;
      out.push({ type: 'warn', h });
    }
  } else if (h.state === 'warn') {
    if (h.st <= 0) {
      h.state = 'dive';
      h.st = DIVER.reach / DIVER.speed;
      out.push({ type: 'dive', h });
    }
  } else if (h.state === 'dive') {
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    if (h.st <= 0) h.state = 'climb';
  } else {
    const [hx, hy] = home(), dx = hx - h.x, dy = hy - h.y, dist = Math.hypot(dx, dy);
    h.dir = dx >= 0 ? 1 : -1;
    if (dist < 2) {
      h.state = 'circle';
      h.st = DIVER.rest;
    } else {
      const step = Math.min(dist, DIVER.climb * dt);
      h.x += (dx / dist) * step;
      h.y += (dy / dist) * step;
    }
  }
}

/**
 * The circles a hazard hits with, [x, y, radius], a little smaller than the sprites so a near miss is a miss. Lane
 * crossers only hit while flying, a firework while climbing (small) or bursting (as far as its ring has spread).
 */
export function hitPoints(h: Flyer): [number, number, number][] {
  if (h.type === 'kite' || h.type === 'gull' || h.type === 'diver') return [[h.x, h.y, 5]];
  if (h.type === 'stunt') return [[h.x, h.y, 6]];
  if (h.type === 'sheet') {
    const { w, h: ht } = h.def, lean = (u: number) => h.sw * ht * 0.8 * u;
    return [[h.x + w / 2, h.y + 3, 4], [h.x + w * 0.3 + lean(0.55), h.y + ht * 0.55, w * 0.4], [h.x + w * 0.7 + lean(0.55), h.y + ht * 0.55, w * 0.4], [h.x + w / 2 + lean(1), h.y + ht - 3, 4]];
  }
  if (h.type === 'sails') return sailPoints(h);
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

/** The sails' hit circles: along each blade, which sits to one side of its arm. */
export function sailPoints(h: Sails): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let k = 0; k < 4; k++) {
    const th = h.a + (k * Math.PI) / 2, c = Math.cos(th), s = Math.sin(th);
    for (let r = 10; r <= h.def.len; r += 6) out.push([h.x + r * c - 2.5 * s, h.y + r * s + 2.5 * c, 3.5]);
  }
  return out;
}
