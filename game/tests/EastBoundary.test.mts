import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const e=await import('../assets/scripts/world/CampusEastBoundaryLayout.ts');
const {CAMPUS_WORLD_BOUNDS:b}=await import('../assets/scripts/world/CampusWorldBounds.ts');
const {CAMPUS_GROUND_REGIONS}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {STAFF_PARKING_BOUNDS,STAFF_PARKING_BOUNDARY_POINTS}=await import('../assets/scripts/world/CampusStaffParkingLayout.ts');
const {STAFF_PARKING_PLANTING_WORLD_BEDS,STAFF_PARKING_PINES}=await import('../assets/scripts/world/CampusStaffParkingPlantingLayout.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const {createMapDestinations}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCampusMapSvg}=await import('../assets/scripts/world/CampusMapDrawing.ts');
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
test('east boundary reserves level ground and the planting ends beside the fence junction',()=>{
  close(e.EAST_BOUNDARY_INNER_X-e.EAST_BOUNDARY_STRIP_WEST,7.5);
  const area=CAMPUS_GROUND_REGIONS.reduce((n,q)=>n+Math.max(0,Math.min(q.east,e.EAST_BOUNDARY_INNER_X)-Math.max(q.west,e.EAST_BOUNDARY_STRIP_WEST))*(q.south-q.north),0);
  close(area,7.5*(b.south-b.north));
  close(STAFF_PARKING_PLANTING_WORLD_BEDS[1].east,e.EAST_BOUNDARY_INNER_X-.12);
  assert.ok(STAFF_PARKING_PLANTING_WORLD_BEDS.every(q=>q.north>0));
  assert.ok(STAFF_PARKING_PINES.every(p=>p.x+STAFF_PARKING_BOUNDS.west+1<e.EAST_BOUNDARY_INNER_X));
});
test('solid concrete wall spans the east boundary, joins the fence and appears on both maps',()=>{
  const wall=e.createEastBoundaryWall(b);
  close(wall.position[0]-wall.size[0]/2,e.EAST_BOUNDARY_INNER_X);
  close(wall.position[0]+wall.size[0]/2,b.east);
  close(wall.position[2]-wall.size[2]/2,b.north);close(wall.position[2]+wall.size[2]/2,e.EAST_BOUNDARY_SOUTH);
  close(wall.position[1]-wall.size[1]/2,0);assert.ok(wall.size[1]>2);
  const boxes=e.createEastBoundaryCollisions(b);
  assert.ok(boxes.every(c=>c.size[2]<8.01));
  for(let z=b.north;z<=e.EAST_BOUNDARY_SOUTH;z+=.1)assert.ok(boxes.some(c=>Math.abs(z-c.position[2])<=c.size[2]/2+1e-7));
  assert.ok(boxes.every(c=>c.position[2]+c.size[2]/2<=e.EAST_BOUNDARY_SOUTH+1e-7));
  close(STAFF_PARKING_BOUNDARY_POINTS.at(-1)![0]+STAFF_PARKING_BOUNDS.west,e.EAST_BOUNDARY_INNER_X);
  const court=createCourtLayout(),points=createMapDestinations(court);
  assert.equal(points.filter(p=>p.group!=="室内篮球馆"&&p.group!=="热水房"&&p.group!=="二层连廊"&&p.group!=="假山水潭"&&p.id!=="table-tennis-east-c").length,301);
  for(const mini of [false,true])assert.ok(createCampusMapSvg(court,points,mini).includes(e.createEastBoundaryMapElements(b)));
});
test('north concrete wall joins the east wall beyond the complete existing northern road',async()=>{
  const {DORMITORY_NORTH_PATH:road,DORMITORY_PATH_BOXES}=await import('../assets/scripts/world/CampusDormitoryLayout.ts');
  const wall=e.createNorthBoundaryWall(b),innerZ=wall.position[2]+wall.size[2]/2;
  close(wall.position[0]-wall.size[0]/2,b.west);close(wall.position[0]+wall.size[0]/2,b.east);
  close(wall.position[2]-wall.size[2]/2,b.north);close(wall.position[1]-wall.size[1]/2,0);
  close(wall.size[1],e.EAST_BOUNDARY_SPEC.heightM);close(wall.size[2],e.EAST_BOUNDARY_SPEC.thicknessM);
  assert.ok(road.z-road.width/2-innerZ>1,'entire northern road and its shoulder lie inside the wall');
  for(const path of DORMITORY_PATH_BOXES)assert.ok(path.position[2]-path.size[2]/2>innerZ,'no existing path is occupied');
  const east=e.createEastBoundaryWall(b);
  assert.ok(east.position[2]-east.size[2]/2<=innerZ,'northeast wall join has no gap');
  const court=createCourtLayout(),points=createMapDestinations(court);
  for(const mini of [false,true])assert.ok(createCampusMapSvg(court,points,mini).includes(e.createNorthBoundaryMapElements(b)));
  for(const p of points)assert.ok(p.position.z-.4>innerZ,'no map landing is blocked');
});
test('north wall collision covers the full length without projecting into the road',()=>{
  const boxes=e.createNorthBoundaryCollisions(b),wall=e.createNorthBoundaryWall(b);
  assert.ok(boxes.length>1&&boxes.every(c=>c.size[0]<8.01));
  for(const c of boxes){close(c.position[2],wall.position[2]);close(c.size[2],wall.size[2]);}
  close(boxes[0].position[0]-boxes[0].size[0]/2,b.west);
  close(boxes.at(-1)!.position[0]+boxes.at(-1)!.size[0]/2,b.east);
  for(let i=1;i<boxes.length;i++)assert.ok(boxes[i-1].position[0]+boxes[i-1].size[0]/2>=boxes[i].position[0]-boxes[i].size[0]/2);
});
test('west wall follows the outer edge and returns to the existing playground southwest fence',async()=>{
  const {CAMPUS_MAP_REFERENCE:ref}=await import('../assets/scripts/world/CampusMapReference.ts');
  const {DORMITORY_BUILDINGS:dorms,DORMITORY_NORTH_PATH:road}=await import('../assets/scripts/world/CampusDormitoryLayout.ts');
  const {INDOOR_GYM_BOUNDS:gym}=await import('../assets/scripts/world/CampusIndoorGymLayout.ts');
  const [wall,ret]=e.createWestBoundaryWalls(b),fence=ref.fences.find(f=>f.type==='pointed-vertical-pickets')!;
  const join=e.WEST_BOUNDARY_FENCE_JOIN;
  close(join.x,Math.min(fence.start.x,fence.end.x));close(join.z,fence.start.z);
  close(wall.position[0]-wall.size[0]/2,b.west);close(wall.position[2]-wall.size[2]/2,b.north);
  close(ret.position[0]-ret.size[0]/2,b.west);close(ret.position[0]+ret.size[0]/2,join.x);
  close(ret.position[2]-ret.size[2]/2,join.z);close(wall.position[2]+wall.size[2]/2,join.z+ret.size[2]);
  for(const q of [...dorms,gym])assert.ok(q.west-(wall.position[0]+wall.size[0]/2)>2.8,'west-side lane remains open');
  assert.ok(road.west-road.width/2>wall.position[0]+wall.size[0]/2,'north road west end remains open');
  const court=createCourtLayout(),points=createMapDestinations(court);
  for(const mini of [false,true])assert.ok(createCampusMapSvg(court,points,mini).includes(e.createWestBoundaryMapElements(b)));
});
test('west wall segments join continuously and stop exactly at the southwest fence',()=>{
  const walls=e.createWestBoundaryWalls(b),boxes=e.createWestBoundaryCollisions(b);
  for(const [i,w]of walls.entries()){
    const axis=i===0?2:0,parts=boxes.filter(c=>c.name.startsWith(w.name+'-'));
    assert.ok(parts.every(c=>c.size[axis]<8.01));
    close(parts[0].position[axis]-parts[0].size[axis]/2,w.position[axis]-w.size[axis]/2);
    close(parts.at(-1)!.position[axis]+parts.at(-1)!.size[axis]/2,w.position[axis]+w.size[axis]/2);
    for(let j=1;j<parts.length;j++)assert.ok(parts[j-1].position[axis]+parts[j-1].size[axis]/2>=parts[j].position[axis]-parts[j].size[axis]/2);
  }
});
