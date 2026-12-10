import type Phaser from 'phaser';
import { FONT, FONT_TITLE, RENDER_SCALE } from './config';

/**
 * Text in Fredoka (or Mochiy Pop One for titles), rasterised at the canvas's own resolution for the camera that
 * shows it (`zoom`), never scaled up from a small bitmap. `stroke` outlines it so it reads over the scenery;
 * `spacing` adds px between letters (Fredoka's capitals run together at small sizes under an outline).
 */
export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  str: string,
  size: number,
  color: string,
  { zoom = RENDER_SCALE, title = false, align = 'left' as 'left' | 'center' | 'right', stroke = '', strokeWidth = 0, spacing = 0 } = {},
) {
  const t = scene.add.text(x, y, str, {
    fontFamily: title ? FONT_TITLE : FONT,
    fontSize: `${size}px`,
    color,
    align,
    stroke,
    strokeThickness: strokeWidth,
    resolution: zoom,
    letterSpacing: spacing,
  });
  return t.setOrigin(align === 'center' ? 0.5 : align === 'right' ? 1 : 0, 0);
}
