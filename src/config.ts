// Every fixed number the game uses. Gameplay numbers arrive with the milestones that use them (design/BUILD-PLAN.md).

/** The design screen in game pixels; the canvas renders at RENDER_SCALE times this. */
export const WIDTH = 416;
export const HEIGHT = 228;
export const RENDER_SCALE = 4;
/** The HUD's top bar, game px. */
export const BAR = 13;

/** The page's letterbox and the canvas's clear colour. */
export const BACKGROUND = '#1e1840';

export const FONT = '"Fredoka", system-ui, sans-serif';
export const FONT_TITLE = '"Mochiy Pop One", system-ui, sans-serif';

/** One 16 px sprite per slot, exported by tools/sprites.py to assets/sprites/<slot>.png. */
export const SPRITES = ['balloon', 'tourist', 'courier', 'baker', 'gull', 'goose', 'plane', 'rocket', 'kite', 'coin', 'patch', 'gas'] as const;

/** The gap in the cloud ceiling that opens for the last fare, game px. */
export const GATE = { x0: 188, x1: 228 };

/** The balloon's collision box about its centre, game px: half its width, the crown above, the basket below. */
export const HALF_WIDTH = 7;
export const CROWN = 8;
/** The basket's bottom sits this far below the balloon sprite's centre; the legs add LEGS_DROP more. */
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

/** Each fare pays `FARES.base` plus a tip that drains while you carry it. Babble pitch (Hz) and speed set its voice. */
export const KINDS: Record<FareKind, { name: string; tip: number; drain: number; pitch: number; rate: number }> = {
  tourist: { name: 'TOURIST', tip: 30, drain: 1, pitch: 330, rate: 1 },
  courier: { name: 'COURIER', tip: 90, drain: 3, pitch: 420, rate: 1.5 },
  baker: { name: 'BAKER', tip: 50, drain: 1, pitch: 210, rate: 0.75 },
};

export const FARES = {
  base: 10,
  /** A waiting fare gives up after this long, s. */
  patience: 24,
  /** The first fare appears this long into a shift, then one every `gap` s while there's room. */
  first: 1.2,
  gap: [2.2, 4.5] as [number, number],
  /** Tip multiplier by landing grade. */
  grade: { FEATHER: 1.5, SOFT: 1, BUMP: 0.75 },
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
