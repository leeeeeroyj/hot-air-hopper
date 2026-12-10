// Milestone 5: the band's three moods and reactive layers, every sound wired to an event and counted, the band
// stopping at game over, the pop's flash and roll, the respawn's ring, and reduced motion.
// Usage: node tools/m5-test.mjs <project-dir> <out-dir>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm5-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5406, debugPort: 9606, width: 1664, height: 912 });
const { evaluate, until, shot, tap, check, done, send } = t;
const game = `__hotAirHopper`, S = `${game}.scene.getScene('game')`;

// Every sound the game has: each name `sfx.ts` counts under.
const src = readFileSync(join(project, 'src/audio/sfx.ts'), 'utf8');
const names = new Set([...src.matchAll(/this\.go\('([a-zA-Z]+)'\)/g)].map((m) => m[1]));
for (const n of ['pause', 'resume', 'land-feather', 'land-soft', 'land-bump', 'land-hard']) names.add(n);

await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await tap('Enter');
await until(() => evaluate(`!!${S}?.balloon`));
await sleep(400);
const audio = await evaluate(`${S}.sound.context?.state`);
console.log(`audio context: ${audio}`);

// Counts live on each scene's Sfx, and a restart makes a new one, so they're added up here as the run goes.
const heard = {};
const tally = async () => {
  const c = await evaluate(`({ ...${S}.sfx.counts })`);
  for (const [k, v] of Object.entries(c)) heard[k] = Math.max(heard[k] ?? 0, v);
};
const load = (i, calm = true) => evaluate(`(() => { const s = ${S}; s.loadShift(${i}); s.frozen = true; s.hintT = 0; ${calm ? 's.dev.calm();' : ''} s.fares.list = []; s.fares.closed = true; s.log.length = 0; return true; })()`);
// A drop onto pad `id` from `up` px above at `vy`, legs down or up; runs until something happens. Returns it.
const drop = (id, vy, gear = true, up = 1.5, extra = '{}') => evaluate(`(() => {
  const s = ${S}, p = s.pads.get(${id});
  s.log.length = 0;
  s.dev.place(p.cx, p.y - ${gear ? 11 : 8} - ${up}, Object.assign({ gear: ${gear}, vy: ${vy}, heat: 0, patches: 3, safe: 0 }, ${extra}));
  let e = null;
  for (let k = 0; k < 120 && !e; k++) { s.dev.step(1 / 60); e = s.log.find((x) => ['land', 'hurt', 'pop'].includes(x.type)); }
  return e;
})()`);

// Pops the balloon on roof 2 (legs up, no patches, too fast), stepping until it does. Inlined into page scripts.
const POP = `{ const p = s.pads.get(2); s.dev.place(p.cx, p.y - 9, { gear: false, vy: 130, patches: 0, safe: 0 }); for (let k = 0; k < 30 && s.balloon.alive; k++) s.dev.step(1 / 60); }`;

// --- The band: a song for each time of day, in its key and tempo. ---
const songs = await evaluate(`(async () => {
  const { SONGS } = await import('/src/audio/music.ts');
  const s = ${S}, out = [];
  for (const i of [0, 4, 10]) { s.loadShift(i); out.push({ tod: s.shift.tod, same: s.music.song === SONGS[s.shift.tod], base: s.music.song.base, bpm: s.music.bpm, swing: s.music.song.swing, bass: s.music.song.bass, key70: s.music.key(70) }); }
  return out;
})()`);
check('a song for each time of day: a bossa in B♭, a swing in E♭, a ballad in A♭, at the shift\'s tempo',
  songs.length === 3 && songs.every((x) => x.same) && songs.map((x) => x.base).join() === '0,5,-2' && songs.map((x) => x.bass).join() === 'bossa,walk,ballad' && songs.map((x) => x.bpm).join() === '104,116,96',
  JSON.stringify(songs));
check('effects written in B♭ land in the playing key: a B♭ is an E♭ in the afternoon and an A♭ in the evening', songs[2].key70 === 68 && songs[1].key70 === 75, JSON.stringify(songs.map((x) => x.key70)));

if (audio === 'running') {
  // Layers move on the band's beat (the drums) or bar (the vibes), not the instant the game asks.
  await load(0);
  const asked = await evaluate(`(() => { const m = ${S}.music; m.follow({ approach: true, lowTip: false, streak: true }); return { drums: m.level.drums, lead: m.level.lead }; })()`);
  await sleep(60);
  const soon = await evaluate(`({ drums: ${S}.music.level.drums, lead: ${S}.music.level.lead, pos: ${S}.music.position % 8 })`);
  await until(() => evaluate(`${S}.music.level.lead === 1 && ${S}.music.level.drums === 0.2`), 4000).catch(() => {});
  const later = await evaluate(`({ drums: ${S}.music.level.drums, lead: ${S}.music.level.lead })`);
  check('the band moves its layers on the beat (drums hush) and the bar (vibes in), not at once', asked.drums === 1 && asked.lead === 0 && later.drums === 0.2 && later.lead === 1, JSON.stringify({ asked, soon, later }));
  await evaluate(`${S}.music.follow({ approach: false, lowTip: false, streak: false })`);
} else check(`the band's layers (skipped: the audio context is ${audio})`, true);

// --- Every sound, from a real event. ---
// The flight: legs, fans, vent, four landing grades, a basket bump, a scrape, a knock, a pop and the new balloon.
await load(0);
await evaluate(`(() => { const s = ${S}; s.dev.place(200, 80, { gear: false, heat: 0.39 }); s.dev.step(0.3, { right: true }); s.dev.step(0.3, { down: true }); s.dev.step(0.1, { legs: true }); })()`);
const grades = [await drop(2, 12), await drop(2, 35, true, 1), await drop(2, 55, true, 1), await drop(2, 95, true, 1)];
check('landings: feather, soft, bump and hard', grades.map((e) => e?.grade ?? e?.reason).join() === 'FEATHER,SOFT,BUMP,HARD!', JSON.stringify(grades));
const basket = await drop(2, 40, false, 1);
check('coming down with the legs up bumps the basket', basket?.reason === 'BASKET BUMP', JSON.stringify(basket));
const wall = await evaluate(`(() => { const s = ${S}; s.log.length = 0; s.dev.place(124, 150, { gear: false, vx: -40, vy: 0, heat: 0.39, patches: 3, safe: 0 }); s.dev.step(0.3); return s.log.find((e) => e.type === 'hurt'); })()`);
check('flying into a wall scrapes', wall?.reason === 'SCRAPE', JSON.stringify(wall));
await load(0, false);
const knock = await evaluate(`(() => { const s = ${S}, h = s.hazards.find((x) => x.type === 'kite'); s.dev.place(h.x, h.y + 4, { gear: true, vy: 0, safe: 0 }); s.dev.step(1 / 60); return s.log.find((e) => e.type === 'hurt'); })()`);
check('a kite knocks the balloon', knock?.reason === 'OUCH!', JSON.stringify(knock));

// A pop: the biggest burst, a flash and a roll, then a new balloon arriving in a closing ring.
await load(0);
const popped = await evaluate(`(() => {
  const s = ${S};
  s.dev.carry('tourist', 1, 3);
  ${POP}
  return { pop: s.log.some((e) => e.type === 'pop'), parachute: s.log.some((e) => e.type === 'fare-parachute'), flash: s.flash, sparks: s.fx.count };
})()`);
await shot('1-pop');
const respawn = await evaluate(`(() => { const s = ${S}; s.dev.step(1.9); return { back: s.log.some((e) => e.type === 'respawn'), sparks: s.fx.count }; })()`);
check('a pop: the biggest burst and a flash; the passenger parachutes home', popped.pop && popped.parachute && popped.flash > 0.5 && popped.sparks >= 40, JSON.stringify(popped));
check('the new balloon arrives in a ring of sparks closing in', respawn.back && respawn.sparks > 0, JSON.stringify(respawn));

// Fares: a delivery pays, a baker's cake squashes, a fare waiting too long gives up with a sigh.
await load(0);
const paid = await evaluate(`(() => { const s = ${S}; s.dev.carry('tourist', 1, 2); return 1; })()`);
const delivery = await drop(2, 12);
check('a delivery pays', paid && delivery?.type === 'land' && (await evaluate(`${S}.log.some((e) => e.type === 'paid')`)));
const squash = await evaluate(`(() => { const s = ${S}; s.log.length = 0; s.dev.carry('baker', 1, 3); s.dev.place(124, 150, { gear: false, vx: -40, vy: 0, heat: 0.39, patches: 3, safe: 0 }); s.dev.step(0.3); return s.log.some((e) => e.type === 'fare-squash'); })()`);
check("a scrape squashes a baker's cake", squash);
const giveup = await evaluate(`(() => { const s = ${S}; s.fares.carry = null; s.log.length = 0; s.dev.fare('courier', 3, 1); const p = s.pads.get(1); s.dev.place(p.cx, p.y - 12, { gear: true, vy: 5 }); s.dev.step(26); return s.log.some((e) => e.type === 'fare-giveup'); })()`);
check('a fare kept waiting gives up', giveup);

// Pickups, the gas stand, the low-gas beep, the last fare boarding (the clouds part) and the shift clearing.
await load(0, false);
await evaluate(`(() => { const s = ${S}; const [c] = s.pickups.filter((p) => p.kind === 'coin'), [k] = s.pickups.filter((p) => p.kind === 'patch'); s.dev.place(c.x, c.y, { gear: true, vy: 0, safe: 3 }); s.dev.step(1 / 60); s.balloon.patches = 2; s.dev.place(k.x, k.y, { gear: true, vy: 0, safe: 3 }); s.dev.step(1 / 60); s.dev.calm(); })()`);
await drop(0, 12, true, 1.5, '{ gas: 40 }');
await evaluate(`(() => { const s = ${S}; s.dev.coins(50); s.dev.step(1); s.dev.place(200, 60, { gear: false, gas: 12, heat: 0.39 }); s.dev.step(1.5, { up: true }); })()`);
await evaluate(`(() => { const s = ${S}; s.log.length = 0; s.dev.fare('tourist', 2, 'UP'); return 1; })()`);
await drop(2, 12);
await evaluate(`${S}.dev.step(2)`);
const up = await evaluate(`(() => { const s = ${S}; const g = s.dev.gate(); s.dev.place(g.x, 40, { gear: false, heat: 1, gas: 80 }); s.dev.step(1.2, { up: true }); return { boarded: s.log.some((e) => e.type === 'fare-board'), clear: s.log.some((e) => e.type === 'shift-clear') }; })()`);
check('the last fare boards, the clouds part, and the shift clears', up.boarded && up.clear, JSON.stringify(up));

// Things in the air and the shifts' tricks: drone, honks, fizz, launch and burst, a squawk, a gust, the tide, the
// sails, the stunt planes and the sea.
await load(4, false);
await evaluate(`(() => { const s = ${S}; const h = s.hazards.find((x) => x.type === 'plane'); h.state = 'idle'; h.st = 0; s.dev.place(30, 150, { gear: true, heat: 0.39 }); s.dev.step(0.05); })()`);
await load(10, false);
await evaluate(`(() => { const s = ${S}, p = s.pads.get(1); s.dev.place(p.cx, p.y - 12, { gear: true, vy: 5 }); s.dev.step(12); })()`);
await load(1, false);
await evaluate(`(() => { const s = ${S}, d = s.hazards.find((x) => x.type === 'diver').def; for (let k = 0; k < 60 && !(s.sfx.counts.squawk > 0); k++) { s.dev.place(d.cx, d.cy + 36, { gear: true, vy: 0, safe: 5 }); s.dev.step(0.1); } })()`);
await load(2, false);
await evaluate(`(() => { const s = ${S}; s.dev.shiftAt(6.2); s.dev.step(0.5); })()`);
await load(5);
await evaluate(`(() => { const s = ${S}; s.dev.shiftAt(14); s.dev.step(3); })()`);
await load(6, false);
await evaluate(`(() => { const s = ${S}, p = s.pads.get(1); s.dev.place(p.cx, p.y - 12, { gear: true, vy: 5 }); s.dev.step(4); })()`);
await load(7, false);
await evaluate(`(() => { const s = ${S}, p = s.pads.get(1); s.dev.place(p.cx, p.y - 12, { gear: true, vy: 5 }); s.dev.step(4.5); })()`);
await load(3);
const sea = await evaluate(`(() => { const s = ${S}; s.dev.place(404, 180, { gear: true, vy: 30, patches: 3, safe: 0 }); s.dev.step(0.5); return s.log.find((e) => e.type === 'hurt'); })()`);
check('the sea splashes, with its own sound', sea?.reason === 'SPLASH!');

// The clock, an extra balloon, and the pause menu worked from the keys (menu steps, a pick, pause and resume).
await load(0);
await evaluate(`(() => { const s = ${S}; s.dev.coins(499); s.dev.step(0.1); s.dev.coins(500); s.dev.step(0.1); s.dev.clockTo(149.9); s.dev.step(0.3); return 1; })()`);
await tap('p');
await sleep(250);
await tap('ArrowDown');
await sleep(150);
await tap('ArrowUp');
await sleep(150);
await tap('Enter');
await sleep(250);
check('the pause menu: P pauses, the arrows step, Enter picks RESUME', await evaluate(`!${S}.paused && !${S}.menu`));
await tally();

// Game over: the band stops for the stinger, and a best purse is a new high score.
await load(0);
await evaluate(`localStorage.removeItem('hot-air-hopper-hi')`);
const over = await evaluate(`(() => { const s = ${S}; s.dev.coins(77); s.dev.lives(1); ${POP} const playing = s.music?.playing ?? null; s.dev.step(2); return { mode: s.mode, playing, menu: s.menu?.title }; })()`);
check('game over stops the band and plays its stinger', over.mode === 'over' && over.playing === false && over.menu === 'GAME OVER', JSON.stringify(over));
await tally();

// Back into play by hand, then the Grand Finale: through the last gap, and the festival's own stinger.
await evaluate(`(() => { const s = ${S}; s.mode = 'play'; s.menu = null; s.pending = null; s.lives = 3; s.music?.start(); return 1; })()`);
await load(11);
await evaluate(`(() => { const s = ${S}; s.dev.carry('baker', 1, 'UP'); const g = s.dev.gate(); s.dev.place(g.x, 40, { gear: false, heat: 1, gas: 80 }); s.dev.step(1.2, { up: true }); s.dev.step(3.4); })()`);
check('the festival ends with its stinger, and the band stops', await evaluate(`${S}.mode === 'done' && !${S}.music?.playing`));
await tally();

const missing = [...names].filter((n) => !(heard[n] > 0));
check(`every one of the game's ${names.size} sounds is played by a real event`, missing.length === 0, missing.length ? 'never played: ' + missing.join(', ') : [...names].sort().join(' '));

// --- Reduced motion: no shake, roll or flash, and thinner sparks. ---
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await evaluate(`window.__stale = true`);
await send('Page.reload');
await until(() => evaluate(`!window.__stale && !!(window.${game} && ${game}.scene.isActive('title'))`));
await sleep(300);
await tap('Enter');
await until(() => evaluate(`!!${S}?.balloon`));
await sleep(400);
await load(0);
const still = await evaluate(`(() => {
  const s = ${S};
  ${POP}
  const now = { still: s.still, pop: s.log.some((e) => e.type === 'pop'), flash: s.flash, sparks: s.fx.count };
  let shook = 0, rolled = 0;
  for (let k = 0; k < 20; k++) { s.dev.step(1 / 60); shook = Math.max(shook, Math.abs(s.fx.shake.x) + Math.abs(s.fx.shake.y)); rolled = Math.max(rolled, Math.abs(s.fx.roll)); }
  return { ...now, shook, rolled };
})()`);
check('reduced motion: a pop has no flash, shake or roll, and half the sparks', still.still && still.pop && still.sparks > 0 && still.flash === 0 && still.shook === 0 && still.rolled === 0 && still.sparks <= 30, JSON.stringify(still));
await shot('2-pop-reduced');

done();
