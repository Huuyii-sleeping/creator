import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";

// Cocos accepts extensionless TS imports; resolve those same files in Node.
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});

const {createCourtLayout} = await import("../assets/scripts/world/CourtLayout.ts");
const {CANTEEN_SHAPES,canteenLocal} = await import("../assets/scripts/world/CampusCanteenLayout.ts");
const {CAMPUS_MAP_REFERENCE: ref} = await import("../assets/scripts/world/CampusMapReference.ts");
const {PLAYGROUND_LAYOUT} = await import("../assets/scripts/world/PlaygroundLayout.ts");
const {CAMPUS_WORLD_BOUNDS} = await import("../assets/scripts/world/CampusWorldBounds.ts");
const {createMapDestinations, mapToWorld, worldToMap, isWithinMapWorld, mapCollisionOutline, MAP_BODY_OFFSET_M} = await import("../assets/scripts/world/CampusMapModel.ts");
const court = createCourtLayout();

test("map footprints and palette come from the current approved scene", async () => {
  const bytes = await readFile("tools/playground-reference-layout.json");
  const source = JSON.parse(bytes.toString());
  const manifest = JSON.parse(await readFile("tools/playground-reference-manifest.json", "utf8"));
  assert.equal(ref.sourceSha256, createHash("sha256").update(bytes).digest("hex"));
  assert.equal(ref.version, source.version);
  assert.equal(ref.track.lanes, 8);
  for (const s of ref.stands) {
    const original = source.grandstand.parts.find((p: {name: string}) => p.name === s.id);
    for (const key of ["west", "east", "north", "south"] as const) assert.equal(s[key], original[key]);
  }
  for (const key of ["rubber", "turf", "yellow", "red", "blue"] as const) assert.equal(ref.colors[key], manifest.visualStyle[key]);
  assert.deepEqual(ref.fences.map(f => [f.start, f.end]), source.playgroundFencing.sections.map((f: {start: unknown; end: unknown}) => [f.start, f.end]));
});

test("north-up map coordinates preserve direction, scale and round trips", () => {
  const b = CAMPUS_WORLD_BOUNDS;
  assert.deepEqual(mapToWorld(b, 0, 0), {x: b.west, z: b.north});
  const southeast = mapToWorld(b, 1, 1);
  assert.ok(Math.abs(southeast.x - b.east) < 1e-9 && Math.abs(southeast.z - b.south) < 1e-9);
  const centre = mapToWorld(b, 0.5, 0.5);
  assert.ok(worldToMap(b, centre.x + 10, centre.z).u > 0.5);
  assert.ok(worldToMap(b, centre.x, centre.z - 10).v < 0.5);
  for (const d of createMapDestinations(court)) {
    const uv = worldToMap(b, d.position.x, d.position.z);
    const p = mapToWorld(b, uv.u, uv.v);
    assert.ok(Math.abs(p.x - d.position.x) < 1e-9 && Math.abs(p.z - d.position.z) < 1e-9);
  }
});

test("destinations cover six courts, four portals, three stands and all training sections", () => {
  const points = createMapDestinations(court);
  assert.equal(new Set(points.map(p => p.id)).size, points.length);
  assert.equal(points.filter(p => p.group === "篮球场").length, 6);
  for (const id of ["entry-1", "entry-2", "entry-3", "entry-4", "training-west", "training-top", "training-east", "shot", "flag", "long-jump", "triple-jump", "southwest-extension", "southeast-extension"]) assert.ok(points.some(p => p.id === id), id);
  for (const s of ["left", "middle", "right"]) for (const suffix of ["a", "b"]) assert.ok(points.some(p => p.id === `stand-${s}-${suffix}`));
  assert.ok(points.every(p => isWithinMapWorld(p.position)));
});

test("raised destinations land on the actual generated decks, not on roofs or ground below", () => {
  for (const p of createMapDestinations(court).filter(p => p.position.y > 1.5 && p.group !== "宿舍区")) {
    const foot = p.position.y - MAP_BODY_OFFSET_M;
    if(p.group === "食堂") {
      const local = canteenLocal(p.position.x,p.position.z);
      assert.ok(CANTEEN_SHAPES.some(s=>s.collision && s.kind === "box" &&
        Math.abs(s.position[1]+s.size[1]/2-foot)<1e-8 && Math.abs(local.x-s.position[0])<=s.size[0]/2 &&
        Math.abs(local.z-s.position[2])<=s.size[2]/2),`${p.label}: no canteen deck at ${foot}m`);
      continue;
    }
    const support = PLAYGROUND_LAYOUT.collisions.some(c => c.rotation.every(r => r === 0) &&
      Math.abs(c.position[1] + c.size[1] / 2 - foot) < 1e-8 &&
      Math.abs(p.position.x - c.position[0]) < c.size[0] / 2 && Math.abs(p.position.z - c.position[2]) < c.size[2] / 2);
    assert.ok(support, `${p.label}: no matching deck at ${foot}m`);
  }
});

test("invalid or out-of-bounds coordinates cannot be accepted as map destinations", () => {
  const p = createMapDestinations(court)[0].position;
  assert.equal(isWithinMapWorld({...p, x: NaN}), false);
  assert.equal(isWithinMapWorld({...p, y: Infinity}), false);
  assert.equal(isWithinMapWorld({...p, yawDeg: NaN}), false);
  assert.equal(isWithinMapWorld({...p, z: CAMPUS_WORLD_BOUNDS.south + 1}), false);
});

test("collision outlines project yawed fences and pitched ramps at their world positions", () => {
  const yaw = mapCollisionOutline({position: [10, 4, 20], size: [10, 2, 4], rotation: [0, 90, 0]});
  assert.ok(Math.abs(Math.min(...yaw.map(p => p.x)) - 8) < 1e-9);
  assert.ok(Math.abs(Math.max(...yaw.map(p => p.x)) - 12) < 1e-9);
  assert.ok(Math.abs(Math.min(...yaw.map(p => p.z)) - 15) < 1e-9);
  const ramp = mapCollisionOutline({position: [0, 0, 0], size: [10, 2, 4], rotation: [0, 0, 30]});
  assert.ok(Math.abs(Math.max(...ramp.map(p => p.x)) - (5 * Math.cos(Math.PI / 6) + Math.sin(Math.PI / 6))) < 1e-9);
});
