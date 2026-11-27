import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {unpackBuildingPhysics} from '../assets/scripts/world/BuildingPhysicsArchive.ts';
function archive(raw:Buffer){return{format:'campus-physics-gzip-v1',sourceSha256:createHash('sha256').update(raw).digest('hex'),originalBytes:raw.length,data:gzipSync(raw).toString('base64')}}
test('native physics archive preserves signed zero and rejects corrupt payloads',async()=>{
  const valid=archive(Buffer.from('{"positions":[0,-0,0.000001],"doors":[{"label":"教学楼","collision":false}]}'));
  const result=await unpackBuildingPhysics(valid) as {positions:number[]};assert.ok(Object.is(result.positions[1],-0));
  for(const invalid of [{...valid,format:'unknown'},{...valid,originalBytes:0},{...valid,originalBytes:valid.originalBytes+1},{...valid,data:'!!!!'},{...valid,data:valid.data.slice(0,16)}]){
    await assert.rejects(unpackBuildingPhysics(invalid));
  }
});
test('all three physics archives match source hash, all collision geometry and metadata exactly',async()=>{
  for(const name of ['TeachingB','TeachingC','OfficeD']){
    const root=new URL('../assets/resources/layouts/',import.meta.url),raw=await readFile(new URL(`${name}Physics.json`,root));
    const packed=JSON.parse(await readFile(new URL(`${name}PhysicsPacked.json`,root),'utf8'));
    assert.equal(packed.sourceSha256,createHash('sha256').update(raw).digest('hex'),'regenerate archive after a source change');
    assert.equal(packed.originalBytes,raw.length);
    assert.ok(packed.data.length<raw.length*.2);
    assert.deepEqual(await unpackBuildingPhysics(packed),JSON.parse(raw.toString()));
  }
});
