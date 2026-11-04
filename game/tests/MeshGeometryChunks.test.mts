import assert from "node:assert/strict";
import test from "node:test";
import {splitIndexedGeometry} from "../assets/scripts/world/MeshGeometryChunks.ts";
test("large foliage geometry stays within 16-bit index range without moving or losing triangles",()=>{
  const positions:number[]=[],indices:number[]=[];
  for(let i=0;i<70002;i++){positions.push(i%173,Math.floor(i/173),i*.03);indices.push(i);}
  const chunks=splitIndexedGeometry({positions,indices});assert.ok(chunks.length>1);
  let sourceOffset=0;
  for(const chunk of chunks){assert.ok(chunk.positions.length/3<=60000);assert.ok(chunk.indices.every(i=>i<65536));
    for(const index of chunk.indices){assert.deepEqual(chunk.positions.slice(index*3,index*3+3),positions.slice(indices[sourceOffset]*3,indices[sourceOffset]*3+3));sourceOffset++;}
  }
  assert.equal(sourceOffset,indices.length);
});
test("small meshes remain shared and triangle vertices stay together across chunk boundaries",()=>{
  const small={positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]};assert.equal(splitIndexedGeometry(small)[0],small);
  const source={positions:[0,0,0,1,0,0,1,1,0,0,1,0],indices:[0,1,2,0,2,3]};
  const chunks=splitIndexedGeometry(source,3);assert.equal(chunks.length,2);
  assert.deepEqual(chunks[1].positions,[0,0,0,1,1,0,0,1,0]);assert.deepEqual(chunks[1].indices,[0,1,2]);
});
