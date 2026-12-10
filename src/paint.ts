// Paints a shift's scenery onto canvases at the render scale, once per shift. No Phaser here: the backdrop view turns
// these canvases into textures. Ported from the concept sheet's bake(); every random choice comes from the shift's seed.
import { GATE, HEIGHT as GH, RENDER_SCALE as Z, WIDTH as GW } from './config';
import { PALETTES, type Palette } from './palettes';
import { groundY, padsOf, sagAt, type Block, type Shift } from './shifts';

type G = CanvasRenderingContext2D;
type Rnd = () => number;

export interface Cloud { canvas: HTMLCanvasElement; w: number; h: number; x: number; y: number; vx: number; a: number }
export interface FarBalloon { canvas: HTMLCanvasElement; size: number; x: number; y: number; vx: number; ph: number }
export interface Bird { x: number; y: number; vx: number; ph: number; s: number }
export interface Glint { x: number; y: number; w: number; ph: number; sp: number; warm: boolean }
export interface Puff { canvas: HTMLCanvasElement; w: number; h: number }
/** A lit window or shop front's glow: centre, width and strength. */
export interface WindowGlow { x: number; y: number; w: number; a: number }
/** A block that moves, painted on its own canvas; the canvas's top left sits at (ox, oy) from the block's. */
export interface Mover { block: Block; canvas: HTMLCanvasElement; ox: number; oy: number }

/** Room around a moving block's canvas for its edges, rails and sign. */
const MOVER_PAD = 6;

export interface Painted {
  /** Sky, sun, far headlands and the sea. */
  back: HTMLCanvasElement;
  /** The town, the ground, the numbered houses and the cloud ceiling. */
  front: HTMLCanvasElement;
  vignette: HTMLCanvasElement;
  /** Moving or flickering pieces the view draws live. */
  clouds: Cloud[];
  balloons: FarBalloon[];
  birds: Bird[];
  /** Glitter on the open sea, between the sky and the town. */
  glints: Glint[];
  /** Glitter on the water under the pier, in front of the town. */
  waterGlints: Glint[];
  /** The three puffs that close the gap in the cloud ceiling. */
  puffs: Puff[];
  windows: WindowGlow[];
  /** The lamp room of a beacon or lighthouse. */
  beam: [number, number] | null;
  movers: Mover[];
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
export const mix = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
export const rgba = (c: string, a: number) => `rgba(${hex(c).join(',')},${a})`;
const pick = <T>(rnd: Rnd, arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
/** A 2D context drawing in game px on a canvas at the render scale. */
function context(c: HTMLCanvasElement): G {
  const g = c.getContext('2d')!;
  g.setTransform(Z, 0, 0, Z, 0, 0);
  g.imageSmoothingEnabled = true;
  return g;
}
function circle(g: G, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
export function roundRect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
const sunLeft = (P: Palette) => P.sun.x < GW / 2;

/** Everything painted for one shift. */
export function paintShift(shift: Shift): Painted {
  const P = PALETTES[shift.tod];
  let seed = shift.seed;
  const rnd: Rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) rnd();
  const out: Painted = {
    back: canvas(GW * Z, GH * Z), front: canvas(GW * Z, GH * Z), vignette: canvas(GW * Z, GH * Z),
    clouds: [], balloons: [], birds: [], glints: [], waterGlints: [], puffs: [], windows: [], beam: null, movers: [],
  };

  // ---------------- back: sky, sun, far headlands, the sea ----------------
  let g = context(out.back);
  const sky = g.createLinearGradient(0, 0, 0, P.hz);
  P.sky.forEach((c, i) => sky.addColorStop(i / (P.sky.length - 1), c));
  g.fillStyle = sky;
  g.fillRect(0, 0, GW, P.hz + 1);
  if (P.stars) for (let i = 0; i < 220; i++) {
    const y = Math.pow(rnd(), 1.6) * P.hz * 0.75, a = P.stars * (1 - y / (P.hz * 0.75)) * (0.25 + 0.75 * rnd());
    g.fillStyle = rgba('#ffffff', +a.toFixed(3));
    const s = rnd() < 0.08 ? 0.7 : 0.35 + rnd() * 0.2;
    g.fillRect(rnd() * GW, y, s, s);
  }
  const s = P.sun;
  let sg = g.createRadialGradient(s.x, s.y, s.r * 0.5, s.x, s.y, s.r * 9);
  sg.addColorStop(0, rgba(s.glow, 0.75)); sg.addColorStop(0.25, rgba(s.glow, 0.28)); sg.addColorStop(1, rgba(s.glow, 0));
  g.fillStyle = sg;
  g.fillRect(0, 0, GW, P.hz);
  sg = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 1.6);
  sg.addColorStop(0, rgba(s.col, 1)); sg.addColorStop(0.62, rgba(s.col, 1)); sg.addColorStop(0.7, rgba(s.col, 0.5)); sg.addColorStop(1, rgba(s.col, 0));
  g.fillStyle = sg;
  circle(g, s.x, s.y, s.r * 1.6);
  // haze along the horizon
  const hg = g.createLinearGradient(0, P.hz - 46, 0, P.hz);
  hg.addColorStop(0, rgba(P.haze, 0)); hg.addColorStop(1, rgba(P.haze, 0.75));
  g.fillStyle = hg;
  g.fillRect(0, P.hz - 46, GW, 46);
  // long thin clouds low in the sky
  for (let i = 0; i < 7; i++) {
    const w = 40 + rnd() * 90, y = 40 + rnd() * (P.hz - 70), x = rnd() * GW - 20;
    g.fillStyle = rgba(i % 2 ? P.cloud : P.rim, 0.22 + rnd() * 0.2);
    g.beginPath(); g.ellipse(x + w / 2, y, w / 2, 1 + rnd() * 1.6, 0, 0, Math.PI * 2); g.fill();
  }
  headland(g, P, rnd, -20, 150, P.hz, 26, true);
  headland(g, P, rnd, GW - 120, GW + 20, P.hz, 14, false);
  const sea = g.createLinearGradient(0, P.hz, 0, GH);
  sea.addColorStop(0, P.sea[0]); sea.addColorStop(1, P.sea[1]);
  g.fillStyle = sea;
  g.fillRect(0, P.hz, GW, GH - P.hz);
  g.fillStyle = rgba(P.seaHi, 0.5);
  g.fillRect(0, P.hz, GW, 0.35);
  for (let i = 0; i < 260; i++) { // ripples
    const y = P.hz + 1 + Math.pow(rnd(), 1.4) * (GH - P.hz), k = (y - P.hz) / (GH - P.hz);
    g.fillStyle = rgba(rnd() < 0.5 ? P.seaHi : P.sea[1], +(0.08 + 0.12 * rnd()).toFixed(3));
    g.fillRect(rnd() * GW, y, 2 + k * 10 * rnd(), 0.3 + k * 0.4);
  }
  // the sun's path on the water
  for (let y = P.hz + 0.6; y < GH; y += 0.9) {
    const k = (y - P.hz) / (GH - P.hz), spread = s.r * 0.8 + k * 46;
    for (let j = 0; j < 2; j++) {
      g.fillStyle = rgba(P.seaHi, +((0.55 - k * 0.4) * rnd()).toFixed(3));
      const w = 1.5 + rnd() * 7 * (1 - k * 0.4);
      g.fillRect(s.x + (rnd() - 0.5) * spread * 2 - w / 2, y, w, 0.3 + k * 0.35);
    }
  }
  for (let i = 0; i < 70; i++) {
    const y = P.hz + 2 + Math.pow(rnd(), 1.3) * (GH - P.hz - 2), k = (y - P.hz) / (GH - P.hz);
    out.glints.push({ x: s.x + (rnd() - 0.5) * (s.r * 1.6 + k * 92), y, w: 1 + rnd() * 3, ph: rnd() * 6.28, sp: 1.5 + rnd() * 3, warm: false });
  }

  // ---------------- front: the town, the ground, the houses you land on ----------------
  g = context(out.front);
  const gy = groundY(shift);
  townRow(g, P, rnd, out, gy - 12, 26, 52, 0.68, 0.7);
  townRow(g, P, rnd, out, gy + (shift.ground === 'water' ? 4 : 0), 26, 58, 0.5);
  if (shift.ground === 'quay') quay(g, P, rnd);
  if (shift.ground === 'beach') beach(g, P, rnd);
  if (shift.ground === 'water') nearWater(g, P, rnd, out);
  // each building casts a soft shadow away from the sun
  const sl = sunLeft(P);
  for (const b of shift.blocks) if (!b.move && ['house', 'kiosk', 'beacon', 'lighthouse', 'mast', 'windmill'].includes(b.style)) {
    const sx = sl ? b.x + b.w : b.x - 9, gr = g.createLinearGradient(sl ? sx : sx + 9, 0, sl ? sx + 9 : sx, 0);
    gr.addColorStop(0, rgba(P.shade, 0.32)); gr.addColorStop(1, rgba(P.shade, 0));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(sl ? sx : sx + 9, b.y + 4); g.lineTo(sl ? sx + 9 : sx, b.y + 10); g.lineTo(sl ? sx + 9 : sx, gy); g.lineTo(sl ? sx : sx + 9, gy); g.closePath(); g.fill();
  }
  let idx = 0;
  for (const b of shift.blocks) {
    if (b.move) {
      const c = canvas((b.w + MOVER_PAD * 2) * Z, (b.h + MOVER_PAD * 2 + 10) * Z), mg = context(c);
      mg.translate(MOVER_PAD - b.x, MOVER_PAD - b.y);
      if (b.style === 'ferry') paintFerry(mg, b, P);
      else paintCabin(mg, b, P, idx++);
      if (b.pad !== undefined) padSign(mg, b.x + b.w / 2, b.y, b.pad, P);
      out.movers.push({ block: b, canvas: c, ox: -MOVER_PAD, oy: -MOVER_PAD });
    } else if (b.style === 'house') paintHouse(g, b, P, rnd, idx++, out);
    else if (b.style === 'kiosk') paintKiosk(g, b, P, rnd);
    else if (b.style === 'beacon') paintTower(g, b, P, false, out);
    else if (b.style === 'lighthouse') paintTower(g, b, P, true, out);
    else if (b.style === 'mast') paintMast(g, b, P);
    else if (b.style === 'deck') paintDeck(g, b, P);
    else if (b.style === 'pier') paintPier(g, b, P, rnd);
    else if (b.style === 'windmill') paintWindmill(g, b, P);
  }
  for (const line of shift.lines ?? []) washingLine(g, line, P);
  cloudCeiling(g, P, rnd);
  // pad signs; the view writes the numbers on them (a moving pad's sign is on its own canvas)
  for (const p of padsOf(shift).values()) if (!p.block.move) padSign(g, p.cx, p.y, p.id, P);

  // ---------------- vignette ----------------
  const v = out.vignette, vg = v.getContext('2d')!;
  const vr = vg.createRadialGradient(v.width / 2, v.height * 0.45, v.height * 0.35, v.width / 2, v.height * 0.5, v.width * 0.62);
  vr.addColorStop(0, 'rgba(0,0,0,0)'); vr.addColorStop(1, P.vig);
  vg.fillStyle = vr;
  vg.fillRect(0, 0, v.width, v.height);

  // ---------------- live pieces ----------------
  const evening = shift.tod === 'evening';
  const nClouds = shift.tod === 'afternoon' ? 6 : 4;
  for (let i = 0; i < nClouds; i++) {
    const w = (evening ? 40 : 26) + rnd() * 44, h = w * (evening ? 0.16 : 0.36);
    out.clouds.push({ canvas: cloudSprite(w, h, P, rnd, evening), w, h, x: rnd() * (GW + 80) - 40, y: 30 + rnd() * (P.hz - 80), vx: (1.2 + rnd() * 2.6) * (i % 3 === 0 ? 0.6 : 1), a: 0.55 + rnd() * 0.4 });
  }
  const PAIRS = [['#e2574a', '#ffe1a8'], ['#3f7fd0', '#ffffff'], ['#f2b134', '#c0392b'], ['#5fb38a', '#fff3d6'], ['#8f5fc0', '#ffd27a'], ['#f08aa0', '#ffffff'], ['#2fb3c0', '#ffe46a']];
  for (let i = 0; i < 7; i++) {
    const size = 4 + Math.pow(rnd(), 1.6) * 9, haze = clamp(0.7 - size / 16, 0.1, 0.62), [A, B] = PAIRS[i % PAIRS.length];
    out.balloons.push({ canvas: balloonSprite(size, A, B, P, haze), size, x: 10 + rnd() * (GW - 20), y: 34 + rnd() * (P.hz - 62 - size), vx: 0.6 + rnd() * 1.6, ph: rnd() * 6.28 });
  }
  out.balloons.sort((a, b) => a.size - b.size);
  for (let i = 0; i < 5; i++) out.birds.push({ x: rnd() * GW, y: 40 + rnd() * 70, vx: 3 + rnd() * 4, ph: rnd() * 6.28, s: 1.2 + rnd() * 0.9 });
  out.puffs = [0, 1, 2].map((i) => ({ canvas: cloudSprite(18 + i * 3, 9 + i, P, rnd, false), w: 18 + i * 3, h: 9 + i }));
  return out;
}

/** A pad's sign, hanging on the front under the roof's edge at (cx, top). */
function padSign(g: G, cx: number, top: number, id: number, P: Palette) {
  const w = id === 0 ? 19 : 12, x = Math.round(cx - w / 2), y = top + 7;
  g.fillStyle = rgba('#000000', 0.25); g.fillRect(x + 0.8, y + 0.8, w, 11);
  g.fillStyle = P.plateInk; roundRect(g, x - 0.75, y - 0.75, w + 1.5, 12.5, 2); g.fill();
  g.fillStyle = P.plate; roundRect(g, x, y, w, 11, 1.6); g.fill();
  g.fillStyle = P.woodDk; g.fillRect(cx - 3.5, y - 2.2, 0.6, 2.2); g.fillRect(cx + 2.9, y - 2.2, 0.6, 2.2);
}

// Cumulus: overlapping puffs, a shadow tone at the base, the body lifted off it, then sun-side highlights.
function cloudPuffs(w: number, h: number, rnd: Rnd) {
  const pts: [number, number, number][] = [], n = Math.max(2, Math.round(w / (h * 1.05)));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, r = h * (0.36 + 0.34 * Math.sin(Math.PI * u)) * (0.85 + rnd() * 0.3);
    pts.push([w * u + (rnd() - 0.5) * (w / n) * 0.4, h - r * 0.7, r]);
  }
  pts.push([w * (0.38 + rnd() * 0.2), h * 0.38, h * (0.42 + rnd() * 0.12)]);
  if (w > h * 2.6) pts.push([w * (0.62 + rnd() * 0.12), h * 0.5, h * (0.3 + rnd() * 0.1)]);
  return pts;
}
function paintCloud(g: G, x: number, y: number, w: number, h: number, P: Palette, rnd: Rnd) {
  const pts = cloudPuffs(w, h, rnd), lx = sunLeft(P) ? -1 : 1, under = P.sun.y > 90;
  g.save(); g.translate(x, y); g.beginPath(); g.rect(-h * 2, -h * 3, w + h * 4, h * 4); g.clip();
  g.fillStyle = P.cloudSh; for (const [cx, cy, r] of pts) circle(g, cx, cy, r);
  g.fillStyle = P.cloud; for (const [cx, cy, r] of pts) circle(g, cx + lx * r * 0.1, cy - r * 0.2, r * 0.86);
  g.globalAlpha = 0.75; g.fillStyle = P.cloudLt; for (const [cx, cy, r] of pts) circle(g, cx + lx * r * 0.32, cy - r * 0.4, r * 0.46);
  if (under) {
    g.globalAlpha = 0.6; g.fillStyle = P.rim;
    for (const [cx, cy, r] of pts) if (cy + r > h * 0.8) { g.beginPath(); g.ellipse(cx + lx * r * 0.2, h - 0.5, r * 0.7, 0.9, 0, 0, Math.PI * 2); g.fill(); }
  }
  g.restore();
}
/** A drifting cloud on its own canvas. Draw it with its top left at (x - h, y - h × 1.2). */
function cloudSprite(w: number, h: number, P: Palette, rnd: Rnd, streak: boolean) {
  const c = canvas((w + h * 2) * Z, h * 2.2 * Z), g = c.getContext('2d')!;
  g.setTransform(Z, 0, 0, Z, 0, 0);
  if (streak) paintStreak(g, h, h * 1.2, w, h, P, rnd);
  else paintCloud(g, h, h * 1.2, w, h * 0.95, P, rnd);
  return c;
}
// Sunset streaks: a few long soft lenses, lit along the underside by the low sun.
function paintStreak(g: G, x: number, y: number, w: number, h: number, P: Palette, rnd: Rnd) {
  for (let i = 0; i < 4; i++) {
    const cx = x + w * (0.2 + rnd() * 0.6), cy = y + h * (0.3 + rnd() * 0.5), rx = w * (0.25 + rnd() * 0.3), ry = h * (0.22 + rnd() * 0.25);
    const gr = g.createLinearGradient(0, cy - ry, 0, cy + ry);
    gr.addColorStop(0, rgba(P.cloudSh, 0.85)); gr.addColorStop(0.55, rgba(P.cloud, 0.9)); gr.addColorStop(1, rgba(P.rim, 0.95));
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
  }
}
// A festival balloon seen from afar: a teardrop envelope with curved gores, shaded round, hazed by distance.
function balloonShape(s: number) {
  const p = new Path2D();
  p.moveTo(-s * 0.13, s * 0.48);
  p.bezierCurveTo(-s * 0.62, s * 0.06, -s * 0.6, -s * 0.72, 0, -s * 0.72);
  p.bezierCurveTo(s * 0.6, -s * 0.72, s * 0.62, s * 0.06, s * 0.13, s * 0.48);
  p.closePath();
  return p;
}
function paintBalloon(g: G, s: number, A: string, B: string, P: Palette, haze: number) {
  const env = balloonShape(s), lx = sunLeft(P) ? -1 : 1;
  g.save(); g.clip(env);
  g.fillStyle = A; g.fillRect(-s, -s, s * 2, s * 2);
  g.fillStyle = B;
  for (const i of [-2, 0, 2]) { g.beginPath(); g.ellipse(i * s * 0.17, -s * 0.12, s * 0.085 * (1 - Math.abs(i) * 0.15), s * 0.95, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = rgba(B, 0.9); g.fillRect(-s, s * 0.22, s * 2, s * 0.06);
  const sh = g.createRadialGradient(lx * s * 0.25, -s * 0.38, s * 0.05, 0, -s * 0.1, s * 0.85);
  sh.addColorStop(0, 'rgba(255,255,255,0.35)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)'); sh.addColorStop(1, rgba(P.shade, 0.5));
  g.fillStyle = sh; g.fillRect(-s, -s, s * 2, s * 2);
  g.restore();
  g.strokeStyle = rgba(P.shade, 0.55); g.lineWidth = 0.3; g.stroke(env);
  g.strokeStyle = rgba(P.woodDk, 0.8); g.lineWidth = 0.22;
  g.beginPath(); g.moveTo(-s * 0.12, s * 0.48); g.lineTo(-s * 0.07, s * 0.66); g.moveTo(s * 0.12, s * 0.48); g.lineTo(s * 0.07, s * 0.66); g.stroke();
  g.fillStyle = P.wood; g.fillRect(-s * 0.09, s * 0.65, s * 0.18, s * 0.13);
  g.fillStyle = rgba(P.woodDk, 0.7); g.fillRect(-s * 0.09, s * 0.74, s * 0.18, s * 0.04);
  if (haze > 0) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(P.haze, haze); g.fillRect(-s, -s, s * 2, s * 2); g.globalCompositeOperation = 'source-over'; }
}
/** A far balloon on its own canvas, centred on the balloon. */
function balloonSprite(s: number, A: string, B: string, P: Palette, haze: number) {
  const c = canvas(s * 1.4 * Z, s * 1.6 * Z), g = c.getContext('2d')!;
  g.setTransform(Z, 0, 0, Z, s * 0.7 * Z, s * 0.78 * Z);
  paintBalloon(g, s, A, B, P, haze);
  return c;
}
function headland(g: G, P: Palette, rnd: Rnd, x0: number, x1: number, base: number, hgt: number, town: boolean) {
  g.fillStyle = mix(P.far, P.haze, 0.25);
  g.beginPath(); g.moveTo(x0, base);
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u, h = hgt * Math.sin(Math.PI * Math.min(1, u * 1.25)) * (0.85 + rnd() * 0.15);
    g.lineTo(x, base - h);
  }
  g.lineTo(x1, base); g.closePath(); g.fill();
  if (!town) return;
  for (let i = 0; i < 26; i++) {
    const u = 0.12 + rnd() * 0.62, x = x0 + (x1 - x0) * u, h = hgt * Math.sin(Math.PI * Math.min(1, u * 1.25)) * 0.8, w = 2 + rnd() * 2.4, y = base - h + rnd() * h * 0.7;
    g.fillStyle = mix(pick(rnd, P.houses), P.haze, 0.55); g.fillRect(x, y, w, 2 + rnd() * 1.5);
    g.fillStyle = mix(P.roof, P.haze, 0.55); g.fillRect(x - 0.2, y - 0.7, w + 0.4, 0.8);
    if (P.lit && rnd() < 0.5) { g.fillStyle = rgba(P.glassLt, 0.9); g.fillRect(x + w * 0.4, y + 0.8, 0.5, 0.5); }
  }
  const lx = x0 + (x1 - x0) * 0.78, ly = base - hgt * 0.55;
  g.fillStyle = mix('#ffffff', P.haze, 0.35); g.fillRect(lx, ly - 9, 1.6, 9);
  g.fillStyle = mix(P.awB, P.haze, 0.35); g.fillRect(lx, ly - 6, 1.6, 1.2); g.fillRect(lx, ly - 2.6, 1.6, 1.2);
  g.fillStyle = rgba(P.glassLt, 0.9); g.fillRect(lx + 0.2, ly - 10.4, 1.2, 1.2);
}
interface WindowOpts { shutter?: string; shutters?: boolean; flowers?: boolean }
// A window with a frame, shutters, a sill and sometimes a flower box. Lit windows glow in the evening.
function windowAt(g: G, x: number, y: number, w: number, h: number, P: Palette, rnd: Rnd, haze: number, out: Painted, opts: WindowOpts = {}) {
  const lit = P.lit > 0 && rnd() < P.lit;
  const sh = opts.shutter ?? pick(rnd, P.shutter);
  g.fillStyle = mix(P.stone, P.haze, haze); g.fillRect(x - 0.6, y - 0.6, w + 1.2, h + 1.2);
  if (lit) {
    const gl = g.createLinearGradient(0, y, 0, y + h);
    gl.addColorStop(0, mix(mix(P.glassLt, '#ffffff', 0.3), P.haze, haze * 0.6)); gl.addColorStop(1, mix(P.glassLt, P.haze, haze * 0.6));
    g.fillStyle = gl; g.fillRect(x, y, w, h);
    out.windows.push({ x: x + w / 2, y: y + h / 2, w, a: 0.2 * (1 - haze) });
  } else {
    const gl = g.createLinearGradient(x, y, x + w, y + h);
    gl.addColorStop(0, mix(P.glassLt, P.haze, haze)); gl.addColorStop(0.45, mix(P.glass, P.haze, haze)); gl.addColorStop(1, mix(P.glass, P.shade, 0.3));
    g.fillStyle = gl; g.fillRect(x, y, w, h);
  }
  g.fillStyle = mix(P.stone, P.haze, haze); g.fillRect(x + w / 2 - 0.2, y, 0.4, h); g.fillRect(x, y + h * 0.45, w, 0.4);
  if (opts.shutters !== false) {
    g.fillStyle = mix(sh, P.haze, haze); g.fillRect(x - 0.6 - w * 0.42, y - 0.4, w * 0.42, h + 0.8); g.fillRect(x + w + 0.6, y - 0.4, w * 0.42, h + 0.8);
    g.fillStyle = rgba(P.shade, 0.25);
    for (let k = 0.6; k < h; k += 1.1) { g.fillRect(x - 0.6 - w * 0.42, y + k, w * 0.42, 0.25); g.fillRect(x + w + 0.6, y + k, w * 0.42, 0.25); }
  }
  g.fillStyle = mix(P.stone, P.haze, haze); g.fillRect(x - 1, y + h + 0.4, w + 2, 0.8);
  g.fillStyle = rgba(P.shade, 0.25); g.fillRect(x - 1, y + h + 1.2, w + 2, 0.4);
  if (opts.flowers) {
    g.fillStyle = mix(P.wood, P.haze, haze); g.fillRect(x - 0.5, y + h + 1.2, w + 1, 1.3);
    for (let k = 0; k < 6; k++) { g.fillStyle = mix(pick(rnd, ['#3f8a4a', '#2f6f3f']), P.haze, haze); circle(g, x + rnd() * w, y + h + 1, 0.55); }
    for (let k = 0; k < 4; k++) { g.fillStyle = mix(pick(rnd, ['#ffffff', '#ffd24a', '#ff7a8a', '#e2574a']), P.haze, haze); circle(g, x + rnd() * w, y + h + 0.7 - rnd() * 0.6, 0.4); }
  }
}
function facadeShade(g: G, x: number, y: number, w: number, h: number, P: Palette) {
  const lx = sunLeft(P);
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, rgba(lx ? '#ffffff' : P.shade, lx ? 0.12 : 0.18)); gr.addColorStop(0.5, rgba(P.shade, 0)); gr.addColorStop(1, rgba(lx ? P.shade : '#ffffff', lx ? 0.22 : 0.1));
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
/** A row of houses along `base`, hazed by distance; `sc` scales their size for the far row. */
function townRow(g: G, P: Palette, rnd: Rnd, out: Painted, base: number, hmin: number, hmax: number, haze: number, sc = 1) {
  let x = -10;
  while (x < GW + 6) {
    const w = (20 + Math.floor(rnd() * 20)) * sc, h = hmin + rnd() * (hmax - hmin), top = base - h;
    g.fillStyle = mix(pick(rnd, P.houses), P.haze, haze); g.fillRect(x, top, w, h + 20);
    facadeShade(g, x, top, w, h, P);
    const roof = mix(P.roof, P.haze, haze), kind = rnd();
    if (kind < 0.55) { // gable with tiles
      const rh = w * (0.28 + rnd() * 0.12);
      g.save(); g.beginPath(); g.moveTo(x - 1.5, top + 0.5); g.lineTo(x + w / 2, top - rh); g.lineTo(x + w + 1.5, top + 0.5); g.closePath(); g.fillStyle = roof; g.fill(); g.clip();
      g.fillStyle = rgba(P.shade, 0.18); for (let k = top - rh; k < top + 1; k += 1.6) g.fillRect(x - 2, k, w + 4, 0.35);
      g.fillStyle = rgba(sunLeft(P) ? '#ffffff' : P.shade, 0.16); g.fillRect(sunLeft(P) ? x - 2 : x + w / 2, top - rh, w / 2 + 2, rh + 1);
      g.restore();
      if (rnd() < 0.6) { const cx = x + w * (0.2 + rnd() * 0.5); g.fillStyle = mix(P.stoneDk, P.haze, haze); g.fillRect(cx, top - rh * 0.85, 2.2, rh * 0.6); g.fillStyle = roof; g.fillRect(cx - 0.3, top - rh * 0.88, 2.8, 0.7); }
    } else if (kind < 0.85) { // flat with a parapet
      g.fillStyle = mix(P.stone, P.haze, haze); g.fillRect(x - 0.6, top - 1.6, w + 1.2, 1.8);
      g.fillStyle = rgba(P.shade, 0.25); g.fillRect(x, top + 0.2, w, 0.6);
    } else { // a little tower with a dome
      g.fillStyle = roof; g.beginPath(); g.ellipse(x + w / 2, top, w * 0.32, w * 0.3, 0, Math.PI, 0); g.fill();
      g.fillStyle = mix(P.stone, P.haze, haze); g.fillRect(x + w / 2 - 0.3, top - w * 0.3 - 2.4, 0.6, 2.4);
    }
    const ww = 3.2 * sc, wh = 4.6 * sc, cols = Math.max(1, Math.floor((w - 4 * sc) / (8 * sc))), gap = (w - cols * ww) / (cols + 1);
    for (let wy = top + 5 * sc; wy < base - 9 * sc; wy += 10 * sc) for (let c = 0; c < cols; c++) {
      windowAt(g, x + gap + c * (ww + gap), wy, ww, wh, P, rnd, haze, out, { shutters: sc > 0.8 && rnd() < 0.5, flowers: sc > 0.8 && rnd() < 0.2 });
    }
    x += w + (rnd() < 0.3 ? 2 + rnd() * 6 : 0);
  }
  const ao = g.createLinearGradient(0, base - 14, 0, base);
  ao.addColorStop(0, rgba(P.shade, 0)); ao.addColorStop(1, rgba(P.shade, 0.35));
  g.fillStyle = ao; g.fillRect(0, base - 14, GW, 14);
}
function awning(g: G, x: number, y: number, w: number, P: Palette, deep = 5) {
  const n = Math.max(2, Math.round(w / 4)), sw = w / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? P.awB : P.awA; g.fillRect(x + i * sw, y, sw + 0.05, deep);
    g.beginPath(); g.arc(x + i * sw + sw / 2, y + deep, sw / 2, 0, Math.PI); g.fill();
  }
  const sh = g.createLinearGradient(0, y, 0, y + deep + sw / 2);
  sh.addColorStop(0, 'rgba(255,255,255,0.2)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, rgba(P.shade, 0.3));
  g.fillStyle = sh; g.fillRect(x, y, w, deep + sw / 2);
  g.fillStyle = rgba(P.shade, 0.35); g.fillRect(x, y, w, 0.5);
  g.fillStyle = rgba(P.shade, 0.22);
  for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x + i * sw + sw / 2, y + deep + sw / 2 + 1.2, sw / 2, 0, Math.PI); g.fill(); }
}
/** A numbered house: a wall in the pad's own colour, a stone cornice to land on, windows, and a shop with an awning. */
function paintHouse(g: G, b: Block, P: Palette, rnd: Rnd, idx: number, out: Painted) {
  const { x, y, w, h } = b, gyb = y + h;
  g.fillStyle = P.pads[idx % P.pads.length]; g.fillRect(x, y, w, h);
  // render texture: soft blotches and a few bricks showing through
  for (let i = 0; i < (w * h) / 26; i++) {
    g.fillStyle = rgba(rnd() < 0.5 ? '#ffffff' : P.shade, +(0.03 + rnd() * 0.04).toFixed(3));
    g.beginPath(); g.ellipse(x + rnd() * w, y + rnd() * h, 1 + rnd() * 3, 0.6 + rnd() * 1.6, 0, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 3; i++) {
    const bx = x + 3 + rnd() * (w - 10), by = y + 20 + rnd() * Math.max(1, h - 30);
    g.fillStyle = rgba(P.roof, 0.35); for (let k = 0; k < 3; k++) g.fillRect(bx + (k % 2) * 1.6, by + k * 1.3, 3, 0.9);
  }
  facadeShade(g, x, y, w, h, P);
  // roof terrace: a stone cornice with a lit top edge and a shadow under it
  g.fillStyle = P.stone; g.fillRect(x - 1, y, w + 2, 3.2);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 1, y, w + 2, 0.6);
  g.fillStyle = rgba(P.stoneDk, 0.8); g.fillRect(x - 1, y + 2.6, w + 2, 0.6);
  for (let k = x + 1; k < x + w; k += 3) { g.fillStyle = P.stone; g.fillRect(k, y + 3.2, 1.6, 1.2); g.fillStyle = rgba(P.shade, 0.3); g.fillRect(k, y + 4.1, 1.6, 0.3); }
  g.fillStyle = rgba(P.shade, 0.22); g.fillRect(x, y + 4.4, w, 1.6);
  // windows below the sign
  const shutter = P.shutter[idx % P.shutter.length];
  const cols = Math.max(1, Math.floor((w - 6) / 11)), gap = (w - cols * 4.4) / (cols + 1);
  const shop = h > 34, top0 = y + 22, bottom = gyb - (shop ? 20 : 6);
  for (let wy = top0; wy + 6 < bottom; wy += 13) for (let c = 0; c < cols; c++) windowAt(g, x + gap + c * (4.4 + gap), wy, 4.4, 6.2, P, rnd, 0, out, { shutter, flowers: rnd() < 0.55 });
  if (!shop) for (let c = 0; c < cols; c++) if (c % 2 === 0) windowAt(g, x + gap + c * (4.4 + gap), y + 20 > gyb - 9 ? gyb - 9 : y + 20, 4.4, 4.4, P, rnd, 0, out, { shutter, shutters: false });
  if (shop) {
    const sy = gyb - 15;
    const inside = g.createLinearGradient(0, sy, 0, gyb);
    inside.addColorStop(0, mix(P.wood, P.shade, 0.4)); inside.addColorStop(1, P.woodDk);
    g.fillStyle = inside; g.fillRect(x + 3, sy, w - 6, 15);
    if (P.lit) {
      const lg = g.createLinearGradient(0, sy, 0, gyb);
      lg.addColorStop(0, rgba(P.glassLt, 0.9)); lg.addColorStop(1, rgba(P.glassLt, 0.35));
      g.fillStyle = lg; g.fillRect(x + 4, sy + 2, w - 8, 10);
      out.windows.push({ x: x + w / 2, y: sy + 7, w: w - 8, a: 0.22 });
    } else {
      g.fillStyle = rgba(P.glassLt, 0.55); g.fillRect(x + 4, sy + 2, w - 8, 10);
      g.fillStyle = rgba('#ffffff', 0.35);
      for (let k = x + 6; k < x + w - 6; k += 7) { g.beginPath(); g.moveTo(k, sy + 12); g.lineTo(k + 3, sy + 2); g.lineTo(k + 4.2, sy + 2); g.lineTo(k + 1.2, sy + 12); g.fill(); }
    }
    for (let k = 0; k < Math.floor((w - 10) / 5); k++) { g.fillStyle = pick(rnd, ['#e2574a', '#ffd27a', '#8fd0ff', '#ffffff', '#7ac27a']); g.fillRect(x + 6 + k * 5, sy + 9.5, 2.4, 2.4); }
    g.fillStyle = P.woodDk; g.fillRect(x + 3, sy + 12, w - 6, 3);
    g.fillStyle = P.plank; g.fillRect(x + 3, sy + 12, w - 6, 0.8);
    awning(g, x + 1, sy - 6, w - 2, P, 4.5);
  }
  // ground contact shadow and edges
  const ao = g.createLinearGradient(0, gyb - 10, 0, gyb);
  ao.addColorStop(0, rgba(P.shade, 0)); ao.addColorStop(1, rgba(P.shade, 0.3));
  g.fillStyle = ao; g.fillRect(x, gyb - 10, w, 10);
  g.fillStyle = rgba(P.shade, 0.35); g.fillRect(x + w - 0.6, y + 3.2, 0.6, h - 3.2);
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y + 3.2, 0.5, h - 3.2);
  g.strokeStyle = rgba(P.shade, 0.7); g.lineWidth = 0.5; g.strokeRect(x - 1, y, w + 2, 3.2);
  g.beginPath(); g.moveTo(x, y + 3.2); g.lineTo(x, gyb); g.moveTo(x + w, y + 3.2); g.lineTo(x + w, gyb); g.stroke();
}
/** The gas stand on the quay: a wooden kiosk with gas bottles behind the counter. */
function paintKiosk(g: G, b: Block, P: Palette, rnd: Rnd) {
  const { x, y, w, h } = b;
  g.fillStyle = P.plank; g.fillRect(x, y, w, h);
  for (let k = x; k < x + w; k += 3) {
    g.fillStyle = rgba(rnd() < 0.5 ? '#ffffff' : P.shade, 0.12); g.fillRect(k, y + 3, 3, h - 3);
    g.fillStyle = rgba(P.woodDk, 0.5); g.fillRect(k, y + 3, 0.3, h - 3);
  }
  facadeShade(g, x, y, w, h, P);
  g.fillStyle = P.woodDk; g.fillRect(x - 1, y, w + 2, 2.6); g.fillStyle = P.plankLt; g.fillRect(x - 1, y, w + 2, 0.6);
  g.fillStyle = mix(P.woodDk, P.shade, 0.3); g.fillRect(x + 3, y + 19, w - 6, h - 21);
  for (let i = 0; i < Math.floor((w - 8) / 5); i++) {
    const bx = x + 5 + i * 5, by = y + 20.5;
    g.fillStyle = i % 2 ? '#e9e4dc' : '#d4483c'; roundRect(g, bx, by, 3.6, h - 23, 1.2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(bx + 0.6, by + 0.8, 0.6, h - 25);
    g.fillStyle = '#555'; g.fillRect(bx + 1.2, by - 0.8, 1.2, 0.9);
  }
  awning(g, x - 1, y + 2.6, w + 2, P, 3.5);
  g.fillStyle = rgba(P.shade, 0.3); g.fillRect(x, y + h - 2, w, 2);
}
/** A banded round tower with a lamp room: the harbour beacon, or the lighthouse when `big`. */
function paintTower(g: G, b: Block, P: Palette, big: boolean, out: Painted) {
  const { x, y, w, h } = b, cx = x + w / 2;
  const band = big ? 14 : 10;
  for (let k = y + 12; k < y + h; k += band) { g.fillStyle = Math.round((k - y - 12) / band) % 2 ? P.awB : '#fbf6ee'; g.fillRect(x + 1, k, w - 2, Math.min(band, y + h - k)); }
  const lx = sunLeft(P);
  const cyl = g.createLinearGradient(x, 0, x + w, 0);
  cyl.addColorStop(0, rgba(P.shade, lx ? 0.05 : 0.4)); cyl.addColorStop(lx ? 0.3 : 0.7, 'rgba(255,255,255,0.25)'); cyl.addColorStop(1, rgba(P.shade, lx ? 0.45 : 0.05));
  g.fillStyle = cyl; g.fillRect(x + 1, y + 12, w - 2, h - 12);
  for (let k = y + 22; k < y + h - 10; k += big ? 22 : 18) { g.fillStyle = P.glass; g.fillRect(cx - 1, k, 2, 3); g.fillStyle = P.stone; g.fillRect(cx - 1.4, k + 3, 2.8, 0.5); }
  // gallery, lamp room and cap
  g.fillStyle = P.woodDk; g.fillRect(x, y + 10, w, 2.2); g.fillStyle = rgba('#ffffff', 0.4); g.fillRect(x, y + 10, w, 0.5);
  for (let k = x + 0.6; k < x + w; k += 1.6) { g.fillStyle = P.woodDk; g.fillRect(k, y + 7.4, 0.4, 2.6); }
  g.fillStyle = P.woodDk; g.fillRect(x, y + 7.2, w, 0.5);
  const lamp = g.createLinearGradient(0, y + 3, 0, y + 10);
  lamp.addColorStop(0, '#fff8d8'); lamp.addColorStop(1, P.lit ? '#ffcf7a' : '#d8ecff');
  g.fillStyle = lamp; g.fillRect(x + 3, y + 3.2, w - 6, 4.2);
  g.fillStyle = P.woodDk; for (let k = x + 3; k <= x + w - 3; k += (w - 6) / 3) g.fillRect(k - 0.2, y + 3.2, 0.4, 4.2);
  g.fillStyle = P.awB; g.beginPath(); g.moveTo(x + 1.5, y + 3.4); g.quadraticCurveTo(cx, y - 1.4, x + w - 1.5, y + 3.4); g.closePath(); g.fill();
  g.fillStyle = rgba('#ffffff', 0.3); g.beginPath(); g.ellipse(cx - w * 0.15, y + 1.6, w * 0.18, 0.6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = P.woodDk; g.fillRect(cx - 0.3, y - 0.2, 0.6, 1.4);
  out.beam = [cx, y + 5.3];
  // a stone base, and a door on the lighthouse
  g.fillStyle = P.stone; g.fillRect(x - 1, y + h - 7, w + 2, 7);
  g.fillStyle = rgba(P.stoneDk, 0.7);
  for (let k = 0; k < 3; k++) for (let j = 0; j < w + 2; j += 3) g.fillRect(x - 1 + j + (k % 2) * 1.5, y + h - 7 + k * 2.3, 0.3, 2.3);
  g.fillRect(x - 1, y + h - 4.7, w + 2, 0.3); g.fillRect(x - 1, y + h - 2.4, w + 2, 0.3);
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x - 1, y + h - 7, w + 2, 0.4);
  if (big) { g.fillStyle = P.woodDk; roundRect(g, cx - 2, y + h - 12, 4, 12, 1.8); g.fill(); g.fillStyle = rgba(P.plankLt, 0.5); g.fillRect(cx - 1.4, y + h - 10.5, 0.4, 9); }
}
function paintMast(g: G, b: Block, P: Palette) {
  const { x, y, w, h } = b;
  const m = g.createLinearGradient(x, 0, x + w, 0);
  m.addColorStop(0, P.woodDk); m.addColorStop(0.4, P.plank); m.addColorStop(1, P.woodDk);
  g.fillStyle = m; g.fillRect(x + 1, y, w - 2, h);
  for (let k = y + 8; k < y + h; k += 16) {
    g.fillStyle = rgba(P.woodDk, 0.6); g.fillRect(x + 0.5, k, w - 1, 1.6);
    g.fillStyle = rgba('#ffffff', 0.2); g.fillRect(x + 0.5, k, w - 1, 0.4);
  }
  g.strokeStyle = rgba(P.plankLt, 0.8); g.lineWidth = 0.45;
  g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(x + 1, y + 14 + k * 1.2); g.lineTo(x + w - 1, y + 15 + k * 1.2); } g.stroke();
}
function paintDeck(g: G, b: Block, P: Palette) {
  const { x, y, w, h } = b;
  g.fillStyle = P.plank; g.fillRect(x, y, w, h);
  g.fillStyle = P.plankLt; g.fillRect(x, y, w, 0.8);
  g.fillStyle = rgba(P.woodDk, 0.6); for (let k = x + 4; k < x + w; k += 5) g.fillRect(k, y + 0.8, 0.35, h - 0.8);
  g.fillStyle = P.woodDk; g.fillRect(x, y + h - 1.2, w, 1.2);
  g.strokeStyle = P.woodDk; g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(x + 4, y + h); g.lineTo(x + w / 2 - 3, y + h + 8); g.moveTo(x + w - 4, y + h); g.lineTo(x + w / 2 + 3, y + h + 8); g.stroke();
}
function paintPier(g: G, b: Block, P: Palette, rnd: Rnd) {
  const { y } = b, x0 = b.x, x1 = b.x + b.w;
  for (let px = x0 + 6; px < x1; px += 26) {
    const pg = g.createLinearGradient(px, 0, px + 4, 0);
    pg.addColorStop(0, P.wood); pg.addColorStop(1, P.woodDk);
    g.fillStyle = pg; g.fillRect(px, y + 5, 4, GH - y);
    g.fillStyle = rgba(P.seaHi, 0.25); g.fillRect(px - 1, 214 + (px % 3), 6, 0.5);
  }
  g.strokeStyle = rgba(P.woodDk, 0.9); g.lineWidth = 0.8;
  g.beginPath();
  for (let px = x0 + 6; px + 26 < x1; px += 26) { g.moveTo(px + 4, y + 7); g.lineTo(px + 26, y + 18); g.moveTo(px + 26, y + 7); g.lineTo(px + 4, y + 18); }
  g.stroke();
  g.fillStyle = P.plank; g.fillRect(x0, y, b.w, 6);
  for (let px = x0; px < x1; px += 7) {
    g.fillStyle = rgba(rnd() < 0.5 ? '#ffffff' : P.woodDk, 0.12); g.fillRect(px, y + 0.8, 7, 4.6);
    g.fillStyle = rgba(P.woodDk, 0.6); g.fillRect(px, y + 0.8, 0.35, 5);
  }
  g.fillStyle = P.plankLt; g.fillRect(x0, y, b.w, 0.8);
  g.fillStyle = P.woodDk; g.fillRect(x0, y + 5, b.w, 1.2);
}
/** A whitewashed windmill tower, tapering, with a door, two windows and a domed cap. The sails are drawn live. */
function paintWindmill(g: G, b: Block, P: Palette) {
  const { x, y, w, h } = b, cx = x + w / 2, top = w * 0.32;
  const body = g.createLinearGradient(x, 0, x + w, 0);
  const lx = sunLeft(P);
  body.addColorStop(0, lx ? '#fbf6ee' : mix('#fbf6ee', P.shade, 0.35)); body.addColorStop(1, lx ? mix('#fbf6ee', P.shade, 0.35) : '#fbf6ee');
  g.fillStyle = body;
  g.beginPath(); g.moveTo(cx - top, y + 4); g.lineTo(cx + top, y + 4); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
  g.strokeStyle = rgba(P.shade, 0.6); g.lineWidth = 0.5; g.stroke();
  for (let k = y + 14; k < y + h - 4; k += 9) { g.fillStyle = rgba(P.stoneDk, 0.18); g.fillRect(x + 2 + (k - y) * 0.06, k, w - 4 - (k - y) * 0.12, 0.4); }
  for (const wy of [y + 26, y + 50]) { g.fillStyle = P.glass; roundRect(g, cx - 2, wy, 4, 5, 1.6); g.fill(); g.fillStyle = P.woodDk; g.fillRect(cx - 2.4, wy + 5, 4.8, 0.6); }
  g.fillStyle = P.woodDk; roundRect(g, cx - 3, y + h - 11, 6, 11, 2.6); g.fill();
  g.fillStyle = rgba(P.plankLt, 0.5); g.fillRect(cx - 2.2, y + h - 9.5, 0.4, 8);
  g.fillStyle = P.roof; g.beginPath(); g.moveTo(cx - top - 2, y + 5); g.quadraticCurveTo(cx, y - 6, cx + top + 2, y + 5); g.closePath(); g.fill();
  g.fillStyle = rgba('#ffffff', 0.25); g.beginPath(); g.ellipse(cx - 3, y - 0.5, 3, 0.8, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = P.woodDk; g.fillRect(cx - top - 2, y + 4.4, top * 2 + 4, 1);
}
/** A little ferry: a deck with rails at the ends over a red and white hull, and a lifebuoy. */
function paintFerry(g: G, b: Block, P: Palette) {
  const { x, y, w, h } = b, tint = (c: string) => mix(c, P.shade, 0.15);
  g.fillStyle = tint('#c0392b');
  g.beginPath(); g.moveTo(x - 2, y + 4); g.lineTo(x + w + 4, y + 4); g.lineTo(x + w - 4, y + h); g.lineTo(x + 6, y + h); g.closePath(); g.fill();
  g.fillStyle = tint('#f4efe6'); g.fillRect(x - 1, y + 4, w + 4, 8);
  g.fillStyle = tint('#2a4f7a'); g.fillRect(x, y + 12, w + 2, 1.4);
  for (let k = x + 8; k < x + w - 4; k += 9) { g.fillStyle = P.glass; circle(g, k, y + 8, 1.4); g.fill(); }
  g.fillStyle = '#ffffff'; circle(g, x + w - 6, y + 18, 3); g.fill();
  g.fillStyle = tint('#c0392b'); circle(g, x + w - 6, y + 18, 1.6); g.fill();
  g.fillStyle = P.plank; g.fillRect(x - 2, y, w + 6, 4);
  g.fillStyle = P.plankLt; g.fillRect(x - 2, y, w + 6, 0.8);
  g.fillStyle = rgba(P.woodDk, 0.6); for (let k = x + 2; k < x + w + 4; k += 5) g.fillRect(k, y + 0.8, 0.35, 3.2);
  g.fillStyle = P.woodDk;
  for (const rx of [x - 1, x + w + 2]) { g.fillRect(rx, y - 4, 0.8, 4); }
  g.fillRect(x - 1, y - 4, 4, 0.7); g.fillRect(x + w - 1, y - 4, 4, 0.7);
  g.fillStyle = rgba('#ffffff', 0.35); g.fillRect(x + 6, y + h - 1, w - 10, 0.6);
}
/** A big wheel's cabin: a little painted box with windows, hung level from its pivot. */
function paintCabin(g: G, b: Block, P: Palette, idx: number) {
  const { x, y, w, h } = b, cx = x + w / 2;
  g.strokeStyle = P.woodDk; g.lineWidth = 0.7;
  g.beginPath(); g.moveTo(cx, y - 3); g.lineTo(x + 3, y); g.moveTo(cx, y - 3); g.lineTo(x + w - 3, y); g.stroke();
  g.fillStyle = P.woodDk; circle(g, cx, y - 3, 1.3); g.fill();
  g.fillStyle = P.pads[idx % P.pads.length]; roundRect(g, x, y + 2, w, h - 2, 2.5); g.fill();
  facadeShade(g, x, y + 2, w, h - 2, P);
  g.fillStyle = P.stone; g.fillRect(x - 1, y, w + 2, 2.6);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 1, y, w + 2, 0.6);
  g.fillStyle = rgba(P.shade, 0.5); g.fillRect(x, y + h - 1.4, w, 1.4);
  g.strokeStyle = rgba(P.shade, 0.7); g.lineWidth = 0.5; g.strokeRect(x - 1, y, w + 2, 2.6);
}
/** A washing line between two houses, with pegs; the sheets on it are drawn live. */
function washingLine(g: G, line: [number, number, number, number], P: Palette) {
  g.strokeStyle = rgba(P.plateInk, 0.85); g.lineWidth = 0.45;
  g.beginPath();
  for (let i = 0; i <= 30; i++) { const u = i / 30, x = line[0] + (line[2] - line[0]) * u, y = sagAt(line, u); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.stroke();
  g.fillStyle = P.woodDk;
  for (const [x, y] of [[line[0], line[1]], [line[2], line[3]]]) g.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
}
/** Cobbles along the harbour wall, with puddles that catch the sky. */
function quay(g: G, P: Palette, rnd: Rnd) {
  const y = 212;
  g.fillStyle = P.groundDk; g.fillRect(0, y, GW, GH - y);
  for (let row = 0; row < 6; row++) {
    const ry = y + 3.4 + row * 2.4, off = (row % 2) * 2.2;
    for (let cx = -off; cx < GW; cx += 4.4) {
      const t = rnd();
      g.fillStyle = mix(P.ground, t < 0.5 ? P.groundLt : P.groundDk, 0.25 + rnd() * 0.3); roundRect(g, cx + 0.3, ry + 0.3, 3.8, 1.9, 0.8); g.fill();
      g.fillStyle = rgba('#ffffff', 0.16); g.fillRect(cx + 0.8, ry + 0.5, 2.2, 0.35);
    }
  }
  for (let i = 0; i < 5; i++) {
    const px = rnd() * GW, py = y + 7 + rnd() * 8;
    g.fillStyle = rgba(P.sky[2], 0.45); g.beginPath(); g.ellipse(px, py, 4 + rnd() * 6, 0.9, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = rgba('#ffffff', 0.3); g.fillRect(px - 2, py - 0.2, 2.5, 0.3);
  }
  g.fillStyle = P.stone; g.fillRect(0, y, GW, 3);
  for (let k = 0; k < GW; k += 9) { g.fillStyle = rgba(P.stoneDk, 0.7); g.fillRect(k, y, 0.4, 3); }
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, y, GW, 0.5);
  g.fillStyle = rgba(P.shade, 0.35); g.fillRect(0, y + 3, GW, 0.6);
}
/** Sand with ripples, shells and foam, and a sandcastle, a bucket and two starfish below the walking line. */
function beach(g: G, P: Palette, rnd: Rnd) {
  const y = 212;
  const sg = g.createLinearGradient(0, y, 0, GH);
  sg.addColorStop(0, P.groundLt); sg.addColorStop(1, P.ground);
  g.fillStyle = sg; g.fillRect(0, y, GW, GH - y);
  g.strokeStyle = rgba(P.groundDk, 0.55); g.lineWidth = 0.35;
  for (let i = 0; i < 26; i++) { const x = rnd() * GW, yy = y + 3 + rnd() * 12, w = 6 + rnd() * 14; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + w / 2, yy - 1, x + w, yy); g.stroke(); }
  for (let i = 0; i < 140; i++) { g.fillStyle = rgba(rnd() < 0.5 ? '#ffffff' : P.groundDk, 0.35); g.fillRect(rnd() * GW, y + rnd() * 16, 0.4, 0.4); }
  for (let i = 0; i < 6; i++) { const x = rnd() * GW, yy = y + 5 + rnd() * 9; g.fillStyle = pick(rnd, ['#ffe9e0', '#f7c6b8', '#fff8ea']); g.beginPath(); g.ellipse(x, yy, 1, 0.7, 0, Math.PI, 0); g.fill(); }
  const wet = g.createLinearGradient(0, y, 0, y + 4);
  wet.addColorStop(0, rgba(P.groundDk, 0.55)); wet.addColorStop(1, rgba(P.groundDk, 0));
  g.fillStyle = wet; g.fillRect(0, y, GW, 4);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= GW; x += 4) g.lineTo(x, y + 0.6 + Math.sin(x * 0.37) * 0.35 + rnd() * 0.3); g.lineTo(GW, y); g.closePath(); g.fill();
  const sx = 72, sy = y + 12;
  g.fillStyle = P.groundDk; g.fillRect(sx - 6, sy - 3, 12, 3); g.fillRect(sx - 5, sy - 6, 3, 3); g.fillRect(sx + 2, sy - 6, 3, 3); g.fillRect(sx - 1.5, sy - 8, 3, 5);
  g.fillStyle = P.groundLt; g.fillRect(sx - 6, sy - 3, 12, 0.5); g.fillRect(sx - 5, sy - 6, 3, 0.5); g.fillRect(sx + 2, sy - 6, 3, 0.5); g.fillRect(sx - 1.5, sy - 8, 3, 0.5);
  g.fillStyle = '#e2574a'; g.beginPath(); g.moveTo(sx, sy - 11); g.lineTo(sx + 2.4, sy - 10.2); g.lineTo(sx, sy - 9.4); g.fill();
  g.fillStyle = P.woodDk; g.fillRect(sx - 0.15, sy - 11, 0.3, 3);
  g.fillStyle = '#2f6fb0'; g.beginPath(); g.moveTo(sx + 9, sy - 4); g.lineTo(sx + 13, sy - 4); g.lineTo(sx + 12.4, sy); g.lineTo(sx + 9.6, sy); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(sx + 9.6, sy - 3.6, 0.5, 3.2);
  for (const [fx, fy] of [[40, y + 9], [330, y + 13]]) {
    g.fillStyle = '#f08a5a'; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.7 : 1.8; g.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r * 0.7); }
    g.closePath(); g.fill();
  }
}
/** The water under the pier; its glitter is drawn live. */
function nearWater(g: G, P: Palette, rnd: Rnd, out: Painted) {
  const y = 204;
  const wg = g.createLinearGradient(0, y, 0, GH);
  wg.addColorStop(0, rgba(P.sea[1], 0.5)); wg.addColorStop(1, rgba(P.sea[1], 0.9));
  g.fillStyle = wg; g.fillRect(0, y, GW, GH - y);
  for (let i = 0; i < 90; i++) out.waterGlints.push({ x: rnd() * GW, y: y + 2 + rnd() * (GH - y - 2), w: 1.5 + rnd() * 5, ph: rnd() * 6.28, sp: 1 + rnd() * 2.5, warm: rnd() < 0.6 });
}
/** The cloud ceiling along the top, in two banks either side of the gap. */
function cloudCeiling(g: G, P: Palette, rnd: Rnd) {
  const lx = sunLeft(P) ? -1 : 1, under = P.sun.y > 90;
  for (const [a, b] of [[-14, GATE.x0 + 4], [GATE.x1 - 4, GW + 14]]) {
    const pts: [number, number, number][] = [];
    for (let x = a + 2; x < b - 2; x += 10 + rnd() * 7) {
      const edge = Math.min(x - a, b - x), r = 7.5 + rnd() * 5.5 - (edge < 10 ? 3 : 0);
      pts.push([x, 22.5 - r * 0.92 - rnd() * 1.6, r]);
    }
    const n0 = pts.length;
    for (let i = 0; i + 1 < n0; i++) if (rnd() < 0.55) {
      const [x1, , r1] = pts[i], [x2, , r2] = pts[i + 1], r = Math.min(r1, r2) * 0.5;
      pts.push([(x1 + x2) / 2, 23 - r * 0.95, r]);
    }
    g.save(); g.beginPath(); g.rect(a - 10, -10, b - a + 20, 40); g.clip();
    g.fillStyle = P.cloudSh; g.fillRect(a, -5, b - a, 14); for (const [x, y, r] of pts) circle(g, x, y, r);
    g.fillStyle = P.cloud; g.fillRect(a, -5, b - a, 14); for (const [x, y, r] of pts) circle(g, x + lx * r * 0.08, y - r * (under ? 0.08 : 0.2), r * 0.86);
    for (const [x, y, r] of pts) {
      const gr = under
        ? g.createRadialGradient(x + lx * r * 0.2, y + r * 0.85, 0, x, y + r * 0.6, r * 1.05)
        : g.createRadialGradient(x + lx * r * 0.3, y - r * 0.5, 0, x, y - r * 0.3, r * 0.9);
      gr.addColorStop(0, rgba(under ? P.rim : P.cloudLt, 0.75)); gr.addColorStop(1, rgba(under ? P.rim : P.cloudLt, 0));
      g.fillStyle = gr; circle(g, x, y, r * 0.98);
    }
    const sh = g.createLinearGradient(0, 0, 0, 14);
    sh.addColorStop(0, rgba(P.cloudSh, 0.55)); sh.addColorStop(1, rgba(P.cloudSh, 0));
    // Shade only cloud: on this layer nothing else is painted this high, so the gap's sky stays clear.
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = sh; g.fillRect(a - 10, 0, b - a + 20, 14);
    g.restore();
  }
  // Close the very top of the gap with the banks' own cloud and shading. In play it sits under the HUD bar; on the
  // title it keeps a notch of bare sky out of the ceiling.
  // Its underside is scalloped like the banks' (fixed sizes, so the shift's seeded randoms are untouched).
  const x0 = GATE.x0 - 2, w = GATE.x1 - GATE.x0 + 4;
  g.fillStyle = P.cloudSh; g.fillRect(x0, -5, w, 14);
  for (let x = x0 + 2; x < x0 + w; x += 6) circle(g, x, 8.4, 3.6 + Math.sin(x) * 0.5);
  g.fillStyle = P.cloud; g.fillRect(x0, -5, w, 12.6);
  for (let x = x0 + 2; x < x0 + w; x += 6) circle(g, x + lx * 0.3, 7.6, 3.1 + Math.sin(x) * 0.5);
  const sh = g.createLinearGradient(0, 0, 0, 14);
  sh.addColorStop(0, rgba(P.cloudSh, 0.55)); sh.addColorStop(1, rgba(P.cloudSh, 0));
  g.save(); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = sh; g.fillRect(x0, 0, w, 14);
  g.restore();
}

/** A soft white dot fading to nothing: tinted and scaled for every glow. */
export function glowCanvas(size = 64) {
  const c = canvas(size, size), g = c.getContext('2d')!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}

/** One sun ray: a long thin wedge from its tip at the left edge's middle, fading along its length (game px `len`). */
export function rayCanvas(len: number, spread = 0.05) {
  const half = len * Math.sin(spread), c = canvas(len * Z, half * 2 * Z), g = context(c);
  const gr = g.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(0, half); g.lineTo(len, 0); g.lineTo(len, half * 2); g.closePath(); g.fill();
  return c;
}
