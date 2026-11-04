import {
  _decorator,
  CapsuleCharacterController,
  Component,
  geometry,
  math,
  PhysicsSystem,
  Vec2,
  Vec3,
} from "cc";

import { WebInput } from "../platform/WebInput";
import {
  type CourtLayoutModel,
  type Bounds2D,
  type SpawnPlacement,
} from "../world/CourtLayout";
import { ThirdPersonCamera } from "./ThirdPersonCamera";
import { PlayerAvatarAnimator } from "./PlayerAvatarAnimator";
import { WALK_SPEED, RUN_SPEED } from "./LocomotionSettings";
import { MAP_BODY_OFFSET_M } from "../world/CampusMapModel";
import { PHYSICAL_DIMENSIONS } from "../world/PhysicalDimensions";

const { ccclass } = _decorator;

const movementInput = new Vec2();
const cameraForward = new Vec3();
const cameraRight = new Vec3();
const desiredDirection = new Vec3();
const motion = new Vec3();
const previousPosition = new Vec3();

interface LowClearanceZone extends Bounds2D {
  ceilingM: number;
}

@ccclass("PlayerController")
export class PlayerController extends Component {
  private characterController: CapsuleCharacterController | null = null;
  private webInput: WebInput | null = null;
  private cameraController: ThirdPersonCamera | null = null;
  private avatarAnimator: PlayerAvatarAnimator | null = null;
  private spawn: SpawnPlacement | null = null;
  private layout: CourtLayoutModel | null = null;
  private walkingBounds: Bounds2D | null = null;
  private lowClearanceZones: readonly LowClearanceZone[] = [];
  private paused = false;
  private horizontalVelocityX = 0;
  private horizontalVelocityZ = 0;
  private verticalVelocity = 0;
  private readonly walkSpeed = WALK_SPEED;
  private readonly runSpeed = RUN_SPEED;
  private readonly acceleration = 12;
  private readonly gravity = -18;

  public get isMovementPaused(): boolean {return this.paused;}

  public initialize(
    characterController: CapsuleCharacterController,
    webInput: WebInput,
    cameraController: ThirdPersonCamera,
    spawn: SpawnPlacement,
    layout: CourtLayoutModel,
    avatarAnimator: PlayerAvatarAnimator | null = null,
    walkingBounds: Bounds2D = layout.traversableBounds,
    lowClearanceZones: readonly LowClearanceZone[] = [],
  ): void {
    this.characterController = characterController;
    this.webInput = webInput;
    this.cameraController = cameraController;
    this.spawn = spawn;
    this.layout = layout;
    this.walkingBounds = walkingBounds;
    this.lowClearanceZones = lowClearanceZones;
    this.avatarAnimator = avatarAnimator;
    this.resetToSpawn();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.avatarAnimator?.setPaused(paused);
    if (paused) {
      this.horizontalVelocityX = 0;
      this.horizontalVelocityZ = 0;
    }
  }

  public resetToSpawn(): void {
    if (!this.spawn || !this.characterController) {
      return;
    }
    this.placeAt(this.spawn);
  }

  public teleportTo(placement: SpawnPlacement): boolean {
    if (!this.characterController || !this.layout || ![placement.x, placement.y, placement.z, placement.yawDeg].every(Number.isFinite)) return false;
    const b = this.walkingBounds ?? this.layout.traversableBounds;
    if (placement.x < b.west || placement.x > b.east || placement.z < b.north || placement.z > b.south) return false;
    const floor = placement.y - MAP_BODY_OFFSET_M;
    const physics = PhysicsSystem.instance;
    // Start near the selected floor so roofs above a stand/room are not used.
    const down = new geometry.Ray(placement.x, floor + 0.25, placement.z, 0, -1, 0);
    if (!physics.raycastClosest(down, 1, 0.6, false)) return false;
    const hit = physics.raycastClosestResult;
    if (hit.hitNormal.y < 0.65 || Math.abs(hit.hitPoint.y - floor) > 0.3) return false;
    const groundY = hit.hitPoint.y;
    // Reject low ceilings and obstacles at the centre and around the capsule.
    const radius = this.characterController.radius;
    for (const [dx, dz] of [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]]) {
      const up = new geometry.Ray(placement.x + dx, groundY + 0.3, placement.z + dz, 0, 1, 0);
      if (physics.raycastClosest(up, 1, PHYSICAL_DIMENSIONS.playerHeightM - 0.3, false)) return false;
    }
    this.webInput?.clear();
    this.placeAt({...placement, y: groundY + MAP_BODY_OFFSET_M});
    return true;
  }

  private placeAt(placement: SpawnPlacement): void {
    if (!this.characterController) return;
    const spawnPosition = new Vec3(placement.x, placement.y, placement.z);
    this.characterController.centerWorldPosition = spawnPosition;
    this.node.setWorldPosition(spawnPosition);
    this.node.setRotationFromEuler(0, -placement.yawDeg, 0);
    this.horizontalVelocityX = 0;
    this.horizontalVelocityZ = 0;
    this.verticalVelocity = 0;
    this.avatarAnimator?.resetPose();
    this.cameraController?.resetView(placement.yawDeg);
  }

  protected update(deltaTime: number): void {
    if (
      !this.characterController ||
      !this.webInput ||
      !this.cameraController ||
      !this.layout
    ) {
      return;
    }

    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    const bodyPosition = this.characterController.centerWorldPosition;
    // Bullet lifts the capsule by stepOffset before its forward sweep. Lower
    // that probe under short doorways so a 1.8m actor fits the 2m opening.
    const underLintel = this.lowClearanceZones.some(zone =>
      bodyPosition.x > zone.west && bodyPosition.x < zone.east &&
      bodyPosition.z > zone.north && bodyPosition.z < zone.south &&
      bodyPosition.y < zone.ceilingM,
    );
    const stepOffset = underLintel ? 0.08 : 0.35;
    if (this.characterController.stepOffset !== stepOffset) {
      this.characterController.stepOffset = stepOffset;
    }
    this.webInput.getMovement(movementInput);
    if (this.paused) {
      movementInput.set(0, 0);
    }

    this.cameraController.getMovementForward(cameraForward, movementInput.y > 0.1, movementInput.y < -0.1);
    Vec3.cross(cameraRight, cameraForward, Vec3.UNIT_Y).normalize();
    desiredDirection.set(0, 0, 0);
    Vec3.scaleAndAdd(
      desiredDirection,
      desiredDirection,
      cameraForward,
      movementInput.y,
    );
    Vec3.scaleAndAdd(
      desiredDirection,
      desiredDirection,
      cameraRight,
      movementInput.x,
    );
    if (desiredDirection.lengthSqr() > 1) {
      desiredDirection.normalize();
    }

    const speed = this.webInput.isRunning ? this.runSpeed : this.walkSpeed;
    const targetVelocityX = desiredDirection.x * speed;
    const targetVelocityZ = desiredDirection.z * speed;
    const smoothing = 1 - Math.exp(-this.acceleration * dt);
    this.horizontalVelocityX = math.lerp(
      this.horizontalVelocityX,
      targetVelocityX,
      smoothing,
    );
    this.horizontalVelocityZ = math.lerp(
      this.horizontalVelocityZ,
      targetVelocityZ,
      smoothing,
    );

    if (this.characterController.isGrounded && this.verticalVelocity < 0) {
      this.verticalVelocity = -1;
    } else {
      this.verticalVelocity += this.gravity * dt;
    }

    motion.set(
      this.horizontalVelocityX * dt,
      this.verticalVelocity * dt,
      this.horizontalVelocityZ * dt,
    );
    previousPosition.set(this.characterController.centerWorldPosition);
    this.characterController.move(motion);
    const movedPosition = this.characterController.centerWorldPosition;
    this.cameraController.reportMovement(
      movedPosition.x - previousPosition.x,
      movedPosition.z - previousPosition.z,
    );
    if (desiredDirection.lengthSqr() > 0.001) {
      const facingYaw =
        (Math.atan2(-desiredDirection.x, -desiredDirection.z) * 180) / Math.PI;
      const currentYaw = this.node.eulerAngles.y;
      let yawDelta = facingYaw - currentYaw;
      while (yawDelta > 180) {
        yawDelta -= 360;
      }
      while (yawDelta < -180) {
        yawDelta += 360;
      }
      this.node.setRotationFromEuler(
        0,
        math.lerp(currentYaw, currentYaw + yawDelta, 1 - Math.exp(-14 * dt)),
        0,
      );
    }
    this.avatarAnimator?.updateLocomotion(
      Math.hypot(this.horizontalVelocityX, this.horizontalVelocityZ) /
        this.runSpeed,
    );

    const position = this.characterController.centerWorldPosition;
    const bounds = this.walkingBounds ?? this.layout.traversableBounds;
    const margin = 1;
    if (
      position.y < -3 ||
      position.x < bounds.west - margin ||
      position.x > bounds.east + margin ||
      position.z < bounds.north - margin ||
      position.z > bounds.south + margin
    ) {
      this.resetToSpawn();
    }
  }
}
