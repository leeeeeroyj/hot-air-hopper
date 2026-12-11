// Milestone 1: the title over Harbour Wall, then each sample shift's scenery with the balloon parked on roof 1.
// Usage: node tools/m1-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm1-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5401, debugPort: 9601, width: 1664, height: 912 });
const { evaluate, until, shot, tap, click, check, done } = t;
const game = `__hotAirHopper`, scene = `${game}.scene.getScene('game')`;
const SPRITES = ['balloon', 'tourist', 'courier', 'baker', 'gull', 'goose', 'plane', 'rocket', 'kite', 'coin', 'patch', 'gas'];

await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await sleep(1500);
await shot('1-title');
check('title scene runs', true);
check('Mochiy Pop One and Fredoka loaded', await evaluate(`document.fonts.check('16px "Mochiy Pop One"') && document.fonts.check('16px "Fredoka"')`));
// A loaded face can still lack glyphs (a wrong subset). If it draws every character itself, its text measures the same
// whatever the fallback; any character it lacks comes from the fallback and changes the width.
const widths = await evaluate(`(() => { const c = document.createElement('canvas').getContext('2d'); const w = (f, s) => { c.font = f; return c.measureText(s).width; };
  const latin = 'HOT AIR HOPPER Harbour Wall 0123456789 · × … – “”';
  return { text: [w('16px "Fredoka", monospace', latin), w('16px "Fredoka", serif', latin)], mochiy: [w('16px "Mochiy Pop One", monospace', latin), w('16px "Mochiy Pop One", serif', latin)] }; })()`);
check('both fonts draw their own letters', widths.text[0] === widths.text[1] && widths.mochiy[0] === widths.mochiy[1], JSON.stringify(widths));
// Library sprites are 16 × 16; the balloon and the patch are drawn by tools/draw_sprites.py at their own sizes.
const SIZES = { balloon: [16, 22], patch: [10, 10] };
check('every sprite loaded at its size', await evaluate(`${JSON.stringify(SPRITES)}.every((k) => { const i = ${game}.textures.get(k).getSourceImage(), [w, h] = ${JSON.stringify(SIZES)}[k] ?? [16, 16]; return i.width === w && i.height === h; })`));
const layers = await evaluate(`${game}.textures.getTextureKeys().filter((k) => /^bd\\d+-(back|front|vignette)$/.test(k)).map((k) => { const i = ${game}.textures.get(k).getSourceImage(); return k + ' ' + i.width + 'x' + i.height; })`);
check('the title paints Harbour Wall at the render scale (1664 × 912)', layers.length === 3 && layers.every((l) => l.endsWith('1664x912')), JSON.stringify(layers));

// Enter starts the game on shift 1 with the balloon parked on roof 1, legs down.
await tap('Enter');
await until(() => evaluate(`${game}.scene.isActive('game') && !${game}.scene.isActive('title')`));
const b = await evaluate(`({ ...${scene}.balloon, shift: ${scene}.shiftIndex })`);
check('Enter starts shift 1 with the balloon on roof 1, legs down', b.shift === 0 && b.x === 49 && b.y === 165 && b.gear, JSON.stringify(b));
const basket = await evaluate(`(() => { const s = ${scene}; return s.view.basket; })()`);
const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
check('the legs take the basket\'s colours: a lighter tone with a darker edge', basket.main !== basket.dark && lum(basket.dark) < lum(basket.main) && lum(basket.main) > 45, JSON.stringify(basket));
await sleep(600);
await shot('2-shift1-banner');
await sleep(2600);
await shot('3-shift1');

// The other two sample shifts (5 and 11) paint too, and swapping shifts frees the old scenery's textures.
const count = () => evaluate(`${game}.textures.getTextureKeys().filter((k) => k.startsWith('bd')).length`);
const n1 = await count();
for (const [i, name] of [[4, 'shift5'], [10, 'shift11']]) {
  await evaluate(`${scene}.loadShift(${i})`);
  await sleep(3200);
  await shot(`4-${name}`);
  const s = await evaluate(`({ i: ${scene}.shiftIndex, ...${scene}.balloon })`);
  check(`shift index ${i} loads, balloon on its roof 1`, s.i === i && s.gear, JSON.stringify(s));
}
const n2 = await count();
check('textures from replaced scenery are freed', n2 <= n1 + 2, `${n1} -> ${n2}`);
console.log(`fps (headless, SwiftShader): ${await evaluate(`Math.round(${game}.loop.actualFps)`)}`);

// Esc pauses and Esc again goes back to the title (since milestone 4); a click on the title starts again.
await tap('Escape');
await sleep(300);
await tap('Escape');
await until(() => evaluate(`${game}.scene.isActive('title') && !${game}.scene.isActive('game')`), 5000)
  .then(() => check('Esc pauses, and Esc again returns to the title', true), () => check('Esc pauses, and Esc again returns to the title', false));
await sleep(500);
await click(832, 456);
await until(() => evaluate(`${game}.scene.isActive('game')`), 5000)
  .then(() => check('a click on the title starts the game', true), () => check('a click on the title starts the game', false));
done();
