import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import test from "node:test";

import { PLAYGROUND_LAYOUT } from "../assets/scripts/world/PlaygroundLayout.ts";

const reference = JSON.parse(await readFile("tools/playground-reference-layout.json", "utf8"));
const manifest = JSON.parse(await readFile("tools/playground-reference-manifest.json", "utf8"));
const colliders = PLAYGROUND_LAYOUT.collisions;

test("playground GLB is generated from the final approved v30 geometry", async () => {
  const [source, glb] = await Promise.all([
    readFile("tools/playground-reference-layout.json"),
    readFile("assets/resources/models/CampusPlaygroundVisual.glb"),
  ]);
  assert.equal(reference.version, 30);
  assert.equal(manifest.referenceSha256, createHash("sha256").update(source).digest("hex"));
  assert.equal(manifest.glbSha256, createHash("sha256").update(glb).digest("hex"));
  const lap = 2 * reference.straightM + Math.PI * 2 * (reference.kerbRadiusM + 0.3);
  assert.ok(Math.abs(lap - 400) < 0.002);
  assert.equal(reference.lanes, 8);
  assert.ok(PLAYGROUND_LAYOUT.worldBounds.west < reference.trackCenter.x - reference.ovalOuterLongM / 2);
});

test("all four playground openings have clear ground-level routes", () => {
  for (const entry of reference.playgroundEntrances.items) {
    const { x, z } = entry.planAnchor;
    const half = entry.planWidthM / 2 - 0.25;
    for (const c of colliders) {
      if (c.rotation.some(r => r !== 0)) continue;
      const [cx, cy, cz] = c.position;
      const [w, h, d] = c.size;
      const floor = cy - h / 2;
      const top = cy + h / 2;
      const overlapX = Math.min(x + half, cx + w / 2) - Math.max(x - half, cx - w / 2);
      const overlapZ = Math.min(z + 0.1, cz + d / 2) - Math.max(z - 0.1, cz - d / 2);
      assert.ok(!(overlapX > 0.001 && overlapZ > 0.001 && floor < 1.9 && top > 0.15), `${entry.number}: ${c.name} blocks opening`);
    }
  }
});

test("stand access uses 15cm risers with separate aisles and intermediate landings", () => {
  for (const name of ["left", "middle", "right"]) {
    for (const side of ["west", "east"]) {
      const access = colliders.filter(c => c.name.startsWith(`A-${name}-${side}-`));
      const aisle = colliders.filter(c => c.name.startsWith(`B-${name}-${side}-`));
      assert.equal(access.length, 30);
      assert.equal(aisle.length, 30);
      for (let i = 1; i < 30; i++) {
        const top = (c: typeof access[number]) => c.position[1] + c.size[1] / 2;
        assert.ok(Math.abs(top(access[i]) - top(access[i - 1]) - 0.15) < 1e-6);
        assert.ok(Math.abs(top(aisle[i]) - top(aisle[i - 1]) - 0.15) < 1e-6);
      }
      const landing = colliders.find(c => c.name === `A-Landing-${name}-${side}`)!;
      assert.equal(landing.size[2], 1.5);
      assert.ok(Math.abs(landing.position[1] + landing.size[1] / 2 - 2.25) < 1e-6);
    }
  }
});

test("red training ramps meet the flat collider continuously", () => {
  const p = reference.trainingPlatform;
  const flat = colliders.find(c => c.name === "TrainingPlatformFlat")!;
  assert.equal(p.actualColor, "red");
  assert.equal(p.lengthM, 78);
  assert.equal(flat.position[1] + flat.size[1] / 2, 1);
  for (const type of ["west-ramp", "east-ramp"]) {
    const ramp = colliders.find(c => c.name === `Training-${type}`)!;
    const angle = ramp.rotation[2] * Math.PI / 180;
    assert.ok(Math.abs(Math.abs(angle) - Math.atan(1 / 5)) < 1e-6);
    const topAtCenter = ramp.position[1] + ramp.size[1] / (2 * Math.cos(angle));
    assert.ok(Math.abs(topAtCenter - 0.5) < 1e-6);
  }
});
