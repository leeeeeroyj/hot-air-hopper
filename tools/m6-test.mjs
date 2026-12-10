// Milestone 6: touch, with CDP touch emulation on a landscape phone. A tap starts the game in touch mode; the floating
// stick flies (up burns, the sides spin the fans, down vents) while the other thumb taps the legs; the LEGS button
// shows them; the II pauses and resumes and the speaker mutes, each a thumb-sized target; menus are tapped; the
// controls hide on menus; turning the phone upright pauses.
// Usage: node tools/m6-test.mjs <project-dir> <out-dir> [844x390 | 932x430]  (with no size, runs both)
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm6-out', size] = process.argv.slice(2);
const SIZES = { '844x390': [5407, 9607], '932x430': [5408, 9608] };
if (!size) {
  let ok = true;
  for (const s of Object.keys(SIZES)) {
    console.log(`=== ${s}`);
    ok = spawnSync(process.execPath, [fileURLToPath(import.meta.url), project, join(out, s), s], { stdio: 'inherit' }).status === 0 && ok;
  }
  process.exit(ok ? 0 : 1);
}
const [width, height] = size.split('x').map(Number), [port, debugPort] = SIZES[size];
const t = await session({ project, out, port, debugPort, width, height, touch: true, mobile: true });
const { evaluate, until, shot, press, move, lift, check, done, send } = t;
const game = `__hotAirHopper`, S = `${game}.scene.getScene('game')`, HUD = `${game}.scene.getScene('hud')`;
const T = `(await import('/src/touch.ts')).touchControls`;
const tapAt = async (x, y, f = 9) => {
  await press(f, x, y);
  await sleep(90);
  await lift(f);
  await sleep(250);
};
/** A point on the game, game px, in CSS px. */
const at = async (gx, gy) => evaluate(`(() => { const r = document.querySelector('#game canvas').getBoundingClientRect(), k = r.width / 416; return [r.left + ${gx} * k, r.top + ${gy} * k]; })()`);
const centre = (r) => [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];

await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await sleep(400);
const titleTexts = await evaluate(`${game}.scene.getScene('title').children.list.filter((o) => o.type === 'Text').map((o) => o.text)`);
check('the title says TAP TO START on a phone', titleTexts.includes('TAP TO START'), JSON.stringify(titleTexts));
await tapAt(width / 2, height / 2);
await until(() => evaluate(`${game}.scene.isActive('game') && !!${S}?.balloon && !${S}.leaving`));
await sleep(600);

// Touch mode from the start: the touch hint, the stick's ring at home and the LEGS button, all on screen.
const start = await evaluate(`(async () => {
  const s = ${S}, h = ${HUD}, t = ${T}, l = t.layout();
  const el = (k) => { const e = document.querySelector('[data-touch=' + k + ']'); if (!e) return null; const r = e.getBoundingClientRect(); return { shown: e.style.display !== 'none', x0: r.left, y0: r.top, x1: r.right, y1: r.bottom, down: e.dataset.down }; };
  return { device: s.device, hint: h.children.list.filter((o) => o.type === 'Text' && o.visible).map((o) => o.text).find((x) => x.includes('THUMB')) ?? null, ring: el('stick'), legs: el('legs'), pause: l.pause, speaker: l.speaker, gear: s.balloon.gear };
})()`);
check('a tap starts the game in touch mode, with the touch hint', start.device === 'touch' && !!start.hint, JSON.stringify({ device: start.device, hint: start.hint }));
const onScreen = (r) => r && r.shown && r.x0 >= 0 && r.y0 >= 0 && r.x1 <= width && r.y1 <= height;
check('the stick ring and the LEGS button show, on screen and apart', onScreen(start.ring) && onScreen(start.legs) && start.ring.x1 < start.legs.x0, JSON.stringify({ ring: start.ring, legs: start.legs }));
check('the LEGS button is thumb-sized and filled with the legs down', start.legs.x1 - start.legs.x0 >= 64 && start.legs.down === 'true' && start.gear, JSON.stringify(start.legs));
const size2 = (r) => [Math.round(r.x1 - r.x0), Math.round(r.y1 - r.y0)];
check('the II and speaker targets are at least 36 wide and 44 tall (CSS px)', [start.pause, start.speaker].every((r) => r.x1 - r.x0 >= 36 && r.y1 - r.y0 >= 44), JSON.stringify({ pause: size2(start.pause), speaker: size2(start.speaker) }));
await shot('1-start');

// Flying with the stick, the balloon high and alone in the sky, legs up so the fans bite.
await evaluate(`(() => { const s = ${S}; s.dev.calm(); s.fares.list = []; s.fares.closed = true; s.dev.place(208, 90, { gear: false, heat: 0.39, gas: 100, safe: 5 }); return 1; })()`);
const sx = width * 0.2, sy = height * 0.6;
await press(1, sx, sy);
await move(1, sx, sy - 45);
await sleep(300);
const burn = await evaluate(`({ burning: ${S}.balloon.burning, ring: document.querySelector('[data-touch=stick]').getBoundingClientRect().top })`);
check('the stick lands where the thumb does, and pushing it up fires the burner', burn.burning && burn.ring < height * 0.6, JSON.stringify(burn));
await move(1, sx - 45, sy);
await evaluate(`(() => { const b = ${S}.balloon; b.vx = 0; b.y = 90; return 1; })()`);
await sleep(500);
const fans = await evaluate(`({ vx: ${S}.balloon.vx, burning: ${S}.balloon.burning })`);
check('pushed left, the fans push it left (and the burner stops)', fans.vx < -10 && !fans.burning, JSON.stringify(fans));
await move(1, sx + 45, sy);
await evaluate(`(() => { const b = ${S}.balloon; b.vx = 0; b.y = 90; return 1; })()`);
await sleep(500);
check('pushed right, it goes right', (await evaluate(`${S}.balloon.vx`)) > 10);
await move(1, sx, sy + 45);
await sleep(150);
const vent = await evaluate(`(() => { const t = ${S}.controls.read(); return { down: t.down, up: t.up, left: t.left, right: t.right }; })()`);
check('pushed down, the vent opens', vent.down && !vent.up && !vent.left && !vent.right, JSON.stringify(vent));
// A slight push does nothing (down needs a firmer one than the others).
await move(1, sx + 8, sy + 20);
await sleep(150);
const light = await evaluate(`(() => { const t = ${S}.controls.read(); return { down: t.down, up: t.up, left: t.left, right: t.right }; })()`);
check('a light push is no thrust at all', !light.down && !light.up && !light.left && !light.right, JSON.stringify(light));

// The other thumb taps the legs while the stick is still held.
await move(1, sx, sy - 45);
await tapAt(width * 0.8, height * 0.5, 2);
const legs = await evaluate(`({ gear: ${S}.balloon.gear, burning: ${S}.balloon.burning, down: document.querySelector('[data-touch=legs]').dataset.down })`);
check('a tap on the right drops the legs while the left thumb keeps burning, and LEGS fills', legs.gear && legs.burning && legs.down === 'true', JSON.stringify(legs));
await tapAt(width * 0.8, height * 0.5, 2);
check('another tap raises them, and LEGS empties', await evaluate(`!${S}.balloon.gear && document.querySelector('[data-touch=legs]').dataset.down === 'false'`));
await lift(1);
await sleep(200);
check('lifting the thumb lets go of the stick', await evaluate(`(async () => !${T}.stick() && !${S}.balloon.burning)()`));
await shot('2-flying');

// The speaker mutes and unmutes.
const muted = () => evaluate(`localStorage.getItem('hot-air-hopper-muted') === '1'`);
const was = await muted();
await tapAt(...centre(start.speaker));
const now = await muted();
await tapAt(...centre(start.speaker));
check('the speaker mutes, and again unmutes', now !== was && (await muted()) === was, JSON.stringify({ was, now }));

// The II pauses; the controls hide; a second tap resumes.
await tapAt(...centre(start.pause));
const paused = await evaluate(`({ paused: ${S}.paused, menu: ${S}.menu?.title, ring: document.querySelector('[data-touch=stick]').style.display, legs: document.querySelector('[data-touch=legs]').style.display })`);
check('the II pauses, and the touch controls hide', paused.paused && paused.menu === 'PAUSED' && paused.ring === 'none' && paused.legs === 'none', JSON.stringify(paused));
const hint = await evaluate(`${HUD}.children.list.filter((o) => o.type === 'Text' && o.visible).map((o) => o.text).find((x) => x.includes('TAP'))`);
check('the pause menu says TAP TO PICK', hint === 'TAP TO PICK', String(hint));
await shot('3-paused');
await tapAt(...centre(start.pause));
check('the II again resumes, and the controls come back', await evaluate(`!${S}.paused && document.querySelector('[data-touch=stick]').style.display !== 'none'`));

// Menus are tapped: pause, then tap RESUME.
await tapAt(...centre(start.pause));
await tapAt(...(await at(208, 120)));
check('tapping RESUME on the pause menu resumes', await evaluate(`!${S}.paused && !${S}.menu`));

// Turning the phone upright pauses, and the page asks to be turned back.
await send('Emulation.setDeviceMetricsOverride', { width: height, height: width, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
await sleep(500);
const upright = await evaluate(`({ paused: ${S}.paused, rotate: getComputedStyle(document.getElementById('rotate')).display })`);
check('turning the phone upright pauses and asks to turn it back', upright.paused && upright.rotate === 'flex', JSON.stringify(upright));
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
await sleep(500);
check('back sideways, it waits on the pause menu', await evaluate(`${S}.paused && getComputedStyle(document.getElementById('rotate')).display === 'none'`));

// Game over: no touch controls, and the buttons are tapped (RETRY restarts the run).
await evaluate(`(() => { const s = ${S}; s.setPaused(false); s.dev.lives(1); s.dev.place(208, 120, { gear: false, vy: 130, patches: 0, safe: 0 }); return 1; })()`);
await until(() => evaluate(`${S}.menu?.title === 'GAME OVER'`), 8000).catch(() => {});
const over = await evaluate(`({ title: ${S}.menu?.title, ring: document.querySelector('[data-touch=stick]').style.display, items: ${S}.menu?.items.map((i) => i.text) })`);
check('game over hides the touch controls', over.title === 'GAME OVER' && over.ring === 'none', JSON.stringify(over));
await shot('4-over');
await tapAt(...(await at(208, 120)));
await until(() => evaluate(`!!${S}.balloon && ${S}.mode === 'play' && !${S}.menu && !${S}.leaving`), 6000).catch(() => {});
check(`tapping ${over.items?.[0]} starts a new run`, await evaluate(`${S}.mode === 'play' && ${S}.lives === 3`));

done();
