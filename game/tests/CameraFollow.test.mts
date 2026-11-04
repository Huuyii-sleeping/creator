import assert from "node:assert/strict";
import test from "node:test";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {CameraFollowState, CAMERA_FOLLOW_TUNING, shortestYawDelta} = await import("../assets/scripts/player/CameraFollowState.ts");
const {smoothDamp} = await import("../assets/scripts/player/CameraSpring.ts");

function heldForwardTurn(view: InstanceType<typeof CameraFollowState>, sideInput: number, seconds: number): number[] {
  const headings: number[] = [];
  let actorYaw = view.yawDeg;
  for (let i = 0; i < seconds * 60; i++) {
    const target = view.getMovementYaw() + Math.atan2(sideInput, 1) * 180 / Math.PI;
    actorYaw += shortestYawDelta(actorYaw, target) * (1 - Math.exp(-14 / 60));
    view.followCharacter(1 / 60, actorYaw, true, true);
    headings.push(target);
  }
  return headings;
}

test("holding W+A/D steers continuously as the camera gradually follows the character", () => {
  for (const side of [-1, 1]) {
    const view = new CameraFollowState();
    view.reset(0);
    const headings = heldForwardTurn(view, side, 3);
    assert.ok(side * (headings.at(-1)! - headings[0]) > 50, "held movement must curve continuously");
    assert.ok(side * view.yawDeg > 50);
    assert.ok(Math.abs(view.yawDeg) <= CAMERA_FOLLOW_TUNING.steeringSpeedDeg * 3, "held steering must not inherit the rapid U-turn speed");
    assert.equal(view.getMovementYaw(), view.yawDeg, "movement must use the current view");
  }
});

test("large turns catch up quickly with bounded speed and no overshoot", () => {
  const view = new CameraFollowState();
  view.reset(0);
  view.followCharacter(1 / 60, 90, true);
  assert.ok(view.yawDeg > 0 && view.yawDeg < 2, "first frame must ease in well below the six-degree speed limit");
  for (let i = 0; i < 60; i++) {
    const before = view.yawDeg;
    view.followCharacter(1 / 60, 90, true);
    assert.ok(Math.abs(view.yawDeg - before) <= CAMERA_FOLLOW_TUNING.maxAutoYawSpeedDeg / 60 + 1e-6);
  }
  assert.ok(view.yawDeg > 78 && view.yawDeg <= 90, "90-degree turn must be almost aligned after one second");
  for (const fps of [15, 30, 60, 120]) {
    const turn = new CameraFollowState();
    turn.reset(0);
    for (let i = 0; i < fps; i++) {
      const before = Math.abs(shortestYawDelta(turn.yawDeg, 180));
      turn.followCharacter(1 / fps, 180, true);
      assert.ok(Math.abs(shortestYawDelta(turn.yawDeg, 180)) <= before + 1e-6);
    }
    assert.ok(Math.abs(shortestYawDelta(turn.yawDeg, 180)) < 6, `180-degree turn took too long at ${fps} FPS`);
  }
});

test("mouse input changes held W heading immediately and defers auto-follow before easing back", () => {
  const view = new CameraFollowState();
  view.reset(90);
  view.applyMouseLook(200, 20);
  assert.equal(view.getMovementYaw(), 107);
  assert.ok(Math.abs(view.pitchDeg + 14.3) < 1e-6);
  for (let i = 0; i < 35; i++) view.followCharacter(1 / 60, 120, true);
  assert.equal(view.yawDeg, 107);
  for (let i = 0; i < 60; i++) view.followCharacter(1 / 60, 120, true);
  assert.ok(view.yawDeg > 114 && view.yawDeg < 120, "follow resumes smoothly after mouse grace time");
});

test("mouse priority renews while dragging and idle/non-follow movement retains view", () => {
  const view = new CameraFollowState();
  view.reset(0);
  for (let i = 0; i < 120; i++) {
    view.applyMouseLook(1, 0);
    view.followCharacter(1 / 60, 90, true);
  }
  assert.ok(Math.abs(view.yawDeg - 120 * 0.085) < 1e-6);
  const yaw = view.yawDeg;
  for (let i = 0; i < 300; i++) view.followCharacter(1 / 60, 180, false);
  assert.equal(view.yawDeg, yaw);
});

test("forward movement keeps straight heading after releasing A/D, within the camera dead zone", () => {
  const view = new CameraFollowState();
  view.reset(0);
  heldForwardTurn(view, 1, 2);
  const before = view.yawDeg;
  const headings = heldForwardTurn(view, 0, 3);
  assert.ok(Math.abs(view.yawDeg - before) < 1e-6);
  assert.ok(headings.every(h => Math.abs(h - before) < 1e-6));
});

test("reset restores defaults; following takes the short arc across yaw wrap", () => {
  const view = new CameraFollowState();
  view.applyMouseLook(30, 1000);
  assert.equal(view.pitchDeg, 12);
  view.reset(176);
  assert.equal(view.pitchDeg, -16);
  view.followCharacter(1 / 60, -170, true);
  assert.ok(view.yawDeg > 176 && view.yawDeg < 177);
});

test("held S keeps one world direction while the camera catches a 180-degree U-turn", () => {
  const view = new CameraFollowState();
  view.reset(0);
  let actorYaw = 0;
  for (let i = 0; i < 240; i++) {
    view.setBackwardMovement(true);
    const target = view.getMovementYaw() + 180;
    assert.equal(target, 180, "auto-follow must not alter the held backward movement vector");
    actorYaw += shortestYawDelta(actorYaw, target) * (1 - Math.exp(-14 / 60));
    view.followCharacter(1 / 60, actorYaw, true);
  }
  assert.ok(Math.abs(shortestYawDelta(view.yawDeg, 180)) < 4);
  const behind = view.yawDeg;
  view.setBackwardMovement(false);
  assert.equal(view.getMovementYaw(), behind, "W must immediately use the current camera again");
});

test("manual mouse steering during S does not flip the locked direction after auto-follow", () => {
  const view = new CameraFollowState();
  view.reset(0);
  view.setBackwardMovement(true);
  for (let i = 0; i < 150; i++) view.followCharacter(1 / 60, 180, true);
  const before = view.getMovementYaw();
  view.applyMouseLook(20, 0);
  assert.ok(Math.abs(view.getMovementYaw() - before - 1.7) < 1e-6);
  const manuallySet = view.yawDeg;
  view.followCharacter(1 / 60, 180, true);
  assert.equal(view.yawDeg, manuallySet);
  view.applyMouseLook(0, 20);
  assert.ok(Math.abs(view.getMovementYaw() - before - 1.7) < 1e-6, "pitch changes must not steer movement");
});

test("ported spring is bounded, monotonic, zero-delta safe and settles without oscillation", () => {
  const velocity = {value: 0};
  assert.equal(smoothDamp(0, 180, velocity, .2, 360, 0), 0);
  for (const fps of [15, 30, 60, 120]) {
    let value = 0;velocity.value = 0;
    for (let i = 0; i < fps * 2; i++) {
      const next = smoothDamp(value, 180, velocity, .2, 360, 1 / fps);
      assert.ok(next >= value && next <= 180);
      assert.ok(next - value <= 360 / fps + .0001);
      value = next;
    }
    assert.ok(Math.abs(value - 180) < .05);
  }
});

test("low and irregular frame rates retain the same turn response", () => {
  const regular = new CameraFollowState(), uneven = new CameraFollowState();
  regular.reset(0);uneven.reset(0);
  for (let i = 0; i < 120; i++) regular.followCharacter(1 / 120, 180, true);
  for (let i = 0; i < 5; i++) {uneven.followCharacter(.15, 180, true);uneven.followCharacter(.05, 180, true);}
  assert.ok(Math.abs(shortestYawDelta(regular.yawDeg, uneven.yawDeg)) < .01);
  uneven.applyMouseLook(100, 0);
  const immediatelyControlled = uneven.yawDeg;
  uneven.followCharacter(1 / 60, 180, true);
  assert.equal(uneven.yawDeg, immediatelyControlled, "manual input must cancel automatic angular velocity");
});

test("rightward mouse motion turns the view right in the Cocos world convention", () => {
  const view = new CameraFollowState();view.reset(0);view.applyMouseLook(100, 0);
  assert.ok(Math.sin(view.yawDeg * Math.PI / 180) > 0, "mouse right must look east from a north-facing view");
});
