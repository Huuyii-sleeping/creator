import {
  _decorator,
  Component,
  geometry,
  math,
  Node,
  PhysicsSystem,
  Vec2,
  Vec3,
} from "cc";

import { WebInput } from "../platform/WebInput";
import { CameraFollowState, CAMERA_FOLLOW_TUNING } from "./CameraFollowState";
import { smoothDamp } from "./CameraSpring";

const { ccclass } = _decorator;

const lookDelta = new Vec2();
const lookAtPoint = new Vec3();
const forward = new Vec3();
const desiredPosition = new Vec3();
const rayDirection = new Vec3();
const resolvedPosition = new Vec3();
const hitOffset = new Vec3();

@ccclass("ThirdPersonCamera")
export class ThirdPersonCamera extends Component {
  private target: Node | null = null;
  private webInput: WebInput | null = null;
  private paused = false;
  private readonly view = new CameraFollowState();
  private motionX = 0;
  private motionZ = 0;
  private backwardInput = false;
  private forwardInput = false;
  private followHoldRemaining = 0;
  private snapNextUpdate = true;
  private orbitYawDeg = 90;
  private orbitPitchDeg = -16;
  private readonly distance = 5.5;
  private resolvedDistance = this.distance;
  private readonly lookHeight = .65;
  private readonly cameraRadius = .22;
  private readonly trackedPivot = new Vec3();
  private readonly pivotVelocityX = {value: 0};
  private readonly pivotVelocityY = {value: 0};
  private readonly pivotVelocityZ = {value: 0};
  private readonly distanceVelocity = {value: 0};

  public initialize(target: Node, webInput: WebInput, yawDeg: number): void {
    this.target = target;
    this.webInput = webInput;
    this.resetView(yawDeg);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public resetView(yawDeg: number): void {
    this.view.reset(yawDeg);
    this.motionX = 0;
    this.motionZ = 0;
    this.forwardInput = false;
    this.backwardInput = false;
    this.followHoldRemaining = 0;
    this.pivotVelocityX.value = this.pivotVelocityY.value = this.pivotVelocityZ.value = 0;
    this.distanceVelocity.value = 0;
    this.snapNextUpdate = true;
  }

  public getViewPose(): {yawDeg: number; pitchDeg: number} {
    return {yawDeg: this.orbitYawDeg, pitchDeg: this.orbitPitchDeg};
  }

  public restoreViewPose(yawDeg: number, pitchDeg: number): void {
    this.resetView(yawDeg);
    this.view.pitchDeg = math.clamp(pitchDeg, CAMERA_FOLLOW_TUNING.minPitchDeg, CAMERA_FOLLOW_TUNING.maxPitchDeg);
  }

  public getMovementForward(out: Vec3, forwardInput: boolean, backwardInput = false): Vec3 {
    // Mouse look resolves before movement so held W can steer in this frame.
    lookDelta.set(0, 0);
    this.webInput?.consumeLookDelta(lookDelta);
    if (!this.paused) {
      this.view.applyMouseLook(lookDelta.x, lookDelta.y);
      if (lookDelta.lengthSqr() > 0.0001) this.followHoldRemaining = 0;
    }
    this.backwardInput = backwardInput;
    this.view.setBackwardMovement(backwardInput);
    this.forwardInput = forwardInput;
    const yaw = math.toRadian(this.view.getMovementYaw());
    out.set(Math.sin(yaw), 0, -Math.cos(yaw));
    return out.normalize();
  }

  public reportMovement(x: number, z: number): void {
    this.motionX = x;
    this.motionZ = z;
  }

  protected lateUpdate(deltaTime: number): void {
    if (!this.target || !this.webInput) {
      return;
    }
    if (!this.paused) {
      this.webInput.consumeLookDelta(lookDelta);
      this.view.applyMouseLook(lookDelta.x, lookDelta.y);
      if (lookDelta.lengthSqr() > 0.0001) this.followHoldRemaining = 0;
      const moved = Math.hypot(this.motionX, this.motionZ) > 0.0002;
      if (moved && (this.forwardInput || this.backwardInput)) {
        this.followHoldRemaining = CAMERA_FOLLOW_TUNING.followAfterMovementSeconds;
      } else {
        this.followHoldRemaining = Math.max(0, this.followHoldRemaining - Math.max(0, deltaTime));
      }
      this.view.followCharacter(deltaTime, -this.target.eulerAngles.y, this.followHoldRemaining > 0,
        this.forwardInput && !this.backwardInput);
    } else {
      this.webInput.consumeLookDelta(lookDelta);
    }
    this.motionX = 0;
    this.motionZ = 0;

    lookAtPoint.set(this.target.worldPosition);
    lookAtPoint.y += this.lookHeight;
    if (this.snapNextUpdate) {
      this.trackedPivot.set(lookAtPoint);
    } else {
      // Separate movement tracking from orbit rotation. Vertical damping
      // absorbs capsule step corrections without delaying mouse or U-turns.
      const dt = Math.min(.25, Math.max(0, deltaTime));
      this.trackedPivot.x = smoothDamp(this.trackedPivot.x, lookAtPoint.x, this.pivotVelocityX, .07, Infinity, dt);
      this.trackedPivot.y = smoothDamp(this.trackedPivot.y, lookAtPoint.y, this.pivotVelocityY, .16, Infinity, dt);
      this.trackedPivot.z = smoothDamp(this.trackedPivot.z, lookAtPoint.z, this.pivotVelocityZ, .07, Infinity, dt);
    }
    lookAtPoint.set(this.trackedPivot);
    this.orbitYawDeg = this.view.yawDeg;
    this.orbitPitchDeg = this.view.pitchDeg;
    const yaw = math.toRadian(this.orbitYawDeg);
    const pitch = math.toRadian(this.orbitPitchDeg);
    const pitchCos = Math.cos(pitch);
    forward.set(
      Math.sin(yaw) * pitchCos,
      Math.sin(pitch),
      -Math.cos(yaw) * pitchCos,
    );
    Vec3.scaleAndAdd(desiredPosition, lookAtPoint, forward, -this.distance);

    Vec3.subtract(rayDirection, desiredPosition, lookAtPoint);
    const desiredDistance = rayDirection.length();
    rayDirection.normalize();
    const ray = new geometry.Ray(
      lookAtPoint.x,
      lookAtPoint.y,
      lookAtPoint.z,
      rayDirection.x,
      rayDirection.y,
      rayDirection.z,
    );
    let cameraDistance = desiredDistance;
    // A sphere sweep protects the view volume, including grazing wall corners;
    // the character's group (2) is excluded from static obstacles (1).
    if (PhysicsSystem.instance.sweepSphereClosest(ray, this.cameraRadius, 1, desiredDistance, false)) {
      // Bullet reports the obstacle contact point, not the swept sphere centre.
      // Move that point along its normal by the radius, then project on the arm.
      const hit = PhysicsSystem.instance.sweepCastClosestResult;
      Vec3.subtract(hitOffset, hit.hitPoint, lookAtPoint);
      const centreDistance = Vec3.dot(hitOffset, rayDirection) + this.cameraRadius * Vec3.dot(hit.hitNormal, rayDirection);
      cameraDistance = Math.max(.1, centreDistance - .06);
    }
    if (this.snapNextUpdate || cameraDistance < this.resolvedDistance) {
      this.resolvedDistance = cameraDistance;
      this.distanceVelocity.value = 0;
    } else {
      this.resolvedDistance = smoothDamp(this.resolvedDistance, cameraDistance, this.distanceVelocity,
        .2, Infinity, Math.min(.25, Math.max(0, deltaTime)));
    }
    Vec3.scaleAndAdd(
      resolvedPosition,
      lookAtPoint,
      rayDirection,
      this.resolvedDistance,
    );
    this.snapNextUpdate = false;
    this.node.setWorldPosition(resolvedPosition);
    this.node.lookAt(lookAtPoint);
  }
}
