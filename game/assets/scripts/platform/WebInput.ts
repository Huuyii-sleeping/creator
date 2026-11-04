import {
  _decorator,
  Component,
  EventKeyboard,
  EventMouse,
  game,
  input,
  Input,
  KeyCode,
  sys,
  Vec2,
} from "cc";

const { ccclass } = _decorator;

@ccclass("WebInput")
export class WebInput extends Component {
  private readonly pressedKeys = new Set<KeyCode>();
  private readonly lookDelta = new Vec2();
  private dragging = false;
  private primaryActionCallback: (() => void) | null = null;
  private readonly visibilityHandler = (): void => {
    if (document.hidden) {
      this.clear();
    }
  };
  private readonly blurHandler = (): void => {
    this.clear();
  };

  public setPrimaryActionCallback(callback: () => void): void {
    this.primaryActionCallback = callback;
  }

  public getMovement(out: Vec2): Vec2 {
    const x =
      (this.pressedKeys.has(KeyCode.KEY_D) ? 1 : 0) -
      (this.pressedKeys.has(KeyCode.KEY_A) ? 1 : 0);
    const y =
      (this.pressedKeys.has(KeyCode.KEY_W) ? 1 : 0) -
      (this.pressedKeys.has(KeyCode.KEY_S) ? 1 : 0);
    out.set(x, y);
    if (out.lengthSqr() > 1) {
      out.normalize();
    }
    return out;
  }

  public consumeLookDelta(out: Vec2): Vec2 {
    out.set(this.lookDelta);
    this.lookDelta.set(0, 0);
    return out;
  }

  public get isRunning(): boolean {
    return (
      this.pressedKeys.has(KeyCode.SHIFT_LEFT) ||
      this.pressedKeys.has(KeyCode.SHIFT_RIGHT)
    );
  }

  public clear(): void {
    this.pressedKeys.clear();
    this.lookDelta.set(0, 0);
    this.dragging = false;
  }

  protected onEnable(): void {
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.on(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.on(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.on(Input.EventType.MOUSE_UP, this.onMouseUp, this);
    input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    if (sys.isBrowser) {
      document.addEventListener("visibilitychange", this.visibilityHandler);
      window.addEventListener("blur", this.blurHandler);
    }
  }

  protected onDisable(): void {
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
    input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
    input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    if (sys.isBrowser) {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      window.removeEventListener("blur", this.blurHandler);
    }
    this.clear();
  }

  private onKeyDown(event: EventKeyboard): void {
    this.pressedKeys.add(event.keyCode);
  }

  private onKeyUp(event: EventKeyboard): void {
    this.pressedKeys.delete(event.keyCode);
  }

  private onMouseDown(): void {
    this.primaryActionCallback?.();
    // Resuming clears stale inputs; arm this new drag after that clear.
    this.dragging = true;
    if (sys.isBrowser) {
      const canvas = game.canvas as HTMLCanvasElement | null;
      if (canvas && document.pointerLockElement !== canvas) {
        try {
          const requestPointerLock = canvas.requestPointerLock as
            | (() => void | Promise<void>)
            | undefined;
          const request = requestPointerLock?.call(canvas);
          if (request) {
            void request.catch(() => undefined);
          }
        } catch {
          // Drag-to-look remains available when Pointer Lock is unsupported.
        }
      }
    }
  }

  private onMouseUp(): void {
    this.dragging = false;
  }

  private onMouseMove(event: EventMouse): void {
    const pointerLocked =
      sys.isBrowser && document.pointerLockElement === game.canvas;
    if (!pointerLocked && !this.dragging) {
      return;
    }
    // Cocos reports drawing-buffer pixels. Use screen pixels so Retina and
    // ordinary displays share the same camera sensitivity.
    const pixelRatio = sys.isBrowser ? Math.max(1, window.devicePixelRatio) : 1;
    this.lookDelta.x += event.getDeltaX() / pixelRatio;
    this.lookDelta.y += event.getDeltaY() / pixelRatio;
  }
}
