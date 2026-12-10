// Touch: the controls drawn as page elements, so they can sit in the bars beside the game on wide phones, read from
// page-level pointer events, because Phaser only hears touches that start on its canvas.
//   Left thumb: a floating stick. A touch anywhere on the left of the screen centres it where it lands; push up to burn,
//   to the sides for the fans, down to vent. If the thumb wanders past the rim, the stick follows it.
//   Right thumb: a tap anywhere on the right raises or lowers the legs. The LEGS button in the corner shows them:
//   filled when they're down.
//   Top bar: the II pauses and resumes, the speaker mutes. Their targets are taller than the bar, and the II reaches
//   into the bar beside the game, so a thumb can hit them.
import { ATTRACT } from './attract';
import { BAR, FONT, WIDTH } from './config';

type Circle = { x: number; y: number; r: number };
type Rect = { x0: number; y0: number; x1: number; y1: number };
export type Tap = 'legs' | 'pause' | 'mute';

/** The stick's reach and the LEGS button, game px (each at least thumb-sized in CSS px whatever the scale). */
const STICK = { r: 18, min: 40 };
const LEGS = { r: 16, min: 32 };
/** The left and right shares of the screen that the stick and legs take. */
const SIDE = { stick: 0.45, legs: 0.55 };
/** Gap kept from the screen's edges, CSS px. */
const MARGIN = 8;
/** The top bar's targets, game px, and the least height a target gets, CSS px. */
const SPEAKER_X = 374, PAUSE_X = 397, TARGET_H = 44;
const INK = '255, 248, 236';

class TouchControls {
  /** The game is running a run (not the title, not a demo): the II and speaker answer. */
  armed = false;
  /** The balloon's legs are down: the LEGS button is filled. */
  legsDown = true;
  private shown = false;
  private stickHeld: { id: number; ox: number; oy: number; x: number; y: number } | undefined;
  /** Touches on the right, and which way they last pressed, so a slide doesn't count twice. */
  private right = new Set<number>();
  private taps = new Set<Tap>();
  private els: { ring: HTMLDivElement; knob: HTMLDivElement; legs: HTMLDivElement } | undefined;
  private touched = false;
  readonly coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  constructor() {
    if (ATTRACT) return;
    window.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => {
      const h = this.stickHeld;
      if (h?.id !== e.pointerId) return;
      h.x = e.clientX;
      h.y = e.clientY;
      // Past the rim, the ring follows the thumb.
      const r = this.layout().stick.r, dx = h.x - h.ox, dy = h.y - h.oy, d = Math.hypot(dx, dy);
      if (d > r) {
        h.ox = h.x - (dx / d) * r;
        h.oy = h.y - (dy / d) * r;
      }
    });
    const up = (e: PointerEvent) => {
      if (this.stickHeld?.id === e.pointerId) this.stickHeld = undefined;
      this.right.delete(e.pointerId);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  /** On while flying: not on menus, paused, at game over or in a demo. */
  show(on: boolean) {
    if (on === this.shown) return;
    this.shown = on;
    if (!on) {
      this.stickHeld = undefined;
      this.right.clear();
      this.taps.delete('legs');
    }
    this.render();
  }

  /** Drawn and listening: on a touch screen (or once the screen has been touched) while flying. */
  get visible() {
    return this.shown && (this.coarse || this.touched);
  }

  /** A thumb is on the stick or the right side. */
  get active() {
    return this.stickHeld !== undefined || this.right.size > 0;
  }

  /** The thumb's offset from the ring's centre, -1..1 on each axis, or nothing when no thumb is on it. */
  stick(): { x: number; y: number } | undefined {
    const h = this.stickHeld;
    if (!h) return undefined;
    const r = this.layout().stick.r;
    return { x: (h.x - h.ox) / r, y: (h.y - h.oy) / r };
  }

  /** Tapped since the last call (each tap counts once). */
  took(which: Tap) {
    return this.taps.delete(which);
  }

  /** Redraws the controls. Call once per frame. */
  render() {
    if (!this.visible) {
      if (this.els) for (const el of [this.els.ring, this.els.legs]) el.style.display = 'none';
      return;
    }
    const els = (this.els ??= this.build()), l = this.layout(), h = this.stickHeld, v = this.stick(), s = l.stick;
    // Held, the ring sits where the thumb is; otherwise at home in the corner, faint.
    const cx = h ? h.ox : s.x, cy = h ? h.oy : s.y;
    Object.assign(els.ring.style, {
      display: 'block', left: `${cx - s.r}px`, top: `${cy - s.r}px`, width: `${s.r * 2}px`, height: `${s.r * 2}px`,
      background: `rgba(${INK}, 0.08)`, border: `2px solid rgba(${INK}, ${h ? 0.6 : 0.3})`,
    });
    const k = s.r * 0.42;
    Object.assign(els.knob.style, {
      width: `${k * 2}px`, height: `${k * 2}px`, background: `rgba(${INK}, ${h ? 0.55 : 0.22})`,
      transform: `translate(${s.r - k - 2 + (v?.x ?? 0) * s.r}px, ${s.r - k - 2 + (v?.y ?? 0) * s.r}px)`,
    });
    // LEGS: filled with a bold rim when they're down, an outline when they're up (shape, never colour alone).
    const c = l.legs, on = this.legsDown, held = this.right.size > 0;
    Object.assign(els.legs.style, {
      display: 'flex', left: `${c.x - c.r}px`, top: `${c.y - c.r}px`, width: `${c.r * 2}px`, height: `${c.r * 2}px`,
      fontSize: `${Math.max(11, Math.round(c.r * 0.36))}px`, color: on ? '#2a1f4a' : `rgb(${INK})`,
      background: on ? `rgba(${INK}, ${held ? 0.95 : 0.8})` : `rgba(30, 24, 64, ${held ? 0.5 : 0.25})`,
      border: `${on ? 4 : 2}px solid rgba(${INK}, ${on ? 0.95 : 0.7})`,
    });
    els.legs.dataset.down = String(on);
  }

  /** Where each control and target is, in CSS px. Exposed for the tests. */
  layout(): { stick: Circle; legs: Circle; pause: Rect; speaker: Rect; rect: DOMRect } {
    const canvas = document.querySelector('#game canvas');
    const rect = canvas?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    const k = rect.width / WIDTH, W = window.innerWidth, H = window.innerHeight;
    const gutter = Math.max(0, Math.min(rect.left, W - rect.right));
    const sr = Math.max(STICK.r * k, STICK.min), lr = Math.max(LEGS.r * k, LEGS.min);
    // Centred in the bars beside the game where they're wide enough, otherwise over the bottom corners.
    const stick = { x: Math.max(gutter / 2, sr + MARGIN), y: H - sr - MARGIN * 2, r: sr };
    const legs = { x: W - Math.max(gutter / 2, lr + MARGIN), y: H - lr - MARGIN * 2, r: lr };
    const y1 = rect.top + Math.max(BAR * k, TARGET_H);
    const pause = { x0: rect.left + PAUSE_X * k, y0: 0, x1: rect.right >= W - 2 ? W : rect.right + gutter, y1 };
    const speaker = { x0: rect.left + SPEAKER_X * k, y0: 0, x1: pause.x0, y1 };
    return { stick, legs, pause, speaker, rect };
  }

  private down(e: PointerEvent) {
    if (e.pointerType !== 'touch') return;
    const l = this.layout(), x = e.clientX, y = e.clientY;
    const inside = (r: Rect) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1;
    if (this.armed && inside(l.pause)) return void this.taps.add('pause');
    if (this.armed && inside(l.speaker)) return void this.taps.add('mute');
    if (!this.shown) return;
    this.touched = true;
    // The rest of the top bar is the HUD's; the flying starts below it.
    if (y < l.rect.top + BAR * (l.rect.width / WIDTH)) return;
    const W = window.innerWidth;
    if (!this.stickHeld && x < W * SIDE.stick) {
      // Keep the ring on screen.
      const r = l.stick.r;
      this.stickHeld = { id: e.pointerId, ox: Math.max(r, Math.min(W - r, x)), oy: Math.max(r, Math.min(window.innerHeight - r, y)), x, y };
    } else if (x >= W * SIDE.legs) {
      this.right.add(e.pointerId);
      this.taps.add('legs');
    }
  }

  private build() {
    const ring = document.createElement('div'), knob = document.createElement('div'), legs = document.createElement('div');
    const fixed = { position: 'fixed', borderRadius: '50%', pointerEvents: 'none', zIndex: '5', boxSizing: 'border-box' };
    Object.assign(ring.style, fixed);
    Object.assign(knob.style, { position: 'absolute', left: '0', top: '0', borderRadius: '50%' });
    Object.assign(legs.style, fixed, { alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: '600', letterSpacing: '0.04em' });
    legs.textContent = 'LEGS';
    ring.dataset.touch = 'stick';
    legs.dataset.touch = 'legs';
    ring.append(knob);
    document.body.append(ring, legs);
    return { ring, knob, legs };
  }
}

export const touchControls = new TouchControls();
