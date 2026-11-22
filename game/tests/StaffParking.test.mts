import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const p=await import('../assets/scripts/world/CampusStaffParkingLayout.ts');
const {createStaffParkingGeometry}=await import('../assets/scripts/world/CampusStaffParkingGeometry.ts');
const {CAMPUS_ENTRANCE_LAYOUT:e}=await import('../assets/scripts/world/CampusEntranceLayout.ts');
const {EAST_BOUNDARY_INNER_X}=await import('../assets/scripts/world/CampusEastBoundaryLayout.ts');
const {CAMPUS_GROUND_REGIONS}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {createMapDestinations}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCampusMapSvg}=await import('../assets/scripts/world/CampusMapDrawing.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const {splitIndexedGeometry}=await import('../assets/scripts/world/MeshGeometryChunks.ts');
const s=p.STAFF_PARKING_SPEC,b=p.STAFF_PARKING_BOUNDS;
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
const intersects=(c:any,x:number,z:number,r=.45)=>Math.abs(c.position[0]-x)<c.size[0]/2+r&&Math.abs(c.position[2]-z)<c.size[2]/2+r;
test('approved compact shelter follows enlarged guard room without moving the gate',()=>{
  close(e.guard.east-e.guard.west,6);close(e.guard.south-e.guard.north,4.5);
  close(e.guard.west,e.bodyXs[2]+e.spec.gateBodyWidthM/2);
  close(b.west-e.guard.east,14);close(b.north,e.guard.north);close(b.east-b.west,28);close(b.south-b.north,12);
});
test('only the north long wall has two 3m corner openings; every approach and aisle fits the player',()=>{
  const boxes=p.createStaffParkingCollisions();
  for(const entry of p.STAFF_PARKING_ENTRANCES){close(entry.east-entry.west,3);const x=(entry.west+entry.east)/2;
    for(let z=-2;z<=7.6;z+=.1)assert.ok(!boxes.some(c=>intersects(c,x,z)),`entry ${entry.id} at ${z}`);
    for(let xx=Math.min(x,14);xx<=Math.max(x,14);xx+=.1)assert.ok(!boxes.some(c=>intersects(c,xx,7.6)));
  }
  for(const [x,z]of [[.1,6],[27.9,6],[14,11.9],[14,.1]])assert.ok(p.STAFF_PARKING_WALLS.some(c=>intersects(c,x,z,0)));
});
test('shelter keeps continuous level campus paving and contains only two-wheelers',()=>{
  const area=CAMPUS_GROUND_REGIONS.reduce((sum,q)=>sum+Math.max(0,Math.min(q.east,b.east)-Math.max(q.west,b.west))*Math.max(0,Math.min(q.south,b.south)-Math.max(q.north,b.north)),0);
  close(area,s.widthM*s.depthM);
  assert.ok(!p.createStaffParkingCollisions().some(c=>/Ground|Slab|Floor/.test(c.name)));
  assert.equal(p.STAFF_PARKING_VEHICLES.length,20);
  assert.deepEqual(new Set(p.STAFF_PARKING_VEHICLES.map(v=>v.kind)),new Set(['bicycle','electric','motorcycle']));
});
test('batched geometry is finite and within renderable bounds',()=>{
  const batches=createStaffParkingGeometry();assert.ok(batches.size<=12);
  let triangles=0;
  for(const mesh of batches.values()){
    assert.ok(mesh.positions.every(Number.isFinite));assert.equal(mesh.positions.length,mesh.normals.length);
    assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.positions.length/3));triangles+=mesh.indices.length/3;
    for(const chunk of splitIndexedGeometry(mesh))assert.ok(chunk.positions.length/3<=60000);
  }
  assert.ok(triangles>10000&&triangles<80000);
});
test('map adds parking after all existing points and shares shelter footprint in full map and minimap',()=>{
  const court=createCourtLayout(),points=createMapDestinations(court);
  assert.equal(points[297].id,'office-d-west-garden');assert.equal(points[298].id,'staff-parking-west');
  assert.equal(points[299].id,'staff-parking-east');assert.equal(points[300].id,'staff-parking-aisle');
  const collisions=p.createStaffParkingCollisions();
  for(const d of points.filter(p=>p.group==="教师停车区"))assert.ok(!collisions.some(c=>intersects(c,d.position.x-b.west,d.position.z-b.north)));
  for(const mini of [false,true])assert.ok(createCampusMapSvg(court,points,mini).includes(p.createStaffParkingMapElements()));
});
test('extended school fence connects to the gate and wraps around the shelter while north entries stay open',()=>{
  const points=p.STAFF_PARKING_BOUNDARY_POINTS,segments=p.STAFF_PARKING_BOUNDARY_SEGMENTS;
  close(points[0][0]+b.west,e.boundary.rightFence.east);close(points[0][1]+b.north,e.boundary.rightFence.z);
  assert.equal(segments.length,5);
  close(points[1][0],-.8);close(points[2][1],12.8);close(points[3][0],28.8);
  close(points[4][1],e.guard.south-b.north);close(points[5][0]+b.west,EAST_BOUNDARY_INNER_X);
  const boxes=p.createStaffParkingCollisions();
  for(const f of segments){assert.equal(f.height,e.boundary.rightFence.heightM);assert.ok(boxes.some(c=>c.name===f.name));}
  const map=p.createStaffParkingMapElements();assert.ok(map.includes('data-staff-parking-boundary'));
  // The border must not cross either north entry or its exterior approach.
  for(const entry of p.STAFF_PARKING_ENTRANCES)for(let z=-3;z<=3;z+=.1)
    assert.ok(!boxes.filter(c=>c.name.includes('BoundaryFence')).some(c=>intersects(c,(entry.west+entry.east)/2,z)));
});
