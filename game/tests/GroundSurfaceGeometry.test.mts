import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import test from "node:test";

registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) {
    return nextResolve(`${specifier}.ts`,context);
  }
  return nextResolve(specifier,context);
}});
const {unionGroundRegions,groundSurfaceMeshData} = await import("../assets/scripts/world/GroundSurfaceGeometry.ts");
const {DORMITORY_PATH_BOXES} = await import("../assets/scripts/world/CampusDormitoryLayout.ts");
type Rect = {west:number;east:number;north:number;south:number};
const inside = (b:Rect,x:number,z:number) => x>b.west && x<b.east && z>b.north && z<b.south;

function assertSingleCoverage(input:Rect[]):void {
  const regions = unionGroundRegions(input);
  // Every cell between input/output edges has constant coverage; compare point counts independently.
  const all = [...input,...regions];
  const xs = [...new Set(all.flatMap(b=>[b.west,b.east]))].sort((a,b)=>a-b);
  const zs = [...new Set(all.flatMap(b=>[b.north,b.south]))].sort((a,b)=>a-b);
  for (let i=1;i<xs.length;i++) for (let j=1;j<zs.length;j++) {
    if (xs[i]-xs[i-1]<1e-6 || zs[j]-zs[j-1]<1e-6) continue;
    const x=(xs[i-1]+xs[i])/2,z=(zs[j-1]+zs[j])/2;
    assert.equal(regions.filter(b=>inside(b,x,z)).length,input.some(b=>inside(b,x,z))?1:0,`coverage at ${x},${z}`);
  }
  const mesh = groundSurfaceMeshData(regions);
  for (let i=0;i<mesh.indices.length;i+=3) {
    const [a,b,c]=mesh.indices.slice(i,i+3).map(n=>mesh.positions.slice(n*3,n*3+3));
    assert.equal(a[1],0);assert.equal(b[1],0);assert.equal(c[1],0);
    assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0,"top faces point upward");
  }
}

test("road union handles duplicate, contained and crossing junctions without gaps or double faces",()=>{
  const a={west:0,east:8,north:0,south:2};
  assertSingleCoverage([a,a,{west:1,east:3,north:.3,south:1.7},{west:6,east:9,north:1,south:7},
    {west:3,east:12,north:5,south:7},{west:14,east:15,north:1,south:2}]);
  assert.deepEqual(unionGroundRegions([]),[]);
});

test("actual dormitory approach routes retain their full footprint with one visual surface per point",()=>{
  assertSingleCoverage(DORMITORY_PATH_BOXES.map(b=>({
    west:b.position[0]-b.size[0]/2,east:b.position[0]+b.size[0]/2,
    north:b.position[2]-b.size[2]/2,south:b.position[2]+b.size[2]/2,
  })));
});
