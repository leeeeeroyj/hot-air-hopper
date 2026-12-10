// Every fixed number the game uses. Gameplay numbers arrive with the milestones that use them (design/BUILD-PLAN.md).

/** The design screen in game pixels; the canvas renders at RENDER_SCALE times this. */
export const WIDTH = 416;
export const HEIGHT = 228;
export const RENDER_SCALE = 4;
/** The HUD's top bar, game px. */
export const BAR = 13;

/** The page's letterbox and the canvas's clear colour. */
export const BACKGROUND = '#1e1840';

export const FONT = '"DotGothic16", "Courier New", monospace';
export const FONT_TITLE = '"Mochiy Pop One", system-ui, sans-serif';

/** One 16 px sprite per slot, exported by tools/sprites.py to assets/sprites/<slot>.png. */
export const SPRITES = ['balloon', 'tourist', 'courier', 'baker', 'gull', 'goose', 'plane', 'rocket', 'kite', 'coin', 'patch', 'gas'] as const;

/** The gap in the cloud ceiling that opens for the last fare, game px. */
export const GATE = { x0: 188, x1: 228 };

/** The basket's bottom sits this far below the balloon sprite's centre; the legs add LEGS_DROP more. */
export const BASKET_BOTTOM = 8;
export const LEGS_DROP = 3;

export const TEXT = {
  ink: '#fff7ec',
  dim: '#d6cde8',
  accent: '#ffb547',
  outline: '#2a2448',
};
