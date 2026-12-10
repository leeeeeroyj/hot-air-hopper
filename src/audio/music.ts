// The basket radio: a lounge band from the concept sheet. Rhodes, a walking bass, brushed drums, a shaker and vibes
// on an eight-bar bossa in B♭, swung, transposed and paced for each shift. Notes are scheduled a little ahead on the
// audio clock, so the beat holds whatever the frame rate. The layers follow the flying: the drums hush on a final
// approach, a shaker comes in when a tip runs low, and the vibes take the tune on a streak. The title's theme plays
// every layer. (The three time-of-day moods arrive in milestone 5.)
import type { Synth } from './synth';

/** Each bar's chord: bass root (MIDI) and quality, and the Rhodes voicing. */
const CHORDS = [
  { r: 46, q: 'maj', v: [57, 60, 62, 65] }, { r: 43, q: 'min', v: [58, 62, 65, 69] }, { r: 48, q: 'min', v: [58, 62, 63, 67] }, { r: 41, q: 'dom', v: [57, 62, 63, 67] },
  { r: 50, q: 'min', v: [60, 62, 65, 69] }, { r: 43, q: 'dom', v: [59, 64, 65, 69] }, { r: 48, q: 'min', v: [58, 62, 63, 67] }, { r: 41, q: 'dom', v: [57, 62, 63, 67] },
];
/** The tune, per bar: [beat, MIDI note, beats long]. */
const TUNE: [number, number, number][][] = [
  [[0, 77, 1.5], [1.5, 74, 0.5], [2, 72, 1], [3, 69, 1]], [[0, 70, 1.5], [1.5, 74, 0.5], [2, 77, 2]],
  [[0, 75, 1], [1, 74, 0.5], [1.5, 72, 0.5], [2, 70, 2]], [[0, 69, 1], [1, 72, 1], [2, 75, 1.5], [3.5, 74, 0.5]],
  [[0, 72, 1.5], [1.5, 69, 0.5], [2, 65, 1], [3, 69, 1]], [[0, 71, 1], [1, 74, 1], [2, 77, 1.5], [3.5, 76, 0.5]],
  [[0, 75, 1.5], [1.5, 74, 0.5], [2, 72, 1], [3, 70, 1]], [[0, 69, 1.5], [1.5, 72, 0.5], [2, 70, 2]],
];
/** The eighths in each bar where the Rhodes comps. */
const COMP = [[0, 3], [0, 5], [1, 4], [0, 3, 6], [0, 5], [0, 3], [1, 4, 7], [0, 3]];

export type Layer = 'drums' | 'rhodes' | 'bass' | 'lead' | 'shaker';
const LAYERS: Layer[] = ['drums', 'rhodes', 'bass', 'lead', 'shaker'];

/** What the band listens to each frame. */
export interface Mood {
  /** Legs down, close above a roof: the drums hush. */
  approach: boolean;
  /** A carried tip below a third: the shaker comes in. */
  lowTip: boolean;
  /** A streak of ×2 or better: the vibes take the tune. */
  streak: boolean;
}

export class Music {
  /** Every layer in: the title's theme. */
  theme = false;
  /** Semitones from B♭, and tempo. */
  tr = 0;
  bpm = 104;
  /** The bar playing now, for stingers in the same chord. */
  chord = 0;
  private gains: Record<Layer, GainNode>;
  private timer: ReturnType<typeof setInterval> | undefined;
  private next = 0;
  private step = 0;

  constructor(private readonly synth: Synth) {
    const g = {} as Record<Layer, GainNode>;
    for (const n of LAYERS) {
      g[n] = synth.ctx.createGain();
      g[n].gain.value = n === 'lead' || n === 'shaker' ? 0 : 1;
      g[n].connect(synth.music);
    }
    this.gains = g;
  }

  get playing() {
    return !!this.timer;
  }

  /** Eighths played since the start. */
  get position() {
    return this.step;
  }

  /** A note transposed into the current key. */
  key(m: number) {
    return m + this.tr;
  }

  /** The current chord's voicing an octave up, in key: for stingers. */
  chordNotes() {
    return CHORDS[this.chord].v.map((m) => m + 12 + this.tr);
  }

  start() {
    if (this.timer) return;
    this.step = 0;
    this.next = 0;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  /** Stops and lets the notes already scheduled ring out, then lets the layers go. */
  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  destroy() {
    this.stop();
    const now = this.synth.now;
    for (const n of LAYERS) this.gains[n].gain.setTargetAtTime(0, now, 0.15);
    setTimeout(() => LAYERS.forEach((n) => this.gains[n].disconnect()), 1500);
  }

  /** Brings layers in and out smoothly. */
  follow(m: Mood) {
    const now = this.synth.now, set = (n: Layer, v: number) => this.gains[n].gain.setTargetAtTime(v, now, 0.25);
    set('drums', this.theme ? 1 : m.approach ? 0.2 : 1);
    set('rhodes', m.approach && !this.theme ? 0.7 : 1);
    set('lead', this.theme || m.streak ? 1 : 0);
    set('shaker', !this.theme && m.lowTip ? 1 : 0);
  }

  private schedule() {
    const s = this.synth;
    if (!s.live) {
      this.next = 0;
      return;
    }
    const spb = 60 / this.bpm;
    // Re-anchor after silence (a hidden tab, mute) rather than racing to catch up.
    if (this.next < s.now) this.next = s.now + 0.06;
    while (this.next < s.now + 0.12) {
      this.play(this.step, this.next, spb);
      this.step++;
      this.next += spb / 2;
    }
  }

  private play(step: number, t0: number, spb: number) {
    const s = this.synth, g = this.gains, bar = Math.floor(step / 8) % 8, pos = step % 8, tr = this.tr, c = CHORDS[bar];
    // Swung eighths: the off-beats come late.
    const t = t0 + (pos % 2 ? 0.14 * spb : 0);
    this.chord = bar;
    if (pos % 2 === 0) {
      // A walking bass: root, third, fifth, then a step into the next bar's root.
      const nr = CHORDS[(bar + 1) % 8].r, third = c.q === 'maj' || c.q === 'dom' ? 4 : 3;
      const n = [c.r, c.r + third, c.r + 7, nr + (nr > c.r ? -1 : 1)][pos / 2];
      s.bass(n + tr, t, spb * 0.95, 0.34, g.bass);
    }
    if (COMP[bar].includes(pos)) for (const m of c.v) s.rhodes(m + tr, t, pos === 0 ? spb * 1.4 : spb * 0.7, 0.05, g.rhodes);
    // Brushes: a swish on 1 and 3 (with a soft kick on 1), a tap on 2 and 4, and the ride.
    if (pos === 0 || pos === 4) {
      s.noise(t, 0.32, 'bandpass', 2600, 0.8, 0.05, g.drums, 0.07);
      if (pos === 0) s.osc('sine', 95, t, 0.2, 0.22, g.drums, 0.004, 48);
    }
    if (pos === 2 || pos === 6) s.noise(t, 0.08, 'bandpass', 1900, 1.2, 0.09, g.drums);
    if ([0, 2, 3, 4, 6, 7].includes(pos)) s.noise(t, 0.06, 'highpass', 7000, 0.7, pos % 2 ? 0.02 : 0.035, g.drums);
    s.noise(t, 0.04, 'highpass', 9000, 0.5, pos % 2 ? 0.018 : 0.03, g.shaker);
    s.noise(t + spb / 4, 0.04, 'highpass', 9000, 0.5, 0.014, g.shaker);
    for (const [b, m, d] of TUNE[bar]) if (Math.round(b * 2) === pos) s.vibes(m + tr, t, d * spb, 0.09, g.lead);
  }
}
