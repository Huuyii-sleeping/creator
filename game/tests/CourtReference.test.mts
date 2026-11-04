import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PHYSICAL_DIMENSIONS } from "../assets/scripts/world/PhysicalDimensions.ts";
import { createCourtLayout } from "../assets/scripts/world/CourtLayout.ts";

interface SceneObject { name: string; min: number[]; max: number[] }
interface Manifest {
  reference: string;
  referenceSha256: string;
  dimensionsSource: string;
  physicalDimensions: typeof PHYSICAL_DIMENSIONS;
  confirmedFenceSides: string[];
  unknownFenceSides: string[];
  userConfirmations: Array<{date: string; content: string}>;
  glbSha256: string;
  glbBytes: number;
  objects: SceneObject[];
  layout: ReturnType<typeof createCourtLayout>;
}
const manifest = JSON.parse(await readFile("tools/court-reference-manifest.json", "utf8")) as Manifest;
const glb = await readFile("assets/resources/models/CampusCourtVisual.glb");
const doc = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const named = (name: string) => {
  const object = manifest.objects.find(object => object.name === name);
  assert.ok(object, `missing generated object ${name}`);
  return object;
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.002, `${a} differs from ${b}`);

test("exported scene and embedded provenance match the v4 reference manifest", async () => {
  assert.equal(sha256(glb), manifest.glbSha256);
  assert.equal(glb.length, manifest.glbBytes);
  assert.equal(sha256(await readFile("../" + manifest.reference)), manifest.referenceSha256);
  assert.deepEqual(manifest.physicalDimensions, PHYSICAL_DIMENSIONS);
  assert.deepEqual(manifest.layout, createCourtLayout());
  const root = doc.nodes.find((node: {name: string}) => node.name === "CampusCourtVisual");
  const provenance = JSON.parse(root.extras.referenceLayout);
  assert.equal(provenance.referenceSha256, manifest.referenceSha256);
  assert.deepEqual(provenance.confirmedFenceSides, ["east", "west", "north", "south"]);
  assert.deepEqual(provenance.unknownFenceSides, []);
  assert.deepEqual(provenance.userConfirmations, manifest.userConfirmations);
  assert.match(provenance.userConfirmations[0].content, /四周应该都有围栏/);
});

test("base-adapted column gap and two-metre row gaps preserve complete court markings", () => {
  const layout = createCourtLayout();
  for (const court of layout.fullCourts) {
    const surface = named(`CourtSurface_${court.id}`);
    near(surface.min[0], court.westX);
    near(surface.max[0], court.eastX);
    near(surface.min[2], court.northZ);
    near(surface.max[2], court.southZ);
  }
  assert.equal(layout.fullCourts.length, 6);
  for (const [index, gap] of layout.courtGaps.entries()) {
    const ground = named(`CourtGapGround_${index + 1}`);
    near(ground.min[0], gap.west);
    near(ground.max[0], gap.east);
    near(ground.min[2], gap.north);
    near(ground.max[2], gap.south);
    near(ground.max[1], PHYSICAL_DIMENSIONS.courtSurfaceYM);
  }
  const borderInset = 0.04;
  for (const object of manifest.objects.filter(object => /^(CourtLine_|CenterCircle_|PaintedKey_|KeySide_|FreeThrow|ThreePoint)/.test(object.name))) {
    for (const gap of layout.courtGaps) {
      const crossesX = object.min[0] < gap.east - borderInset && object.max[0] > gap.west + borderInset;
      const crossesZ = object.min[2] < gap.south - borderInset && object.max[2] > gap.north + borderInset;
      assert.equal(crossesX && crossesZ, false, `marking bridges a court gap: ${object.name}`);
    }
  }
  const keys = manifest.objects.filter(object => object.name.startsWith("PaintedKey_"));
  const nets = manifest.objects.filter(object => /^Hoop_.*_Net$/.test(object.name));
  assert.equal(keys.length, 12);
  assert.equal(nets.length, 12);
  assert.equal(manifest.objects.filter(object => object.name.startsWith("CourtLine_Grid")).length, 30);
  for (const key of keys) {
    assert.ok(key.max[0] <= -1.2 || key.min[0] >= 1.2, "central keys must not merge across the back-to-back hoops");
  }
  assert.equal(manifest.objects.filter(object => object.name.startsWith("CenterCircle_")).length, 6);
  const blue = doc.materials.find((material: {name: string}) => material.name === "M_CourtBlue_PBR");
  const red = doc.materials.find((material: {name: string}) => material.name === "M_CourtKey_PBR");
  assert.ok(blue.pbrMetallicRoughness.baseColorFactor[2] > blue.pbrMetallicRoughness.baseColorFactor[0]);
  assert.ok(red.pbrMetallicRoughness.baseColorFactor[0] > red.pbrMetallicRoughness.baseColorFactor[2]);
});

test("generated counterweight boxes match the support footprint and actual ground level", () => {
  const layout = createCourtLayout();
  const s = layout.hoopSupportSpec;
  assert.equal(s.baseLengthM, 2);
  assert.equal(s.baseWidthM, 1);
  assert.equal(s.baseHeightM, 0.43);
  for (const hoop of layout.hoops) {
    const prefix = `Hoop_${hoop.courtId.split("-")[1]}_${hoop.courtId.split("-")[2]}_${hoop.inwardX > 0 ? "West" : "East"}`;
    const support = layout.hoopSupports.find(item => item.hoopId === hoop.id)!;
    const base = named(prefix + "_Base");
    near(base.min[0], support.bounds.west);
    near(base.max[0], support.bounds.east);
    near(base.min[2], support.bounds.north);
    near(base.max[2], support.bounds.south);
    near(base.max[1] - base.min[1], s.baseHeightM);
    near(base.min[1], support.groundPlane === "court-gap" ? PHYSICAL_DIMENSIONS.courtSurfaceYM : 0);
    const post = named(prefix + "_Post");
    near((post.min[0] + post.max[0]) / 2, support.postX);
    near(post.min[1], base.max[1]);
    for (const side of [-1, 1]) named(prefix + "_RearBrace_" + side);
  }
});

test("generated fences, rectangular gate leaves and caster wheels follow the collision layout", () => {
  const layout = createCourtLayout();
  for (const [index, leaf] of layout.gateLeaves.entries()) {
    const name = index === 0 ? "EastGateNorthLeaf" : "EastGateSouthLeaf";
    const mesh = named(name + "_RectangularMesh");
    near(mesh.min[0], leaf.hingeX);
    near(mesh.max[0], leaf.hingeX + leaf.length);
    near((mesh.min[2] + mesh.max[2]) / 2, leaf.hingeZ);
    const wheel = named(name + "_CasterWheel");
    near(wheel.min[1], 0);
    near((wheel.min[0] + wheel.max[0]) / 2, leaf.hingeX + leaf.length - 0.1);
  }
  for (const segment of layout.fences) {
    const name = segment.side === "north" ? "NorthFence"
      : segment.side === "south" ? "SouthFence"
      : segment.side === "east" ? "EastFence"
      : segment.length > 1 ? "WestFenceLong" : "WestFenceCorner";
    const wire = named(name + "_ChainLink");
    near((wire.min[0] + wire.max[0]) / 2, segment.centerX);
    near((wire.min[2] + wire.max[2]) / 2, segment.centerZ);
  }
  assert.equal(manifest.objects.filter(object => object.name.startsWith("SouthwestFramePost_")).length, 2);
  assert.equal(manifest.objects.some(object => /Southwest.*Leaf/.test(object.name)), false);
  for (const name of ["NorthFence", "SouthFence"]) {
    const wire = named(name + "_ChainLink");
    assert.ok(Math.abs(wire.min[0] - layout.outerBounds.west) <= 0.007);
    assert.ok(Math.abs(wire.max[0] - layout.outerBounds.east) <= 0.007);
    assert.ok(wire.max[1] > 3.8);
  }
});

test("cabinet matches the northern spare strip and no unreferenced props are exported", () => {
  const layout = createCourtLayout();
  const cabinet = named("BallCabinet_Back");
  near((cabinet.min[0] + cabinet.max[0]) / 2, layout.cabinet.x);
  near((cabinet.min[2] + cabinet.max[2]) / 2, layout.cabinet.z);
  assert.ok(cabinet.max[2] < layout.playingBounds.north);
  const balls = manifest.objects.filter(object => object.name.startsWith("DisplayBall_"));
  assert.equal(balls.length, 8);
  // Yaw changes the world-space bounding box in X/Z; vertical diameter stays fixed.
  for (const ball of balls) near(ball.max[1] - ball.min[1], PHYSICAL_DIMENSIONS.ballCircumferenceM / Math.PI);
  for (let index = 1; index < balls.length; index += 1) assert.ok(balls[index - 1].max[0] < balls[index].min[0]);
  const allowed = /^(NeutralExterior|OuterPaving|CourtSurface_court-|CourtGapGround_|CourtLine_|CenterCircle_|PaintedKey_|KeySide_|FreeThrow|ThreePoint|Hoop_|WestFence|EastFence|NorthFence|SouthFence|SouthwestFramePost_|EastGate|BallCabinet_|DisplayBall_)/;
  for (const object of manifest.objects) assert.match(object.name, allowed);
  const exportedNames = doc.nodes.map((node: {name: string}) => node.name).join(" ");
  assert.doesNotMatch(exportedNames, /Tree|Building|Road|Bench|Lamp|Trash|Planter|Shrub|Grass|Wear|Stain|Crack/);
});

test("basketball equipment uses measured physical dimensions above the court surface", async () => {
  const d = PHYSICAL_DIMENSIONS;
  assert.equal(d.playerHeightM, 1.8);
  assert.equal(d.ringTopHeightM, 3.05);
  for (const hoop of createCourtLayout().hoops) {
    const name = `Hoop_${hoop.courtId.split("-")[1]}_${hoop.courtId.split("-")[2]}_${hoop.inwardX > 0 ? "West" : "East"}`;
    const rim = named(name + "_Rim");
    near(rim.max[1] - d.courtSurfaceYM, d.ringTopHeightM);
    near(rim.max[1] - rim.min[1], d.ringTubeDiameterM);
    near(rim.max[0] - rim.min[0] - 2 * d.ringTubeDiameterM, d.ringInsideDiameterM);
    const board = named(name + "_Board");
    near(board.max[1] - board.min[1], d.backboardHeightM);
    near(board.max[2] - board.min[2], d.backboardWidthM);
    near(board.min[1] - d.courtSurfaceYM, d.backboardBottomHeightM);
    near(board.max[1] - d.courtSurfaceYM, 3.95);
  }
  const bootstrap = await readFile("assets/scripts/core/GameBootstrap.ts", "utf8");
  assert.match(bootstrap, /PHYSICAL_DIMENSIONS.playerHeightM \/\s*PHYSICAL_DIMENSIONS.importedPlayerRestHeightM/);
  assert.match(bootstrap, /character.setPosition\(0, -PHYSICAL_DIMENSIONS.playerHeightM \/ 2, 0\)/);
});
