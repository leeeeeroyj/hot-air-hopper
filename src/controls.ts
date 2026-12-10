// One input layer. Keyboard: arrows or W A S D fly (up burns, down vents, the sides spin the fans), Space, X or Enter
// raise and lower the legs, M sound, P or Esc pause. Controller: left stick or D-pad flies, A legs, Y sound, Start or
// Back pauses. Touch: the floating stick steers (the sides spin the fans, down vents), BURN held fires the burner, LEGS
// tapped works the legs, the II pauses and the speaker mutes (touch.ts). In menus, up and down choose and Enter, Space or A confirms; a click or tap picks. The last device used
// decides the hints.
import Phaser from 'phaser';
import { touchControls } from './touch';

export type Device = 'keys' | 'pad' | 'touch';

export interface ControlState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** Edges: true only on the frame they're pressed. */
  legs: boolean;
  mute: boolean;
  back: boolean;
  pause: boolean;
  /** Menus: confirm, and a step up (-1) or down (1). */
  confirm: boolean;
  nav: -1 | 0 | 1;
  device: Device;
}

/** Standard gamepad mapping. */
const BTN = { A: 0, Y: 3, BACK: 8, START: 9, UP: 12, DOWN: 13 } as const;

type KeyName = 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | 'A' | 'D' | 'W' | 'S';

export class Controls {
  /** Phones and tablets start in touch mode, so the hints are right before the first touch. */
  device: Device = touchControls.coarse ? 'touch' : 'keys';
  private readonly keys: Record<KeyName, Phaser.Input.Keyboard.Key>;
  /** Keys pressed since the last read, kept so a tap shorter than a frame still counts. */
  private presses = new Set<string>();
  private prevButtons = new Set<number>();

  constructor(private readonly scene: Phaser.Scene) {
    this.keys = scene.input.keyboard!.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S') as Controls['keys'];
    const key = (e: KeyboardEvent) => {
      if (!e.repeat) this.presses.add(e.code);
    };
    scene.input.keyboard!.on('keydown', key);
    // A click is the keyboard-and-mouse player; a tap on the game (a menu button, say) is touch.
    const point = (p: Phaser.Input.Pointer) => (this.device = p.wasTouch ? 'touch' : 'keys');
    scene.input.on('pointerdown', point);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.keyboard?.off('keydown', key);
      scene.input.off('pointerdown', point);
    });
  }

  read(): ControlState {
    const k = this.keys, pressed = this.presses;
    this.presses = new Set();
    const just = (...codes: string[]) => codes.some((c) => pressed.has(c));
    const s: ControlState = {
      up: k.UP.isDown || k.W.isDown,
      down: k.DOWN.isDown || k.S.isDown,
      left: k.LEFT.isDown || k.A.isDown,
      right: k.RIGHT.isDown || k.D.isDown,
      legs: just('Space', 'KeyX', 'Enter', 'NumpadEnter'),
      mute: just('KeyM'),
      back: just('Escape'),
      pause: just('KeyP'),
      confirm: just('Enter', 'NumpadEnter', 'Space'),
      nav: just('ArrowUp', 'KeyW') ? -1 : just('ArrowDown', 'KeyS') ? 1 : 0,
      device: this.device,
    };
    if (s.up || s.down || s.left || s.right || s.legs || s.mute || s.back || s.pause) this.device = 'keys';

    const pad = this.scene.input.gamepad?.pad1;
    if (pad?.connected) {
      const x = pad.leftStick.x, y = pad.leftStick.y;
      const up = pad.up || y < -0.35, dn = pad.down || y > 0.5, l = pad.left || x < -0.35, r = pad.right || x > 0.35;
      // The stick's menu steps count as buttons, so a held stick steps once.
      const down = new Set<number>([BTN.A, BTN.Y, BTN.BACK, BTN.START].filter((i) => pad.buttons[i]?.pressed));
      if (up) down.add(BTN.UP);
      if (dn) down.add(BTN.DOWN);
      const prev = this.prevButtons;
      const edge = (i: number) => down.has(i) && !prev.has(i);
      this.prevButtons = down;
      if (up || dn || l || r || down.size) this.device = 'pad';
      s.up ||= up;
      s.down ||= dn;
      s.left ||= l;
      s.right ||= r;
      s.legs ||= edge(BTN.A);
      s.mute ||= edge(BTN.Y);
      s.back ||= edge(BTN.BACK);
      s.pause ||= edge(BTN.START);
      s.confirm ||= edge(BTN.A);
      if (!s.nav) s.nav = edge(BTN.UP) ? -1 : edge(BTN.DOWN) ? 1 : 0;
    }

    // Touch: the stick's push past its thresholds (down needs a firmer push: the vent is the risky one), BURN, and the
    // taps. Up on the stick does nothing: the burner is its own button.
    const t = touchControls, v = t.stick(), legs = t.took('legs'), pause = t.took('pause'), mute = t.took('mute');
    s.up ||= t.burning;
    if (v) {
      s.down ||= v.y > 0.6;
      s.left ||= v.x < -0.4;
      s.right ||= v.x > 0.4;
    }
    s.legs ||= legs;
    s.pause ||= pause;
    s.mute ||= mute;
    if (t.active || legs || pause || mute) this.device = 'touch';
    t.render();
    s.device = this.device;
    return s;
  }
}
