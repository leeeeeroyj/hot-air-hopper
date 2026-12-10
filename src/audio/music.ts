// The basket radio: a lounge band from the concept sheet. Rhodes, a bass, brushed drums, a shaker and vibes, with a
// song for each time of day: an easy bossa in B♭ in the morning, an up-tempo swing in E♭ in the afternoon and a slow
// ballad in A♭ in the evening, each transposed and paced a little per shift. Notes are scheduled a little ahead on the
// audio clock, so the beat holds whatever the frame rate. The layers follow the flying, changing on the beat or the
// bar: the drums hush on a final approach, a shaker comes in when a tip runs low, and the vibes take the tune on a
// streak. The title's theme is the morning song with every layer in.
import type { TimeOfDay } from '../palettes';
import type { Synth } from './synth';

/** A bar's chord: bass root (MIDI), quality (for the walking bass's third), and the Rhodes voicing. */
interface Chord { r: number; q: 'maj' | 'min' | 'dom'; v: number[] }

interface Song {
  /** Its key in semitones from B♭, so effects written in B♭ land in it. */
  base: number;
  chords: Chord[];
  /** The tune, per bar: [beat, MIDI note, beats long]. */
  tune: [number, number, number][][];
  /** The eighths in each bar where the Rhodes plays, and how long it holds (beats). */
  comp: number[][];
  hold: number;
  /** How late the off-beat eighths come, as a share of a beat. */
  swing: number;
  bass: 'bossa' | 'walk' | 'ballad';
  drums: 'bossa' | 'swing' | 'ballad';
}

export const SONGS: Record<TimeOfDay, Song> = {
  morning: {
    base: 0, hold: 1.4, swing: 0.05, bass: 'bossa', drums: 'bossa',
    chords: [
      { r: 46, q: 'maj', v: [57, 60, 62, 65] }, { r: 43, q: 'min', v: [58, 62, 65, 69] }, { r: 48, q: 'min', v: [58, 62, 63, 67] }, { r: 41, q: 'dom', v: [57, 62, 63, 67] },
      { r: 50, q: 'min', v: [60, 62, 65, 69] }, { r: 43, q: 'dom', v: [59, 64, 65, 69] }, { r: 48, q: 'min', v: [58, 62, 63, 67] }, { r: 41, q: 'dom', v: [57, 62, 63, 67] },
    ],
    tune: [
      [[0, 77, 1.5], [1.5, 74, 0.5], [2, 72, 1], [3, 69, 1]], [[0, 70, 1.5], [1.5, 74, 0.5], [2, 77, 2]],
      [[0, 75, 1], [1, 74, 0.5], [1.5, 72, 0.5], [2, 70, 2]], [[0, 69, 1], [1, 72, 1], [2, 75, 1.5], [3.5, 74, 0.5]],
      [[0, 72, 1.5], [1.5, 69, 0.5], [2, 65, 1], [3, 69, 1]], [[0, 71, 1], [1, 74, 1], [2, 77, 1.5], [3.5, 76, 0.5]],
      [[0, 75, 1.5], [1.5, 74, 0.5], [2, 72, 1], [3, 70, 1]], [[0, 69, 1.5], [1.5, 72, 0.5], [2, 70, 2]],
    ],
    comp: [[0, 3], [0, 5], [1, 4], [0, 3, 6], [0, 5], [0, 3], [1, 4, 7], [0, 3]],
  },
  afternoon: {
    base: 5, hold: 0.9, swing: 0.2, bass: 'walk', drums: 'swing',
    chords: [
      { r: 51, q: 'maj', v: [55, 58, 62, 63] }, { r: 48, q: 'dom', v: [58, 62, 64, 67] }, { r: 41, q: 'min', v: [56, 60, 63, 67] }, { r: 46, q: 'dom', v: [56, 60, 62, 67] },
      { r: 43, q: 'min', v: [58, 62, 65, 69] }, { r: 48, q: 'dom', v: [58, 62, 64, 67] }, { r: 41, q: 'min', v: [56, 60, 63, 67] }, { r: 46, q: 'dom', v: [56, 60, 62, 67] },
    ],
    tune: [
      [[0, 70, 1], [1, 72, 0.5], [1.5, 74, 0.5], [2, 75, 1.5], [3.5, 74, 0.5]], [[0, 76, 1.5], [1.5, 72, 0.5], [2, 70, 2]],
      [[0, 68, 1], [1, 72, 1], [2, 75, 1], [3, 79, 1]], [[0, 77, 1.5], [1.5, 74, 0.5], [2, 70, 1], [3, 68, 1]],
      [[0, 74, 1.5], [1.5, 70, 0.5], [2, 65, 1], [3, 67, 1]], [[0, 64, 1], [1, 67, 1], [2, 70, 1.5], [3.5, 72, 0.5]],
      [[0, 68, 1.5], [1.5, 72, 0.5], [2, 75, 1], [3, 72, 1]], [[0, 74, 1.5], [1.5, 72, 0.5], [2, 70, 2]],
    ],
    comp: [[0, 3], [2, 5], [0, 3], [1, 4], [0, 3], [2, 5], [0, 3], [1, 6]],
  },
  evening: {
    base: -2, hold: 3.6, swing: 0.12, bass: 'ballad', drums: 'ballad',
    chords: [
      { r: 44, q: 'maj', v: [60, 63, 67, 70] }, { r: 41, q: 'min', v: [56, 60, 63, 67] }, { r: 46, q: 'min', v: [61, 65, 68, 72] }, { r: 39, q: 'dom', v: [61, 65, 67, 72] },
      { r: 48, q: 'min', v: [58, 62, 63, 67] }, { r: 41, q: 'min', v: [56, 60, 63, 67] }, { r: 46, q: 'min', v: [61, 65, 68, 72] }, { r: 39, q: 'dom', v: [61, 65, 68, 70] },
    ],
    tune: [
      [[0, 72, 2], [2, 70, 1], [3, 67, 1]], [[0, 68, 3], [3, 72, 1]],
      [[0, 73, 2], [2, 72, 1], [3, 68, 1]], [[0, 70, 3], [3, 67, 1]],
      [[0, 67, 2], [2, 70, 1], [3, 74, 1]], [[0, 72, 3], [3, 68, 1]],
      [[0, 73, 1.5], [1.5, 72, 0.5], [2, 68, 1], [3, 65, 1]], [[0, 67, 4]],
    ],
    comp: [[0, 4], [0], [0, 4], [0, 6], [0, 4], [0], [0, 4], [0]],
  },
};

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
  /** The song for the time of day; semitones from its key, and tempo. */
  song: Song = SONGS.morning;
  tr = 0;
  bpm = 104;
  /** The bar playing now, for stingers in the same chord. */
  chord = 0;
  /** Each layer's level now, and the level it's heading for at the next beat (drums, Rhodes) or bar (the rest). */
  readonly level: Record<Layer, number> = { drums: 1, rhodes: 1, bass: 1, lead: 0, shaker: 0 };
  private want: Record<Layer, number> = { drums: 1, rhodes: 1, bass: 1, lead: 0, shaker: 0 };
  private gains: Record<Layer, GainNode>;
  private timer: ReturnType<typeof setInterval> | undefined;
  private next = 0;
  private step = 0;

  constructor(private readonly synth: Synth) {
    const g = {} as Record<Layer, GainNode>;
    for (const n of LAYERS) {
      g[n] = synth.ctx.createGain();
      g[n].gain.value = this.level[n];
      g[n].connect(synth.music);
    }
    this.gains = g;
  }

  /** Plays the song for `tod`, `tr` semitones from its key at `bpm`. */
  set(tod: TimeOfDay, tr: number, bpm: number) {
    this.song = SONGS[tod];
    this.tr = tr;
    this.bpm = bpm;
  }

  get playing() {
    return !!this.timer;
  }

  /** Eighths played since the start. */
  get position() {
    return this.step;
  }

  /** A note written in B♭ moved into the key playing now: for effects and stingers. */
  key(m: number) {
    return m + this.song.base + this.tr;
  }

  /** The current chord's voicing an octave up, in key: for stingers. */
  chordNotes() {
    return this.song.chords[this.chord].v.map((m) => m + 12 + this.tr);
  }

  start() {
    if (this.timer) return;
    this.step = 0;
    this.next = 0;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  /** Stops and lets the notes already scheduled ring out. */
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

  /** Says where the layers should go; the band moves them on its next beat or bar. */
  follow(m: Mood) {
    this.want.drums = this.theme ? 1 : m.approach ? 0.2 : 1;
    this.want.rhodes = m.approach && !this.theme ? 0.7 : 1;
    this.want.lead = this.theme || m.streak ? 1 : 0;
    this.want.shaker = !this.theme && m.lowTip ? 1 : 0;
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

  /** Moves a layer to where it's wanted, at time `t`. */
  private move(n: Layer, t: number) {
    if (this.level[n] === this.want[n]) return;
    this.level[n] = this.want[n];
    this.gains[n].gain.setTargetAtTime(this.level[n], t, 0.06);
  }

  private play(step: number, t0: number, spb: number) {
    const s = this.synth, g = this.gains, song = this.song, bar = Math.floor(step / 8) % 8, pos = step % 8, tr = this.tr, c = song.chords[bar];
    // Swung eighths: the off-beats come late.
    const t = t0 + (pos % 2 ? song.swing * spb : 0);
    this.chord = bar;
    // The drums and Rhodes answer the approach on the beat, so the hush comes before the roof; the rest on the bar.
    if (pos % 2 === 0) {
      this.move('drums', t);
      this.move('rhodes', t);
    }
    if (pos === 0) for (const n of ['lead', 'shaker', 'bass'] as Layer[]) this.move(n, t);
    this.bassNote(c, song.chords[(bar + 1) % 8], pos, t, spb, g.bass);
    if (song.comp[bar].includes(pos)) for (const m of c.v) s.rhodes(m + tr, t, pos === 0 ? spb * song.hold : spb * 0.7, song.drums === 'ballad' ? 0.04 : 0.05, g.rhodes);
    this.drums(pos, t, spb, g.drums);
    s.noise(t, 0.04, 'highpass', 9000, 0.5, pos % 2 ? 0.018 : 0.03, g.shaker);
    s.noise(t + spb / 4, 0.04, 'highpass', 9000, 0.5, 0.014, g.shaker);
    for (const [b, m, d] of song.tune[bar]) if (Math.round(b * 2) === pos) s.vibes(m + tr, t, d * spb, 0.09, g.lead);
  }

  /**
   * The bass. Bossa: root, then the fifth on the and of 2 and on 3, and a push into the next root. Walk: a quarter-note
   * line of root, third, fifth and a step into the next root. Ballad: root and fifth, held.
   */
  private bassNote(c: Chord, next: Chord, pos: number, t: number, spb: number, out: AudioNode) {
    const s = this.synth, tr = this.tr, style = this.song.bass, nr = next.r;
    if (style === 'walk') {
      if (pos % 2) return;
      const third = c.q === 'maj' || c.q === 'dom' ? 4 : 3;
      s.bass([c.r, c.r + third, c.r + 7, nr + (nr > c.r ? -1 : 1)][pos / 2] + tr, t, spb * 0.95, 0.34, out);
    } else if (style === 'bossa') {
      const n = pos === 0 ? c.r : pos === 3 || pos === 4 ? c.r + 7 : pos === 7 ? nr : null;
      if (n !== null) s.bass(n + tr, t, spb * (pos === 0 ? 1.4 : 0.9), 0.34, out);
    } else if (pos === 0 || pos === 4) s.bass((pos === 0 ? c.r : c.r + 7) + tr, t, spb * 1.9, 0.3, out);
  }

  /** Brushes and a soft kick, in the song's feel. */
  private drums(pos: number, t: number, spb: number, out: AudioNode) {
    const s = this.synth, style = this.song.drums;
    const kick = (v: number) => s.osc('sine', 95, t, 0.2, v, out, 0.004, 48);
    const swish = (dur: number, v: number) => s.noise(t, dur, 'bandpass', 2600, 0.8, v, out, 0.07);
    const tap = (v: number) => s.noise(t, 0.08, 'bandpass', 1900, 1.2, v, out);
    const ride = (v: number) => s.noise(t, 0.06, 'highpass', 7000, 0.7, v, out);
    if (style === 'bossa') {
      // A soft kick on 1 and the and of 2, and a rim click on a bossa's clave.
      if (pos === 0 || pos === 3 || pos === 4) kick(pos === 3 ? 0.12 : 0.2);
      if ([0, 3, 6].includes(pos)) s.noise(t, 0.03, 'bandpass', 2400, 6, 0.07, out);
      if (pos % 2 === 0) swish(0.2, 0.035);
      ride(pos % 2 ? 0.018 : 0.028);
    } else if (style === 'swing') {
      // The ride's "ding, ding-a", the hi-hat on 2 and 4, brushes and a feathered kick.
      if (pos % 2 === 0) {
        ride(0.04);
        kick(0.1);
      }
      if (pos === 3 || pos === 7) ride(0.025);
      if (pos === 2 || pos === 6) tap(0.08);
      if (pos === 0 || pos === 4) swish(0.3, 0.04);
    } else {
      // Ballad: a long sweep each beat, a rim click on 4, a soft kick on 1.
      if (pos % 2 === 0) swish(spb * 0.9, 0.04);
      if (pos === 0) kick(0.16);
      if (pos === 6) s.noise(t, 0.03, 'bandpass', 2400, 6, 0.06, out);
      if (pos % 2) ride(0.012);
    }
  }
}
