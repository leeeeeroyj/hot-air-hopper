// Milestone 2: first playable. The flight model as a pure module (heat lag, landing grades at their boundaries, scrapes,
// pops, weak lift on an empty tank, the legs trimming the fans, refuelling), then the game: real keys fly and drop the
// legs, a tourist is picked up and paid, a basket bump and a pop, the respawn, the fare parachuting home, the gas
// stand, the kite and gull, the fine, a fare giving up, the HUD, and the sound (wired, running, mute kept on reload).
// Usage: node tools/m2-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm2-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5402, debugPort: 9602, width: 1664, height: 912 });
const { evaluate, until, shot, tap, down, up, check, done, send } = t;
const game = `__hotAirHopper`, S = `${game}.scene.getScene('game')`;
const near = (a, b, tol) => Math.abs(a - b) <= tol;

await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await sleep(800);

// ---- The flight model, straight from the dev server.
const phys = await evaluate(`(async () => {
  const B = await import('/src/balloon.ts');
  const dt = 1 / 180, none = { up: false, down: false, left: false, right: false };
  const floor = [{ x: 0, y: 200, w: 416, h: 30 }];
  const run = (b, input, secs, solids = []) => { const ev = []; for (let i = 0; i < Math.round(secs / dt); i++) ev.push(...B.stepBalloon(b, input, dt, solids)); return ev; };
  const fly = (o = {}) => Object.assign(B.newBalloon(200, 200), { landed: false, y: 100 }, o);
  // Drop onto the floor from 0.05 px above at a falling speed: what happens on touchdown?
  const drop = (vy, gear = true) => { const b = fly({ gear, vy, y: 200 - 8 - (gear ? 3 : 0) - 0.05 }); const e = run(b, none, 0.02, floor)[0]; return e ? (e.type === 'land' ? e.grade : e.type === 'hurt' ? e.reason : e.type) : 'none'; };
  const lag = fly(); run(lag, { ...none, up: true }, 0.16); const heatUp = lag.heat; run(lag, none, 0.3); const heatDown = lag.heat;
  const wall = [{ x: 250, y: 0, w: 20, h: 228 }];
  const hitWall = (vx) => { const b = fly({ gear: false, x: 250 - 7 - 0.05, vx }); const e = run(b, none, 0.02, wall)[0]; return e ? (e.type === 'hurt' ? e.reason : e.type) : 'none'; };
  const rise = (gas) => { const b = fly({ gas, heat: 1 }); run(b, { ...none, up: true }, 1); return b.vy; };
  const fans = (gear) => { const b = fly({ gear, heat: 0.39 }); run(b, { ...none, right: true }, 0.5); return b.vx; };
  const r1 = fly({ gas: 40 }), acc = { gas: 0 }; const paid = B.refuel(r1, 1, 20, acc);
  const r2 = fly({ gas: 10 }); const free = B.refuel(r2, 2, 0, { gas: 0 });
  return {
    heatUp, heatDown,
    grades: [drop(20.5), drop(23), drop(43.5), drop(46), drop(73.5), drop(77), drop(117), drop(40, false)],
    walls: [hitWall(30), hitWall(12), hitWall(130)],
    rise: [rise(100), rise(0)], fans: [fans(false), fans(true)],
    refuel: [r1.gas, paid.spent, r2.gas, free.spent],
  };
})()`);
check('the burner heats with a 0.16 s lag and cools with 0.3 s', near(phys.heatUp, 0.632, 0.02) && near(phys.heatDown, 0.632 * Math.exp(-1), 0.02), `${phys.heatUp.toFixed(3)} then ${phys.heatDown.toFixed(3)}`);
check('landings grade at their boundaries: feather < 22, soft < 45, bump < 75, hard, pop ≥ 115; legs up bumps the basket',
  JSON.stringify(phys.grades) === JSON.stringify(['FEATHER', 'SOFT', 'SOFT', 'BUMP', 'BUMP', 'HARD!', 'pop', 'BASKET BUMP']), JSON.stringify(phys.grades));
check('a firm wall hit scrapes, a touch is free, a fast one pops', JSON.stringify(phys.walls) === JSON.stringify(['SCRAPE', 'none', 'pop']), JSON.stringify(phys.walls));
check('an empty tank still lifts, weakly', phys.rise[1] < 0 && phys.rise[1] > phys.rise[0], phys.rise.map((v) => v.toFixed(1)).join(' vs '));
check('legs down trim the side fans', phys.fans[1] < phys.fans[0] * 0.5 && phys.fans[1] > 0, phys.fans.map((v) => v.toFixed(1)).join(' vs '));
check('the gas stand fills 32/s for a coin per 5 gas, or free to 30 with no coins', near(phys.refuel[0], 72, 0.01) && phys.refuel[1] === 6 && phys.refuel[2] === 30 && phys.refuel[3] === 0, JSON.stringify(phys.refuel));

// ---- Into the game. The title's theme plays once a key has let audio start.
const musicPos = () => evaluate(`(${game}.scene.getScene('title').music?.position ?? -1)`);
// A letter key lets audio start (Chrome doesn't count a modifier key as a gesture); the title ignores it.
await tap('z');
await sleep(300);
const p0 = await musicPos();
await sleep(1200);
check('the title theme plays', (await musicPos()) > p0, `eighths ${p0} -> ${await musicPos()}`);
await tap('Enter');
await until(() => evaluate(`${game}.scene.isActive('game') && ${game}.scene.isActive('hud')`));
await sleep(500);
check('audio runs and the band plays in the game', await evaluate(`${S}.music?.playing && ${game}.sound.context.state === 'running'`));

// Real keys: the burner lifts the balloon off roof 1, Space raises the legs.
await down('ArrowUp');
await until(() => evaluate(`!${S}.balloon.landed && ${S}.balloon.y < 150`), 8000).then(() => check('holding up fires the burner and lifts off', true), () => check('holding up fires the burner and lifts off', false));
await shot('1-burner');
await up('ArrowUp');
await tap(' ');
await until(() => evaluate(`!${S}.balloon.gear`), 3000).then(() => check('Space raises the legs', true), () => check('Space raises the legs', false));
await tap(' ');
await until(() => evaluate(`${S}.balloon.gear`), 3000).then(() => check('Space lowers them again', true), () => check('Space lowers them again', false));

// From here the simulation is stepped by hand, with the sky cleared of hazards.
await evaluate(`(() => { const s = ${S}; s.frozen = true; s.dev.calm(); s.fares.list = []; s.fares.carry = null; s.wallet.coins = 0; s.log.length = 0; })()`);
const pads = await evaluate(`Object.fromEntries([...${S}.pads].map(([k, p]) => [k, { cx: p.cx, y: p.y }]))`);
const landOn = (pad, vy = 10, extra = '') => evaluate(`(() => { const s = ${S}; s.dev.place(${pads[pad].cx}, ${pads[pad].y - 11 - 2}, { gear: true, vy: ${vy}, heat: 0.38 ${extra} }); s.dev.step(0.5); return s.balloon; })()`);
const last = (type) => evaluate(`[...${S}.log].reverse().find((e) => e.type === '${type}') ?? null`);

// A tourist waits on roof 2 for roof 3: land, they walk over and board, fly them home, they pay.
await evaluate(`${S}.dev.fare('tourist', 2, 3)`);
await evaluate(`${S}.dev.step(0.6)`);
await shot('2-hail');
const b2 = await landOn(2, 12);
check('a gentle landing with the legs down sets down on roof 2', b2.landed && b2.on?.pad === 2, JSON.stringify(await last('land')));
await evaluate(`${S}.dev.step(2)`);
const boarded = await evaluate(`({ carry: ${S}.fares.carry && { kind: ${S}.fares.carry.kind, dest: ${S}.fares.carry.dest }, rider: ${S}.fares.rider })`);
check('the tourist walks to the basket and boards, asking for roof 3', boarded.carry?.dest === 3 && boarded.rider?.roof === 3, JSON.stringify(boarded));
await shot('3-boarded');
const tip0 = await evaluate(`${S}.fares.carry.tip`);
await evaluate(`${S}.dev.step(3)`);
const tipBefore = await evaluate(`${S}.fares.carry.tip`);
check('the tip drains while the fare rides (1/s for a tourist)', near(tip0 - tipBefore, 3, 0.05), `${tip0.toFixed(2)} -> ${tipBefore.toFixed(2)}`);
await landOn(3, 15);
const paid = await last('paid');
check('landing on roof 3 pays 10 + the tip, ×1.5 for a feather', paid?.grade === 'FEATHER' && paid.pay >= 10 + Math.round((tipBefore - 0.5) * 1.5) && paid.pay <= 10 + Math.round(tipBefore * 1.5) && (await evaluate(`${S}.wallet.coins`)) === paid.pay, JSON.stringify({ paid, tipBefore, coins: await evaluate(`${S}.wallet.coins`), log: await evaluate(`${S}.log.slice(-6).map((e) => e.type)`) }));
await shot('4-paid');
await evaluate(`${S}.dev.step(1.4)`);
check('the HUD shows the coins', await evaluate(`${game}.scene.getScene('hud').coins.text === String(${S}.wallet.coins).padStart(4, '0')`));

// Coming down with the legs up bumps the basket and costs a patch; with no patches left, the next hit pops it.
await evaluate(`${S}.dev.place(${pads[2].cx}, ${pads[2].y - 8 - 2}, { gear: false, vy: 40 })`);
await evaluate(`${S}.dev.step(0.05)`);
check('legs up on a roof bumps the basket and costs a patch', (await last('hurt'))?.reason === 'BASKET BUMP' && (await evaluate(`${S}.balloon.patches`)) === 2, JSON.stringify(await last('hurt')));
const kept = await evaluate(`(() => { const s = ${S}; s.dev.place(200, 120, { gear: false, vy: 0, patches: 2, safe: 0.5 }); const before = s.balloon.patches; s.dev.place(${pads[2].cx}, ${pads[2].y - 8 - 2}, { gear: false, vy: 40, safe: 0.5 }); s.dev.step(0.05); return [before, s.balloon.patches]; })()`);
check('blinking after a hit, the balloon is safe', kept[0] === kept[1], JSON.stringify(kept));
await evaluate(`(() => { const s = ${S}; s.fares.list = []; const id = s.dev.fare('tourist', 3, 2); s.fares.carry = s.fares.list.find((f) => f.id === id); s.fares.list = []; })()`);
await evaluate(`(() => { const s = ${S}; s.dev.place(${pads[2].cx}, ${pads[2].y - 8 - 2}, { gear: false, vy: 40, patches: 0 }); s.dev.step(0.05); })()`);
const popped = await evaluate(`({ alive: ${S}.balloon.alive, carry: ${S}.fares.carry, back: ${S}.fares.list.map((f) => [f.pad, f.state]) })`);
check('with no patches left a hit pops the balloon', !popped.alive && !!(await last('pop')));
check('the fare parachutes home to their own roof', popped.carry === null && popped.back.some(([pad, st]) => pad === 3 && st === 'arrive'), JSON.stringify(popped.back));
await evaluate(`${S}.dev.step(0.15)`);
await shot('5-pop');
await evaluate(`${S}.dev.step(1.8)`);
const re = await evaluate(`({ ...${S}.balloon, on: ${S}.balloon.on?.pad })`);
check('a new balloon appears on roof 1 after 1.8 s, patched and blinking safe', re.alive && re.landed && re.on === 1 && re.patches === 3 && re.safe > 0 && re.gear, JSON.stringify({ alive: re.alive, on: re.on, patches: re.patches, safe: re.safe }));

// The gas stand: parked on it, the tank fills and coins go.
await evaluate(`(() => { const s = ${S}; s.fares.list = []; s.wallet.coins = 20; })()`);
await landOn(0, 10, ', gas: 40');
await evaluate(`${S}.dev.step(1)`);
const fuel = await evaluate(`({ gas: ${S}.balloon.gas, coins: ${S}.wallet.coins, on: ${S}.balloon.on?.pad })`);
check('parked on the gas stand the tank fills and costs coins', fuel.on === 0 && fuel.gas > 70 && fuel.coins < 20 && fuel.coins >= 5, JSON.stringify(fuel));

// Passing a waiting fare fast fines you 2; a fare kept waiting 24 s gives up.
await evaluate(`(() => { const s = ${S}; s.fares.list = []; s.wallet.coins = 10; s.dev.fare('tourist', 2, 1); })()`);
const fare = await evaluate(`${S}.fares.list[0]`);
await evaluate(`(() => { const s = ${S}; s.dev.place(${fare.x} - 9, ${fare.y}, { gear: false, vx: 70, heat: 0.4 }); s.dev.step(0.3); })()`);
check('brushing past a waiting fare fast costs 2 coins and a "Hey!"', (await evaluate(`${S}.wallet.coins`)) === 8 && !!(await last('fare-fine')), JSON.stringify(await last('fare-fine')));
await evaluate(`(() => { const s = ${S}; s.dev.place(${pads[1].cx}, ${pads[1].y - 13}, { gear: true, vy: 10 }); s.dev.step(25); })()`);
check('a fare kept waiting too long gives up', !!(await last('fare-giveup')));

// The kite and the gull knock the balloon.
await evaluate(`${S}.loadShift(0)`);
await evaluate(`(() => { const s = ${S}; s.frozen = true; s.log.length = 0; s.fares.list = []; })()`);
const kite = await evaluate(`(() => { const s = ${S}; const k = s.hazards.find((h) => h.type === 'kite'); s.dev.place(k.x, k.y + 12, { gear: false, heat: 0.39 }); s.dev.step(0.05); return [k.x, k.y]; })()`);
check('a kite knocks the balloon: OUCH!, a patch lost', (await last('hurt'))?.reason === 'OUCH!', JSON.stringify({ kite, hurt: await last('hurt'), log: await evaluate(`${S}.log`), b: await evaluate(`(({ x, y, alive, safe, landed, patches }) => ({ x, y, alive, safe, landed, patches }))(${S}.balloon)`) }));
await shot('6-kite');
await evaluate(`(() => { const s = ${S}; s.log.length = 0; const g = s.hazards.find((h) => h.type === 'gull'); s.dev.place(g.x, g.y - 12, { gear: false, heat: 0.39, patches: 3 }); s.dev.step(0.05); })()`);
check('so does a gull', (await last('hurt'))?.reason === 'OUCH!');

// The fans and the vent (with their puffs), and a soft landing.
await evaluate(`(() => { const s = ${S}; s.dev.place(200, 120, { gear: false, heat: 0.39, patches: 3, safe: 2 }); s.dev.step(0.3, { right: true }); s.dev.step(0.3, { down: true }); })()`);
await landOn(3, 32);
check('a firmer landing grades soft', (await last('land'))?.grade === 'SOFT', JSON.stringify(await last('land')));

// Sound: every effect so far was asked for, and mute is kept across a reload.
const counts = await evaluate(`${S}.sfx.counts`);
const want = ['legs', 'fan', 'vent', 'land-feather', 'land-soft', 'bump', 'knock', 'pop', 'babble', 'paid', 'glug'];
check('each sound so far was played: ' + want.join(', '), want.every((k) => counts[k] > 0), JSON.stringify(counts));
await evaluate(`(() => { const s = ${S}; s.dev.place(200, 120, { gear: false, gas: 10 }); s.dev.step(0.2); })()`);
check('the low-gas beep sounds below 20', (await evaluate(`${S}.sfx.counts.lowGas ?? 0`)) > 0);
await tap('m');
await sleep(300);
check('M mutes, and the setting is stored', await evaluate(`localStorage.getItem('hot-air-hopper-muted') === '1' && ${game}.sound.mute`));
await shot('7-muted');
await send('Page.reload');
await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await sleep(500);
// Phaser's sound.mute reads back stale until audio runs, so ask the game's own setting.
check('mute is kept after a reload', await evaluate(`import('/src/audio/synth.ts').then((m) => m.isMuted())`));
await tap('m');
await sleep(200);
check('M on the title turns sound back on', await evaluate(`import('/src/audio/synth.ts').then((m) => !m.isMuted() && localStorage.getItem('hot-air-hopper-muted') === '0')`));

// A live minute of shift 1 with nobody flying: fares come and go, nothing breaks.
await tap('Enter');
await until(() => evaluate(`${game}.scene.isActive('game')`));
await sleep(6000);
check('left alone, the shift keeps spawning fares', (await evaluate(`${S}.log.filter((e) => e.type === 'fare-appear').length`)) >= 1);
await shot('8-idle');
console.log(`fps (headless, SwiftShader): ${await evaluate(`Math.round(${game}.loop.actualFps)`)}`);
done();
