import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { transferStepPhase, WALK_PHASE_OFFSET, RUN_CLIP_SPEED, RUN_SPEED } from "../assets/scripts/player/LocomotionSettings.ts";

test("supplied walking phase aligns with the supplied running step", () => {
  assert.ok(Math.abs(transferStepPhase(WALK_PHASE_OFFSET, "Walk", "Run")) < 1e-10);
  assert.ok(Math.abs(transferStepPhase(0, "Run", "Walk") - WALK_PHASE_OFFSET) < 1e-10);
});

test("supplied run uses its measured stride speed and full importer duration", async () => {
  assert.ok(Math.abs(RUN_CLIP_SPEED-4.064378370189298)<0.00001);
  assert.equal(RUN_SPEED,3.2);
  assert.equal(WALK_PHASE_OFFSET,0.02);
  const meta=JSON.parse(await readFile("assets/resources/models/UserCharacter.glb.meta","utf8")) as {
    subMetas:Record<string,{name:string;userData:{span:{from:number;to:number};sample:number}}>;
  };
  const run=Object.values(meta.subMetas).find(value=>value.name==="Run.animation");
  assert.ok(run);
  assert.equal(run.userData.sample,30);
  assert.equal(run.userData.span.from,0);
  assert.ok(Math.abs(run.userData.span.to-0.7)<0.00001);
});

test("walking/running phase survives acceleration and deceleration across loop wrap", () => {
  for (const phase of [0, 0.1, 0.5, 0.73, 0.99]) {
    const runPhase=transferStepPhase(phase,"Walk","Run");
    assert.ok(runPhase>=0 && runPhase<1);
    const restored=transferStepPhase(runPhase,"Run","Walk");
    assert.ok(Math.abs(restored-phase)<1e-10);
  }
});
