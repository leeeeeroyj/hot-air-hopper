// The voices, from the concept sheet: filtered noise, plain and FM oscillators, a Rhodes, vibes and a walking bass, on
// Phaser's own audio context through one limiter into its mute node, so M silences everything. Also the burner's
// roar, one looping noise whose loudness and brightness follow the envelope's heat. Nothing plays until the browser
// lets audio start (the first click or key press), or while muted. A demo has no audio context, so no Synth.
import Phaser from 'phaser';

const MUTE_STORAGE = 'hot-air-hopper-muted';
/** Kept here as well as in Phaser: its `mute` reads back stale values until the audio clock runs. */
let muted = false;
export const isMuted = () => muted;

export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** One per audio context, shared by every scene. */
const made = new WeakMap<BaseAudioContext, Synth>();

export class Synth {
  readonly music: GainNode;
  readonly sfx: GainNode;
  private readonly noiseBuf: AudioBuffer;
  private readonly flameGain: GainNode;
  private readonly flameFilter: BiquadFilterNode;

  /** The shared synth for the game's audio context, or null with no Web Audio (a demo, or an old browser). */
  static of(scene: Phaser.Scene): Synth | null {
    const sound = scene.sound;
    if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) return null;
    return made.get(sound.context) ?? new Synth(sound.context, sound.destination);
  }

  private constructor(readonly ctx: AudioContext, destination: AudioNode) {
    made.set(ctx, this);
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.knee.value = 6;
    limit.ratio.value = 8;
    limit.attack.value = 0.003;
    limit.release.value = 0.15;
    const master = ctx.createGain();
    master.gain.value = 0.8;
    limit.connect(master).connect(destination);
    this.music = ctx.createGain();
    this.music.gain.value = 0.5;
    this.music.connect(limit);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.85;
    this.sfx.connect(limit);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The burner: always running, silent until it fires.
    const flame = ctx.createBufferSource();
    flame.buffer = this.noiseBuf;
    flame.loop = true;
    this.flameFilter = ctx.createBiquadFilter();
    this.flameFilter.type = 'lowpass';
    this.flameFilter.frequency.value = 500;
    this.flameGain = ctx.createGain();
    this.flameGain.gain.value = 0;
    flame.connect(this.flameFilter).connect(this.flameGain).connect(this.sfx);
    flame.start();
  }

  /** Running and not muted: sounds will be heard. */
  get live() {
    return this.ctx.state === 'running' && !muted;
  }

  get now() {
    return this.ctx.currentTime;
  }

  /** The burner's roar: on while it fires (quieter on an empty tank), brighter as the envelope heats. */
  burner(on: boolean, heat: number, empty: boolean) {
    const now = this.now;
    this.flameGain.gain.setTargetAtTime(on ? (empty ? 0.06 : 0.16) : 0, now, on ? 0.05 : 0.12);
    this.flameFilter.frequency.setTargetAtTime(380 + heat * 700, now, 0.08);
  }

  /** An attack to `peak`, then an exponential fall to `sustain` over `dec` s. */
  env(g: GainNode, t: number, a: number, peak: number, dec: number, sustain = 0.0001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + dec);
  }

  osc(type: OscillatorType, f: number, t: number, dur: number, peak: number, dest: AudioNode = this.sfx, a = 0.005, f2?: number) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    this.env(g, t, a, peak, dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + a + dur + 0.05);
    return o;
  }

  noise(t: number, dur: number, type: BiquadFilterType, freq: number, q: number, peak: number, dest: AudioNode = this.sfx, a = 0.003, f2?: number) {
    const ctx = this.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noiseBuf;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    f.Q.value = q;
    this.env(g, t, a, peak, dur);
    s.connect(f).connect(g).connect(dest);
    s.start(t, Math.random() * 1.5);
    s.stop(t + a + dur + 0.05);
  }

  /** A two-operator FM electric piano. */
  rhodes(m: number, t: number, dur: number, peak: number, dest: AudioNode) {
    const ctx = this.ctx, f = mtof(m), car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.value = f;
    mod.frequency.value = f;
    mg.gain.setValueAtTime(f * 1.4, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.04, t + 0.5);
    mod.connect(mg).connect(car.frequency);
    this.env(g, t, 0.006, peak, dur + 0.5);
    car.connect(g).connect(dest);
    car.start(t);
    mod.start(t);
    car.stop(t + dur + 0.7);
    mod.stop(t + dur + 0.7);
  }

  /** A sine with a short bright overtone: vibraphone. */
  vibes(m: number, t: number, dur: number, peak: number, dest: AudioNode = this.sfx) {
    this.osc('sine', mtof(m), t, dur + 1.1, peak, dest, 0.003);
    this.osc('sine', mtof(m) * 4, t, 0.25, peak * 0.18, dest, 0.002);
  }

  /** A plucked triangle through a lowpass: upright bass. */
  bass(m: number, t: number, dur: number, peak: number, dest: AudioNode) {
    const ctx = this.ctx, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = mtof(m);
    lp.type = 'lowpass';
    lp.frequency.value = 650;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** A two-operator FM bell at `ratio`, its brightness falling to 2 Hz over the note. */
  bell(f: number, t: number, dur: number, peak: number, ratio: number, index: number) {
    const ctx = this.ctx, c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    c.frequency.value = f;
    m.frequency.value = f * ratio;
    mg.gain.setValueAtTime(f * index, t);
    mg.gain.exponentialRampToValueAtTime(2, t + dur * 0.9);
    m.connect(mg).connect(c.frequency);
    this.env(g, t, 0.003, peak, dur);
    c.connect(g).connect(this.sfx);
    c.start(t);
    m.start(t);
    c.stop(t + dur + 0.1);
    m.stop(t + dur + 0.1);
  }
}

/** Sound starts on unless it was switched off last visit. */
export function restoreMute(scene: Phaser.Scene) {
  try {
    muted = localStorage.getItem(MUTE_STORAGE) === '1';
  } catch {
    // Storage blocked: sound stays on.
  }
  scene.sound.mute = muted;
}

export function toggleMute(scene: Phaser.Scene) {
  muted = !muted;
  scene.sound.mute = muted;
  try {
    localStorage.setItem(MUTE_STORAGE, muted ? '1' : '0');
  } catch {
    // Storage blocked: the setting lasts for this visit only.
  }
}
