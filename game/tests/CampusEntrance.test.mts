import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {CAMPUS_ENTRANCE_LAYOUT: e, ENTRANCE_SPEC: s, entranceCurvePoint, isInsideEntrancePlanter} = await import("../assets/scripts/world/CampusEntranceLayout.ts");
const {updateStudentGate, vehicleGateSpan, vehicleGateGeometry, studentBarrierGeometry} = await import("../assets/scripts/world/EntranceGateState.ts");
const {createCourtLayout} = await import("../assets/scripts/world/CourtLayout.ts");
const {PHYSICAL_DIMENSIONS} = await import("../assets/scripts/world/PhysicalDimensions.ts");
const {createMapDestinations, isWithinMapWorld} = await import("../assets/scripts/world/CampusMapModel.ts");

test("entrance has a longer vehicle gate and separate dual pedestrian passages", () => {
  assert.equal(e.vehicle.east - e.vehicle.west, 10);
  assert.equal(e.bodyXs.length, 3); assert.equal(e.lanes.length, 2);
  for (const lane of e.lanes) {
    assert.ok(lane.east - lane.west > .96, "capsule and skin clearance");
    assert.ok(Math.abs(lane.east - lane.west - s.pedestrianClearWidthM) < 1e-9);
  }
  assert.equal(s.stepHeightM, .15); assert.equal(s.screenWidthM, 5); assert.equal(s.screenHeightM, 3);
  assert.equal(PHYSICAL_DIMENSIONS.playerHeightM, 1.8);
});
test("curved planter clears the already opened northeast court gate leaves", () => {
  const court = createCourtLayout(), start = entranceCurvePoint(e.planter.curve, 0);
  const gate = court.entrances.find(g => g.id === "northeast-wheeled-gate")!;
  // The close bed clears the leaves in Z; a gate-length-wide X gap is not required.
  assert.ok(start.z > gate.max + .5);
  for (let i = 0; i <= 32; i++) {
    assert.ok(entranceCurvePoint(e.planter.curve, i / 32).z > gate.max + .5);
  }
  assert.equal(e.signs[0].facingX, 1); assert.equal(e.signs[1].facingX, -1);
  assert.ok(e.vehicle.packedWest > e.planter.east);
  assert.equal(e.guard.west, e.bodyXs[2] + s.gateBodyWidthM / 2);
  assert.equal(e.signs[1].south, e.guard.north);
  assert.ok(e.guard.north <= e.vehicle.z - s.gateBodyDepthM / 2);
  assert.ok(e.guard.south >= e.vehicle.z + s.gateBodyDepthM / 2);
});
test("widened planter keeps its court anchor and extends the gate group eastward", () => {
  const court = createCourtLayout();
  assert.ok(Math.abs(e.planter.west - court.outerBounds.east - s.courtSideGapM) < 1e-8);
  assert.equal(e.ground.west, court.outerBounds.east);
  assert.ok(isInsideEntrancePlanter(e.planter.west + 5, -6));
  assert.equal(isInsideEntrancePlanter(e.planter.west - .1, -6), false);
  assert.ok(Math.abs(e.planter.east - e.planter.west - 35.25) < 1e-8);
  assert.ok(Math.abs(e.planter.east - (69.6 - e.attachment.shiftWestM + s.planterExtensionEastM)) < 1e-8);
  assert.ok(Math.abs(e.vehicle.west - e.planter.east - 1) < 1e-8);
  assert.ok(e.collisions.filter(c => c.name.startsWith("PlanterArcWall")).every(c => c.position[0] >= e.planter.west - .1));
  const screen = e.collisions.find(c => c.name === "PublicityScreen")!;
  const projectedHalfWidth = screen.size[0] / 2 * Math.cos(e.screen.yawDeg * Math.PI / 180)
    + screen.size[2] / 2 * Math.sin(e.screen.yawDeg * Math.PI / 180);
  assert.ok(screen.position[0] - projectedHalfWidth > court.outerBounds.east + .5);
});
test("student gate requires recognition then safely holds open for passage occupancy", () => {
  let state = {progress: 0, recognition: 0, hold: 0};
  for (let i = 0; i < 20; i++) state = updateStudentGate(state, .05, false, true);
  assert.equal(state.progress, 0, "proximity alone cannot authorize a closed gate");
  for (let i = 0; i < 11; i++) state = updateStudentGate(state, .05, true, false);
  assert.equal(state.progress, 0);
  for (let i = 0; i < 20; i++) state = updateStudentGate(state, .05, true, false);
  assert.equal(state.progress, 1);
  for (let i = 0; i < 200; i++) state = updateStudentGate(state, .05, false, true);
  assert.equal(state.progress, 1, "never close through a student");
  for (let i = 0; i < 100; i++) state = updateStudentGate(state, .05, false, false);
  assert.equal(state.progress, 0, "close after the clear passage and hold interval");
});
test("two student gates maintain independent authorization and vehicle folds west", () => {
  let first = {progress: 0, recognition: 0, hold: 0}, second = {...first};
  for (let i = 0; i < 40; i++) {first = updateStudentGate(first, .05, true, false); second = updateStudentGate(second, .05, false, false);}
  assert.equal(first.progress, 1); assert.equal(second.progress, 0);
  assert.equal(vehicleGateSpan(1), s.vehiclePackedWidthM);
  assert.equal(vehicleGateSpan(0), s.vehiclePackedWidthM + s.vehicleClearWidthM);
  assert.ok(Math.abs(e.vehicle.packedWest + vehicleGateSpan(1) - e.vehicle.west) < 1e-9);
});
test("accordion rods keep their length through retraction and stay below the caps", () => {
  const closed = vehicleGateGeometry(0);
  for (let step = 0; step <= 100; step++) {
    const g = vehicleGateGeometry(step / 100);
    assert.ok(Math.abs(Math.hypot(g.pitch, g.top - g.bottom) - closed.rodLength) < 1e-9);
    assert.ok(g.top < s.vehicleHeightM - .06);
    assert.ok(Math.abs(e.vehicle.packedWest + g.span - (e.vehicle.east - s.vehicleClearWidthM * step / 100)) < 1e-8);
  }
});
test("transparent panels slide without shrinking and fully pack into each body", () => {
  const closed = studentBarrierGeometry(0), open = studentBarrierGeometry(1);
  assert.equal(closed.segmentWidth, open.segmentWidth);
  for (const center of open.centers) {
    assert.ok(center - open.segmentWidth / 2 >= -s.gateBodyWidthM);
    assert.ok(center + open.segmentWidth / 2 <= 0);
  }
  for (let step = 0; step <= 20; step++) {
    const g = studentBarrierGeometry(step / 20);
    assert.ok(Math.abs(Math.max(...g.centers) + g.segmentWidth / 2 - g.exposedWidth) < 1e-9,
      "solid passage boundary follows the furthest visible leaf edge");
  }
  assert.equal(open.exposedWidth, 0);
});
test("all new review destinations are supported by the expanded campus ground", () => {
  const points = createMapDestinations(createCourtLayout()).filter(d => d.group === "校门与花池");
  assert.equal(points.length, 9);
  assert.ok(points.every(d => isWithinMapWorld(d.position)));
  assert.ok(points.every(d => d.position.x >= e.ground.west && d.position.x <= e.ground.east && d.position.z >= e.ground.north && d.position.z <= e.ground.south));
});
test("name wall screens the planting and the right fence adjoins the guard room", () => {
  const {nameWall: wall, rightFence: fence} = e.boundary;
  assert.equal(wall.text, "第二中学");
  assert.equal(wall.heightM, PHYSICAL_DIMENSIONS.playerHeightM);
  assert.ok(wall.main.west <= e.planter.west && wall.main.east >= e.planter.east);
  assert.equal(wall.main.north, e.planter.south);
  assert.equal(wall.return.east, e.vehicle.packedWest);
  assert.ok(wall.return.north < e.vehicle.z && wall.return.south >= wall.main.south);
  assert.equal(fence.west, e.guard.east); assert.equal(fence.east, e.ground.east);
  assert.equal(fence.z, e.guard.south);
  assert.equal(s.studentGateDirection, "bidirectional");
});
test("elevated screen provides headroom with solid supports reaching the panel", () => {
  const panel = e.collisions.find(c => c.name === "PublicityScreen")!;
  assert.ok(panel.position[1] - panel.size[1] / 2 > PHYSICAL_DIMENSIONS.playerHeightM + 1);
  const posts = e.collisions.filter(c => c.name.startsWith("PublicityScreenPost-"));
  assert.equal(posts.length, 2);
  for (const post of posts) {
    assert.ok(post.position[1] - post.size[1] / 2 < .2);
    assert.ok(post.position[1] + post.size[1] / 2 > panel.position[1]);
  }
});
test("static GLB and manifest preserve the generated physical layout", async () => {
  const bytes = await readFile("assets/resources/models/CampusEntranceVisual.glb");
  const manifest = JSON.parse(await readFile("tools/campus-entrance-reference-manifest.json", "utf8"));
  assert.equal(manifest.glbSha256, createHash("sha256").update(bytes).digest("hex"));
  assert.equal(manifest.layout.spec.vehicleClearWidthM, s.vehicleClearWidthM);
  assert.deepEqual(manifest.layout.bodyXs, e.bodyXs);
  assert.deepEqual(manifest.layout.guard, e.guard);
  assert.equal(manifest.objects.find(o => o.name === "GuardSouthSill")?.size[0], s.guardRoomWidthM);
  assert.deepEqual(manifest.layout.planter, e.planter);
  assert.deepEqual(manifest.layout.boundary, e.boundary);
  assert.equal(manifest.objects.find(o => o.name === "SchoolNameLetters")?.text, "第二中学");
  assert.equal(manifest.objects.filter(o => o.name === "FaceTerminalInsideScreen").length, 2);
  for (const c of e.collisions.filter(c => c.name.startsWith("PublicityScreenPost-") || c.name.startsWith("PublicityScreenFoot-"))) {
    const visual = manifest.objects.find(o => o.name === c.name);
    assert.ok(visual, `visible screen support ${c.name}`);
    assert.deepEqual(visual.position, c.position);
    assert.deepEqual(visual.size, c.size);
  }
  assert.ok(manifest.meshBatches.length <= 14);
  assert.ok(manifest.layout.shrubs.length > 100);
  assert.equal(manifest.photos, "left empty at user request");
});
