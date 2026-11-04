import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import test from "node:test";
registerHooks({resolve(s,c,n){if(c.parentURL?.includes("/assets/scripts/")&&s.startsWith(".")&&!s.endsWith(".ts"))return n(s+".ts",c);return n(s,c);}});
const {DORMITORY_DRYING_AREAS:areas,DORMITORY_DRYING_PLANTERS:planters,DORMITORY_DRYING_ENTRANCES:entries,DORMITORY_DRYING_PLANTER_BOXES:boxes,DORMITORY_DRYING_LINES:lines,DORMITORY_YARD_SPEC:yardSpec}=await import("../assets/scripts/world/CampusDormitoryYardLayout.ts");
const {MAIN_AVENUE_LAYOUT:avenue,MAIN_AVENUE_BOXES:avenueBoxes}=await import("../assets/scripts/world/CampusMainAvenueLayout.ts");
const {DORMITORY_BUILDINGS:buildings,DORMITORY_PATH_BOXES:paths}=await import("../assets/scripts/world/CampusDormitoryLayout.ts");
const {createMapDestinations,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function distance(box:{position:number[];size:number[]},x:number,z:number):number {return Math.hypot(Math.max(Math.abs(x-box.position[0])-box.size[0]/2,0),Math.max(Math.abs(z-box.position[2])-box.size[2]/2,0));}
test("three drying plots use mirrored U-shaped planters and leave the marked north entrances clear",()=>{
  assert.equal(planters.length,9);assert.equal(entries.length,3);
  for(const area of areas){const e=entries.find(e=>e.id===area.id)!;assert.equal(e.side,area.id==='A'?'east':'west');assert.ok(e.width>=1.5);
    const edge=planters.find(p=>p.id===`${area.id}-outer`)!;near(area.id==='A'?edge.west:edge.east,area.id==='A'?area.west:area.east);
    for(let z=e.z-.8;z<=e.z+1.1;z+=.1)for(const b of boxes.filter(b=>b.collision))assert.ok(distance(b,e.x,z)>.45,`${area.id} entrance blocked`);
    const width=area.east-area.west,aisleX=e.side==='east'?area.east-width*.375:area.west+width*.375;
    const route=[[e.x,e.z-.8],[e.x,e.z+2.1],[aisleX,e.z+2.1],[aisleX,(area.north+area.south)/2]];
    for(let i=1;i<route.length;i++){const [sx,sz]=route[i-1],[tx,tz]=route[i],steps=Math.ceil(Math.hypot(tx-sx,tz-sz)/.1);
      for(let j=0;j<=steps;j++){const x=sx+(tx-sx)*j/steps,z=sz+(tz-sz)*j/steps;
        for(const b of boxes.filter(b=>b.collision))assert.ok(distance(b,x,z)>.45,`${area.id} aisle access blocked by ${b.name}`);
        for(const line of lines.filter(l=>l.area===area.id))for(const pz of line.poles)assert.ok(Math.hypot(x-line.x,z-pz)>.49,`${area.id} aisle access blocked by support`);
      }
    }
  }
  for(const line of lines)for(const z of line.poles)for(const b of boxes.filter(b=>b.collision))assert.ok(distance(b,line.x,z)>.3);
  for(const p of planters)for(const b of buildings)assert.ok(!(p.west<b.east&&p.east>b.west&&p.north<b.south&&p.south>b.north));
});
test("planter walls avoid the existing northbound dormitory paths",()=>{
  for(const b of boxes.filter(b=>b.collision))for(const p of paths){
    const x=Math.abs(b.position[0]-p.position[0])<(b.size[0]+p.size[0])/2-1e-7;
    const z=Math.abs(b.position[2]-p.position[2])<(b.size[2]+p.size[2])/2-1e-7;
    assert.ok(!(x&&z),`${b.name} blocks ${p.name}`);
  }
});
test("121 and 62 crossings stay at grade through the planters with two sideways steps on each side",()=>{
  assert.equal(avenue.corridorCrossings.length,2);
  assert.equal(avenueBoxes.filter(b=>/^AvenueC(North|South)Step|^AvenueDormNorthStep/.test(b.name)).length,0);
  for(const crossing of avenue.corridorCrossings){
  near(crossing.east-crossing.west,3.6);
  for(const x of [crossing.west+.5,crossing.x,crossing.east-.5])for(let z=crossing.north-.8;z<=crossing.south+1.8;z+=.1)
    for(const b of avenueBoxes.filter(b=>b.position[1]+b.size[1]/2>.01&&b.position[1]-b.size[1]/2<1.8))assert.ok(distance(b,x,z)>.45,`${b.name} obstructs level crossing`);
  for(const side of [-1,1]){
    const prefix=crossing.id==='c'?'AvenueCCrossStep':'AvenueABCrossStep',name=side<0?'west':'east',steps=avenueBoxes.filter(b=>b.name.startsWith(`${prefix}-${name}`));
    assert.equal(steps.length,2);assert.deepEqual(steps.map(b=>b.position[1]+b.size[1]/2).sort(),[.15,.3]);
    const inner=steps.find(b=>b.name.endsWith('inner'))!,outer=steps.find(b=>b.name.endsWith('outer'))!;
    near(inner.position[2],avenue.corridorZ);near(outer.position[2],avenue.corridorZ);
    near(inner.size[2],3);near(outer.size[2],3);near(Math.abs(inner.position[0]-outer.position[0]),.32);
    const edge=side<0?crossing.platformWestEdge:crossing.platformEastEdge;
    near(inner.position[0]+side*inner.size[0]/2,edge);
    near(outer.position[0]-side*outer.size[0]/2,side<0?crossing.west:crossing.east);
    const platform=avenueBoxes.find(b=>b.name.startsWith('AvenueCorridorPlatform-')&&Math.abs(b.position[0]-side*b.size[0]/2-edge)<1e-7)!;assert.ok(platform);
    near(platform.position[0]-side*platform.size[0]/2,edge);
  }
  const roof=avenueBoxes.find(b=>b.name==='AvenueCorridorSealedRoof')!;assert.ok(roof.position[0]-roof.size[0]/2<crossing.x&&roof.position[0]+roof.size[0]/2>crossing.x);
  }
});
test("drying planter plants reach chest height while the walls remain low",()=>{
  assert.ok(yardSpec.planterPlantTopM>=1.2&&yardSpec.planterPlantTopM<=1.3);
  near(yardSpec.planterWallHeightM,.3);
  for(const b of boxes.filter(b=>b.material==='planterWall'))near(b.position[1]+b.size[1]/2,.3);
});
test("entrance and existing drying viewing points are in bounds and clear of planter walls",()=>{
  const points=createMapDestinations(createCourtLayout()).filter(p=>p.id.startsWith('drying-entrance-')||p.id.startsWith('dorm-drying-')||p.id==='wood-c-south-exit'||p.id==='wood-ab-south-exit');assert.equal(points.length,8);
  for(const d of points){assert.ok(isWithinMapWorld(d.position));for(const b of boxes.filter(b=>b.collision))assert.ok(distance(b,d.position.x,d.position.z)>.45);}
});
