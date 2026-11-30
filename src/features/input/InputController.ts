import { INPUT_CONFIG } from './config.ts';

export interface InputCallbacks {
  onSmash: (eventTimestampMs: number) => void;
  onPauseToggle: () => void;
  onFirstGesture: () => void;
}

export interface MoveVector {
  x: number;
  z: number;
}

export class InputController {
  private readonly keysDown = new Set<string>();
  private readonly callbacks: InputCallbacks;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyVecX = 0;
  private joyVecZ = 0;
  private gameplayActive = false;
  private gestureUnlocked = false;

  private joyZoneEl: HTMLElement | null = null;
  private joyBaseEl: HTMLElement | null = null;
  private joyKnobEl: HTMLElement | null = null;
  private smashBtnEl: HTMLElement | null = null;
  private canvasEl: HTMLElement | null = null;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
  }

  public setGameplayActive(active: boolean): void {
    this.gameplayActive = active;
    if (!active) {
      this.keysDown.clear();
      this.resetJoystick();
    }
  }

  public bind(elements: {
    canvas: HTMLElement;
    joystickZone: HTMLElement;
    joystickBase: HTMLElement;
    joystickKnob: HTMLElement;
    smashButton: HTMLElement;
  }): void {
    this.canvasEl = elements.canvas;
    this.joyZoneEl = elements.joystickZone;
    this.joyBaseEl = elements.joystickBase;
    this.joyKnobEl = elements.joystickKnob;
    this.smashBtnEl = elements.smashButton;

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    this.canvasEl.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.joyZoneEl.addEventListener('pointerdown', this.handleJoyDown);
    this.joyZoneEl.addEventListener('pointermove', this.handleJoyMove);
    this.joyZoneEl.addEventListener('pointerup', this.handleJoyUp);
    this.joyZoneEl.addEventListener('pointercancel', this.handleJoyUp);
    this.smashBtnEl.addEventListener('pointerdown', this.handleSmashBtnDown);
  }

  public getMoveVector(): MoveVector {
    let kx = 0;
    let kz = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) kx -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) kx += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) kz -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) kz += 1;
    if (kx !== 0 || kz !== 0) {
      const len = Math.hypot(kx, kz);
      return { x: kx / len, z: kz / len };
    }
    return { x: this.joyVecX, z: this.joyVecZ };
  }

  private unlockGesture(): void {
    if (!this.gestureUnlocked) {
      this.gestureUnlocked = true;
      this.callbacks.onFirstGesture();
    }
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    this.unlockGesture();
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.callbacks.onPauseToggle();
      return;
    }
    if (!this.gameplayActive) return;
    if (e.code === 'Space' || e.code === 'KeyJ') {
      e.preventDefault();
      this.callbacks.onSmash(e.timeStamp || performance.now());
      return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
      this.keysDown.add(e.code);
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private readonly handleWindowBlur = (): void => {
    this.keysDown.clear();
    this.resetJoystick();
  };

  private readonly handleCanvasPointerDown = (e: PointerEvent): void => {
    this.unlockGesture();
    if (!this.gameplayActive) return;
    if (e.pointerType === 'mouse' && e.button === 0) {
      this.callbacks.onSmash(e.timeStamp || performance.now());
    } else if (e.pointerType === 'touch' && e.clientX >= window.innerWidth * 0.5) {
      // Allow tapping anywhere on the right half of mobile screen as a forgiving Smash zone.
      this.callbacks.onSmash(e.timeStamp || performance.now());
    }
  };

  private readonly handleSmashBtnDown = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    this.unlockGesture();
    if (!this.gameplayActive) return;
    this.smashBtnEl?.classList.add('pressed');
    window.setTimeout(() => this.smashBtnEl?.classList.remove('pressed'), INPUT_CONFIG.smashPressFlashMs);
    this.callbacks.onSmash(e.timeStamp || performance.now());
  };

  private readonly handleJoyDown = (e: PointerEvent): void => {
    e.preventDefault();
    this.unlockGesture();
    if (!this.gameplayActive || this.joyPointerId !== null) return;
    this.joyPointerId = e.pointerId;
    try { this.joyZoneEl?.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    this.joyOriginX = e.clientX;
    this.joyOriginY = e.clientY;
    this.joyVecX = 0;
    this.joyVecZ = 0;
    if (this.joyBaseEl && this.joyKnobEl) {
      this.joyBaseEl.style.display = 'block';
      this.joyBaseEl.style.left = `${this.joyOriginX}px`;
      this.joyBaseEl.style.top = `${this.joyOriginY}px`;
      this.joyKnobEl.style.transform = 'translate(-50%, -50%)';
    }
  };

  private readonly handleJoyMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.joyPointerId) return;
    e.preventDefault();
    const dx = e.clientX - this.joyOriginX;
    const dy = e.clientY - this.joyOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = INPUT_CONFIG.joystickMaxRadiusPx;
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;
    this.joyVecX = (nx * clamped) / maxR;
    this.joyVecZ = (ny * clamped) / maxR;
    if (this.joyKnobEl) {
      this.joyKnobEl.style.transform = `translate(calc(-50% + ${nx * clamped}px), calc(-50% + ${ny * clamped}px))`;
    }
  };

  private readonly handleJoyUp = (e: PointerEvent): void => {
    if (e.pointerId === this.joyPointerId) this.resetJoystick();
  };

  private resetJoystick(): void {
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecZ = 0;
    if (this.joyBaseEl) this.joyBaseEl.style.display = 'none';
  }
}
