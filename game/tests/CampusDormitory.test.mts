import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import test from "node:test";
registerHooks({resolve(specifier, context, nextResolve) {
  if(context.parentURL?.includes("/assets/scripts/")&&specifier.startsWith(".")&&!specifier.endsWith(".ts"))return nextResolve(`${specifier}.ts`,context);
  return nextResolve(specifier,context);
}});
const {DORMITORY_BUILDINGS:buildings,DORMITORY_ROOMS:rooms,DORMITORY_BOXES:boxes,DORMITORY_STAIRS:stairs,DORMITORY_PATH_BOXES:paths,DORMITORY_PATHS:routes,DORMITORY_CROSS_PATH:cross,DORMITORY_SPEC:s,dormWorldPoint,dormLocalPoint}=await import("../assets/scripts/world/CampusDormitoryLayout.ts");
const {createMapDestinations,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
const {MAIN_AVENUE_BOXES,MAIN_AVENUE_LAYOUT:avenue}=await import("../assets/scripts/world/CampusMainAvenueLayout.ts");
const {CAMPUS_GROUND_REGIONS,CAMPUS_GROUND_BOUNDS}=await import("../assets/scripts/world/CampusGroundLayout.ts");
const {POOL_GARDEN_LAYOUT}=await import("../assets/scripts/world/CampusPoolGardenLayout.ts");
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test("corrected positions join B and A to the cross path and give C and D separate approaches",()=>{
  const c=buildings.find(b=>b.id==="C")!,d=buildings.find(b=>b.id==="D")!;
  for(const id of ['A','B'])near(buildings.find(b=>b.id===id)!.south,avenue.corridor.north);
  near(c.x,d.x);assert.ok(c.south<d.north,'C/D form the upper/lower column shown by green and black rectangles');
  assert.ok(c.south<avenue.corridor.north&&d.north>avenue.corridor.south);
  near(routes.find(r=>r.id==='toC')!.points[0][0],avenue.cAccessX);
  assert.ok(routes.find(r=>r.id==='toC')!.points[0][1]<avenue.corridor.north,'C route starts at its north-side wood corridor exit');
  const from58=routes.find(r=>r.id==='from58')!,toD=routes.find(r=>r.id==='toD')!;
  assert.equal(from58.points.length,2);near(from58.points[0][1],from58.points[1][1]);
  near(toD.points[0][0],toD.points[1][0]);assert.ok(toD.points[1][1]>toD.points[0][1],'turn south toward D');
  for(const b of buildings){near(b.south-b.north,68.4);near(b.east-b.west,19.6);const p=dormWorldPoint(b,9,7);const local=dormLocalPoint(b,p.x,p.z);near(local.u,9);near(local.v,7);}
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){const a=buildings[i],b=buildings[j];assert.ok(a.east<b.west||b.east<a.west||a.south<b.north||b.south<a.north);}
});
test("six floors preserve all 27 numbers and eight beds per room",()=>{
  assert.deepEqual(rooms.map(r=>r.number),Array.from({length:27},(_,i)=>i+1));
  const draft=JSON.parse(requireReadDraft());
  for(const room of rooms){const approved=draft.approvedFloorArrangement.firstFloorRooms.find((r:{number:number})=>r.number===100+room.number);assert.equal(room.bay,approved.bay);assert.equal(room.row,approved.row);}
  for(let floor=0;floor<6;floor++)for(const room of rooms){
    const id=String((floor+1)*100+room.number);
    assert.equal(boxes.filter(b=>b.name.startsWith(`Bunk-${id}-`)&&b.name.includes("-mattress-")).length,8);
    assert.equal(boxes.filter(b=>b.name.startsWith(`RoomCabinet-${id}-`)).length,2);
    assert.equal(boxes.some(b=>b.name.startsWith(`BalconyPartition-${id}-`)),floor>0);
  }
});
// Read the approved drawing rather than reproducing its room ordering in the test.
import {readFileSync} from "node:fs";
function requireReadDraft():string{return readFileSync(new URL('./fixtures/dormitory-approved-room-arrangement.json',import.meta.url),'utf8');}
test("main entrance keeps a three-metre opening with a plain facade above",()=>{
  for(let floor=1;floor<6;floor++)assert.ok(boxes.some(b=>b.name===`DormPlainEntranceColumn-${floor}`));
  const side=boxes.find(b=>b.name==="DormMainEntrance-side-1")!;
  near(side.position[0]-side.size[0]/2,1.5);
  assert.equal(boxes.filter(b=>b.name.startsWith("WetWindow")&&b.name.endsWith("-glass")).length,12);
  for(let floor=0;floor<6;floor++)assert.equal(boxes.filter(b=>b.name.startsWith(`WashTroughBase-${floor}-`)).length,2);
  assert.ok(!boxes.some(b=>/ToiletFixture|ToiletPartition/.test(b.name)));
});
test("two cabinets have 1.1m net separation, a matching table, and no overlaps with the full-size beds",()=>{
  for(let floor=0;floor<6;floor++)for(const room of rooms){
    const id=String((floor+1)*100+room.number);
    const cabinets=boxes.filter(b=>b.name.startsWith(`RoomCabinet-${id}-`)).sort((a,b)=>Math.abs(a.position[2])-Math.abs(b.position[2]));
    const table=boxes.find(b=>b.name===`RoomTable-${id}`)!;
    near(Math.abs(cabinets[1].position[2]-cabinets[0].position[2])-(cabinets[0].size[2]+cabinets[1].size[2])/2,1.1);
    near(table.size[0],cabinets[0].size[0]);near(table.size[2],cabinets[0].size[2]);
    near(table.position[2],(cabinets[0].position[2]+cabinets[1].position[2])/2);
    const beds=boxes.filter(b=>b.name.startsWith(`Bunk-${id}-`)&&b.name.endsWith("-body"));
    for(const bed of beds){near(bed.size[2],2);for(const cab of cabinets){
      const overlapX=Math.abs(bed.position[0]-cab.position[0])<(bed.size[0]+cab.size[0])/2-1e-8;
      const overlapZ=Math.abs(bed.position[2]-cab.position[2])<(bed.size[2]+cab.size[2])/2-1e-8;
      assert.ok(!(overlapX&&overlapZ),`${bed.name} intersects ${cab.name}`);
    }}
    const innerEnd=floor===0?s.depthM/2-s.wallM:s.depthM/2-s.balconyDepthM-s.wallM/2;
    for(const b of [...beds,...cabinets,table])assert.ok(Math.abs(b.position[2])+b.size[2]/2<innerEnd,`${b.name} extends into the balcony or wall`);
  }
});
test("both stair shafts have equal risers and stay open between floor slabs",()=>{
  for(const stair of stairs)for(let f=0;f<5;f++){
    const up=boxes.filter(b=>b.name.startsWith(`StairUp-${f}-${stair.id}-`)),down=boxes.filter(b=>b.name.startsWith(`StairReturn-${f}-${stair.id}-`));
    assert.equal(up.length,10);assert.equal(down.length,10);
    near(up[9].position[1]+.075,f*3+1.5);near(down[9].position[1]+.075,f*3+3);
    const at=(b:typeof boxes[number],u:number,v:number)=>Math.abs(b.position[0]-u)<b.size[0]/2&&Math.abs(b.position[2]-v)<b.size[2]/2;
    assert.ok(!boxes.filter(b=>b.floor===f+1&&b.material==="floor"&&b.exterior).some(b=>at(b,stair.u-1.3,stair.startV+1.5)),"upper floor must not cap lower flight");
  }
  assert.equal(boxes.filter(b=>b.name.startsWith('StairLandingWindow-')&&b.name.endsWith('-glass')).length,10);
  assert.ok(!boxes.some(b=>b.name.startsWith('StairGuard-')),'remove the old solid stair guards');
  for(const stair of stairs)for(let f=0;f<5;f++){
    const window=boxes.find(b=>b.name===`StairLandingWindow-${f}-${stair.id}-glass`)!;
    near(window.position[1]-window.size[1]/2,f*3+2.4);near(window.size[1],1.7);
    assert.ok(boxes.some(b=>b.name.startsWith(`StairHandrailUp-${f}-${stair.id}`)));
    assert.ok(boxes.some(b=>b.name.startsWith(`StairHandrailReturn-${f}-${stair.id}`)));
    for(const part of ['half','full']){
      const rail=boxes.find(b=>b.name===`StairWellCrossRail-${f}-${stair.id}-${part}`)!;
      near(rail.position[0],stair.u);near(rail.size[0],1);
      assert.ok(boxes.some(b=>b.name===`StairWellCrossGuard-${f}-${stair.id}-${part}`&&b.collision));
      assert.equal(boxes.filter(b=>b.name.startsWith(`StairWellCrossBaluster-${f}-${stair.id}-${part}-`)).length,6);
    }
  }
});
test('continuous campus ground fills unbuilt space and keeps the recessed pool free',()=>{
  const pool=POOL_GARDEN_LAYOUT.site;
  for(const r of CAMPUS_GROUND_REGIONS){
    assert.ok(r.east>r.west&&r.south>r.north);
    const overlap=r.west<pool.east&&r.east>pool.west&&r.north<pool.south&&r.south>pool.north;
    assert.ok(!overlap,'infill must not cap the pool garden pit');
  }
  assert.ok(CAMPUS_GROUND_BOUNDS.west<Math.min(...buildings.map(b=>b.west)));
});
test("dorm destinations have matching floor support and clear capsule footprints",()=>{
  const points=createMapDestinations(createCourtLayout()).filter(p=>/^dorm-[ABCD]-/.test(p.id));assert.equal(points.length,56);
  for(const d of points){
    assert.ok(isWithinMapWorld(d.position));const b=buildings.find(b=>d.id.startsWith(`dorm-${b.id}-`))!;
    const p=dormLocalPoint(b,d.position.x,d.position.z),foot=d.position.y-.98;
    const supports=boxes.filter(b=>b.collision&&Math.abs(b.position[1]+b.size[1]/2-foot)<1e-7);
    const supported=supports.some(b=>Math.abs(p.u-b.position[0])<b.size[0]/2&&Math.abs(p.v-b.position[2])<b.size[2]/2)||paths.some(b=>Math.abs(d.position.x-b.position[0])<b.size[0]/2&&Math.abs(d.position.z-b.position[2])<b.size[2]/2);
    assert.ok(supported,`${d.id} lacks floor`);
    for(const box of boxes.filter(b=>b.collision&&b.position[1]+b.size[1]/2>foot+.3&&b.position[1]-b.size[1]/2<foot+1.8)){
      const dx=Math.max(Math.abs(p.u-box.position[0])-box.size[0]/2,0),dz=Math.max(Math.abs(p.v-box.position[2])-box.size[2]/2,0);
      assert.ok(Math.hypot(dx,dz)>.45,`${d.id} intersects ${box.name}`);
    }
  }
});
test("access paths avoid existing raised wood corridor and vegetation walls",()=>{
  for(const p of paths)for(const old of MAIN_AVENUE_BOXES.filter(b=>b.position[1]+b.size[1]/2>.35&&b.position[1]-b.size[1]/2<1.8)){
    const overlapX=Math.abs(p.position[0]-old.position[0])<(p.size[0]+old.size[0])/2-1e-8;
    const overlapZ=Math.abs(p.position[2]-old.position[2])<(p.size[2]+old.size[2])/2-1e-8;
    assert.ok(!(overlapX&&overlapZ),`${p.name} passes through ${old.name}`);
  }
  const cx=(-197.005-127.755)/2;
  for(const b of MAIN_AVENUE_BOXES.filter(b=>b.name.startsWith("AvenueMarbleSeat--1")||b.name.startsWith("AvenueSeatBase--1")||b.name.startsWith("AvenueCorridorPost--1")))assert.ok(Math.abs(b.position[0]-cx)-b.size[0]/2>=1.8-1e-8,`${b.name} obstructs the map62 north opening`);
  assert.equal(MAIN_AVENUE_BOXES.filter(b=>b.name.startsWith("AvenueDormNorthStep")).length,0);
  for(const side of ['west','east']){
    const steps=MAIN_AVENUE_BOXES.filter(b=>b.name.startsWith(`AvenueABCrossStep-${side}`));
    assert.equal(steps.length,2);assert.deepEqual(steps.map(b=>b.position[1]+b.size[1]/2).sort(),[.15,.3]);
  }
});
test("reusable dorm model matches the current layout and contains all doors and six floor groups",async()=>{
  const data=await readFile('assets/resources/models/CampusDormitoryVisual.glb');
  const manifest=JSON.parse(await readFile('tools/dormitory-reference-manifest.json','utf8'));
  assert.equal(manifest.glbSha256,createHash('sha256').update(data).digest('hex'));
  assert.deepEqual(manifest.layout.boxes,boxes);assert.deepEqual(manifest.layout.spec,s);
  const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
  for(let f=0;f<6;f++)assert.ok(gltf.nodes.some((n:{name:string})=>n.name===`Interior-${f}`));
  assert.equal(gltf.nodes.filter((n:{name:string})=>/^Door-\d{3}$/.test(n.name)).length,162);
  assert.equal(gltf.nodes.filter((n:{name:string})=>/^Transom-\d{3}$/.test(n.name)).length,162);
  assert.equal(gltf.nodes.filter((n:{name:string})=>/^DoorWindowGlass-\d{3}$/.test(n.name)).length,162);
  assert.ok(gltf.materials.some((m:{name:string})=>m.name==='Dorm_doorWood'));
  assert.ok(data.length<30*1024*1024);
});
