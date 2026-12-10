// What flies in the shift's air and knocks the balloon: kites swaying on their strings and gulls working a beat over
// the rooftops. Pure motion and hit circles; the scene draws them. The rest of the roster arrives in milestone 3.
import { boxOf, type Balloon } from './balloon';
import type { Hazard } from './shifts';

export interface Kite {
  type: 'kite';
  def: Extract<Hazard, { type: 'kite' }>;
  x: number;
  y: number;
  ph: number;
}

export interface Gull {
  type: 'gull';
  def: Extract<Hazard, { type: 'gull' }>;
  x: number;
  y: number;
  /** 1 flying right, -1 left. */
  dir: number;
  ph: number;
}

export type Flyer = Kite | Gull;

/** Hit radii, a little smaller than the 16 px sprites so a near miss is a miss. */
const RADIUS = { kite: 5, gull: 5 };

export function makeHazards(defs: Hazard[], rng: () => number = Math.random): Flyer[] {
  const out: Flyer[] = [];
  for (const def of defs) {
    if (def.type === 'kite') out.push({ type: 'kite', def, x: def.cx, y: def.cy, ph: rng() * 6 });
    else if (def.type === 'gull') out.push({ type: 'gull', def, x: def.x0, y: def.y, dir: 1, ph: rng() * 6 });
  }
  // Put each where its phase says, so the first frame draws it (and hits) where it really is.
  moveHazards(out, 0);
  return out;
}

export function moveHazards(list: Flyer[], dt: number) {
  for (const h of list) {
    h.ph += dt;
    if (h.type === 'kite') {
      const d = h.def, a = h.ph * d.w;
      h.x = d.cx + d.rx * Math.sin(a);
      h.y = d.cy + d.ry * Math.sin(2 * a);
    } else {
      const d = h.def;
      h.x += h.dir * d.sp * dt;
      if (h.x > d.x1) h.dir = -1;
      if (h.x < d.x0) h.dir = 1;
      h.y = d.y + 8 * Math.sin(h.ph * 2.4);
    }
  }
}

/** The first hazard touching the balloon's box, with the point it touched from, or null. */
export function hitBy(list: Flyer[], b: Balloon): { h: Flyer; x: number; y: number } | null {
  const box = boxOf(b);
  for (const h of list) {
    const cx = Math.max(box.l, Math.min(box.r, h.x)), cy = Math.max(box.t, Math.min(box.b, h.y));
    if (Math.hypot(h.x - cx, h.y - cy) < RADIUS[h.type]) return { h, x: h.x, y: h.y };
  }
  return null;
}
