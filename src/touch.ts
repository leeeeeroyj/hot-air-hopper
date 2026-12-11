// Touch: the controls drawn as page elements, so they can sit in the bars beside the game on wide phones, read from
// page-level pointer events, because Phaser only hears touches that start on its canvas.
//   Left thumb: a floating stick that steers. A touch anywhere on the left of the screen centres it where it lands;
//   push to the sides for the fans, down to vent. If the thumb wanders past the rim, the stick follows it.
//   Right thumb: BURN (hold) low in the corner and LEGS (tap) above it. A touch anywhere on the right takes the nearer
//   of the two; a thumb that lands on BURN keeps burning wherever it slides, until it lifts. LEGS is filled while the
//   legs are down, BURN while it's held.
//   Top bar: the II pauses and resumes, the speaker mutes. Their targets are taller than the bar, and the II reaches
//   into the bar beside the game, so a thumb can hit them.
import { ATTRACT } from './attract';
import { BAR, FONT, WIDTH } from './config';

type Circle = { x: number; y: number; r: number };
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Button = 'burn' | 'legs';
export type Tap = 'legs' | 'pause' | 'mute';

/** The stick's reach and the buttons, game px (each at least thumb-sized in CSS px whatever the scale). */
const STICK = { r: 18, min: 40 };
const BURN = { r: 21, min: 40 };
const LEGS = { r: 14, min: 28 };
const LABELS: Record<Button, string> = { burn: 'BURN', legs: 'ROPES' };
/** Where the stick's side ends and the buttons' side starts, as shares of the screen's width. */
const SIDE = { stick: 0.45, buttons: 0.55 };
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
  /** Each touch on the right, and the button it landed on. */
  private right = new Map<number, Button>();
  private taps = new Set<Tap>();
  private els: { ring: HTMLDivElement; knob: HTMLDivElement; burn: HTMLDivElement; legs: HTMLDivElement } | undefined;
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

  /** A thumb is holding BURN. */
  get burning() {
    for (const b of this.right.values()) if (b === 'burn') return true;
    return false;
  }

  /** Tapped since the last call (each tap counts once). */
  took(which: Tap) {
    return this.taps.delete(which);
  }

  /** Redraws the controls. Call once per frame. */
  render() {
    if (!this.visible) {
      if (this.els) for (const el of [this.els.ring, this.els.burn, this.els.legs]) el.style.display = 'none';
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
    // Filled with a bold rim when on (BURN held, the legs down), an outline when off: shape, never colour alone.
    for (const b of ['burn', 'legs'] as Button[]) {
      const c = l[b], on = b === 'burn' ? this.burning : this.legsDown;
      Object.assign(els[b].style, {
        display: 'flex', left: `${c.x - c.r}px`, top: `${c.y - c.r}px`, width: `${c.r * 2}px`, height: `${c.r * 2}px`,
        fontSize: `${Math.max(11, Math.round(c.r * 0.34))}px`, color: on ? '#2a1f4a' : `rgb(${INK})`,
        background: on ? `rgba(${INK}, 0.85)` : 'rgba(30, 24, 64, 0.25)',
        border: `${on ? 4 : 2}px solid rgba(${INK}, ${on ? 0.95 : 0.7})`,
      });
      els[b].dataset.down = String(on);
    }
  }

  /** Where each control and target is, in CSS px. Exposed for the tests. */
  layout(): { stick: Circle; burn: Circle; legs: Circle; pause: Rect; speaker: Rect; rect: DOMRect } {
    const canvas = document.querySelector('#game canvas');
    const rect = canvas?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    const k = rect.width / WIDTH, W = window.innerWidth, H = window.innerHeight;
    const gutter = Math.max(0, Math.min(rect.left, W - rect.right));
    const sr = Math.max(STICK.r * k, STICK.min), br = Math.max(BURN.r * k, BURN.min), lr = Math.max(LEGS.r * k, LEGS.min);
    // Centred in the bars beside the game where they're wide enough, otherwise over the bottom corners; LEGS above
    // BURN and a little in, where the thumb reaches by bending.
    const stick = { x: Math.max(gutter / 2, sr + MARGIN), y: H - sr - MARGIN * 2, r: sr };
    const burn = { x: W - Math.max(gutter / 2, br + MARGIN), y: H - br - MARGIN * 2, r: br };
    const legs = { x: burn.x - br * 0.45, y: burn.y - br - lr - MARGIN * 1.5, r: lr };
    const y1 = rect.top + Math.max(BAR * k, TARGET_H);
    const pause = { x0: rect.left + PAUSE_X * k, y0: 0, x1: rect.right >= W - 2 ? W : rect.right + gutter, y1 };
    const speaker = { x0: rect.left + SPEAKER_X * k, y0: 0, x1: pause.x0, y1 };
    return { stick, burn, legs, pause, speaker, rect };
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
    } else if (x >= W * SIDE.buttons) {
      // The nearer button, measured in its own radii so the small LEGS isn't crowded out.
      const d = (b: Button) => Math.hypot(x - l[b].x, y - l[b].y) / l[b].r;
      const b: Button = d('legs') < d('burn') ? 'legs' : 'burn';
      this.right.set(e.pointerId, b);
      if (b === 'legs') this.taps.add('legs');
    }
  }

  private build() {
    const ring = document.createElement('div'), knob = document.createElement('div');
    const fixed = { position: 'fixed', borderRadius: '50%', pointerEvents: 'none', zIndex: '5', boxSizing: 'border-box' };
    Object.assign(ring.style, fixed);
    Object.assign(knob.style, { position: 'absolute', left: '0', top: '0', borderRadius: '50%' });
    ring.dataset.touch = 'stick';
    ring.append(knob);
    const button = (b: Button) => {
      const el = document.createElement('div');
      Object.assign(el.style, fixed, { alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: '600', letterSpacing: '0.04em' });
      el.textContent = LABELS[b];
      el.dataset.touch = b;
      return el;
    };
    const burn = button('burn'), legs = button('legs');
    document.body.append(ring, burn, legs);
    return { ring, knob, burn, legs };
  }
}

export const touchControls = new TouchControls();
