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
