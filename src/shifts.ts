// The shifts as data: one fixed screen each. These three are the concept sheet's samples (shifts 1, 5 and 11); the
// rest of the twelve arrive in milestone 4.
import { GATE, HEIGHT, WIDTH, type FareKind } from './config';
import type { TimeOfDay } from './palettes';

export type BlockStyle = 'house' | 'kiosk' | 'beacon' | 'lighthouse' | 'mast' | 'deck' | 'pier';

/** A solid box in game px. A block with `pad` is a numbered landing pad (0 is the gas stand). */
export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  style: BlockStyle;
  pad?: number;
}

export type Hazard =
  | { type: 'kite'; cx: number; cy: number; rx: number; ry: number; w: number; ax: number; ay: number }
  | { type: 'gull'; x0: number; x1: number; y: number; sp: number }
  | { type: 'plane'; y: number; sp: number; period: number; off: number }
  | { type: 'geese'; y: number; sp: number; period: number; off: number }
  | { type: 'rocket'; x: number; base: number; top: number; period: number; off: number };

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
  music: { tr: number; bpm: number };
  kinds: FareKind[];
  maxWait: number;
  blocks: Block[];
  /** Bunting: x0, y0, x1, y1 of each string. */
  strings: [number, number, number, number][];
  hazards: Hazard[];
  coins: [number, number][];
  patches: [number, number][];
}

export const SHIFTS: Shift[] = [
  {
    n: 1, name: 'HARBOUR WALL', tod: 'morning', ground: 'quay', seed: 17, cruise: 52, music: { tr: 0, bpm: 104 }, kinds: ['tourist', 'tourist', 'baker'], maxWait: 1,
    blocks: [
      { x: 14, y: 176, w: 70, h: 36, pad: 1, style: 'house' }, { x: 150, y: 140, w: 56, h: 72, pad: 2, style: 'house' },
      { x: 318, y: 110, w: 84, h: 102, pad: 3, style: 'house' }, { x: 238, y: 186, w: 44, h: 26, pad: 0, style: 'kiosk' },
      { x: 100, y: 96, w: 14, h: 116, style: 'beacon' },
    ],
    strings: [[2, 70, 100, 98], [114, 98, 150, 142], [206, 142, 318, 112], [402, 112, 414, 92]],
    hazards: [{ type: 'kite', cx: 216, cy: 100, rx: 18, ry: 7, w: 0.9, ax: 262, ay: 186 }, { type: 'kite', cx: 290, cy: 150, rx: 6, ry: 14, w: 1.2, ax: 300, ay: 212 }, { type: 'gull', x0: 20, x1: 90, y: 88, sp: 26 }],
    coins: [[124, 72], [298, 122], [44, 118]], patches: [[232, 152]],
  },
  {
    n: 5, name: 'LIGHTHOUSE POINT', tod: 'afternoon', ground: 'beach', seed: 994, cruise: 48, music: { tr: 5, bpm: 116 }, kinds: ['tourist', 'courier', 'tourist'], maxWait: 2,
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
    n: 11, name: 'FIREWORK PIER', tod: 'evening', ground: 'water', seed: 1971, cruise: 44, music: { tr: -2, bpm: 96 }, kinds: ['tourist', 'courier', 'baker'], maxWait: 2,
    blocks: [
      { x: 0, y: 198, w: 416, h: 30, style: 'pier' }, { x: 20, y: 170, w: 50, h: 28, pad: 1, style: 'house' },
      { x: 176, y: 120, w: 48, h: 78, pad: 2, style: 'house' }, { x: 344, y: 150, w: 56, h: 48, pad: 3, style: 'house' },
      { x: 290, y: 104, w: 36, h: 6, pad: 0, style: 'deck' }, { x: 304, y: 110, w: 8, h: 88, style: 'mast' },
    ],
    strings: [[2, 60, 176, 122], [224, 122, 290, 104], [326, 104, 414, 80]],
    hazards: [{ type: 'rocket', x: 112, base: 198, top: 30, period: 5.2, off: 0.5 }, { type: 'rocket', x: 262, base: 198, top: 30, period: 6, off: 3.3 }, { type: 'geese', y: 70, sp: 40, period: 9, off: 2 }],
    coins: [[112, 126], [262, 60], [384, 112]], patches: [[140, 92]],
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
 * and the cloud ceiling, whose gap (`gate`) is solid until it opens. Drawn edges and collision edges are the same boxes.
 */
export interface Solid {
  x: number;
  y: number;
  w: number;
  h: number;
  pad?: number;
  gate?: boolean;
}

export function solidsOf(shift: Shift): Solid[] {
  const solids: Solid[] = shift.blocks.map(({ x, y, w, h, pad }) => ({ x, y, w, h, pad }));
  solids.push({ x: -20, y: 0, w: 22, h: HEIGHT }, { x: WIDTH - 2, y: 0, w: 22, h: HEIGHT });
  if (shift.ground !== 'water') solids.push({ x: 0, y: 212, w: WIDTH, h: 30 });
  solids.push({ x: 0, y: -20, w: GATE.x0, h: 42 }, { x: GATE.x1, y: -20, w: WIDTH - GATE.x1, h: 42 }, { x: GATE.x0, y: -20, w: GATE.x1 - GATE.x0, h: 42, gate: true });
  return solids;
}
