// Sound effects, from the concept sheet: each one a few synth voices, pitched in the band's key where it's pitched.
// Every call is counted, so a test can see each sound is wired to something (B6). With no audio (a demo) or before
// the browser lets audio start, calls are counted and make no sound.
import { KINDS, type FareKind } from '../config';
import type { Grade } from '../balloon';
import type { Music } from './music';
import { mtof, type Synth } from './synth';

/** Formant pairs for the babble's vowels: a, i, u, e, o. */
const VOWELS: [number, number][] = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [570, 840]];

export class Sfx {
  /** How many times each sound has been asked for. */
  readonly counts: Record<string, number> = {};

  constructor(private readonly synth: Synth | null, private readonly music: Music | null) {}

  /** Counts the call and returns the synth if it can be heard. */
  private go(name: string) {
    this.counts[name] = (this.counts[name] ?? 0) + 1;
    return this.synth?.live ? this.synth : null;
  }

  private key(m: number) {
    return this.music ? this.music.key(m) : m;
  }

  /** A menu choice. */
  select() {
    const s = this.go('select');
    if (!s) return;
    const t = s.now;
    s.osc('triangle', 660, t, 0.06, 0.08);
    s.osc('triangle', 990, t + 0.06, 0.1, 0.07);
  }

  /** A step between menu items. */
  step() {
    const s = this.go('step');
    if (s) s.osc('triangle', 520, s.now, 0.05, 0.06);
  }

  /** Pause (two notes falling) or resume (rising). */
  pause(on: boolean) {
    const s = this.go(on ? 'pause' : 'resume');
    if (!s) return;
    const t = s.now, [a, b] = on ? [81, 74] : [74, 81];
    s.vibes(this.key(a), t, 0.4, 0.07);
    s.vibes(this.key(b), t + 0.1, 0.5, 0.07);
  }

  /** The town clock strikes three: deep FM bells. */
  clock() {
    const s = this.go('clock');
    if (!s) return;
    for (let i = 0; i < 3; i++) s.bell(mtof(this.key(58)), s.now + i * 0.7, 1.8, 0.14, 2.76, 1.6);
  }

  /** Game over: four Rhodes notes falling. */
  over() {
    const s = this.go('over');
    if (!s) return;
    const t = s.now;
    [74, 70, 67, 62].forEach((m, i) => s.rhodes(this.key(m), t + i * 0.35, 0.8, 0.09, s.sfx));
  }

  /** An extra balloon: the mending bell and a run up the vibes. */
  extra() {
    const s = this.go('extra');
    if (!s) return;
    const t = s.now;
    s.bell(mtof(this.key(86)), t, 1, 0.1, 3.5, 2);
    [74, 77, 81, 86].forEach((m, i) => s.vibes(this.key(m), t + 0.08 + i * 0.07, 0.5, 0.06));
  }

  /** A new high score: a held chord under a fanfare on the vibes. */
  hi() {
    const s = this.go('hi');
    if (!s) return;
    const t = s.now;
    [58, 62, 65, 69].forEach((m) => s.rhodes(this.key(m), t, 1.8, 0.07, s.sfx));
    [74, 77, 81, 86, 89, 86, 93].forEach((m, i) => s.vibes(this.key(m), t + i * 0.11, 0.6, 0.07));
  }

  /** Landing with the legs up: the wicker basket thuds and creaks. */
  bump() {
    const s = this.go('bump');
    if (!s) return;
    const t = s.now;
    s.osc('sine', 170, t, 0.16, 0.35, s.sfx, 0.003, 70);
    s.noise(t + 0.01, 0.14, 'bandpass', 900, 3, 0.12, s.sfx, 0.004, 600);
  }

  /** Something in the air knocks the balloon: a short thwack. */
  knock() {
    const s = this.go('knock');
    if (!s) return;
    const t = s.now;
    s.noise(t, 0.08, 'bandpass', 1300, 1, 0.26, s.sfx, 0.002);
    s.osc('square', 320, t, 0.09, 0.07, s.sfx, 0.002, 150);
  }

  /** Into the sea: a splash and droplets. */
  splash() {
    const s = this.go('splash');
    if (!s) return;
    const t = s.now;
    s.noise(t, 0.55, 'lowpass', 2600, 0.7, 0.26, s.sfx, 0.004, 400);
    for (let i = 0; i < 4; i++) s.osc('sine', 900 + Math.random() * 900, t + 0.12 + i * 0.07, 0.05, 0.04, s.sfx, 0.003, 1800);
  }

  /** A fare gives up waiting: a sigh in their voice. */
  giveup(kind: FareKind) {
    const s = this.go('giveup');
    if (!s) return;
    const t = s.now, p = KINDS[kind].pitch;
    s.osc('triangle', p, t, 0.45, 0.06, s.sfx, 0.05, p * 0.62);
    s.noise(t, 0.45, 'bandpass', 900, 2, 0.04, s.sfx, 0.1, 450);
  }

  /** A passenger parachutes home: a slide whistle falling. */
  parachute() {
    const s = this.go('parachute');
    if (s) s.osc('sine', 1500, s.now + 0.1, 0.8, 0.05, s.sfx, 0.02, 480);
  }

  /** A baker's cake squashed: a soft splat. */
  squash() {
    const s = this.go('squash');
    if (!s) return;
    const t = s.now;
    s.noise(t, 0.18, 'lowpass', 700, 1, 0.2, s.sfx, 0.003, 200);
    s.osc('sine', 220, t, 0.16, 0.18, s.sfx, 0.003, 60);
  }

  /** A new balloon on roof 1: a quick rising run, in key. */
  respawn() {
    const s = this.go('respawn');
    if (!s) return;
    const t = s.now;
    [62, 65, 69, 74].forEach((m, i) => s.vibes(this.key(m), t + i * 0.06, 0.35, 0.06));
    s.osc('triangle', 300, t, 0.35, 0.04, s.sfx, 0.01, 900);
  }

  /** The festival's end: a long held chord, bells and a run up the vibes. */
  festival() {
    const s = this.go('festival');
    if (!s) return;
    const t = s.now;
    [58, 62, 65, 69, 72].forEach((m) => s.rhodes(this.key(m), t, 3.2, 0.06, s.sfx));
    [70, 74, 77, 81, 82, 86, 89, 93, 94].forEach((m, i) => s.vibes(this.key(m), t + i * 0.12, 0.9, 0.06));
    for (let i = 0; i < 3; i++) s.bell(mtof(this.key(82 + i * 5)), t + 1.2 + i * 0.25, 1.6, 0.07, 3.5, 2);
  }

  /** A market gull about to dive: two sharp, falling squawks. */
  squawk() {
    const s = this.go('squawk');
    if (!s) return;
    const t = s.now;
    s.osc('sawtooth', 1500, t, 0.11, 0.05, s.sfx, 0.005, 950);
    s.osc('sawtooth', 1300, t + 0.15, 0.14, 0.05, s.sfx, 0.005, 800);
  }

  /** A windmill's sails, a quarter turn on: a wooden creak. */
  creak() {
    const s = this.go('creak');
    if (s) s.noise(s.now, 0.3, 'bandpass', 320, 9, 0.05, s.sfx, 0.08, 460);
  }

  /** A stunt plane round another loop: an engine swelling past. */
  zoom() {
    const s = this.go('zoom');
    if (!s) return;
    const t = s.now;
    s.osc('sawtooth', 120, t, 0.9, 0.025, s.sfx, 0.35, 170);
    s.noise(t, 0.8, 'lowpass', 500, 0.7, 0.04, s.sfx, 0.3, 900);
  }

  /** A gust on its way: wind rising and falling through the warning and the blow. */
  whoosh() {
    const s = this.go('whoosh');
    if (s) s.noise(s.now, 4, 'bandpass', 500, 0.8, 0.1, s.sfx, 1.6, 1500);
  }

  /** The tide washing over a roof. */
  wash() {
    const s = this.go('wash');
    if (s) s.noise(s.now, 1.6, 'lowpass', 1100, 0.7, 0.14, s.sfx, 0.35, 300);
  }

  /** Legs down (a falling clunk) or up (a rising one), with a latch click. */
  legs(down: boolean) {
    const s = this.go('legs');
    if (!s) return;
    const t = s.now;
    s.osc('triangle', down ? 330 : 220, t, 0.05, 0.16, s.sfx, 0.002, down ? 200 : 330);
    s.osc('triangle', down ? 200 : 330, t + 0.06, 0.06, 0.14, s.sfx, 0.002);
    s.noise(t + 0.06, 0.03, 'bandpass', 2400, 2, 0.08);
  }

  /** A side fan's puff. */
  fan() {
    const s = this.go('fan');
    if (s) s.noise(s.now, 0.08, 'bandpass', 1300, 2, 0.04);
  }

  /** Hot air escaping through the vent at the crown: a soft, high hiss. */
  vent() {
    const s = this.go('vent');
    if (s) s.noise(s.now, 0.16, 'highpass', 3200, 0.6, 0.03, s.sfx, 0.03);
  }

  /** A landing: a feather chimes in the band's chord, the rest thump harder as they get rougher. */
  land(grade: Grade | 'HARD') {
    const s = this.go(`land-${grade.toLowerCase()}`);
    if (!s) return;
    const t = s.now;
    if (grade === 'FEATHER') {
      const c = this.music?.chordNotes() ?? [70, 74, 77, 81];
      s.vibes(c[1], t, 0.5, 0.08);
      s.vibes(c[3], t + 0.08, 0.6, 0.07);
    } else if (grade === 'SOFT') {
      s.osc('sine', 120, t, 0.12, 0.28, s.sfx, 0.003, 60);
      s.noise(t, 0.05, 'bandpass', 1100, 2, 0.07);
    } else if (grade === 'BUMP') {
      s.osc('sine', 110, t, 0.18, 0.4, s.sfx, 0.003, 45);
      s.noise(t, 0.15, 'bandpass', 700, 1, 0.12);
    } else {
      s.osc('sine', 90, t, 0.25, 0.45, s.sfx, 0.003, 35);
      s.noise(t, 0.25, 'lowpass', 1800, 0.7, 0.25);
    }
  }

  /** Cloth dragged on brick: a patch lost. */
  scrape() {
    const s = this.go('scrape');
    if (s) s.noise(s.now, 0.25, 'bandpass', 1600, 3, 0.22, s.sfx, 0.005, 500);
  }

  /** The balloon bursts: the heaviest sound in the game. */
  pop() {
    const s = this.go('pop');
    if (!s) return;
    const t = s.now;
    s.noise(t, 0.12, 'highpass', 1500, 0.7, 0.5, s.sfx, 0.002);
    s.noise(t + 0.05, 0.9, 'lowpass', 900, 0.7, 0.3, s.sfx, 0.01, 120);
    s.osc('sine', 140, t, 0.5, 0.4, s.sfx, 0.004, 30);
  }

  /**
   * A passenger's voice: `n` syllables of a formant-filtered saw at the kind's pitch and pace. `rise` lifts the last one
   * into a question or a shout.
   */
  babble(kind: FareKind, n: number, rise: boolean, vol = 1) {
    const s = this.go('babble');
    if (!s) return;
    const k = KINDS[kind], ctx = s.ctx, step = 0.085 / k.rate;
    let t = s.now + 0.02;
    for (let i = 0; i < n; i++) {
      const [f1, f2] = VOWELS[Math.floor(Math.random() * VOWELS.length)], last = rise && i === n - 1;
      const p = k.pitch * (0.92 + Math.random() * 0.2) * (last ? 1.25 : 1);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(p, t);
      if (last) o.frequency.exponentialRampToValueAtTime(p * 1.4, t + step * 1.6);
      s.env(g, t, 0.012, 0.07 * vol, step * (i === n - 1 ? 1.6 : 0.9));
      for (const [fq, q] of [[f1, 6], [f2, 9]]) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = fq;
        bp.Q.value = q;
        o.connect(bp).connect(g);
      }
      g.connect(s.sfx);
      o.start(t);
      o.stop(t + step * 2 + 0.05);
      t += step * 1.1;
    }
  }

  /** A fare paid: the band's chord, rolled on the vibes, and a coin's ping. */
  paid() {
    const s = this.go('paid');
    if (!s) return;
    const t = s.now, c = this.music?.chordNotes() ?? [70, 74, 77, 81];
    c.forEach((m, i) => s.vibes(m, t + i * 0.07, 0.4, 0.07));
    s.osc('square', mtof(this.key(89)), t + 0.3, 0.06, 0.04);
    s.osc('square', mtof(this.key(94)), t + 0.36, 0.12, 0.04);
  }

  /** A lucky coin: two bright square notes, rising, in key. */
  coin() {
    const s = this.go('coin');
    if (!s) return;
    const t = s.now;
    s.osc('square', mtof(this.key(89)), t, 0.06, 0.05);
    s.osc('square', mtof(this.key(94)), t + 0.06, 0.12, 0.05);
  }

  /** A sewing kit mends a patch (or an extra balloon): a bright FM bell, in key. */
  mend() {
    const s = this.go('mend');
    if (s) s.bell(mtof(this.key(86)), s.now, 1, 0.12, 3.5, 2);
  }

  /** A biplane's engine, rising as it comes: the warning that it's on its way. */
  drone() {
    const s = this.go('drone');
    if (!s) return;
    const ctx = s.ctx, t = s.now, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(78, t);
    o.frequency.linearRampToValueAtTime(96, t + 2.6);
    lfo.frequency.value = 22;
    lg.gain.value = 6;
    lfo.connect(lg).connect(o.frequency);
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    o.connect(lp).connect(g).connect(s.sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 2.9);
    lfo.stop(t + 2.9);
  }

  /** Geese: two falling honks. Loud as a warning, `soft` on the way across. */
  honk(soft = false) {
    const s = this.go('honk');
    if (!s) return;
    const ctx = s.ctx, t = s.now, v = soft ? 0.4 : 1;
    for (const [d, f] of [[0, 330], [0.22, 300]]) {
      const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t + d);
      o.frequency.exponentialRampToValueAtTime(f * 0.85, t + d + 0.16);
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 2;
      s.env(g, t + d, 0.01, 0.12 * v, 0.15);
      o.connect(bp).connect(g).connect(s.sfx);
      o.start(t + d);
      o.stop(t + d + 0.22);
    }
  }

  /** A firework's fuse, hissing louder: the warning before it goes. */
  fizz() {
    const s = this.go('fizz');
    if (s) s.noise(s.now, 1.2, 'highpass', 3000, 0.8, 0.09, s.sfx, 0.9, 6000);
  }

  launch() {
    const s = this.go('launch');
    if (s) s.noise(s.now, 0.5, 'bandpass', 800, 1, 0.12, s.sfx, 0.01, 3000);
  }

  /** A firework bursting: a crack and crackles. */
  burst() {
    const s = this.go('burst');
    if (!s) return;
    const t = s.now;
    s.noise(t, 0.35, 'lowpass', 2500, 0.7, 0.3);
    s.osc('sine', 180, t, 0.3, 0.25, s.sfx, 0.003, 50);
    for (let i = 0; i < 6; i++) s.noise(t + 0.1 + Math.random() * 0.3, 0.02, 'highpass', 5000, 1, 0.05);
  }

  /** The clouds part for the last fare: a rising Rhodes run and a whoosh. */
  gate() {
    const s = this.go('gate');
    if (!s) return;
    const t = s.now;
    [58, 62, 65, 69, 72, 74].forEach((m, i) => s.rhodes(this.key(m), t + i * 0.09, 0.6, 0.08, s.sfx));
    s.noise(t, 1.4, 'bandpass', 600, 0.6, 0.08, s.sfx, 0.5, 2400);
  }

  /** Shift clear: a held chord and a vibes run up. */
  clear() {
    const s = this.go('clear');
    if (!s) return;
    const t = s.now;
    [46, 57, 60, 62, 65].forEach((m) => s.rhodes(this.key(m), t, 1.6, 0.07, s.sfx));
    [77, 81, 84, 86].forEach((m, i) => s.vibes(this.key(m), t + 0.3 + i * 0.12, 0.6, 0.07));
  }

  /** Gas going into the tank. */
  glug() {
    const s = this.go('glug');
    if (s) s.noise(s.now, 0.12, 'bandpass', 2400, 4, 0.06, s.sfx, 0.01, 1200);
  }

  /** Two high beeps: the tank is nearly empty. */
  lowGas() {
    const s = this.go('lowGas');
    if (!s) return;
    const t = s.now;
    s.osc('square', 1320, t, 0.07, 0.05);
    s.osc('square', 990, t + 0.12, 0.07, 0.05);
  }
}
