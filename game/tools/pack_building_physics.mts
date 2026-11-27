import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
for(const name of ['TeachingB','TeachingC','OfficeD']){
  const root=new URL('../assets/resources/layouts/',import.meta.url);
  const raw=await readFile(new URL(`${name}Physics.json`,root));
  const compressed=gzipSync(raw,{level:9});
  assert.deepEqual(gunzipSync(compressed),raw,'every original source byte must be preserved');
  const result=JSON.stringify({format:'campus-physics-gzip-v1',sourceSha256:createHash('sha256').update(raw).digest('hex'),originalBytes:raw.length,data:compressed.toString('base64')})+'\n';
  await writeFile(new URL(`${name}PhysicsPacked.json`,root),result);
  console.log(`${name}: ${raw.length} → ${Buffer.byteLength(result)} bytes; lossless source-byte round-trip passed`);
}
