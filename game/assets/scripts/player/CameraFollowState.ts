import {smoothDamp} from "./CameraSpring";

const DEFAULT_PITCH = -16;
export const CAMERA_FOLLOW_TUNING = {
  mouseSensitivity: 0.085,
  manualHoldSeconds: 0.6,
  yawDeadZoneDeg: 1,
  smallTurnSpeedDeg: 90,
  maxAutoYawSpeedDeg: 360,
  steeringSpeedDeg: 65,
  smallTurnSmoothSeconds: .24,
  largeTurnSmoothSeconds: .14,
  followAfterMovementSeconds: 1.5,
  minPitchDeg: -55,
  maxPitchDeg: 12,
} as const;

export function shortestYawDelta(from: number, to: number): number {
  return ((to - from + 180) % 360 + 360) % 360 - 180;
}

export class CameraFollowState {
  public yawDeg = 90;
  public pitchDeg = DEFAULT_PITCH;
  private manualHoldRemaining = 0;
  private readonly autoYawVelocity = {value: 0};
  private mouseMovedThisFrame = false;
  private backwardMovementYaw: number | null = null;

  public reset(yawDeg: number): void {
    this.yawDeg = yawDeg;
    this.pitchDeg = DEFAULT_PITCH;
    this.manualHoldRemaining = 0;
    this.autoYawVelocity.value = 0;
    this.mouseMovedThisFrame = false;
    this.backwardMovementYaw = null;
  }

  public getMovementYaw(): number {
    return this.backwardMovementYaw ?? this.yawDeg;
  }

  public setBackwardMovement(backward: boolean): void {
    // Hold S's world direction while the camera catches a U-turn. Using the
    // changing camera yaw here would create an endless rotation feedback loop.
    if (!backward) this.backwardMovementYaw = null;
    else if (this.backwardMovementYaw === null) this.backwardMovementYaw = this.yawDeg;
  }

  public applyMouseLook(mouseX: number, mouseY: number): void {
    if (Math.hypot(mouseX, mouseY) > 0.01) {
      this.mouseMovedThisFrame = true;
      this.manualHoldRemaining = CAMERA_FOLLOW_TUNING.manualHoldSeconds;
      this.autoYawVelocity.value = 0;
      this.yawDeg += mouseX * CAMERA_FOLLOW_TUNING.mouseSensitivity;
      if (Math.abs(mouseX) > 0.01 && this.backwardMovementYaw !== null) {
        this.backwardMovementYaw += mouseX * CAMERA_FOLLOW_TUNING.mouseSensitivity;
      }
      this.pitchDeg = Math.min(CAMERA_FOLLOW_TUNING.maxPitchDeg, Math.max(CAMERA_FOLLOW_TUNING.minPitchDeg,
        this.pitchDeg + mouseY * CAMERA_FOLLOW_TUNING.mouseSensitivity));
    }
  }

  public followCharacter(deltaTime: number, facingYaw: number, shouldFollow: boolean, steering = false): void {
    const dt = Math.min(.25, Math.max(0, deltaTime));
    const mousePriority = this.mouseMovedThisFrame || this.manualHoldRemaining > 0;
    this.manualHoldRemaining = Math.max(0, this.manualHoldRemaining - dt);
    this.mouseMovedThisFrame = false;
    if (mousePriority || !shouldFollow || dt === 0) {
      this.autoYawVelocity.value = 0;
      return;
    }
    // One critically damped orbit, not a second render-side rotation filter.
    // Substeps preserve its response across low/uneven frame rates.
    let remaining = dt;
    while (remaining > 1e-8) {
      const step = Math.min(remaining, 1 / 120), delta = shortestYawDelta(this.yawDeg, facingYaw);
      if (Math.abs(delta) <= CAMERA_FOLLOW_TUNING.yawDeadZoneDeg) {
        this.autoYawVelocity.value = 0;
        break;
      }
      const largeTurn = Math.min(1, Math.max(0, (Math.abs(delta) - 25) / 65));
      const mix = (small: number, large: number): number => small + (large - small) * largeTurn;
      this.yawDeg = smoothDamp(this.yawDeg, this.yawDeg + delta, this.autoYawVelocity,
        mix(CAMERA_FOLLOW_TUNING.smallTurnSmoothSeconds, CAMERA_FOLLOW_TUNING.largeTurnSmoothSeconds),
        steering ? CAMERA_FOLLOW_TUNING.steeringSpeedDeg :
          mix(CAMERA_FOLLOW_TUNING.smallTurnSpeedDeg, CAMERA_FOLLOW_TUNING.maxAutoYawSpeedDeg), step);
      remaining -= step;
    }
  }
}
