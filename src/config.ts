// Every fixed number the game uses. Gameplay numbers arrive with the milestones that use them (design/BUILD-PLAN.md).
import { ATTRACT } from './attract';

/**
 * The design screen in game pixels; the canvas renders at RENDER_SCALE times this. A demo only ever shows in a small
 * frame on Arcadia's TV, so it renders at half that, and its scenery paints four times faster.
 */
export const WIDTH = 416;
export const HEIGHT = 228;
export const RENDER_SCALE = ATTRACT ? 2 : 4;
/** The HUD's top bar, game px. */
export const BAR = 13;

/** The page's letterbox and the canvas's clear colour. */
export const BACKGROUND = '#1e1840';

export const FONT = '"Fredoka", system-ui, sans-serif';
export const FONT_TITLE = '"Mochiy Pop One", system-ui, sans-serif';

/** One sprite per slot in assets/sprites/<slot>.png: 16 px from tools/sprites.py, but the balloon and the patch are
 * drawn by tools/draw_sprites.py. */
export const SPRITES = ['balloon', 'tourist', 'courier', 'baker', 'gull', 'goose', 'plane', 'rocket', 'kite', 'coin', 'patch', 'gas'] as const;

/** The gap in the cloud ceiling that opens for the last fare, game px. */
export const GATE = { x0: 188, x1: 228 };

/** The balloon's collision box about its position, game px: half its width, the crown above, the basket below. */
export const HALF_WIDTH = 7;
export const CROWN = 12;
/** The basket's bottom sits this far below the balloon's position; the legs add LEGS_DROP more. */
export const BASKET_BOTTOM = 8;
export const LEGS_DROP = 3;

/** The HUD's zoom: half the game's, so its text and icons have twice the detail (HUD units are half a game px). */
export const HUD_SCALE = 2;

/** Flight, px and seconds. The burner heats the envelope, so lift follows the button with a lag. */
export const FLIGHT = {
  gravity: 62,
  /** Lift at full heat; an empty tank gives `gutter` of it. */
  lift: 160,
  gutter: 0.55,
  /** Heat rises toward 1 with this time constant while the burner is on, and falls toward 0 with the other. */
  heatUp: 0.16,
  heatDown: 0.3,
  /** Side fans, and the fans with the legs down (they trim the fans), and the vent. */
  side: 112,
  sideTrim: 42,
  vent: 45,
  /** Drag per second with the legs up, and down. */
  dragUp: 0.35,
  dragLegs: 0.9,
  maxSpeed: 150,
  /** Integration substeps per frame. */
  substeps: 3,
};

/** Landing grades by falling speed (px/s), and the speeds that hurt. */
export const LANDING = {
  feather: 22,
  soft: 45,
  bump: 75,
  /** Any impact at this speed or more pops the balloon. */
  pop: 115,
  /** A wall hit faster than this into the wall costs a patch; gentler touches are free. */
  scrape: 18,
  /** Sideways speed limits for a feather and a soft landing. */
  featherSide: 25,
  softSide: 40,
};

export const HULL = {
  patches: 3,
  /** Blinking and safe after a scrape, and after a respawn. */
  invulnerable: 1.2,
  respawnSafe: 2,
  /** Seconds from a pop to the next balloon on roof 1. */
  respawn: 1.8,
};

export const GAS = {
  max: 100,
  /** Burned per second aloft. */
  burn: 1.5,
  /** Filled per second at the gas stand, costing a coin per `perCoin` gas. With no coins it fills free to `freeTo`. */
  fill: 32,
  perCoin: 5,
  freeTo: 30,
  /** The gauge blinks and a beep sounds below this. */
  low: 20,
  /** A respawned balloon has at least this much. */
  respawnMin: 60,
};

export type FareKind = 'tourist' | 'courier' | 'baker';

/**
 * Each fare pays `FARES.base` plus a tip that drains while you carry it. Babble pitch (Hz) and speed set its voice.
 * A badge tells the kinds apart by shape: none, a double chevron (in a hurry) or a wave (fragile: a cake).
 */
export const KINDS: Record<FareKind, { name: string; tip: number; drain: number; pitch: number; rate: number; badge?: 'fast' | 'fragile' }> = {
  tourist: { name: 'TOURIST', tip: 30, drain: 1, pitch: 330, rate: 1 },
  courier: { name: 'COURIER', tip: 90, drain: 3, pitch: 420, rate: 1.5, badge: 'fast' },
  baker: { name: 'BAKER', tip: 50, drain: 1, pitch: 210, rate: 0.75, badge: 'fragile' },
};

export const FARES = {
  base: 10,
  /** A waiting fare gives up after this long, s. */
  patience: 24,
  /** The first fare appears this long into a shift, then one every `gap` s while there's room. */
  first: 1.2,
  gap: [2.2, 4.5] as [number, number],
  /** Tip multiplier by landing grade; a baker's feather doubles it, and a bump or scrape squashes the cake (×0). */
  grade: { FEATHER: 1.5, SOFT: 1, BUMP: 0.75 },
  bakerFeather: 2,
  /** Fares per shift before the last one asks to go up through the clouds. */
  quota: 6,
  /** The streak multiplier: ×2 from the 2nd clean delivery in a row, ×3 from the 4th, ×4 from the 6th. */
  streakEvery: 2,
  streakMax: 4,
  /** Passing a waiting fare faster than `fineSpeed` px/s, within this box, costs `fine` coins. */
  fine: 2,
  fineSpeed: 25,
  fineBox: { x: 10, y: 14 },
};

export const TEXT = {
  ink: '#fff7ec',
  dim: '#d6cde8',
  accent: '#ffb547',
  outline: '#2a2448',
};

/** Pickups: a lucky coin, and a sewing kit that mends a patch. Picked up within `radius` px of the balloon's middle,
 * `rise` px above its position. */
export const PICKUPS = { coin: 5, radius: 10, rise: 3 };

/** Hazards that cross on lanes warn first: an arrow at the edge they'll come in from, and a sound. */
export const LANES = { planeWarn: 1.5, geeseWarn: 1.4 };
/**
 * A firework fizzes for `warn` s with a dotted column, then climbs at `speed` px/s and bursts for `burst` s. The
 * burst's ring spreads at `ring` px/s, and it hits out to the ring, up to `reach` px.
 */
export const ROCKET = { warn: 1.2, speed: 170, burst: 0.35, ring: 40, reach: 14 };
/** The geese fly in a V: offsets of the three from the leader, px. */
export const GEESE: [number, number][] = [[0, 0], [12, -6], [12, 6]];

/** Seconds a banner (SHIFT CLEAR, THE CLOCK STRIKES) stays, and before the next shift loads. */
export const SHIFT_END = 3;

/**
 * A run: three balloons, and one more each time the purse reaches another 500 coins. The town clock strikes after
 * `day` seconds of a shift. Clearing a shift pays a third of a coin for every second left on the clock.
 */
export const RUN = { lives: 3, extraEvery: 500, day: 150, timeBonus: 1 / 3 };

/**
 * A market gull circles at `circle` rad/s; once rested `rest` s it dives at a balloon within range below it, after
 * hovering `warn` s, at `speed` px/s for `reach` px, then climbs back at `climb` px/s.
 */
export const DIVER = { circle: 1.4, warn: 0.75, speed: 120, reach: 90, climb: 45, rest: 3 };
