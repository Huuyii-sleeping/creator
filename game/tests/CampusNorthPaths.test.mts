import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import test from "node:test";
registerHooks({resolve(s,c,n){if(c.parentURL?.includes("/assets/scripts/")&&s.startsWith(".")&&!s.endsWith(".ts"))return n(s+".ts",c);return n(s,c);}});
const {DORMITORY_NORTH_PATH:north,DORMITORY_PATHS:paths,DORMITORY_PATH_BOXES:boxes,DORMITORY_BUILDINGS:buildings}=await import("../assets/scripts/world/CampusDormitoryLayout.ts");
const {DORMITORY_BAMBOO_AREAS:areas,DORMITORY_BAMBOO_GROUND_REGIONS:planting,DORMITORY_YARD_BAMBOO:trees,DORMITORY_DRYING_LINES:ropes}=await import("../assets/scripts/world/CampusDormitoryYardLayout.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
const {createMapDestinations,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const {CAMPUS_GROUND_REGIONS:infill}=await import("../assets/scripts/world/CampusGroundLayout.ts");
const bounds=boxes.filter(b=>/DormPath-(north-cross-campus|c-bamboo-north-link|ab-bamboo-north-link)-/.test(b.name)).map(b=>({
  west:b.position[0]-b.size[0]/2,east:b.position[0]+b.size[0]/2,north:b.position[2]-b.size[2]/2,south:b.position[2]+b.size[2]/2}));
const overlap=(a:{west:number;east:number;north:number;south:number},b:typeof a)=>a.west<b.east-1e-7&&a.east>b.west+1e-7&&a.north<b.south-1e-7&&a.south>b.north+1e-7;
test("north road clears dormitory walls and the bamboo passage connects both existing C approach and north road",()=>{
  const cross=paths.find(p=>p.id==="north-cross-campus")!,link=paths.find(p=>p.id==="c-bamboo-north-link")!,old=paths.find(p=>p.id==="toC")!;
  assert.ok(cross.points[1][0]-cross.points[0][0]>200);assert.equal(cross.width,2.4);assert.equal(link.width,2.2);
  assert.deepEqual(link.points[0],old.points[1]);assert.deepEqual(link.points[1],[north.bambooX,north.z]);
  assert.ok(north.bambooX>north.west&&north.bambooX<north.east);
  for(const path of bounds)for(const b of buildings)assert.ok(!overlap(path,b),`north route overlaps ${b.id}`);
});
test("A/B bamboo passage joins the existing room approach and north road; the C east gap contains bamboo",()=>{
  const ab=paths.find(p=>p.id==="ab-bamboo-north-link")!,old=paths.find(p=>p.id==="from62")!,east=areas.find(p=>p.id==="C-east")!,front=areas.find(p=>p.id==="C-front")!;
  assert.deepEqual(ab.points[0],old.points[old.points.length-1]);assert.deepEqual(ab.points[1],[north.abBambooX,north.z]);assert.equal(ab.width,2.2);
  assert.equal(east.north,front.south);
  assert.ok(trees.some(t=>t.area==="C-east"&&t.z>buildings[0].z-3&&t.z<buildings[0].z+3),"former gap needs bamboo, not just green ground");
  const points=createMapDestinations(createCourtLayout()).filter(d=>d.id.startsWith("ab-path-"));assert.equal(points.length,2);
  for(const d of points){assert.ok(isWithinMapWorld(d.position));assert.ok(bounds.some(b=>d.position.x>=b.west&&d.position.x<=b.east&&d.position.z>=b.north&&d.position.z<=b.south));}
});
test("new roads have no planting top, overlapping infill, bamboo trunk or metal pole on their walking width",()=>{
  for(const path of bounds){
    for(const group of planting)for(const r of group.regions)assert.ok(!overlap(path,r),`planting ${group.id} covers path`);
    for(const r of infill)assert.ok(!overlap(path,r),"infill overlaps authored road top");
    for(const tree of trees){const dx=Math.max(path.west-tree.x,tree.x-path.east,0),dz=Math.max(path.north-tree.z,tree.z-path.south,0);assert.ok(Math.hypot(dx,dz)>.8,"bamboo blocks new path");}
    for(const rope of ropes)for(const z of rope.poles)assert.ok(!(rope.x>path.west&&rope.x<path.east&&z>path.north&&z<path.south));
  }
});
test("north path map jumps land on authored road and leave all earlier numbering in place",()=>{
  const destinations=createMapDestinations(createCourtLayout()),points=destinations.filter(d=>d.id.startsWith("north-path-"));
  assert.equal(points.length,4);assert.equal(destinations[64].id,"dorm-C-entry");assert.equal(destinations[120].id,"dorm-c-wood-exit");
  for(const d of points){assert.ok(isWithinMapWorld(d.position));assert.ok(bounds.some(b=>d.position.x>=b.west&&d.position.x<=b.east&&d.position.z>=b.north&&d.position.z<=b.south));}
});
