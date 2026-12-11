// The shifts as data: one fixed screen each, twelve over the festival day, each with its own trick (the concept
// sheet's list). Shifts 1, 5 and 11 are the sheet's samples.
import { GATE, HEIGHT, WIDTH, type FareKind } from './config';
import type { TimeOfDay } from './palettes';

export type BlockStyle = 'house' | 'kiosk' | 'beacon' | 'lighthouse' | 'mast' | 'deck' | 'pier' | 'windmill' | 'ferry' | 'cabin';

/**
 * How a block moves, from where it's placed: `sway` drifts it side to side and bobs it (the ferry); `wheel` carries it
 * round a circle, hanging level under its pivot (a big wheel's cabin). Periods in s.
 */
export type Motion =
  | { type: 'sway'; ax: number; px: number; ay: number; py: number }
  | { type: 'wheel'; cx: number; cy: number; r: number; period: number; a0: number };

/** A solid box in game px. A block with `pad` is a numbered landing pad (0 is the gas stand). */
export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  style: BlockStyle;
  pad?: number;
  move?: Motion;
}

/** Where a block's top left is `t` s into the shift. */
export function blockAt(b: Block, t: number): { x: number; y: number } {
  const m = b.move;
  if (!m) return { x: b.x, y: b.y };
  if (m.type === 'sway') return { x: b.x + m.ax * Math.sin((2 * Math.PI * t) / m.px), y: b.y + m.ay * Math.sin((2 * Math.PI * t) / m.py) };
  const a = m.a0 + (2 * Math.PI * t) / m.period;
  return { x: m.cx + m.r * Math.cos(a) - b.w / 2, y: m.cy + m.r * Math.sin(a) + 3 };
}

export type Hazard =
  | { type: 'kite'; cx: number; cy: number; rx: number; ry: number; w: number; ax: number; ay: number }
  | { type: 'gull'; x0: number; x1: number; y: number; sp: number }
  | { type: 'plane'; y: number; sp: number; period: number; off: number }
  | { type: 'geese'; y: number; sp: number; period: number; off: number }
  | { type: 'rocket'; x: number; base: number; top: number; period: number; off: number }
  /** A market gull: circles, and diving at the balloon when it comes within `range`, after a squawk. */
  | { type: 'diver'; cx: number; cy: number; r: number; range: number; off: number }
  /** A sheet pegged on a washing line, top at y; a gust billows it. */
  | { type: 'sheet'; x: number; y: number; w: number; h: number }
  /** A windmill's four sails turning about (cx, cy) at `w` rad/s. */
  | { type: 'sails'; cx: number; cy: number; len: number; w: number }
  /** A stunt plane looping round an ellipse once every `period` s; `dir` 1 or -1. */
  | { type: 'stunt'; cx: number; cy: number; rx: number; ry: number; period: number; a0: number; dir: number };

/** A gust across a shift: it blows every `period` s after `warn` s of warning, for `dur` s, at `force` px/s². */
export interface Gust { period: number; off: number; warn: number; dur: number; force: number }

/** The sea at the bottom of a shift: its surface at `y`, rising to `high` and back with the tide if there is one. */
export interface Water { y: number; tide?: { high: number; period: number; off: number } }

export interface Shift {
  n: number;
  name: string;
  tod: TimeOfDay;
  /** What lies under the town: a stone quay, a beach, or the sea under a pier. */
  ground: 'quay' | 'beach' | 'water';
  /** Seeds the painted backdrop, so a shift always looks the same. */
  seed: number;
  /** Height the pilot cruises at between pads, game px. */
  cruise: number;
  /** The band plays its time of day's song `tr` semitones from that song's key, at `bpm`. */
  music: { tr: number; bpm: number };
  kinds: FareKind[];
  maxWait: number;
  blocks: Block[];
  /** Bunting: x0, y0, x1, y1 of each string. */
  strings: [number, number, number, number][];
  hazards: Hazard[];
  coins: [number, number][];
  patches: [number, number][];
  /** Washing lines: x0, y0, x1, y1 of each, drawn sagging like the bunting. */
  lines?: [number, number, number, number][];
  gust?: Gust;
  water?: Water;
  /** The last shift: clearing it ends the festival in fireworks. */
  finale?: boolean;
}

/** A sagging string's height at fraction `u` along it: the bunting's and the washing lines' curve. */
export function sagAt([x0, y0, x1, y1]: [number, number, number, number], u: number) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  return y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * (6 + len * 0.04);
}

/** A sheet hanging from `line` at x, its top on the line. */
function sheet(line: [number, number, number, number], x: number, w: number, h: number): Hazard {
  return { type: 'sheet', x, y: Math.round(sagAt(line, (x + w / 2 - line[0]) / (line[2] - line[0]))) - 1, w, h };
}

/** The tide's height `t` s into a shift: low at the surface's own y, high at `tide.high`. */
export function waterAt(w: Water, t: number) {
  if (!w.tide) return w.y;
  const u = t / w.tide.period + w.tide.off;
  return w.y + (w.tide.high - w.y) * (0.5 - 0.5 * Math.cos(2 * Math.PI * u));
}

const LINE_A: [number, number, number, number] = [70, 156, 168, 128];
const LINE_B: [number, number, number, number] = [218, 140, 340, 124];
/** The air show's band: its loops last eight beats. */
const AIR_BPM = 120;

export const SHIFTS: Shift[] = [
  {
    n: 1, name: 'HARBOUR WALL', tod: 'morning', ground: 'quay', seed: 17, cruise: 52, music: { tr: 0, bpm: 104 }, kinds: ['tourist', 'tourist', 'baker'], maxWait: 1,
    blocks: [
      { x: 14, y: 176, w: 70, h: 36, pad: 1, style: 'house' }, { x: 150, y: 140, w: 56, h: 72, pad: 2, style: 'house' },
      { x: 318, y: 110, w: 84, h: 102, pad: 3, style: 'house' }, { x: 238, y: 186, w: 44, h: 26, pad: 0, style: 'kiosk' },
      { x: 100, y: 96, w: 14, h: 116, style: 'beacon' },
    ],
    strings: [[2, 70, 100, 104], [114, 104, 150, 142], [206, 142, 318, 112], [402, 112, 414, 92]],
    hazards: [{ type: 'kite', cx: 216, cy: 100, rx: 18, ry: 7, w: 0.9, ax: 262, ay: 186 }, { type: 'kite', cx: 290, cy: 150, rx: 6, ry: 14, w: 1.2, ax: 300, ay: 212 }, { type: 'gull', x0: 20, x1: 90, y: 88, sp: 26 }],
    coins: [[124, 72], [298, 122], [44, 118]], patches: [[232, 152]],
  },
  {
    n: 2, name: 'FISH MARKET', tod: 'morning', ground: 'quay', seed: 233, cruise: 50, music: { tr: 2, bpm: 106 }, kinds: ['tourist', 'tourist', 'courier'], maxWait: 2,
    blocks: [
      { x: 16, y: 160, w: 60, h: 52, pad: 1, style: 'house' }, { x: 196, y: 140, w: 52, h: 72, pad: 2, style: 'house' },
      { x: 330, y: 124, w: 72, h: 88, pad: 3, style: 'house' }, { x: 120, y: 186, w: 44, h: 26, pad: 0, style: 'kiosk' },
      { x: 290, y: 104, w: 14, h: 108, style: 'beacon' },
    ],
    strings: [[2, 86, 16, 162], [76, 162, 196, 142], [248, 142, 290, 112], [304, 112, 330, 126], [402, 126, 414, 100]],
    hazards: [{ type: 'diver', cx: 120, cy: 80, r: 20, range: 70, off: 2 }, { type: 'diver', cx: 262, cy: 66, r: 18, range: 70, off: 5 }, { type: 'gull', x0: 330, x1: 400, y: 100, sp: 24 }],
    coins: [[150, 120], [262, 112], [50, 120]], patches: [[370, 72]],
  },
  {
    n: 3, name: 'WASHING LINES', tod: 'morning', ground: 'quay', seed: 4711, cruise: 54, music: { tr: -2, bpm: 104 }, kinds: ['tourist', 'baker', 'tourist'], maxWait: 2,
    blocks: [
      { x: 14, y: 150, w: 56, h: 62, pad: 1, style: 'house' }, { x: 168, y: 118, w: 50, h: 94, pad: 2, style: 'house' },
      { x: 340, y: 104, w: 62, h: 108, pad: 3, style: 'house' }, { x: 262, y: 186, w: 44, h: 26, pad: 0, style: 'kiosk' },
    ],
    strings: [[2, 90, 14, 152], [218, 118, 340, 104], [402, 106, 414, 86]],
    lines: [LINE_A, LINE_B],
    gust: { period: 12, off: 4, warn: 1.6, dur: 2.6, force: 50 },
    hazards: [sheet(LINE_A, 82, 12, 16), sheet(LINE_A, 124, 14, 18), sheet(LINE_B, 238, 14, 18), sheet(LINE_B, 296, 12, 16), { type: 'gull', x0: 236, x1: 320, y: 78, sp: 22 }],
    coins: [[110, 104], [280, 106], [40, 112]], patches: [[200, 76]],
  },
  {
    n: 4, name: 'FERRY SLIP', tod: 'morning', ground: 'water', seed: 808, cruise: 50, music: { tr: 3, bpm: 108 }, kinds: ['tourist', 'courier', 'baker'], maxWait: 2,
    blocks: [
      { x: 0, y: 198, w: 236, h: 30, style: 'pier' }, { x: 16, y: 160, w: 54, h: 38, pad: 1, style: 'house' },
      { x: 84, y: 172, w: 40, h: 26, pad: 0, style: 'kiosk' }, { x: 140, y: 116, w: 50, h: 82, pad: 2, style: 'house' },
      { x: 244, y: 168, w: 8, h: 44, style: 'mast' },
      { x: 300, y: 178, w: 64, h: 28, pad: 3, style: 'ferry', move: { type: 'sway', ax: 22, px: 16, ay: 2, py: 3.2 } },
    ],
    strings: [[2, 84, 16, 162], [70, 162, 140, 118], [190, 118, 244, 168]],
    water: { y: 206 },
    hazards: [{ type: 'kite', cx: 212, cy: 78, rx: 16, ry: 6, w: 0.8, ax: 226, ay: 198 }, { type: 'gull', x0: 262, x1: 400, y: 118, sp: 26 }],
    coins: [[110, 124], [330, 96], [40, 112]], patches: [[262, 144]],
  },
  {
    n: 5, name: 'LIGHTHOUSE POINT', tod: 'afternoon', ground: 'beach', seed: 994, cruise: 48, music: { tr: 0, bpm: 116 }, kinds: ['tourist', 'courier', 'tourist'], maxWait: 2,
    blocks: [
      { x: 18, y: 168, w: 54, h: 44, pad: 1, style: 'house' }, { x: 176, y: 124, w: 50, h: 88, pad: 2, style: 'house' },
      { x: 340, y: 146, w: 62, h: 66, pad: 3, style: 'house' }, { x: 112, y: 80, w: 20, h: 132, style: 'lighthouse' },
      { x: 278, y: 100, w: 36, h: 6, pad: 0, style: 'deck' }, { x: 292, y: 106, w: 8, h: 106, style: 'mast' },
    ],
    strings: [[2, 64, 112, 88], [226, 126, 278, 102], [314, 102, 414, 82]],
    hazards: [{ type: 'plane', y: 70, sp: 130, period: 7, off: 3 }, { type: 'gull', x0: 236, x1: 282, y: 160, sp: 22 }],
    coins: [[150, 70], [258, 158], [384, 112]], patches: [[62, 120]],
  },
  {
    n: 6, name: 'SANDCASTLE BEACH', tod: 'afternoon', ground: 'beach', seed: 6262, cruise: 50, music: { tr: -2, bpm: 112 }, kinds: ['tourist', 'baker', 'courier'], maxWait: 2,
    blocks: [
      { x: 18, y: 150, w: 54, h: 62, pad: 1, style: 'house' }, { x: 200, y: 120, w: 48, h: 92, pad: 2, style: 'house' },
      { x: 330, y: 192, w: 50, h: 20, pad: 3, style: 'house' },
      { x: 110, y: 140, w: 36, h: 6, pad: 0, style: 'deck' }, { x: 124, y: 146, w: 8, h: 66, style: 'mast' },
    ],
    strings: [[2, 72, 18, 152], [72, 152, 110, 142], [248, 122, 330, 194]],
    water: { y: 222, tide: { high: 186, period: 46, off: 0 } },
    hazards: [
      { type: 'kite', cx: 280, cy: 122, rx: 10, ry: 12, w: 1, ax: 292, ay: 212 }, { type: 'kite', cx: 166, cy: 86, rx: 18, ry: 6, w: 0.8, ax: 176, ay: 212 },
      { type: 'plane', y: 58, sp: 130, period: 9, off: 4 },
    ],
    coins: [[300, 160], [168, 150], [60, 112]], patches: [[236, 80]],
  },
  {
    n: 7, name: 'WINDMILL HILL', tod: 'afternoon', ground: 'quay', seed: 7007, cruise: 52, music: { tr: 2, bpm: 116 }, kinds: ['courier', 'tourist', 'baker'], maxWait: 2,
    blocks: [
      { x: 16, y: 164, w: 56, h: 48, pad: 1, style: 'house' }, { x: 100, y: 112, w: 46, h: 100, pad: 2, style: 'house' },
      { x: 192, y: 122, w: 30, h: 90, style: 'windmill' }, { x: 300, y: 128, w: 56, h: 84, pad: 3, style: 'house' },
      { x: 362, y: 186, w: 44, h: 26, pad: 0, style: 'kiosk' },
    ],
    strings: [[2, 80, 16, 166], [72, 166, 100, 114], [356, 130, 414, 104]],
    hazards: [
      { type: 'sails', cx: 207, cy: 120, len: 44, w: 0.5 }, { type: 'gull', x0: 300, x1: 400, y: 94, sp: 24 },
      { type: 'kite', cx: 58, cy: 100, rx: 14, ry: 8, w: 0.9, ax: 80, ay: 212 },
    ],
    coins: [[207, 60], [160, 150], [256, 150]], patches: [[330, 90]],
  },
  {
    n: 8, name: 'AIR SHOW', tod: 'afternoon', ground: 'beach', seed: 8118, cruise: 52, music: { tr: 0, bpm: AIR_BPM }, kinds: ['tourist', 'courier', 'courier'], maxWait: 2,
    blocks: [
      { x: 16, y: 168, w: 54, h: 44, pad: 1, style: 'house' }, { x: 150, y: 140, w: 48, h: 72, pad: 2, style: 'house' },
      { x: 252, y: 186, w: 44, h: 26, pad: 0, style: 'kiosk' }, { x: 340, y: 120, w: 62, h: 92, pad: 3, style: 'house' },
    ],
    strings: [[2, 84, 16, 170], [70, 170, 150, 142], [198, 142, 252, 188], [296, 188, 340, 122]],
    hazards: [
      { type: 'stunt', cx: 112, cy: 80, rx: 34, ry: 28, period: (8 * 60) / AIR_BPM, a0: 0, dir: 1 },
      { type: 'stunt', cx: 276, cy: 76, rx: 34, ry: 28, period: (8 * 60) / AIR_BPM, a0: Math.PI, dir: -1 },
      { type: 'kite', cx: 222, cy: 150, rx: 8, ry: 10, w: 1.1, ax: 226, ay: 212 },
    ],
    coins: [[112, 80], [276, 76], [222, 108]], patches: [[60, 120]],
  },
  {
    n: 9, name: 'PROMENADE', tod: 'evening', ground: 'quay', seed: 9090, cruise: 48, music: { tr: 0, bpm: 92 }, kinds: ['tourist', 'baker', 'baker'], maxWait: 2,
    blocks: [
      { x: 16, y: 166, w: 56, h: 46, pad: 1, style: 'house' }, { x: 104, y: 100, w: 14, h: 112, style: 'beacon' },
      { x: 160, y: 124, w: 52, h: 88, pad: 2, style: 'house' }, { x: 250, y: 186, w: 44, h: 26, pad: 0, style: 'kiosk' },
      { x: 330, y: 140, w: 70, h: 72, pad: 3, style: 'house' },
    ],
    strings: [[2, 70, 16, 168], [72, 168, 104, 108], [118, 108, 160, 126], [212, 126, 250, 188], [294, 188, 330, 142], [400, 142, 414, 120]],
    hazards: [{ type: 'geese', y: 66, sp: 40, period: 8, off: 1 }, { type: 'geese', y: 92, sp: 46, period: 10, off: 5.5 }, { type: 'gull', x0: 220, x1: 320, y: 112, sp: 24 }],
    coins: [[140, 80], [300, 120], [380, 100]], patches: [[220, 60]],
  },
  {
    n: 10, name: 'BIG WHEEL', tod: 'evening', ground: 'water', seed: 1010, cruise: 46, music: { tr: 2, bpm: 94 }, kinds: ['tourist', 'courier', 'baker'], maxWait: 2,
    blocks: [
      { x: 0, y: 198, w: 416, h: 30, style: 'pier' }, { x: 16, y: 168, w: 54, h: 30, pad: 1, style: 'house' },
      { x: 86, y: 172, w: 40, h: 26, pad: 0, style: 'kiosk' },
      { x: 251, y: 113, w: 34, h: 14, pad: 2, style: 'cabin', move: { type: 'wheel', cx: 222, cy: 110, r: 46, period: 40, a0: 0 } },
      { x: 159, y: 113, w: 34, h: 14, pad: 3, style: 'cabin', move: { type: 'wheel', cx: 222, cy: 110, r: 46, period: 40, a0: Math.PI } },
      { x: 380, y: 90, w: 20, h: 108, style: 'lighthouse' },
    ],
    strings: [[2, 70, 16, 170], [300, 196, 380, 98], [400, 98, 414, 74]],
    hazards: [{ type: 'rocket', x: 330, base: 198, top: 40, period: 7, off: 2 }, { type: 'gull', x0: 300, x1: 368, y: 120, sp: 22 }, { type: 'geese', y: 46, sp: 40, period: 10, off: 4 }],
    coins: [[222, 110], [140, 120], [330, 140]], patches: [[50, 110]],
  },
  {
    n: 11, name: 'FIREWORK PIER', tod: 'evening', ground: 'water', seed: 1971, cruise: 44, music: { tr: 0, bpm: 96 }, kinds: ['tourist', 'courier', 'baker'], maxWait: 2,
    blocks: [
      { x: 0, y: 198, w: 416, h: 30, style: 'pier' }, { x: 20, y: 170, w: 50, h: 28, pad: 1, style: 'house' },
      { x: 176, y: 120, w: 48, h: 78, pad: 2, style: 'house' }, { x: 344, y: 150, w: 56, h: 48, pad: 3, style: 'house' },
      { x: 290, y: 104, w: 36, h: 6, pad: 0, style: 'deck' }, { x: 304, y: 110, w: 8, h: 88, style: 'mast' },
    ],
    strings: [[2, 60, 176, 122], [224, 122, 290, 104], [326, 104, 414, 80]],
    hazards: [{ type: 'rocket', x: 112, base: 198, top: 30, period: 5.2, off: 0.5 }, { type: 'rocket', x: 262, base: 198, top: 30, period: 6, off: 3.3 }, { type: 'geese', y: 70, sp: 40, period: 9, off: 2 }],
    coins: [[112, 126], [262, 60], [384, 112]], patches: [[140, 92]],
  },
  {
    n: 12, name: 'GRAND FINALE', tod: 'evening', ground: 'water', seed: 1212, cruise: 44, music: { tr: 2, bpm: 100 }, kinds: ['courier', 'baker', 'tourist'], maxWait: 2, finale: true,
    blocks: [
      { x: 0, y: 198, w: 416, h: 30, style: 'pier' }, { x: 18, y: 168, w: 52, h: 30, pad: 1, style: 'house' },
      { x: 160, y: 128, w: 46, h: 70, pad: 2, style: 'house' }, { x: 262, y: 108, w: 36, h: 6, pad: 0, style: 'deck' },
      { x: 276, y: 114, w: 8, h: 84, style: 'mast' }, { x: 340, y: 138, w: 60, h: 60, pad: 3, style: 'house' },
    ],
    strings: [[2, 70, 18, 170], [70, 170, 160, 130], [206, 130, 262, 110], [298, 110, 340, 140], [400, 140, 414, 118]],
    hazards: [
      { type: 'rocket', x: 110, base: 198, top: 30, period: 5.5, off: 1 }, { type: 'rocket', x: 236, base: 198, top: 30, period: 6.5, off: 3.8 },
      { type: 'rocket', x: 316, base: 198, top: 30, period: 7, off: 2.2 }, { type: 'geese', y: 52, sp: 40, period: 9, off: 2 },
      { type: 'plane', y: 74, sp: 130, period: 11, off: 6 }, { type: 'kite', cx: 380, cy: 100, rx: 10, ry: 8, w: 1, ax: 390, ay: 138 },
    ],
    coins: [[110, 140], [236, 150], [316, 120]], patches: [[200, 80]],
  },
];

/** A landing pad: the top of a numbered block. */
export interface Pad {
  id: number;
  block: Block;
  x0: number;
  x1: number;
  y: number;
  cx: number;
}

export function padsOf(shift: Shift): Map<number, Pad> {
  const pads = new Map<number, Pad>();
  for (const b of shift.blocks) if (b.pad !== undefined) pads.set(b.pad, { id: b.pad, block: b, x0: b.x, x1: b.x + b.w, y: b.y, cx: b.x + b.w / 2 });
  return pads;
}

/** The top of the walkable ground: the quay or beach, or the pier's deck over the water. */
export const groundY = (shift: Shift) => (shift.ground === 'water' ? 198 : 212);

/**
 * Everything the balloon can hit: the shift's blocks, the screen's sides, the ground (on water, the pier is a block),
 * the sea if there is one, and the cloud ceiling, whose gap (`gate`) is solid until it opens. Drawn edges and
 * collision edges are the same boxes.
 */
export interface Solid {
  x: number;
  y: number;
  w: number;
  h: number;
  pad?: number;
  gate?: boolean;
  /** The sea: touching it splashes, never lands. */
  water?: boolean;
  /** The block it follows, if that block moves. */
  block?: Block;
}

export function solidsOf(shift: Shift): Solid[] {
  const solids: Solid[] = shift.blocks.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, pad: b.pad, block: b.move ? b : undefined }));
  if (shift.water) solids.push({ x: 0, y: shift.water.y, w: WIDTH, h: 60, water: true });
  solids.push({ x: -20, y: 0, w: 22, h: HEIGHT }, { x: WIDTH - 2, y: 0, w: 22, h: HEIGHT });
  if (shift.ground !== 'water') solids.push({ x: 0, y: 212, w: WIDTH, h: 30 });
  solids.push({ x: 0, y: -20, w: GATE.x0, h: 42 }, { x: GATE.x1, y: -20, w: WIDTH - GATE.x1, h: 42 }, { x: GATE.x0, y: -20, w: GATE.x1 - GATE.x0, h: 42, gate: true });
  return solids;
}
