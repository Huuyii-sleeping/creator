import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadGlb,digest} from './AvatarMeshReference.mts';

test('runtime avatar reduces download and geometry while preserving rig and every animation track',async()=>{
  const root=new URL('../assets/resources/models/',import.meta.url);
  const source=await loadGlb(new URL('UserCharacter.glb',root).pathname);
  const runtime=await loadGlb(new URL('UserCharacterRuntime.glb',root).pathname);
  const report=JSON.parse(await readFile(new URL('UserCharacterRuntime.manifest.json',root),'utf8'));
  assert.equal(report.sourceSha256,digest(source.file));assert.equal(report.runtimeSha256,digest(runtime.file));
  assert.ok(runtime.file.length<20e6);
  assert.equal(runtime.gltf.skins.length,1);
  const sSkin=source.gltf.skins[0],rSkin=runtime.gltf.skins[0];
  assert.equal(rSkin.joints.length,22);
  assert.deepEqual(rSkin.joints.map(i=>runtime.gltf.nodes[i].name),sSkin.joints.map(i=>source.gltf.nodes[i].name));
  for(const joint of sSkin.joints){
    const bone=source.gltf.nodes[joint],copy=runtime.gltf.nodes.find(n=>n.name===bone.name);assert.ok(copy);
    // GLTF Transform canonicalizes almost-identity TRS values; allow less
    // than two millionths while keeping inverse bind matrices/tracks exact.
    for(const [actual,expected] of [[copy.translation??[0,0,0],bone.translation??[0,0,0]],[copy.rotation??[0,0,0,1],bone.rotation??[0,0,0,1]],[copy.scale??[1,1,1],bone.scale??[1,1,1]]]){
      assert.equal(actual.length,expected.length);actual.forEach((value,i)=>assert.ok(Math.abs(value-expected[i])<2e-6));
    }
    assert.deepEqual((copy.children??[]).map(i=>runtime.gltf.nodes[i].name).sort(),(bone.children??[]).map(i=>source.gltf.nodes[i].name).sort());
  }
  assert.deepEqual(runtime.accessor(rSkin.inverseBindMatrices).values,source.accessor(sSkin.inverseBindMatrices).values);
  for(const clip of source.gltf.animations){
    const result=runtime.gltf.animations.find(a=>a.name===clip.name);assert.ok(result);
    assert.equal(result.channels.length,clip.channels.length);
    for(const channel of clip.channels){
      const name=source.gltf.nodes[channel.target.node].name;
      const rc=result.channels.find(c=>c.target.path===channel.target.path&&runtime.gltf.nodes[c.target.node].name===name);assert.ok(rc);
      for(const key of ['input','output'] as const){
        assert.deepEqual(runtime.accessor(result.samplers[rc.sampler][key]).values,source.accessor(clip.samplers[channel.sampler][key]).values);
      }
    }
  }
  let triangles=0;
  for(const mesh of runtime.gltf.meshes)for(const prim of mesh.primitives){
    const positions=runtime.accessor(prim.attributes.POSITION),weights=runtime.accessor(prim.attributes.WEIGHTS_0),joints=runtime.accessor(prim.attributes.JOINTS_0);
    assert.equal(positions.count,weights.count);assert.equal(runtime.accessor(prim.attributes.TEXCOORD_0).count,positions.count);
    const indices=runtime.accessor(prim.indices).values;triangles+=indices.length/3;
    assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<positions.count));
    for(let i=0;i<weights.count;i++){
      let sum=0;for(let j=0;j<4;j++){const w=weights.values[i*4+j];assert.ok(w>=0&&w<=1);sum+=w;assert.ok(joints.values[i*4+j]>=0&&joints.values[i*4+j]<22);}
      assert.ok(Math.abs(sum-1)<1e-5);
    }
  }
  assert.ok(triangles>=50000&&triangles<=120000);assert.equal(triangles,report.runtimeTriangles);
  assert.equal(runtime.gltf.images.length,3);
  for(const image of runtime.gltf.images){
    assert.equal(image.mimeType,'image/png');const view=runtime.gltf.bufferViews[image.bufferView];const offset=view.byteOffset??0;
    const width=runtime.bin.readUInt32BE(offset+16),height=runtime.bin.readUInt32BE(offset+20);assert.ok(width<=2048&&height<=2048);
  }
});
