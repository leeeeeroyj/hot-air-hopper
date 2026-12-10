// Pause and the high score (runbook B9): P, a controller's Start, a hidden tab, resuming, TITLE from the pause menu,
// and the high score saved on leaving and at game over, kept across a reload, shown on the title, and never written
// in attract mode. Also game over's RETRY, picked with a click.
// Usage: node tools/pause-hi-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'pause-hi-out'] = process.argv.slice(2);
// A fake controller: the page reads it through navigator.getGamepads, and `window.__pad.buttons[i]` presses a button.
const init = `
  window.__pad = { id: 'test pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  navigator.getGamepads = () => [window.__pad, null, null, null];
`;
const t = await session({ project, out, port: 5404, debugPort: 9604, width: 1664, height: 912, init });
const { evaluate, until, shot, tap, click, check, done, send } = t;
const game = `__hotAirHopper`, S = `${game}.scene.getScene('game')`, HUD = `${game}.scene.getScene('hud')`;
const titleTexts = () => evaluate(`${game}.scene.getScene('title').children.list.filter((o) => o.type === 'Text').map((o) => o.text)`);
const startGame = async () => {
  await tap('Enter');
  await until(() => evaluate(`${game}.scene.isActive('game') && ${game}.scene.isActive('hud') && !!${S}.balloon`));
  await sleep(500);
};
// Page.reload answers before the old page has gone, so mark it and wait for a fresh page with the game on its title.
const reload = async () => {
  await evaluate(`window.__stale = true`);
  await send('Page.reload');
  await until(() => evaluate(`!window.__stale && !!(window.${game} && ${game}.scene.isActive('title'))`));
};
const pressPad = async (i) => {
  await evaluate(`(() => { const b = window.__pad.buttons[${i}]; b.pressed = true; b.value = 1; window.__pad.timestamp = performance.now(); })()`);
  await sleep(250);
  await evaluate(`(() => { const b = window.__pad.buttons[${i}]; b.pressed = false; b.value = 0; window.__pad.timestamp = performance.now(); })()`);
  await sleep(250);
};

await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await evaluate(`localStorage.removeItem('hot-air-hopper-hi')`);
await reload();
await sleep(400);
check('the title shows no HI before there is one', !(await titleTexts()).some((s) => s.startsWith('HI ')));
await tap('z');
await startGame();

// P pauses: the scene's clocks stop, the simulation holds, the band stops, and the HUD draws the menu.
await tap('p');
await until(() => evaluate(`${S}.paused`), 3000).catch(() => {});
const held = await evaluate(`({ paused: ${S}.paused, time: ${S}.time.paused, music: ${S}.music?.playing ?? false, title: ${S}.menu?.title, clock: ${S}.clock })`);
await sleep(600);
const still = await evaluate(`${S}.clock`);
check('P pauses: the clocks and the band stop, and PAUSED shows', held.paused && held.time && !held.music && held.title === 'PAUSED' && still === held.clock, JSON.stringify({ held, still }));
await shot('1-paused');
await tap('p');
await sleep(500);
check('P resumes, and the band and the clock run again', await evaluate(`!${S}.paused && !${S}.time.paused && ${S}.music.playing && ${S}.clock > ${still}`));

// A hidden tab pauses. Faking document.hidden puts Phaser's loop to sleep too, so the override is removed after.
await evaluate(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); })()`);
await evaluate(`(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); })()`);
await sleep(400);
check('hiding the tab pauses', await evaluate(`${S}.paused`));
await tap('Enter');
await sleep(300);
check('Enter on RESUME resumes, without touching the legs', await evaluate(`!${S}.paused && !${S}.menu && !${S}.log.some((e) => e.type === 'legs')`));

// A controller: Start pauses and resumes.
await pressPad(9);
check('a controller\'s Start pauses', await evaluate(`${S}.paused`), JSON.stringify(await evaluate(`({ total: ${S}.input.gamepad.total, start: ${S}.input.gamepad.pad1?.buttons[9]?.pressed, device: ${S}.device, log: ${S}.log.slice(-4) })`)));
await shot('2-paused-pad');
await pressPad(9);
check('and Start resumes', await evaluate(`!${S}.paused`));
const gear = await evaluate(`${S}.balloon.gear`);
await pressPad(0);
check('a controller\'s A works the legs', (await evaluate(`${S}.balloon.gear`)) !== gear);
await pressPad(3);
const muted = await evaluate(`import('/src/audio/synth.ts').then((m) => m.isMuted())`);
await pressPad(3);
check('and Y mutes and unmutes', muted && !(await evaluate(`import('/src/audio/synth.ts').then((m) => m.isMuted())`)));
await pressPad(9);
await pressPad(13);
const sel = await evaluate(`${S}.menu?.sel`);
await pressPad(12);
await pressPad(0);
check('in the pause menu the D-pad chooses and A picks', sel === 1 && (await evaluate(`!${S}.paused && !${S}.menu`)), String(sel));

// TITLE from the pause menu keeps the score as the high score.
await evaluate(`${S}.dev.coins(123)`);
await tap('Escape');
await sleep(300);
await tap('ArrowDown');
await sleep(200);
check('down chooses TITLE, drawn filled', await evaluate(`${S}.menu?.sel === 1`));
await shot('3-title-chosen');
await tap('Enter');
await until(() => evaluate(`${game}.scene.isActive('title')`), 5000);
await sleep(500);
check('TITLE leaves for the title and saves the high score', (await evaluate(`localStorage.getItem('hot-air-hopper-hi')`)) === '123');
check('the title shows HI 0123', (await titleTexts()).includes('HI 0123'), JSON.stringify(await titleTexts()));
await shot('4-title-hi');
await reload();
await sleep(500);
check('the high score is kept across a reload', (await titleTexts()).includes('HI 0123'));

// Game over: the last balloon pops; a better score is a new high score, with its stinger; RETRY by clicking.
await tap('z');
await startGame();
await evaluate(`(() => { const s = ${S}; s.frozen = true; s.dev.calm(); s.dev.coins(456); s.dev.lives(1); s.dev.place(200, 60, { gear: false, patches: 0, vy: 40 }); s.dev.place(208, 120, { gear: false, patches: 0, vy: 130 }); s.dev.step(0.5); })()`);
const over = await evaluate(`({ mode: ${S}.mode, log: ${S}.log.filter((e) => e.type === 'game-over') })`);
await evaluate(`${S}.dev.step(1.4)`);
await sleep(400);
const menu = await evaluate(`({ title: ${S}.menu?.title, sub: ${S}.menu?.sub, items: ${S}.menu?.items.map((i) => i.text), hi: ${S}.sfx.counts.hi ?? 0, over: ${S}.sfx.counts.over ?? 0 })`);
check('the last pop is game over, with its sound', over.mode === 'over' && over.log.length === 1 && menu.over > 0, JSON.stringify(over));
check('GAME OVER shows the coins, NEW HIGH SCORE! and its stinger, and saves it', menu.title === 'GAME OVER' && menu.sub === 'COINS 0456 · NEW HIGH SCORE!' && menu.hi > 0 && (await evaluate(`localStorage.getItem('hot-air-hopper-hi')`)) === '456', JSON.stringify(menu));
await shot('5-game-over');
// RETRY is the first button: 108 game px down, 24 tall, at 4×.
const shift = await evaluate(`${S}.shiftIndex`);
await click(832, (108 + 12) * 4);
await until(() => evaluate(`${S}.mode === 'play' && ${S}.lives === 3 && !${S}.menu`), 5000).catch(() => {});
check('clicking RETRY starts the shift again with three balloons and an empty purse', await evaluate(`${S}.mode === 'play' && ${S}.lives === 3 && ${S}.wallet.coins === 0 && ${S}.shiftIndex === ${shift} && !${S}.time.paused`));
const lower = await evaluate(`(() => { const s = ${S}; s.frozen = true; s.dev.calm(); s.dev.coins(10); s.dev.lives(1); s.dev.place(208, 120, { gear: false, patches: 0, vy: 130 }); s.dev.step(2); return s.menu?.sub; })()`);
check('a lower score shows the HI instead, and leaves it alone', lower === 'COINS 0010 · HI 0456' && (await evaluate(`localStorage.getItem('hot-air-hopper-hi')`)) === '456', lower);

// Attract mode never writes the high score.
await evaluate(`window.__stale = true`);
await send('Page.navigate', { url: 'http://localhost:5404/?attract' });
await until(() => evaluate(`!window.__stale && !!window.${game}`));
await sleep(500);
check('attract mode never saves a high score', (await evaluate(`import('/src/hi.ts').then((m) => m.saveHi(99999))`)) === false && (await evaluate(`localStorage.getItem('hot-air-hopper-hi')`)) === '456');
done();
