import type { MapId } from './maps.ts';
import type { WeaponId } from './weapons.ts';

export const EMOTES = ['wave', 'dance', 'laugh', 'flex', 'cheer'] as const;
export type EmoteId = (typeof EMOTES)[number];

export function isEmote(value: string | undefined): value is EmoteId {
  return value === 'wave' || value === 'dance' || value === 'laugh' || value === 'flex' || value === 'cheer';
}

const EMOTE_KEY: Record<string, EmoteId> = {
  z: 'wave',
  x: 'dance',
  c: 'laugh',
  v: 'flex',
  b: 'cheer',
};

export type TdCommand =
  | { type: 'roll' }
  | { type: 'truck' }
  | { type: 'yard' }
  | { type: 'codex' }
  | { type: 'players'; count: number }
  | { type: 'mode'; mode: MapId }
  | { type: 'depart' }
  | { type: 'send' }
  | { type: 'select'; uid: string }
  | { type: 'preview'; id: number }
  | { type: 'give-up' }
  | { type: 'resume' }
  | { type: 'pause' }
  | { type: 'codex-page'; page: number }
  | { type: 'close-reveal' }
  | { type: 'again' }
  | { type: 'exit' }
  | { type: 'mute' }
  | { type: 'slash' }
  | { type: 'emote'; id: EmoteId }
  | { type: 'armory' }
  | { type: 'cash-roll' }
  | { type: 'upgrade' }
  | { type: 'buy'; id: WeaponId }
  | { type: 'equip'; id: WeaponId };

export interface TdFrame {
  moveX: number;
  moveZ: number;
  interact: boolean;
  pointerDown: boolean;
  slash: boolean;
  pointerX: number;
  pointerY: number;
  digit: number | null;
  commands: TdCommand[];
}

export class TdInput {
  private readonly keys = new Set<string>();
  private readonly commands: TdCommand[] = [];
  private interact = false;
  private pointerDown = false;
  private slash = false;
  private digit: number | null = null;
  private canvas: HTMLElement | null = null;
  readonly pointer = { x: 0, y: 0 };

  attach(canvas: HTMLElement): void {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('contextmenu', this.onContext);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas?.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas?.removeEventListener('pointermove', this.onPointerMove);
    this.canvas?.removeEventListener('contextmenu', this.onContext);
    this.canvas = null;
  }

  push(command: TdCommand): void {
    this.commands.push(command);
  }

  sample(): TdFrame {
    const left = this.keys.has('a') || this.keys.has('arrowleft');
    const right = this.keys.has('d') || this.keys.has('arrowright');
    const up = this.keys.has('w') || this.keys.has('arrowup');
    const down = this.keys.has('s') || this.keys.has('arrowdown');
    const frame: TdFrame = {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      moveZ: (down ? 1 : 0) - (up ? 1 : 0),
      interact: this.interact,
      pointerDown: this.pointerDown,
      slash: this.slash,
      pointerX: this.pointer.x,
      pointerY: this.pointer.y,
      digit: this.digit,
      commands: this.commands.splice(0, this.commands.length),
    };
    this.interact = false;
    this.pointerDown = false;
    this.slash = false;
    this.digit = null;
    return frame;
  }

  private setPointer(event: PointerEvent): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 1;
    const height = rect.height || 1;
    this.pointer.x = ((event.clientX - rect.left) / width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / height) * 2 + 1;
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.setPointer(event);
    if (event.button === 2) {
      this.slash = true;
      return;
    }
    if (event.button !== 0) return;
    this.pointerDown = true;
  };

  private onPointerMove = (event: PointerEvent): void => {
    this.setPointer(event);
  };

  private onContext = (event: Event): void => {
    event.preventDefault();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    this.keys.add(key);
    if (key === 'e') this.interact = true;
    if (key === 'f') this.slash = true;
    const emote = EMOTE_KEY[key];
    if (emote) this.commands.push({ type: 'emote', id: emote });
    if (key === ' ') {
      event.preventDefault();
      this.commands.push({ type: 'send' });
    }
    if (key === 'escape') this.commands.push({ type: 'pause' });
    if (key === 'm') this.commands.push({ type: 'mute' });
    if (key >= '1' && key <= '9') this.digit = Number(key);
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };
}
