import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const g=await import('../assets/scripts/world/CampusStaffParkingPlantingLayout.ts');
const {createStaffParkingPlantingGeometry}=await import('../assets/scripts/world/CampusStaffParkingPlantingGeometry.ts');
const p=await import('../assets/scripts/world/CampusStaffParkingLayout.ts');
const {CAMPUS_ENTRANCE_LAYOUT:e}=await import('../assets/scripts/world/CampusEntranceLayout.ts');
const {createMapDestinations}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCampusMapSvg}=await import('../assets/scripts/world/CampusMapDrawing.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const {splitIndexedGeometry}=await import('../assets/scripts/world/MeshGeometryChunks.ts');
const overlap=(a:any,b:any)=>Math.max(0,Math.min(a.east,b.east)-Math.max(a.west,b.west))*Math.max(0,Math.min(a.south,b.south)-Math.max(a.north,b.north));
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
test('grass and pines continue on both sides of the shelter and leave all entrances paved',()=>{
  const [west,east]=g.STAFF_PARKING_PLANTING_WORLD_BEDS,b=p.STAFF_PARKING_BOUNDS;
  assert.equal(g.STAFF_PARKING_PLANTING_BEDS.length,2);close(west.west,e.guard.east+.15);
  assert.ok(west.east<b.west-.8&&east.west>b.east+.8);
  close(east.east,b.west+p.STAFF_PARKING_BOUNDARY_POINTS[5][0]-.12);
  for(const q of [west,east])assert.equal(overlap(q,b),0);
  const clear=[{west:e.guard.west,east:e.guard.east,north:e.guard.north-2,south:e.guard.north},
    ...p.STAFF_PARKING_ENTRANCES.map(q=>({west:q.west+b.west-.45,east:q.east+b.west+.45,north:b.north-3,south:b.north+3}))];
  for(const q of [west,east])for(const entry of clear)assert.equal(overlap(q,entry),0);
  const easternTrees=g.STAFF_PARKING_PINES.filter(t=>t.id.startsWith('east-'));
  assert.equal(g.STAFF_PARKING_PINES.filter(t=>t.id.startsWith('west-')).length,4);
  assert.ok(easternTrees.length>=16,'planting continues along the expanded east boundary');
  for(let i=1;i<easternTrees.length;i++)close(easternTrees[i].x-easternTrees[i-1].x,3.35);
  assert.ok(g.STAFF_PARKING_PLANTING_BEDS[1].east-easternTrees.at(-1)!.x>=1.1);
  assert.ok(g.STAFF_PARKING_PLANTING_BEDS[1].east-easternTrees.at(-1)!.x<4.45);
  for(const tree of g.STAFF_PARKING_PINES){
    const bed=g.STAFF_PARKING_PLANTING_BEDS.find(q=>tree.x>q.west&&tree.x<q.east&&tree.z>q.north&&tree.z<q.south);assert.ok(bed);
    assert.ok(tree.height>=2.8&&tree.height<=3.35);
  }
});
test('ivy follows every boundary bend and reaches the far eastern end',()=>{
  const points=g.STAFF_PARKING_VINE_POINTS;
  close(points[0][0]+p.STAFF_PARKING_BOUNDS.west,e.guard.east);
  assert.deepEqual(points.slice(1),p.STAFF_PARKING_BOUNDARY_POINTS.slice(1));
  assert.equal(g.STAFF_PARKING_VINE_SEGMENTS.length,5);
  assert.deepEqual(points[points.length-1],p.STAFF_PARKING_BOUNDARY_POINTS[5]);
});
test('foliage stays finite, uses safe mesh chunks and leaves the shelter floor and walkways bare',()=>{
  const batches=createStaffParkingPlantingGeometry();assert.equal(batches.size,10);let triangles=0,grassVertices=0;
  for(const [key,mesh]of batches){
    assert.ok(mesh.positions.every(Number.isFinite));assert.equal(mesh.positions.length,mesh.normals.length);
    assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.positions.length/3));triangles+=mesh.indices.length/3;
    for(const chunk of splitIndexedGeometry(mesh)){assert.ok(chunk.positions.length/3<=60000);assert.ok(chunk.indices.every(i=>i<chunk.positions.length/3));}
    if(key.startsWith('grass'))for(let i=0;i<mesh.positions.length;i+=3){
      const [x,y,z]=mesh.positions.slice(i,i+3);grassVertices++;
      assert.ok(y>=g.STAFF_PARKING_PLANTING_SPEC.grassSurfaceM-1e-9&&y<=.19);
      assert.ok(g.STAFF_PARKING_PLANTING_BEDS.some(q=>x>=q.west&&x<=q.east&&z>=q.north&&z<=q.south));
    }
    if(key.startsWith('pine')){
      // Crown triangles face outwards; their upper surface must include upward normals.
      assert.ok(mesh.normals.some((v,i)=>i%3===1&&v>.8));
    }
  }
  assert.ok(grassVertices>50000);assert.ok(triangles>80000&&triangles<380000);
  const colliders=g.createStaffParkingPlantingCollisions();assert.equal(colliders.length,g.STAFF_PARKING_PINES.length);
  assert.ok(colliders.every(c=>c.size[0]===.13&&c.size[2]===.13));
});
test('both map sizes show the same planting extent and retain all 301 existing destinations',()=>{
  const court=createCourtLayout(),points=createMapDestinations(court);assert.equal(points.filter(p=>p.group!=="室内篮球馆"&&p.group!=="热水房"&&p.group!=="二层连廊"&&p.group!=="假山水潭"&&p.id!=="table-tennis-east-c").length,301);
  assert.equal(points[300].id,'staff-parking-aisle');
  for(const mini of [false,true])assert.ok(createCampusMapSvg(court,points,mini).includes(g.createStaffParkingPlantingMapElements()));
});
