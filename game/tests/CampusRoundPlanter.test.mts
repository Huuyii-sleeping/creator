import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {registerHooks} from "node:module";
import test from "node:test";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {ROUND_PLANTER_LAYOUT: l, ROUND_PLANTER_SPEC: s, BAMBOO_CLUSTERS, BAMBOO_STEMS, isInBambooRegion, createRoundCollisionMeshes, naturalStoneMesh} = await import("../assets/scripts/world/CampusRoundPlanterLayout.ts");
const {CAMPUS_ENTRANCE_LAYOUT: e, entranceCurvePoint} = await import("../assets/scripts/world/CampusEntranceLayout.ts");
const {createCourtLayout} = await import("../assets/scripts/world/CourtLayout.ts");
const {createMapDestinations, isWithinMapWorld} = await import("../assets/scripts/world/CampusMapModel.ts");

test("30m round planter keeps its approved centre and apron independently of lawn radius", () => {
  assert.equal(l.center.x, (e.signs[0].east + e.signs[1].west) / 2);
  assert.equal(l.center.z + s.siteAnchorRadiusM, createCourtLayout().entrances.find(p => p.id === "northeast-wheeled-gate")!.center + s.southEdgeOffsetZ);
  assert.equal(s.radiusM, 30); assert.equal(s.heightM, .5);
  assert.ok(Math.abs(l.center.z+58.6)<1e-8,"C and D building positions must stay anchored");
  assert.ok(Math.abs(l.center.x - 77.7) < 1e-8);
  assert.ok(Math.abs(l.extensionGround.west - 33.678) < 1e-8, "existing pool garden must remain anchored");
  assert.equal(s.sidePassageWidthM, e.vehicle.east - e.vehicle.west);
  assert.ok(Math.abs(l.stone.z - (l.center.z + s.stoneOffsetZ)) < 1e-8);
  assert.ok(Math.abs(l.pond.z - (l.center.z + s.pondOffsetZ)) < 1e-8);
  assert.ok(Math.abs(l.center.x - s.siteAnchorRadiusM - s.tileOuterProjectionM - l.extensionGround.west - s.sidePassageWidthM) < 1e-8);
  assert.ok(Math.abs(l.extensionGround.east - l.center.x - s.siteAnchorRadiusM - s.tileOuterProjectionM - s.sidePassageWidthM) < 1e-8);
});
test("enlarged circle retains vehicle clearance beside the original flowerbed and signs", () => {
  for (let i = 0; i <= 1000; i++) {
    const p = entranceCurvePoint(e.planter.curve, i / 1000);
    assert.ok(Math.hypot(p.x - l.center.x, p.z - l.center.z) - s.radiusM - s.tileOuterProjectionM - e.spec.wallThicknessM / 2 >= s.sidePassageWidthM);
  }
  for (const p of e.signs) for (const x of [p.west, p.east]) for (const z of [p.north, p.south]) {
    assert.ok(Math.hypot(x - l.center.x, z - l.center.z) - s.radiusM - s.tileOuterProjectionM >= s.sidePassageWidthM);
  }
});
test("north and east paving cover bypasses without overlapping the old ground surface", () => {
  const overlap = (a: typeof e.ground, b: typeof e.ground): number =>
    Math.max(0, Math.min(a.east, b.east) - Math.max(a.west, b.west)) * Math.max(0, Math.min(a.south, b.south) - Math.max(a.north, b.north));
  for (const b of l.groundSections) {
    assert.ok(b.east > b.west && b.south > b.north);
    assert.equal(overlap(b, e.ground), 0);
  }
  assert.equal(overlap(l.groundSections[0], l.groundSections[1]), 0);
  assert.equal(overlap(l.groundSections[0], createCourtLayout().outerBounds), 0);
  // The complete gate-width ring, including both turns, must stay on paving.
  for (let i = 0; i < 720; i++) for (const width of [.05, 3, s.sidePassageWidthM - .05]) {
    const r = s.radiusM + s.tileOuterProjectionM + width, a = i * Math.PI / 360;
    const x = l.center.x + Math.cos(a) * r, z = l.center.z + Math.sin(a) * r;
    assert.ok([e.ground, ...l.groundSections].some(b => x >= b.west && x <= b.east && z >= b.north && z <= b.south), `gate-width passage leaves paving at ${x},${z}`);
  }
  for (const d of createMapDestinations(createCourtLayout()).filter(p => p.group === "圆台景观")) {
    assert.ok([e.ground, ...l.groundSections].some(b => d.position.x >= b.west && d.position.x <= b.east && d.position.z >= b.north && d.position.z <= b.south));
  }
});
test("dense bamboo roots and crowns stay below the curved boundary and outside pond/stone", () => {
  assert.ok(BAMBOO_CLUSTERS.length > 300);
  for (const p of BAMBOO_CLUSTERS) {
    assert.ok(isInBambooRegion(p.x, p.z, s.bambooCrownRadiusM));
    const dx = p.x - l.center.x, dz = p.z - l.center.z;
    assert.ok((dx / (s.pondRadiusXM + s.pondRimWidthM + .3)) ** 2 + ((dz - s.pondOffsetZ) / (s.pondRadiusZM + s.pondRimWidthM + .3)) ** 2 >= 1);
  }
  assert.ok(BAMBOO_STEMS.every(p => p.height <= s.bambooHeightM && p.height > 2.5));
});
test("all collision meshes are finite, closed-indexed and bounded by the approved scene", () => {
  for (const m of createRoundCollisionMeshes()) {
    assert.ok(m.positions.every(Number.isFinite));
    assert.ok(m.indices.every(i => Number.isInteger(i) && i >= 0 && i < m.positions.length / 3));
    assert.equal(m.indices.length % 3, 0);
  }
});
test("planter top leaves a real pond opening instead of an invisible floor above water", () => {
  const mesh = createRoundCollisionMeshes().find(m => m.name === "RoundPlanterBedCollision")!;
  const cross = (a: number[], b: number[], p: number[]): number => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  let topTriangles = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const v = mesh.indices.slice(i, i + 3).map(j => mesh.positions.slice(j * 3, j * 3 + 3));
    if (!v.every(p => p[1] === s.heightM)) continue;
    topTriangles++;
    const pts = v.map(p => [p[0], p[2]]), signs = pts.map((p, j) => cross(p, pts[(j + 1) % 3], [l.pond.x, l.pond.z]));
    assert.ok(!(signs.every(s => s >= 0) || signs.every(s => s <= 0)), "pond centre is covered by a top triangle");
    // Upward top normals are required by the map floor raycast.
    assert.ok(cross(pts[0], pts[1], pts[2]) < 0);
  }
  assert.ok(topTriangles > 100);
});
test("natural stone exposes the delegated height and has an irregular surface", () => {
  const p = naturalStoneMesh().positions;
  const ys = p.filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs(Math.max(...ys) - (s.heightM + s.stoneHeightM)) < 1e-8);
  assert.ok(Math.min(...ys) < s.heightM, "stone must sit into soil");
  const radii: number[] = [], middle = s.heightM - .1 + (s.stoneHeightM + .1) / 2;
  for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - middle) < 1e-8) {
    radii.push(Math.hypot((p[i] - l.stone.x) / (s.stoneWidthM / 2), (p[i + 2] - l.stone.z) / (s.stoneDepthM / 2)));
  }
  assert.ok(Math.max(...radii) - Math.min(...radii) > .1, "stone should have natural variation around its outline");
});
test("round review jumps land outside the raised bed and on current or extended ground", () => {
  const points = createMapDestinations(createCourtLayout()).filter(d => d.group === "圆台景观");
  assert.equal(points.length, 4);
  assert.ok(points.every(d => isWithinMapWorld(d.position)));
  for (const p of points) {
    assert.ok(Math.hypot(p.position.x - l.center.x, p.position.z - l.center.z) > s.radiusM + 1);
    assert.ok(p.position.z >= l.extensionGround.north && p.position.x >= l.extensionGround.west && p.position.x <= l.extensionGround.east);
  }
});
test("generated round asset matches the common geometry and keeps the inscription empty", async () => {
  const bytes = await readFile("assets/resources/models/CampusRoundPlanterVisual.glb");
  const manifest = JSON.parse(await readFile("tools/round-planter-reference-manifest.json", "utf8"));
  assert.equal(manifest.glbSha256, createHash("sha256").update(bytes).digest("hex"));
  assert.deepEqual(manifest.layout.spec, s);
  assert.deepEqual(manifest.layout.layout, l);
  assert.equal(manifest.inscription, "blank at user request");
  assert.ok(manifest.meshBatches.length <= 13);
  assert.ok(bytes.length < 20 * 1024 * 1024, "landscaping asset exceeds the Web loading budget");
  assert.ok(manifest.meshBatches.reduce((sum: number, m: {triangles: number}) => sum + m.triangles, 0) < 250000,
    "repeated bamboo details exceed the geometry budget");
});
