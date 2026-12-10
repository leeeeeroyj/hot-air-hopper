// Milestone 4: twelve shifts and their tricks, the town clock, extra balloons, the time bonus and the festival's end.
// The reachability check (B8): every pad has an open path from roof 1 and takes a landing at a slow and a fast drop.
// Usage: node tools/m4-test.mjs <project-dir> <out-dir>
import { session, sleep } from './cdp.mjs';

const [project = '.', out = 'm4-out'] = process.argv.slice(2);
const t = await session({ project, out, port: 5405, debugPort: 9605, width: 1664, height: 912 });
const { evaluate, until, shot, tap, check, done } = t;
const game = `__hotAirHopper`, S = `${game}.scene.getScene('game')`;

await until(() => evaluate(`!!(window.${game} && ${game}.scene.isActive('title'))`));
await tap('Enter');
await until(() => evaluate(`!!${S}?.balloon`));
await sleep(400);

const reset = (i) => evaluate(`(() => { const s = ${S}; s.loadShift(${i}); s.frozen = true; s.hintT = 0; s.log.length = 0; s.fares.list = []; s.fares.closed = true; return true; })()`);
const logOf = (type) => evaluate(`${S}.log.filter((e) => e.type === ${JSON.stringify(type)})`);
const counts = () => evaluate(`({ ...${S}.sfx.counts })`);

// All twelve load, in order, each with its balloon on roof 1.
const loaded = await evaluate(`(() => { const s = ${S}, out = []; for (let i = 0; i < 12; i++) { s.loadShift(i); const p = s.pads.get(1); out.push({ n: s.shift.n, name: s.shift.name, on: s.balloon.on?.pad, x: s.balloon.x === p.cx }); } return out; })()`);
check('twelve shifts load in order, each with the balloon on roof 1', loaded.length === 12 && loaded.every((s, i) => s.n === i + 1 && s.on === 1 && s.x), JSON.stringify(loaded.map((s) => s.name)));

// B8, part one: an open path. A search over balloon positions (2 px grid, legs down, the gap closed) from roof 1 to a
// spot just above each pad, against the solids where they are at times through the shift. A moving pad must be
// reachable at most of those times; a roof the tide covers, whenever the tide is out.
const reach = await evaluate(`(async () => {
  const { SHIFTS, solidsOf, blockAt, padsOf, waterAt } = await import('/src/shifts.ts');
  const C = await import('/src/config.ts');
  const H = C.HALF_WIDTH, TOP = C.CROWN, BOT = C.BASKET_BOTTOM + C.LEGS_DROP, W = C.WIDTH, HT = C.HEIGHT;
  const results = [];
  for (const shift of SHIFTS) {
    const moving = shift.blocks.some((b) => b.move) || !!shift.water?.tide;
    const times = moving ? Array.from({ length: 12 }, (_, k) => k * 4) : [0];
    const tally = {};
    for (const t of times) {
      const solids = solidsOf(shift).map((s) => { if (s.block) { const at = blockAt(s.block, t); return { ...s, x: at.x, y: at.y }; } if (s.water) return { ...s, y: waterAt(shift.water, t) }; return s; });
      const pads = padsOf(shift);
      for (const [id, p] of pads) { if (p.block.move) { const at = blockAt(p.block, t); p.x0 = at.x; p.x1 = at.x + p.block.w; p.y = at.y; p.cx = at.x + p.block.w / 2; } }
      const free = (x, y) => !solids.some((s) => x - H < s.x + s.w && x + H > s.x && y - TOP < s.y + s.h && y + BOT > s.y);
      const cols = Math.ceil(W / 2), rows = Math.ceil(HT / 2), seen = new Uint8Array(cols * rows);
      const home = pads.get(1), sx = Math.round(home.cx / 2), sy = Math.floor((home.y - BOT - 1) / 2);
      const q = [[sx, sy]];
      seen[sy * cols + sx] = 1;
      while (q.length) {
        const [cx, cy] = q.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || seen[ny * cols + nx]) continue;
          seen[ny * cols + nx] = 1;
          if (free(nx * 2, ny * 2)) q.push([nx, ny]); else seen[ny * cols + nx] = 2;
        }
      }
      const water = shift.water ? waterAt(shift.water, t) : Infinity;
      for (const [id, p] of pads) {
        const covered = water < p.y + 2;
        const ok = !covered && [...Array(cols).keys()].some((cx) => cx * 2 >= p.x0 && cx * 2 <= p.x1 && [0, 1, 2].some((k) => { const cy = Math.floor((p.y - BOT - 1) / 2) - k; return cy >= 0 && seen[cy * cols + cx] === 1 && free(cx * 2, cy * 2); }));
        tally[id] ??= { ok: 0, n: 0, covered: 0, moving: !!p.block.move };
        if (covered) tally[id].covered++;
        else { tally[id].n++; if (ok) tally[id].ok++; }
      }
    }
    results.push({ n: shift.n, tally });
  }
  return results;
})()`);
const unreachable = [];
for (const { n, tally } of reach) for (const [id, r] of Object.entries(tally)) {
  const need = r.moving ? Math.ceil(r.n * 0.5) : r.n;
  if (r.n === 0 || r.ok < need) unreachable.push(`shift ${n} pad ${id}: ${r.ok}/${r.n}`);
}
check('B8: every pad on every shift has an open path from roof 1 (moving pads most of the time, tidal roofs at low tide)', unreachable.length === 0, unreachable.join('; ') || `${reach.length} shifts`);

// B8, part two: landable at the slowest and fastest sensible speeds. Legs down over each pad: a drop from just above
// at 12 px/s (a feather), and one from 40 px up at 60 px/s with no burner (falling free with the legs down tops out
// under the 75 hard line). Hazards are cleared; the tidal roof is tried at low tide.
const drops = await evaluate(`(() => {
  const s = ${S}, fails = [], grades = {};
  for (let i = 0; i < 12; i++) {
    for (const id of [0, 1, 2, 3]) {
      for (const [up, vy] of [[1.5, 12], [40, 60]]) {
        s.loadShift(i);
        s.frozen = true;
        s.dev.calm();
        s.fares.list = [];
        s.fares.closed = true;
        s.dev.shiftAt(2);
        s.log.length = 0;
        const p = s.pads.get(id);
        s.dev.place(p.cx, p.y - 11 - up, { gear: true, vy, heat: 0, gas: 80 });
        let land = null;
        for (let k = 0; k < 180 && !land; k++) { s.dev.step(1 / 60); land = s.log.find((e) => e.type === 'land' || e.type === 'hurt' || e.type === 'pop'); }
        const key = 'shift ' + (i + 1) + ' pad ' + id + (up < 2 ? ' slow' : ' fast');
        if (!land || land.type !== 'land' || land.pad !== id) fails.push(key + ': ' + JSON.stringify(land));
        else grades[key] = land.grade;
      }
    }
  }
  return { fails, grades };
})()`);
const slow = Object.entries(drops.grades).filter(([k]) => k.endsWith('slow')).map(([, g]) => g);
check('B8: every pad on every shift takes a landing from a slow drop and a fast one', drops.fails.length === 0, drops.fails.join('; ') || `${Object.keys(drops.grades).length} landings`);
check('and the slow drops are all feathers', slow.length === 48 && slow.every((g) => g === 'FEATHER'), JSON.stringify([...new Set(slow)]));

// Shift 2, Fish Market: a gull circles, squawks and flashes over a balloon below it, then dives at it.
await reset(1);
const before = await counts();
const dive = await evaluate(`(() => {
  const s = ${S}, h = s.hazards.find((x) => x.type === 'diver'), d = h.def;
  for (let k = 0; k < 60; k++) {
    s.dev.place(d.cx, d.cy + 36, { gear: true, vy: 0 });
    s.dev.step(0.1);
    if (h.state === 'warn' && !s.log.some((e) => e.type === 'hurt')) return { warned: true, hurtWhileWarn: false };
  }
  return { warned: false };
})()`);
await sleep(200);
await shot('1-diver-warns');
const hit = await evaluate(`(() => { const s = ${S}, h = s.hazards.find((x) => x.type === 'diver'), d = h.def; for (let k = 0; k < 30; k++) { s.dev.place(d.cx, d.cy + 36, { gear: true, vy: 0 }); s.dev.step(0.05); if (s.log.some((e) => e.type === 'hurt')) break; } return s.log.map((e) => e.type); })()`);
const after = await counts();
check('Fish Market: a gull warns (squawk, flash) before it dives, then knocks the balloon', dive.warned && hit.indexOf('hazard-warn') < hit.indexOf('hazard-dive') && hit.indexOf('hazard-dive') < hit.indexOf('hurt') && (after.squawk ?? 0) > (before.squawk ?? 0), JSON.stringify(hit));

// Shift 3, Washing Lines: a gust warns (whoosh, streaks, the sheets stir), then blows a balloon sideways and billows
// the sheets; between gusts the air is still.
await reset(2);
const gust = await evaluate(`(() => {
  const s = ${S}, sheet = s.hazards.find((x) => x.type === 'sheet');
  const drift = (t) => { s.dev.shiftAt(t); s.dev.place(200, 60, { gear: false, vy: 0, vx: 0, heat: 0.39 }); s.dev.step(0.3); return s.balloon.vx; };
  const calm = drift(2);
  s.dev.shiftAt(6.2);
  s.dev.step(0.4);
  const warn = s.log.find((e) => e.type === 'gust-warn');
  const blown = drift(8.9);
  return { calm, warn, blown, sheet: sheet.sw };
})()`);
await shot('2-gust');
check('Washing Lines: a gust warns first, then pushes the balloon its way and billows the sheets', !!gust.warn && Math.abs(gust.calm) < 0.5 && Math.sign(gust.blown) === gust.warn.dir && Math.abs(gust.blown) > 5 && Math.sign(gust.sheet) === gust.warn.dir && Math.abs(gust.sheet) > 0.3, JSON.stringify(gust));
const sheetHit = await evaluate(`(() => { const s = ${S}; s.dev.shiftAt(2); const h = s.hazards.find((x) => x.type === 'sheet'); s.dev.place(h.x + h.def.w / 2, h.y + h.def.h / 2, { gear: true, vy: 0 }); s.dev.step(1 / 60); return s.log.some((e) => e.type === 'hurt' && e.reason === 'OUCH!'); })()`);
check('a sheet knocks a balloon that flies into it', sheetHit);

// Shift 4, Ferry Slip: the ferry carries a balloon parked on it, and its fares; the sea splashes.
await reset(3);
const ferry = await evaluate(`(() => {
  const s = ${S}, p = s.pads.get(3);
  s.dev.calm();
  s.dev.fare('tourist', 3, 1);
  const f = s.fares.list[0], fo = f.x - p.cx;
  s.dev.step(1.5);
  const fareOk = Math.abs(f.x - p.cx - fo) < 0.01;
  s.fares.list = [];
  s.dev.place(p.cx, p.y - 13, { gear: true, vy: 10 });
  s.dev.step(0.5);
  const landed = s.balloon.landed && s.balloon.on?.pad === 3, off = s.balloon.x - p.cx, x0 = p.cx;
  s.dev.step(3);
  return { fareOk, landed, still: s.balloon.landed && s.balloon.on?.pad === 3, kept: Math.abs(s.balloon.x - p.cx - off) < 0.01, moved: Math.abs(p.cx - x0) };
})()`);
await shot('3-ferry');
check('Ferry Slip: the ferry carries its fares and a balloon parked on it', ferry.fareOk && ferry.landed && ferry.still && ferry.kept && ferry.moved > 3, JSON.stringify(ferry));
const splash = await evaluate(`(() => { const s = ${S}; s.log.length = 0; s.dev.place(404, 180, { gear: true, vy: 30, patches: 3 }); s.dev.step(0.5); return { hurt: s.log.find((e) => e.type === 'hurt'), landed: s.balloon.landed, patches: s.balloon.patches }; })()`);
check('the sea splashes: a patch, and the balloon bounces off instead of landing', splash.hurt?.reason === 'SPLASH!' && !splash.landed && splash.patches === 2, JSON.stringify(splash));

// Shift 6, Sandcastle Beach: the tide covers the low roof. Fares keep off it while it's covered or about to be; one
// waiting there wades off; a balloon parked there is splashed off.
await reset(5);
const tide = await evaluate(`(() => {
  const s = ${S};
  s.dev.calm();
  s.fares.closed = false;
  s.dev.shiftAt(4);
  const soon = [];
  for (let k = 0; k < 20; k++) { s.fares.list = []; const a = s.fares.spawn(null), b = s.fares.spawn(null); for (const f of [a, b]) if (f) soon.push([f.pad, f.dest]); }
  s.dev.shiftAt(40);
  const later = [];
  for (let k = 0; k < 20; k++) { s.fares.list = []; const a = s.fares.spawn(null), b = s.fares.spawn(null); for (const f of [a, b]) if (f) later.push([f.pad, f.dest]); }
  s.fares.list = [];
  s.fares.closed = true;
  s.dev.shiftAt(13);
  s.dev.fare('tourist', 3, 1);
  s.dev.step(4);
  const waded = s.log.some((e) => e.type === 'fare-giveup' && e.pad === 3) && s.log.some((e) => e.type === 'flood' && e.pad === 3);
  return { soon, later, waded, level: s.solids.find((x) => x.water).y };
})()`);
check('the tide: fares keep off the low roof while it is covered or soon will be, and use it when the tide is out', tide.soon.length > 0 && tide.soon.every(([p, d]) => p !== 3 && d !== 3) && tide.later.some(([p, d]) => p === 3 || d === 3), JSON.stringify({ soon: tide.soon.length, later: tide.later.slice(0, 6) }));
check('a fare waiting on the low roof wades off when the tide covers it', tide.waded, JSON.stringify(tide));
await shot('4-high-tide');
const parked = await evaluate(`(() => {
  const s = ${S};
  s.loadShift(5); s.frozen = true; s.dev.calm(); s.fares.list = []; s.fares.closed = true; s.log.length = 0;
  s.dev.shiftAt(8);
  const p = s.pads.get(3);
  s.dev.place(p.cx, p.y - 12, { gear: true, vy: 8, patches: 3 });
  s.dev.step(0.4);
  const landed = s.balloon.landed && s.balloon.on?.pad === 3;
  s.dev.step(10);
  return { landed, hurt: s.log.find((e) => e.type === 'hurt'), afloat: !s.balloon.landed || s.balloon.on?.pad !== 3 };
})()`);
const c6 = await counts();
check('a balloon parked on the low roof is splashed off by the rising tide', parked.landed && parked.hurt?.reason === 'SPLASH!' && parked.afloat && (c6.wash ?? 0) > 0, JSON.stringify(parked));

// Shift 7, Windmill Hill: the sails turn, creaking, and knock a balloon in their way.
await reset(6);
const mill = await evaluate(`(() => {
  const s = ${S}, h = s.hazards.find((x) => x.type === 'sails'), a0 = h.a;
  s.dev.step(4);
  const turned = h.a - a0;
  let best = 0;
  for (let k = 1; k < 4; k++) if (Math.sin(h.a + k * Math.PI / 2) < Math.sin(h.a + best * Math.PI / 2)) best = k;
  const th = h.a + best * Math.PI / 2, r = 30;
  s.log.length = 0;
  s.dev.place(h.x + r * Math.cos(th) - 2.5 * Math.sin(th), h.y + r * Math.sin(th) + 2.5 * Math.cos(th), { gear: true, vy: 0 });
  s.dev.step(1 / 60);
  return { turned, hurt: s.log.find((e) => e.type === 'hurt') };
})()`);
const c7 = await counts();
await shot('5-windmill');
check('Windmill Hill: the sails turn, creak each quarter, and knock a balloon on them', mill.turned > 1.5 && mill.hurt?.reason === 'OUCH!' && (c7.creak ?? 0) > 0, JSON.stringify(mill));

// Shift 8, Air Show: two planes loop on the band's beat (eight beats a loop), trailing smoke, and knock.
await reset(7);
const show = await evaluate(`(() => {
  const s = ${S}, h = s.hazards.find((x) => x.type === 'stunt'), x0 = h.x, y0 = h.y;
  s.dev.step(h.def.period);
  const back = Math.hypot(h.x - x0, h.y - y0);
  s.log.length = 0;
  s.dev.place(h.x, h.y + 4, { gear: true, vy: 0 });
  s.dev.step(1 / 60);
  return { period: h.def.period, beat: 60 / s.shift.music.bpm, back, loops: s.hazards.filter((x) => x.type === 'stunt').length, hurt: s.log.find((e) => e.type === 'hurt') };
})()`);
const c8 = await counts();
await shot('6-air-show');
check('Air Show: two planes loop every eight beats, and knock a balloon in their path', show.loops === 2 && Math.abs(show.period - 8 * show.beat) < 1e-9 && show.back < 1 && show.hurt?.reason === 'OUCH!' && (c8.zoom ?? 0) > 0, JSON.stringify(show));

// Shift 10, Big Wheel: two cabins ride the wheel, level, carrying a balloon parked on one.
await reset(9);
const wheel = await evaluate(`(() => {
  const s = ${S}, p = s.pads.get(2), q = s.pads.get(3), m = p.block.move;
  s.dev.calm();
  const r = (pad) => Math.hypot(pad.cx - m.cx, pad.y - 3 - m.cy);
  s.dev.shiftAt(0);
  const a = { x: p.cx, y: p.y };
  s.dev.shiftAt(m.period / 4);
  const b = { x: p.cx, y: p.y };
  s.dev.shiftAt(5);
  s.dev.place(p.cx, p.y - 13, { gear: true, vy: 8 });
  s.dev.step(0.5);
  const landed = s.balloon.landed && s.balloon.on?.pad === 2, off = s.balloon.x - p.cx, y0 = p.y;
  s.dev.step(4);
  return { r2: r(p), r3: r(q), quarter: Math.hypot(b.x - a.x, b.y - a.y), landed, still: s.balloon.landed && s.balloon.on?.pad === 2, kept: Math.abs(s.balloon.x - p.cx - off) < 0.01, rose: y0 - p.y };
})()`);
await shot('7-big-wheel');
check('Big Wheel: the cabins turn on the rim and carry a parked balloon round', Math.abs(wheel.r2 - 46) < 0.01 && Math.abs(wheel.r3 - 46) < 0.01 && Math.abs(wheel.quarter - 46 * Math.SQRT2) < 0.5 && wheel.landed && wheel.still && wheel.kept && Math.abs(wheel.rose) > 2, JSON.stringify(wheel));

// The town clock strikes after 150 s: the shift ends, the fares go home, no balloon is lost, and the next shift loads.
await reset(0);
const strike = await evaluate(`(() => {
  const s = ${S}, lives = s.lives;
  s.fares.closed = false;
  s.dev.fare('tourist', 2, 3);
  s.dev.clockTo(149.9);
  s.dev.step(0.3);
  const struck = s.log.some((e) => e.type === 'clock'), home = s.fares.list.every((f) => f.state === 'leave') && s.fares.closed;
  s.dev.step(3.2);
  return { struck, home, next: s.shiftIndex, lives: s.lives === lives };
})()`);
const c0 = await counts();
check('the town clock strikes at 150 s: fares go home, no balloon lost, then the next shift', strike.struck && strike.home && strike.next === 1 && strike.lives && (c0.clock ?? 0) > 0, JSON.stringify(strike));

// Another balloon every 500 coins.
await reset(0);
const extra = await evaluate(`(() => { const s = ${S}, l = s.lives; s.dev.coins(499); s.dev.step(0.1); const before = s.lives; s.dev.coins(500); s.dev.step(0.1); s.dev.coins(1000); s.dev.step(0.1); return { l, before, after: s.lives, logs: s.log.filter((e) => e.type === 'extra').length }; })()`);
const cx = await counts();
check('an extra balloon at 500 coins and again at 1000, with its sound', extra.before === extra.l && extra.after === extra.l + 2 && extra.logs === 2 && (cx.extra ?? 0) >= 2, JSON.stringify(extra));

// The time bonus: clearing with 90 s left pays 30 more.
const bonus = await evaluate(`(() => {
  const s = ${S};
  s.loadShift(0); s.frozen = true; s.dev.calm(); s.fares.list = []; s.fares.closed = true; s.log.length = 0;
  s.dev.carry('tourist', 1, 'UP');
  s.dev.clockTo(60);
  const g = s.dev.gate();
  s.dev.place(g.x, 40, { gear: false, heat: 1, gas: 80 });
  const gas = s.balloon.gas;
  s.dev.step(1.2, { up: true });
  const clear = s.log.find((e) => e.type === 'shift-clear');
  return { pay: clear?.pay, gas };
})()`);
check('clearing a shift early pays a third of a coin for each second left', bonus.pay >= 10 + 30 + Math.floor(bonus.gas / 2) - 2, JSON.stringify(bonus));

// Shift 12, Grand Finale: through the last gap, fireworks, then WHAT A FESTIVAL!
await reset(11);
const c11 = await counts();
await evaluate(`(() => { const s = ${S}; s.dev.calm(); s.dev.carry('baker', 1, 'UP'); const g = s.dev.gate(); s.dev.place(g.x, 40, { gear: false, heat: 1, gas: 80 }); s.dev.step(1.2, { up: true }); s.dev.step(2); })()`);
await sleep(300);
await shot('8-finale');
await evaluate(`${S}.dev.step(3)`);
await sleep(400);
const fin = await evaluate(`({ over: ${S}.log.some((e) => e.type === 'festival-over'), mode: ${S}.mode, menu: ${S}.menu?.title, items: ${S}.menu?.items.map((i) => i.text) })`);
const c12 = await counts();
check('the Grand Finale: fireworks through the last gap, then WHAT A FESTIVAL!', fin.over && fin.mode === 'done' && fin.menu === 'WHAT A FESTIVAL!' && (c12.burst ?? 0) - (c11.burst ?? 0) >= 6, JSON.stringify({ ...fin, bursts: (c12.burst ?? 0) - (c11.burst ?? 0) }));
await shot('9-festival-over');

const want = ['squawk', 'whoosh', 'wash', 'creak', 'zoom', 'clock', 'extra', 'burst'];
const all = await counts();
check('every new sound played', want.every((k) => all[k] > 0), JSON.stringify(Object.fromEntries(want.map((k) => [k, all[k] ?? 0]))));

done();
