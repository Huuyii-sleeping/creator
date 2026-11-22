import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const {BUILDING_PLANTER_SEGMENTS:segments,BUILDING_PLANTER_ENTRANCES:entries,buildingPlanterPolygon,BUILDING_PLANTER_SPEC:spec}=await import('../assets/scripts/world/CampusBuildingPlanterLayout.ts');
const {createBuildingPlanterGeometry}=await import('../assets/scripts/world/CampusBuildingPlanterGeometry.ts');
const {TEACHING_A_ORIGIN:a}=await import('../assets/scripts/world/CampusTeachingALayout.ts');
const {CANTEEN_EAST_GARDEN:park}=await import('../assets/scripts/world/CampusCanteenEastLayout.ts');
const {OFFICE_D_GARDEN_PATHS,officeDGardenWorld}=await import('../assets/scripts/world/CampusOfficeDGardenLayout.ts');
const inside=(poly:number[][],x:number,z:number)=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const p=poly[i],q=poly[j];if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])hit=!hit;}return hit;};
test('A/B/D perimeter beds keep the complete exterior porch, stair and passage widths open',()=>{
  const polygons=segments.map(buildingPlanterPolygon);
  for(const e of entries)for(let u=-e.halfWidth+.01;u<e.halfWidth;u+=.13)for(let v=-.1;v<2.5;v+=.13){
    const x=e.center[0]+u*e.tangent[0]+v*e.outward[0],z=e.center[1]+u*e.tangent[1]+v*e.outward[1];
    assert.ok(polygons.every(p=>!inside(p,x,z)),`${e.id} blocked at ${u},${v}`);
  }
  for(const id of ['A','B','D'])assert.ok(segments.some(s=>s.building===id));
  assert.equal(spec.planterWidthM,1.5);assert.equal(spec.plantTopM,1.35);
});
test('A park-side walk retains 1.1m clear width and D garden paths stay open',()=>{
  const polygons=segments.map(buildingPlanterPolygon);
  for(let z=a.z-12;z<a.z+12;z+=.25)for(let x=park.east+.01;x<park.east+1.1;x+=.1)
    assert.ok(polygons.every(p=>!inside(p,x,z)),'A park passage');
  for(const route of OFFICE_D_GARDEN_PATHS)for(const p of route){
    const q=officeDGardenWorld(p);
    for(const dx of [-.45,0,.45])for(const dz of [-.45,0,.45])
      assert.ok(polygons.every(poly=>!inside(poly,q.x+dx,q.z+dz)),`D garden path ${p} at ${q.x+dx},${q.z+dz}`);
  }
});
test('perimeter meshes have finite coordinates, valid triangles and safe batch sizes',async()=>{
  const {splitIndexedGeometry}=await import('../assets/scripts/world/MeshGeometryChunks.ts');
  for(const id of ['A','B','D'] as const)for(const [key,m]of Object.entries(createBuildingPlanterGeometry(id))){
    assert.ok(m.positions.length>0,key);assert.ok(m.positions.every(Number.isFinite));assert.ok(m.indices.every(i=>i>=0&&i<m.positions.length/3));
    if(key==='collision')assert.equal(Math.max(...m.positions.filter((_,i)=>i%3===1)),1.35);
    for(const chunk of splitIndexedGeometry(m))assert.ok(chunk.positions.length/3<=60000);
  }
});
test('B stair side beds match the approved footprint and preserve three-person side passages',async()=>{
  const {TEACHING_B_STAIR_SIDE_PLANTERS:beds,createBuildingPlanterMapElements}=await import('../assets/scripts/world/CampusBuildingPlanterLayout.ts');
  const {TEACHING_B_ORIGIN:b,TEACHING_B_STAIR_UNDERPASS:tunnel}=await import('../assets/scripts/world/CampusTeachingBLayout.ts');
  assert.equal(beds.length,2);
  const centers=beds.map(s=>[(s.inner0[0]+s.inner1[0])/2-b.x,(s.inner0[1]+s.outer0[1])/2-b.z]);
  assert.ok(Math.abs(centers[0][0]+centers[1][0])<1e-9);
  assert.ok(centers.every(c=>Math.abs(c[1]-44.5)<1e-9));
  for(const bed of beds){
    assert.ok(Math.abs(bed.inner1[0]-bed.inner0[0]-9.75)<1e-9);
    assert.ok(Math.abs(bed.outer0[1]-bed.inner0[1]-4.5)<1e-9);
    assert.ok(bed.inner0[1]-b.z>tunnel.southZ+3,'upper underpass approaches remain clear');
    const innerX=Math.min(...buildingPlanterPolygon(bed).map(p=>Math.abs(p[0]-b.x)));
    const south=bed.outer0[1]-b.z,slope=2/5.46,stairEdge=8.35+(south-42.66)*slope;
    const gap=(innerX-stairEdge)/Math.hypot(1,slope);
    assert.ok(gap>1.75&&gap<1.9,`nearest stair clearance ${gap}`);
  }
  const polys=segments.filter(s=>s.building==='B').map(buildingPlanterPolygon);
  for(const sign of [-1,1])for(let z=39.5;z<50.2;z+=.2)for(const dx of [-.35,0,.35])
    assert.ok(polys.every(p=>!inside(p,b.x+sign*10.85+dx,b.z+z)),'side passage capsule clearance');
  const map=createBuildingPlanterMapElements();
  for(const bed of beds)assert.ok(map.includes(buildingPlanterPolygon(bed).map(p=>p.join(',')).join(' ')),'map includes each bed');
});
test('B standalone beds contain foliage across their full depth and chest-height collision',async()=>{
  const {TEACHING_B_STAIR_SIDE_PLANTERS:beds}=await import('../assets/scripts/world/CampusBuildingPlanterLayout.ts');
  const geometry=createBuildingPlanterGeometry('B');
  const leaves=[geometry.leaf,geometry.leafLight,geometry.leafDark].flatMap(m=>Array.from({length:m.positions.length/3},(_,i)=>m.positions.slice(i*3,i*3+3)));
  for(const bed of beds){
    const poly=buildingPlanterPolygon(bed),points=leaves.filter(p=>inside(poly,p[0],p[2]));
    for(let strip=0;strip<6;strip++){
      const lo=bed.inner0[1]+strip*.75,hi=lo+.75;
      assert.ok(points.some(p=>p[2]>lo&&p[2]<hi&&p[1]>1.25),'chest-height foliage fills each depth strip');
    }
    const center=[(bed.inner0[0]+bed.inner1[0])/2,1.35,(bed.inner0[1]+bed.outer0[1])/2];
    const mesh=geometry.collision;let covered=false;
    for(let i=0;i<mesh.indices.length;i+=3){
      const triangle=mesh.indices.slice(i,i+3).map(j=>mesh.positions.slice(j*3,j*3+3));
      if(triangle.every(p=>Math.abs(p[1]-1.35)<1e-9)&&inside(triangle.map(p=>[p[0],p[2]]),center[0]+.01,center[2]+.02))covered=true;
    }
    assert.ok(covered,'bed centre has chest-height collision');
  }
});
