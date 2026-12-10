// Milestone 3: the full roster. Fares as a pure module (streaks, couriers, bakers and squashed cakes), then the game:
// lucky coins and sewing kits, the biplane, geese and fireworks with their warnings, the "Up, please" fare after the
// quota, the clouds parting, SHIFT CLEAR and the next shift, the gate closing again on a pop, and their sounds.
// Usage: node tools/m3-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm3-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5403, debugPort: 9603, width: 1664, height: 912 });
const { evaluate, until, shot, tap, check, done } = t;
const game = `__hotAirHopper`, S = `${game}.scene.getScene('game')`;
const near = (a, b, tol) => Math.abs(a - b) <= tol;

await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await sleep(600);

// ---- Fares as a pure module.
const pure = await evaluate(`(async () => {
  const F = await import('/src/fares.ts'), B = await import('/src/balloon.ts');
  const pads = new Map([1, 2, 3].map((id) => [id, { id, x0: id * 100, x1: id * 100 + 60, y: 150, cx: id * 100 + 30 }]));
  const ride = (kind, grade, { hurt = false, secs = 0, streak = 0 } = {}) => {
    const fares = new F.Fares(pads, [kind], 1), wallet = { coins: 0, streak };
    const f = fares.spawn(null, kind, 1, 2); fares.list = []; fares.carry = f;
    const b = B.newBalloon(230, 150); b.landed = false;
    if (secs) fares.update(secs, b, wallet);
    const squash = hurt ? fares.shaken() : [];
    const e = fares.landed(b, grade, 2, wallet)[0];
    return { pay: e?.pay, streak: wallet.streak, tip: f.tip, squash: squash.map((x) => x.type) };
  };
  const streak = [0, 1, 2, 3, 4, 5, 6, 7, 20].map(F.streakMul);
  // Three clean tourist deliveries in a row: the second and third are paid at ×2.
  const run = []; let s = 0;
  for (let i = 0; i < 3; i++) { const r = ride('tourist', 'SOFT', { streak: s }); s = r.streak; run.push(r.pay); }
  return {
    streak, run,
    courier: ride('courier', 'SOFT', { secs: 10 }),
    bakerFeather: ride('baker', 'FEATHER'),
    bakerBump: ride('baker', 'BUMP', { streak: 3 }),
    bakerScraped: ride('baker', 'FEATHER', { hurt: true }),
    touristBump: ride('tourist', 'BUMP', { streak: 3 }),
  };
})()`);
check('the streak multiplier: ×2 from the 2nd clean delivery, ×3 from the 4th, ×4 from the 6th, no higher', JSON.stringify(pure.streak) === '[1,1,2,2,3,3,4,4,4]', JSON.stringify(pure.streak));
check('three clean deliveries in a row: the second and third pay their tips ×2', JSON.stringify(pure.run) === JSON.stringify([40, 70, 70]), JSON.stringify(pure.run));
check('a courier\'s tip drains 3/s: 90 becomes 60 after 10 s', near(pure.courier.tip, 60, 0.01) && pure.courier.pay === 70, JSON.stringify(pure.courier));
check('a baker\'s feather landing doubles the tip', pure.bakerFeather.pay === 10 + 100, JSON.stringify(pure.bakerFeather));
check('a bump squashes the cake: no tip, and the streak resets', pure.bakerBump.pay === 10 && pure.bakerBump.streak === 0, JSON.stringify(pure.bakerBump));
check('a scrape on the way squashes it too', pure.bakerScraped.squash[0] === 'squash' && pure.bakerScraped.pay === 10, JSON.stringify(pure.bakerScraped));
check('a tourist bumped down still pays ×0.75 but loses the streak', pure.touristBump.pay === 10 + Math.round(30 * 0.75) && pure.touristBump.streak === 0, JSON.stringify(pure.touristBump));

// ---- The game, stepped by hand.
await tap('Enter');
await until(() => evaluate(`${game}.scene.isActive('game') && ${game}.scene.isActive('hud')`));
await sleep(400);
const reset = (i) => evaluate(`(() => { const s = ${S}; s.loadShift(${i}); s.frozen = true; s.log.length = 0; s.fares.list = []; s.fares.closed = true; return true; })()`);
const last = (type) => evaluate(`[...${S}.log].reverse().find((e) => e.type === '${type}') ?? null`);
const count = (k) => evaluate(`${S}.sfx.counts['${k}'] ?? 0`);
await reset(0);
const pads = await evaluate(`Object.fromEntries([...${S}.pads].map(([k, p]) => [k, { cx: p.cx, y: p.y }]))`);

// Pickups.
const coin = await evaluate(`(() => { const s = ${S}; const p = s.pickups.find((p) => p.kind === 'coin'); s.wallet.coins = 0; s.dev.place(p.x, p.y, { gear: false, heat: 0.39 }); s.dev.step(0.05); return { coins: s.wallet.coins, left: s.pickups.filter((q) => q.kind === 'coin').length }; })()`);
check('a lucky coin is worth 5 and disappears', coin.coins === 5 && coin.left === 2, JSON.stringify(coin));
const kit = await evaluate(`(() => { const s = ${S}; const p = s.pickups.find((p) => p.kind === 'patch'); s.dev.place(p.x, p.y, { gear: false, heat: 0.39, patches: 1 }); s.dev.step(0.05); return s.balloon.patches; })()`);
check('a sewing kit mends a patch', kit === 2, String(kit));

// Shift 5 (Lighthouse Point): the biplane warns, then crosses its lane.
await reset(4);
await evaluate(`(() => { const s = ${S}; s.dev.place(30, 150, { gear: true, heat: 0.39 }); const h = s.hazards.find((h) => h.type === 'plane'); h.state = 'idle'; h.st = 0; s.dev.step(0.05); })()`);
const warned = await evaluate(`(() => { const h = ${S}.hazards.find((h) => h.type === 'plane'); return { state: h.state, x: h.x, dir: h.dir }; })()`);
check('the biplane warns before it comes: an edge arrow and its engine\'s drone', warned.state === 'warn' && (await count('drone')) > 0, JSON.stringify(warned));
await shot('1-plane-warning');
// Wait on the lane, at the edge it will enter from, while it warns: nothing hits until it flies.
const lane = await evaluate(`${S}.shift.hazards.find((h) => h.type === 'plane').y`);
const edgeX = warned.dir > 0 ? 40 : 376;
// The balloon is held still on the lane, so only the plane can touch it.
const hold = `(n) => { const s = ${S}; for (let i = 0; i < n && !s.log.some((e) => e.type === 'hurt'); i++) { s.dev.place(${edgeX}, ${lane}, { gear: false, heat: 0.39, patches: 3 }); s.dev.step(1 / 60); } }`;
await evaluate(`(${hold})(72)`);
check('a warning biplane can\'t hurt you', !(await last('hurt')) && (await evaluate(`${S}.hazards.find((h) => h.type === 'plane').state`)) === 'warn');
await evaluate(`(${hold})(90)`);
check('then it flies the lane and knocks a balloon in its way', (await last('hurt'))?.reason === 'OUCH!', JSON.stringify(await last('hurt')));
await shot('2-plane');

// Shift 11 (Firework Pier): the geese honk and cross; a firework fizzes, climbs and bursts.
await reset(10);
await evaluate(`(() => { const s = ${S}; s.dev.place(208, 150, { gear: true, heat: 0.39 }); const h = s.hazards.find((h) => h.type === 'geese'); h.st = 0; s.dev.step(0.05); })()`);
check('the geese honk and an arrow blinks before they cross', (await evaluate(`${S}.hazards.find((h) => h.type === 'geese').state`)) === 'warn' && (await count('honk')) > 0);
const geese = await evaluate(`(() => { const s = ${S}; const h = s.hazards.find((h) => h.type === 'geese'); s.dev.step(1.6); return { state: h.state, x: h.x, y: h.y, dir: h.dir }; })()`);
await shot('3-geese');
await evaluate(`(() => { const s = ${S}; const h = s.hazards.find((h) => h.type === 'geese'); s.dev.place(h.x + h.dir * 20, h.y, { gear: false, heat: 0.39, patches: 3 }); s.dev.step(0.4); })()`);
check('a goose knocks the balloon', geese.state === 'fly' && (await last('hurt'))?.reason === 'OUCH!', JSON.stringify({ geese, hurt: await last('hurt') }));
await evaluate(`(() => { const s = ${S}; s.log.length = 0; s.dev.place(30, 150, { gear: true, heat: 0.39, patches: 3, safe: 0 }); const r = s.hazards.find((h) => h.type === 'rocket'); r.state = 'idle'; r.st = 0; s.dev.step(0.3); })()`);
check('a firework fizzes first, with a dotted column', (await evaluate(`${S}.hazards.find((h) => h.type === 'rocket').state`)) === 'warn' && (await count('fizz')) > 0);
await shot('4-firework-warning');
const rocket = await evaluate(`(() => { const s = ${S}; const r = s.hazards.find((h) => h.type === 'rocket'); s.dev.step(1); const launched = r.state; let n = 0; while (r.state !== 'burst' && n++ < 200) s.dev.step(1 / 60); return { launched, x: r.x, y: r.y, state: r.state }; })()`);
check('then it launches and bursts at the top', rocket.launched === 'fly' && rocket.state === 'burst' && (await count('launch')) > 0 && (await count('burst')) > 0, JSON.stringify(rocket));
await evaluate(`${S}.dev.step(0.05)`);
await shot('5-burst');
// 12 px below the burst: clear of its first frames, inside its ring once that has spread.
const burstAt = (left) => evaluate(`(() => { const s = ${S}; const r = s.hazards.find((h) => h.type === 'rocket'); r.state = 'burst'; r.st = ${left}; s.log.length = 0; s.dev.place(r.x, r.y + 20, { gear: false, heat: 0.39, patches: 3 }); s.dev.step(1 / 60); return s.log.find((e) => e.type === 'hurt')?.reason ?? null; })()`);
const early = await burstAt(0.34), spread = await burstAt(0.1);
check('a burst hits only as far as its ring has spread', early === null && spread === 'OUCH!', JSON.stringify({ early, spread }));

// Couriers and bakers wear their badges; the HUD shows the streak.
await reset(10);
await evaluate(`(() => { const s = ${S}; s.dev.calm(); s.dev.fare('courier', 2, 3); s.dev.fare('baker', 3, 1); s.wallet.streak = 2; s.dev.step(0.3); })()`);
await sleep(300);
check('the HUD shows the streak multiplier', await evaluate(`${game}.scene.getScene('hud').streak.visible && ${game}.scene.getScene('hud').streak.text === '×2'`));
await shot('6-badges');

// The last fare: once the quota is done, a fare asks to go up.
await reset(0);
await evaluate(`(() => { const s = ${S}; s.dev.calm(); s.fares.closed = false; s.fares.spawned = 6; s.dev.place(${pads[1].cx}, ${pads[1].y - 11}, { landed: true, gear: true }); s.balloon.on = s.solids.find((x) => x.pad === 1); s.dev.step(2); })()`);
const upFare = await evaluate(`${S}.fares.list.map((f) => ({ pad: f.pad, dest: f.dest, kind: f.kind }))`);
check('after six fares, the last one appears and asks to go up', upFare.length === 1 && upFare[0].dest === 'UP', JSON.stringify(upFare));
await evaluate(`${S}.dev.step(0.6)`);
await shot('7-up-please');
const upPad = upFare[0].pad;
await evaluate(`(() => { const s = ${S}; s.dev.place(${pads[upPad].cx}, ${pads[upPad].y - 13}, { gear: true, vy: 10, heat: 0.38 }); s.dev.step(3); })()`);
check('they board and the clouds part: the gap opens', await evaluate(`${S}.gateOpen && ${S}.fares.carry?.dest === 'UP' && ${S}.gateT > 0.9`) && (await count('gate')) > 0);
await shot('8-gap-open');
// A pop with them aboard closes the gap until they're picked up again.
await evaluate(`(() => { const s = ${S}; s.dev.place(${pads[2].cx}, ${pads[2].y - 10}, { gear: false, vy: 40, patches: 0 }); s.dev.step(0.05); })()`);
check('a pop sends them home and the clouds close again', await evaluate(`!${S}.gateOpen && !${S}.fares.carry && ${S}.fares.list.some((f) => f.dest === 'UP')`));
// Carry them again and fly up through the gap.
const before = await evaluate(`(() => { const s = ${S}; s.dev.step(2); s.fares.list = []; s.dev.carry('baker', ${upPad}, 'UP'); s.dev.step(1); return { coins: s.wallet.coins, shift: s.shiftIndex }; })()`);
await evaluate(`(() => { const s = ${S}; const g = s.dev.gate(); s.dev.place(g.x, 40, { gear: false, heat: 1, gas: 80 }); s.dev.step(1.2, { up: true }); })()`);
const clear = await last('shift-clear');
check('up through the gap: SHIFT CLEAR, the fare pays and the gas left is a bonus', !!clear && clear.pay >= 10 + 40, JSON.stringify(clear));
await shot('9-shift-clear');
await evaluate(`${S}.dev.step(3.1)`);
const after = await evaluate(`({ coins: ${S}.wallet.coins, shift: ${S}.shiftIndex, n: ${S}.shift.n, alive: ${S}.balloon.alive })`);
check('then the next shift loads, with the coins kept', after.shift === before.shift + 1 && after.n === 2 && after.coins === before.coins + clear.pay && after.alive, JSON.stringify({ before, after }));

const want = ['coin', 'mend', 'drone', 'honk', 'fizz', 'launch', 'burst', 'gate', 'clear'];
const counts = await evaluate(`${S}.sfx.counts`);
check('each new sound was played: ' + want.join(', '), want.every((k) => counts[k] > 0), JSON.stringify(counts));
done();
