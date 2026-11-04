import {
  _decorator,
  AnimationClip,
  Component,
  math,
  SkeletalAnimation,
  warn,
} from "cc";
import { RUN_SPEED, WALK_CLIP_SPEED, RUN_CLIP_SPEED, transferStepPhase } from "./LocomotionSettings";

const { ccclass } = _decorator;
type LocomotionClip = "Idle" | "Walk" | "Run";

@ccclass("PlayerAvatarAnimator")
export class PlayerAvatarAnimator extends Component {
  private animation: SkeletalAnimation | null = null;
  private currentClip: LocomotionClip = "Idle";
  private paused = false;

  public initialize(animation: SkeletalAnimation): void {
    for (const name of ["Idle", "Walk", "Run"] as const) {
      const state = animation.getState(name);
      if (!state) {
        warn(`User character is missing the ${name} animation.`);
        return;
      }
      state.wrapMode = AnimationClip.WrapMode.Loop;
    }
    this.animation = animation;
    this.resetPose();
  }

  public updateLocomotion(speedNormalized: number): void {
    if (!this.animation || this.paused) {
      return;
    }
    const speed = math.clamp01(speedNormalized);
    // Hysteresis avoids flickering between clips while acceleration settles.
    const moving = speed > (this.currentClip === "Idle" ? 0.045 : 0.025);
    const running = speed > (this.currentClip === "Run" ? 0.57 : 0.65);
    const next: LocomotionClip = !moving ? "Idle" : running ? "Run" : "Walk";
    if (next !== this.currentClip) {
      const previous = this.animation.getState(this.currentClip);
      const keepStepPhase = this.currentClip !== "Idle" && next !== "Idle";
      const phase = previous && previous.duration > 0
        ? (previous.time % previous.duration) / previous.duration
        : 0;
      const nextPhase = this.currentClip !== "Idle" && next !== "Idle"
        ? transferStepPhase(phase, this.currentClip, next)
        : 0;
      this.currentClip = next;
      this.animation.crossFade(next, 0.18);
      const nextState = this.animation.getState(next);
      // Match the same leg phase across the supplied Walk and existing Run.
      if (keepStepPhase && nextState) {
        nextState.setTime(nextPhase * nextState.duration);
      }
    }
    const state = this.animation.getState(this.currentClip);
    if (state && this.currentClip !== "Idle") {
      const referenceSpeed = this.currentClip === "Run" ? RUN_CLIP_SPEED : WALK_CLIP_SPEED;
      state.speed = math.clamp((speed * RUN_SPEED) / referenceSpeed, 0.3, 1.5);
    }
  }

  public resetPose(): void {
    this.currentClip = "Idle";
    this.animation?.play("Idle");
    if (this.paused) {
      this.animation?.pause();
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.animation?.pause();
    } else {
      this.animation?.resume();
    }
  }
}
