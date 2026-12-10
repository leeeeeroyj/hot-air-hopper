// One input layer. Keyboard: arrows or W A S D fly (up burns, down vents, the sides spin the fans), Space, X or Enter
// raise and lower the legs, M sound, Esc back. Controller: left stick or D-pad flies, A legs, Y sound, Back returns.
// The last device used decides the hints. Touch arrives in milestone 6.
import Phaser from 'phaser';

export type Device = 'keys' | 'pad';

export interface ControlState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  /** Edges: true only on the frame they're pressed. */
  legs: boolean;
  mute: boolean;
  back: boolean;
  device: Device;
}

/** Standard gamepad mapping. */
const BTN = { A: 0, Y: 3, BACK: 8 } as const;

type KeyName = 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | 'A' | 'D' | 'W' | 'S';

export class Controls {
  device: Device = 'keys';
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
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.keyboard?.off('keydown', key));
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
      device: this.device,
    };
    if (s.up || s.down || s.left || s.right || s.legs || s.mute || s.back) this.device = 'keys';

    const pad = this.scene.input.gamepad?.pad1;
    if (pad?.connected) {
      const down = new Set<number>([BTN.A, BTN.Y, BTN.BACK].filter((i) => pad.buttons[i]?.pressed));
      const edge = (i: number) => down.has(i) && !this.prevButtons.has(i);
      this.prevButtons = down;
      const x = pad.leftStick.x, y = pad.leftStick.y;
      const up = pad.up || y < -0.35, dn = pad.down || y > 0.5, l = pad.left || x < -0.35, r = pad.right || x > 0.35;
      if (up || dn || l || r || down.size) this.device = 'pad';
      s.up ||= up;
      s.down ||= dn;
      s.left ||= l;
      s.right ||= r;
      s.legs ||= edge(BTN.A);
      s.mute ||= edge(BTN.Y);
      s.back ||= edge(BTN.BACK);
    }
    s.device = this.device;
    return s;
  }
}
