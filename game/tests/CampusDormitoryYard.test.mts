import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import test from "node:test";
registerHooks({resolve(s,c,n){if(c.parentURL?.includes("/assets/scripts/")&&s.startsWith(".")&&!s.endsWith(".ts"))return n(s+".ts",c);return n(s,c);}});
const {DORMITORY_DRYING_AREAS:drying,DORMITORY_DRYING_LINES:lines,DORMITORY_BAMBOO_AREAS:bamboo,DORMITORY_YARD_BAMBOO:trees,DORMITORY_YARD_SPEC:s}=await import("../assets/scripts/world/CampusDormitoryYardLayout.ts");
const {DORMITORY_BUILDINGS:buildings,DORMITORY_PATHS:paths}=await import("../assets/scripts/world/CampusDormitoryLayout.ts");
const {MAIN_AVENUE_LAYOUT:avenue,MAIN_AVENUE_BOXES:boxes}=await import("../assets/scripts/world/CampusMainAvenueLayout.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
const {createMapDestinations,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const overlap=(a:{west:number;east:number;north:number;south:number},b:{west:number;east:number;north:number;south:number})=>a.west<b.east&&a.east>b.west&&a.north<b.south&&a.south>b.north;
function pathDistance(x:number,z:number):number {let distance=Infinity;
  for(const path of paths)path.points.slice(1).forEach(([tx,tz],i)=>{const [sx,sz]=path.points[i],dx=tx-sx,dz=tz-sz,t=Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/(dx*dx+dz*dz||1)));
    distance=Math.min(distance,Math.hypot(x-sx-t*dx,z-sz-t*dz)-path.width/2);
  });return distance;
}
test("west promenade extension leaves C/D unchanged and moves only A/B four metres north",()=>{
  const [c,d,b,a]=buildings;near(c.x,-239.9949210480692);near(c.z,-154.82);near(d.x,c.x);near(d.z,-76.12);
  near(b.z,-150.02);near(a.z,-150.02);near(b.south,avenue.corridor.north);near(a.south,avenue.corridor.north);
  near(avenue.corridor.west,c.west);near(avenue.corridor.east,a.east);
  assert.ok(avenue.corridor.south<d.north&&avenue.corridor.north>c.south);
  for(const building of buildings)assert.ok(!overlap(avenue.corridor,building));
  for(const exit of avenue.corridorNorthExits)for(const box of boxes.filter(b=>/^AvenueMarbleSeat--1|^AvenueSeatBase--1|^AvenueCorridorPost--1/.test(b.name))){
    assert.ok(Math.abs(box.position[0]-exit.x)-box.size[0]/2>=1.8-1e-7,`${exit.id} opening blocked by ${box.name}`);
  }
});
test("bamboo and drying plots follow left/right relationships and do not overlap buildings or each other",()=>{
  const [c,,b,a]=buildings,abX=(b.east+a.west)/2,cX=avenue.cAccessX;
  assert.ok(drying.find(p=>p.id==='C')!.east<cX);assert.ok(bamboo.find(p=>p.id==='C-east')!.west>cX);
  assert.ok(bamboo.find(p=>p.id==='C-front')!.south<c.z);
  assert.ok(drying.find(p=>p.id==='B')!.east<abX&&drying.find(p=>p.id==='A')!.west>abX);
  assert.ok(bamboo.find(p=>p.id==='AB-front')!.south<b.z);
  const areas=[...drying,...bamboo];for(const area of areas){assert.ok(area.east>area.west&&area.south>area.north);for(const building of buildings)assert.ok(!overlap(area,building));}
  for(let i=0;i<areas.length;i++)for(let j=i+1;j<areas.length;j++)assert.ok(!overlap(areas[i],areas[j]));
});
test("metal supports and bamboo keep all existing entry routes clear",()=>{
  assert.equal(lines.length,9);assert.ok(trees.length>500&&trees.length<1500);
  for(const tree of trees){assert.ok(tree.height>=s.bambooMinHeightM&&tree.height<=s.bambooMaxHeightM);assert.ok(pathDistance(tree.x,tree.z)>=1);}
  for(const line of lines){assert.ok(line.poles.length>=4);for(const z of line.poles)assert.ok(pathDistance(line.x,z)>1);
    for(let i=1;i<line.poles.length;i++)assert.ok(line.poles[i]-line.poles[i-1]<=6);
  }
  assert.ok(s.ropeHeightM-s.ropeSagM>1.8);
});
test("new yard viewing points are dry, in bounds and clear of poles and bamboo trunks",()=>{
  const points=createMapDestinations(createCourtLayout()).filter(p=>/dorm-c-|dorm-drying-|dorm-ab-bamboo/.test(p.id));assert.equal(points.length,6);
  for(const point of points){assert.ok(isWithinMapWorld(point.position));for(const tree of trees)assert.ok(Math.hypot(point.position.x-tree.x,point.position.z-tree.z)>.45);
    for(const line of lines)for(const z of line.poles)assert.ok(Math.hypot(point.position.x-line.x,point.position.z-z)>.45);
  }
});
