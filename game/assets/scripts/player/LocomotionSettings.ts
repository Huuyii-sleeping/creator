// Capsule speeds stay close to the recorded performances for a natural gait.
export const WALK_SPEED = 1.3;
export const RUN_SPEED = 3.2;
// Measured travel for the supplied Walking (1).fbx / Running.fbx at 1.80 m.
export const WALK_CLIP_SPEED = 1.52821;
export const RUN_CLIP_SPEED = 4.06438;

// The supplied Walk reaches the supplied Run's starting leg phase at 2%.
// Measured from both ankle trajectories after retargeting.
export const WALK_PHASE_OFFSET = 0.02;

export function transferStepPhase(phase: number, from: "Walk" | "Run", to: "Walk" | "Run"): number {
  const fromOffset = from === "Walk" ? WALK_PHASE_OFFSET : 0;
  const toOffset = to === "Walk" ? WALK_PHASE_OFFSET : 0;
  return ((phase - fromOffset + toOffset) % 1 + 1) % 1;
}
