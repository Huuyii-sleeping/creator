import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import test from "node:test";

import { loadGlb, suppliedSha256, textureHashes, cornerFingerprints } from "./AvatarMeshReference.mts";

const avatar = loadGlb("assets/resources/models/UserCharacter.glb");
const sourceReference = JSON.parse(await readFile(new URL("./fixtures/avatar-source-reference.json", import.meta.url), "utf8")) as {
  sourceSha256: string; textureSha256: string[];
  geometry: ReturnType<typeof cornerFingerprints>; motionSources: Record<string, string>;
};

test("all three embedded PBR textures match the verified supplied source", async () => {
  const derived = await avatar;
  assert.equal(sourceReference.sourceSha256, suppliedSha256);
  assert.equal(derived.gltf.images.length, 3);
  assert.deepEqual(textureHashes(derived), sourceReference.textureSha256);
});

test("every indexed corner and UV retains its source-verified normalized geometry", async () => {
  assert.equal(sourceReference.geometry.corners, 1499754 * 3);
  assert.deepEqual(cornerFingerprints(await avatar), sourceReference.geometry);
});

test("every vertex has normalized weights bound to the 22-bone skeleton", async () => {
  const { gltf, accessor } = await avatar;
  assert.equal(gltf.skins.length, 1);
  assert.equal(gltf.skins[0].joints.length, 22);
  assert.equal(accessor(gltf.skins[0].inverseBindMatrices).count, 22);
  for (const mesh of gltf.meshes) for (const p of mesh.primitives) {
    const weights = accessor(p.attributes.WEIGHTS_0), joints = accessor(p.attributes.JOINTS_0);
    assert.equal(weights.count, accessor(p.attributes.POSITION).count);
    assert.equal(joints.count, weights.count);
    assert.equal(weights.columns, 4);
    for (let row = 0; row < weights.count; row++) {
      let sum = 0;
      for (let col = 0; col < 4; col++) {
        const i = row * 4 + col;
        assert.ok(weights.values[i] >= 0 && weights.values[i] <= 1);
        assert.ok(joints.values[i] >= 0 && joints.values[i] < 22);
        sum += weights.values[i];
      }
      assert.ok(Math.abs(sum - 1) < 0.00001);
    }
  }
});

test("Idle, Walk and Run loop without seams and contain in-place limb motion", async () => {
  const { gltf, accessor } = await avatar;
  assert.deepEqual(gltf.animations.map((a) => a.name).sort(), ["Idle", "Run", "Walk"]);
  for (const clip of gltf.animations) {
    const movingBones = new Set<string>();
    for (const channel of clip.channels) {
      const sampler = clip.samplers[channel.sampler];
      const times = accessor(sampler.input).values, output = accessor(sampler.output);
      assert.equal(times.length, output.count);
      assert.equal(times[0], 0);
      for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1]);
      const { columns, values } = output;
      for (let col = 0; col < columns; col++) {
        assert.ok(Math.abs(values[col] - values[values.length - columns + col]) < 0.00001);
      }
      const node = gltf.nodes[channel.target.node];
      if (channel.target.path === "rotation" && values.some((v, i) => Math.abs(v - values[i % columns]) > 0.01)) movingBones.add(node.name ?? "");
      if (node.name === "Root" && channel.target.path === "translation") {
        for (let i = 0; i < values.length; i += columns) assert.ok(Math.abs(values[i]) < 0.00001 && Math.abs(values[i + 2]) < 0.00001);
      }
    }
    const required = ["Thigh.L", "Thigh.R", "Shin.L", "Shin.R"];
    if (clip.name !== "Idle") required.push("UpperArm.L", "UpperArm.R");
    if (clip.name !== "Idle") for (const bone of required) {
      assert.ok(movingBones.has(bone), `${clip.name} must animate ${bone}`);
    }
  }
});

test("previous avatars are no longer shipped as runtime resources", async () => {
  await assert.rejects(access("assets/resources/models/HaoJian.glb"));
  await assert.rejects(access("assets/resources/models/PlayerCharacter.glb"));
  await assert.rejects(access("assets/resources/student-sprites"));
});

test("arm and leg motion cannot pull the central T-shirt", async () => {
  const { gltf, accessor } = await avatar;
  const p = gltf.meshes[0].primitives[0];
  const positions = accessor(p.attributes.POSITION).values;
  const weights = accessor(p.attributes.WEIGHTS_0).values;
  const joints = accessor(p.attributes.JOINTS_0).values;
  const names = gltf.skins[0].joints.map((index) => gltf.nodes[index].name ?? "");
  let checked = 0;
  for (let vertex = 0; vertex < positions.length / 3; vertex++) {
    const x = positions[vertex * 3], height = positions[vertex * 3 + 1];
    if (Math.abs(x) > 0.12 || height < 1.06 || height > 1.33) continue;
    checked++;
    for (let influence = 0; influence < 4; influence++) {
      const i = vertex * 4 + influence;
      if (/^(UpperArm|Forearm|Hand|Thigh|Shin|Foot|Toe)\./.test(names[joints[i]])) {
        assert.ok(weights[i] < 0.00001, `central torso is pulled by ${names[joints[i]]}: ${weights[i]}`);
      }
    }
  }
  assert.ok(checked > 1000, "regression check must cover the torso surface");
});

test("standing loop stays neutral and all animation rotations preserve rigid bones", async () => {
  const { gltf, accessor } = await avatar;
  for (const clip of gltf.animations) for (const channel of clip.channels) {
    const values = accessor(clip.samplers[channel.sampler].output).values;
    if (channel.target.path === "scale") {
      for (const value of values) assert.ok(Math.abs(value - 1) < 0.00001);
    }
    if (channel.target.path !== "rotation") continue;
    const name = gltf.nodes[channel.target.node].name ?? "";
    for (let i = 0; i < values.length; i += 4) {
      assert.ok(Math.abs(Math.hypot(...values.subarray(i, i + 4)) - 1) < 0.00001);
      if (clip.name !== "Idle" || !/^(Hips|Spine|Chest|Thigh\.[LR])$/.test(name)) continue;
      let dot = 0;
      for (let c = 0; c < 4; c++) dot += values[c] * values[i + c];
      const degrees = 2 * Math.acos(Math.min(1, Math.abs(dot))) * 180 / Math.PI;
      assert.ok(degrees < 6, `${name} twists ${degrees.toFixed(1)} degrees during neutral standing`);
    }
  }
});

function sampleJoints(asset: Awaited<ReturnType<typeof loadGlb>>, name: string) {
  const { gltf, accessor } = asset;
  const clip = gltf.animations.find((clip) => clip.name === name);
  assert.ok(clip, `missing ${name} animation`);
  const tracks = clip.channels.map((channel) => ({
    node: channel.target.node,
    path: channel.target.path,
    times: accessor(clip.samplers[channel.sampler].input).values,
    output: accessor(clip.samplers[channel.sampler].output),
  }));
  const times = [...new Set(tracks.flatMap((track) => [...track.times]))];
  const parents = new Int32Array(gltf.nodes.length).fill(-1);
  gltf.nodes.forEach((node, index) => node.children?.forEach((child) => { parents[child] = index; }));
  const indexOf = (name: string) => {
    const index = gltf.nodes.findIndex((node) => node.name === name);
    assert.ok(index >= 0, `missing joint ${name}`);
    return index;
  };
  const cross = (a: number[], b: number[]) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const rotate = (q: number[], v: number[]) => {
    const u = cross(q, v), uu = cross(q, u);
    return v.map((value, i) => value + 2 * (q[3] * u[i] + uu[i]));
  };
  const multiply = (a: number[], b: number[]) => [
    a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
    a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
    a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
    a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2],
  ];
  return times.map((time) => {
    const local = gltf.nodes.map((node) => ({
      translation: [...(node.translation ?? [0, 0, 0])],
      rotation: [...(node.rotation ?? [0, 0, 0, 1])],
      scale: [...(node.scale ?? [1, 1, 1])],
    }));
    for (const track of tracks) {
      const key = track.times.findLastIndex((t) => t <= time + 0.000001);
      const start = Math.max(0, key) * track.output.columns;
      const value = [...track.output.values.subarray(start, start + track.output.columns)];
      if (track.path === "rotation" || track.path === "translation" || track.path === "scale") {
        local[track.node][track.path] = value;
      }
    }
    type Transform = { p: number[]; q: number[]; s: number[] };
    const cache = new Map<number, Transform>();
    const world = (index: number): Transform => {
      const cached = cache.get(index);
      if (cached) return cached;
      const node = local[index];
      let transform: Transform = { p: node.translation, q: node.rotation, s: node.scale };
      if (parents[index] >= 0) {
        const parent = world(parents[index]);
        const offset = rotate(parent.q, node.translation.map((v, i) => v * parent.s[i]));
        transform = {
          p: parent.p.map((v, i) => v + offset[i]),
          q: multiply(parent.q, node.rotation),
          s: parent.s.map((v, i) => v * node.scale[i]),
        };
      }
      cache.set(index, transform);
      return transform;
    };
    return { time, joint: (name: string) => world(indexOf(name)).p, rotation: (name: string) => world(indexOf(name)).q,
      transform: (index: number) => world(index) };
  });
}

function kneeBend(hip: number[], knee: number[], ankle: number[]) {
  const thigh = knee.map((v, i) => v - hip[i]);
  const shin = ankle.map((v, i) => v - knee[i]);
  const dot = thigh.reduce((sum, v, i) => sum + v * shin[i], 0) / (Math.hypot(...thigh) * Math.hypot(...shin));
  return Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI;
}

test("standing knees are nearly extended in absolute pose, including the first frame", async () => {
  for (const { time, joint } of sampleJoints(await avatar, "Idle")) {
    for (const side of ["L", "R"]) {
      const angle = kneeBend(joint(`Thigh.${side}`), joint(`Shin.${side}`), joint(`Foot.${side}`));
      assert.ok(angle < 8, `Idle ${side} knee remains bent ${angle.toFixed(1)} degrees at ${time}s`);
    }
  }
});

test("neutral standing keeps the torso over the pelvis throughout the loop", async () => {
  for (const { time, joint } of sampleJoints(await avatar, "Idle")) {
    const hip = joint("Hips"), neck = joint("Neck");
    const height = neck[1] - hip[1];
    const offset = Math.hypot(neck[0] - hip[0], neck[2] - hip[2]);
    const tilt = Math.atan2(offset, height) * 180 / Math.PI;
    assert.ok(tilt < 3, `Idle torso leans ${tilt.toFixed(1)} degrees at ${time}s`);
  }
});

test("recorded walk and run retain full knee flexion", async () => {
  const asset = await avatar;
  for (const clip of ["Walk", "Run"]) {
    const samples = sampleJoints(asset, clip);
    for (const side of ["L", "R"]) {
      const bends: number[] = [];
      for (const { time, joint } of samples) {
        const hip = joint(`Thigh.${side}`), knee = joint(`Shin.${side}`), ankle = joint(`Foot.${side}`);
        bends.push(kneeBend(hip, knee, ankle));
      }
      assert.ok(Math.min(...bends) < 30, `${clip} ${side} must extend during the stride`);
      assert.ok(Math.max(...bends) > (clip === "Run" ? 90 : 60), `${clip} ${side} must retain captured swing-leg flexion`);
    }
  }
});

test("supplied run remains inside the capsule and retains recorded vertical motion", async () => {
  const samples = sampleJoints(await avatar, "Run");
  const hips=samples.map(sample=>sample.joint("Hips"));
  const range=(axis:number)=>Math.max(...hips.map(p=>p[axis]))-Math.min(...hips.map(p=>p[axis]));
  assert.ok(range(0)<0.06 && range(2)<0.06, "the FBX root must not travel away from the capsule");
  assert.ok(range(1)>0.02 && range(1)<0.25, "running must retain its recorded vertical motion");
  for (const side of ["L", "R"]) {
    const reach = samples.map((s) => s.joint(`Foot.${side}`)[2] - s.joint(`Thigh.${side}`)[2]);
    assert.ok(Math.max(...reach) - Math.min(...reach) > 0.5, `Run ${side} must retain a full backward recovery`);
    const wrists = samples.map((s) => s.joint(`Hand.${side}`)[2]);
    assert.ok(Math.max(...wrists)-Math.min(...wrists) > 0.12, `Run ${side} arm must visibly swing forward and back`);
  }
});

for (const clip of ["Walk","Run"]) test(`${clip} follows the user's supplied FBX joint directions`, async () => {
  const key=clip.toLowerCase();
  const config=JSON.parse(await readFile(`tools/user-${key}-source.json`,"utf8")) as {file:string;sha256:string};
  assert.equal(sourceReference.motionSources[clip],config.sha256);
  const reference=JSON.parse(await readFile(`tools/user-${key}-reference.json`,"utf8")) as {
    source_sha256:string;duration_seconds:number;frames:{time:number;directions:Record<string,number[]>}[];
  };
  assert.equal(reference.source_sha256,config.sha256);
  const asset=await avatar;
  const installed=asset.gltf.animations.find(a=>a.name===clip);
  assert.equal(installed?.extras?.sourceSha256,config.sha256);
  const samples=sampleJoints(asset,clip);
  assert.equal(samples.length,reference.frames.length);
  assert.ok(Math.abs(samples.at(-1)!.time-reference.duration_seconds)<0.00001);
  const child:Record<string,string>={Thigh:"Shin",Shin:"Foot",UpperArm:"Forearm",Forearm:"Hand"};
  for (let index=0;index<samples.length;index++) {
    const sample=samples[index],frame=reference.frames[index];
    assert.ok(Math.abs(sample.time-frame.time)<0.00001);
    for (const [name,expected] of Object.entries(frame.directions)) {
      if (name.startsWith("Shoe.")) continue;
      const [part,side]=name.split("."), head=sample.joint(name),tail=sample.joint(`${child[part]}.${side}`);
      const vector=tail.map((v,i)=>v-head[i]);const length=Math.hypot(...vector);
      const dot=vector.reduce((sum,v,i)=>sum+v/length*expected[i],0);
      const angle=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;
      assert.ok(angle<0.5,`${name} deviates ${angle.toFixed(2)} degrees from ${clip} FBX at ${sample.time}s`);
    }
  }
  // Cocos owns horizontal movement; the source's forward travel must not
  // send the model away from its capsule as the animation loops.
  const hips=samples.map(s=>s.joint("Hips"));
  assert.ok(Math.max(...hips.map(p=>p[2]))-Math.min(...hips.map(p=>p[2]))<0.06);
});

test("run shoe surfaces retain shape and follow the supplied foot motion", async () => {
  const asset = await avatar, { gltf, accessor } = asset;
  const skin = gltf.skins[0], primitive = gltf.meshes[0].primitives[0];
  const positions = accessor(primitive.attributes.POSITION).values;
  const weights = accessor(primitive.attributes.WEIGHTS_0).values;
  const joints = accessor(primitive.attributes.JOINTS_0).values;
  const inverse = accessor(skin.inverseBindMatrices).values;
  const regions: Record<string, number[]> = { Lheel: [], Ltoe: [], Rheel: [], Rtoe: [] };
  for (let vertex = 0; vertex < positions.length / 3; vertex++) {
    const x = positions[vertex*3], height = positions[vertex*3+1], z = positions[vertex*3+2];
    if (height > 0.105) continue;
    const side = x > 0 ? "L" : "R";
    for (let influence = 0; influence < 4; influence++) {
      const i = vertex*4+influence;
      if (weights[i] > 0.00001) assert.equal(gltf.nodes[skin.joints[joints[i]]].name, `Foot.${side}`,
        "the shoe sole must follow the foot as a rigid surface");
    }
    // Sample across the entire heel and toe surface, rather than relying on
    // the bone's ankle-to-toe axis (which missed the supplied mesh's toe-out).
    if (vertex % 7 !== 0) continue;
    if (z < -0.045) regions[side+"heel"].push(vertex);
    if (z > 0.10) regions[side+"toe"].push(vertex);
  }
  const rotate = (q: number[], v: number[]) => {
    const cross = (a: number[], b: number[]) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
    const u = cross(q,v), uu = cross(q,u);
    return v.map((n,i) => n + 2*(q[3]*u[i]+uu[i]));
  };
  const reference=JSON.parse(await readFile("tools/user-run-reference.json","utf8")) as {
    frames:{time:number;directions:Record<string,number[]>;ground_clearance:number}[];
  };
  const lengths:Record<string,number>={};
  const samples=sampleJoints(asset,"Run");
  for (const [index,sample] of samples.entries()) {
    const centers: Record<string, number[]> = {};
    let lowestSole=Infinity;
    for (const [name, vertices] of Object.entries(regions)) {
      assert.ok(vertices.length > 30, `insufficient ${name} surface coverage`);
      const sum = [0,0,0];
      for (const vertex of vertices) {
        const p = [...positions.subarray(vertex*3,vertex*3+3)];
        const deformed=[0,0,0];
        for (let influence = 0; influence < 4; influence++) {
          const i = vertex*4+influence, weight = weights[i];
          if (weight < 0.00001) continue;
          const joint = joints[i], m = inverse.subarray(joint*16,joint*16+16);
          const bound = [0,1,2].map((row) => m[row]*p[0]+m[4+row]*p[1]+m[8+row]*p[2]+m[12+row]);
          const transform = sample.transform(skin.joints[joint]);
          const v = rotate(transform.q,bound.map((n,c) => n*transform.s[c]));
          for (let c = 0; c < 3; c++) deformed[c] += (v[c]+transform.p[c])*weight;
        }
        for (let c = 0; c < 3; c++) sum[c]+=deformed[c];
        if (p[1]<0.045) lowestSole=Math.min(lowestSole,deformed[1]);
      }
      centers[name] = sum.map((n) => n/vertices.length);
    }
    assert.ok(lowestSole>-0.001, `Run shoe penetrates the ground at ${sample.time}s`);
    assert.ok(Math.abs(lowestSole-reference.frames[index].ground_clearance)<0.008,
      `Run loses the recording's contact/flight phase at ${sample.time}s`);
    for (const side of ["L","R"]) {
      const heel=centers[side+"heel"], toe=centers[side+"toe"];
      const axis=toe.map((v,i)=>v-heel[i]),length=Math.hypot(...axis);
      const expected=reference.frames[index].directions[`Shoe.${side}`];
      const dot=axis.reduce((sum,v,i)=>sum+v/length*expected[i],0);
      const angle=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;
      assert.ok(angle<1, `Run ${side} shoe differs ${angle.toFixed(2)} degrees from the recording at ${sample.time}s`);
      lengths[side]??=length;
      assert.ok(Math.abs(length-lengths[side])<0.00001, `Run ${side} shoe surface stretches`);
    }
  }
});
