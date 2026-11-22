import assert from "node:assert/strict";
import test from "node:test";
import {registerHooks} from "node:module";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
registerHooks({resolve(specifier,context,nextResolve){
  if(context.parentURL?.includes("/assets/scripts/")&&specifier.startsWith(".")&&!specifier.endsWith(".ts"))return nextResolve(`${specifier}.ts`,context);
  return nextResolve(specifier,context);
}});
const {CANTEEN_BASE_HEIGHT:base,CANTEEN_ENTRANCE_SPEC:entrySpec,CANTEEN_EXTERIOR_DOORS:exteriorDoors,CANTEEN_WRAP_ENTRANCES:wrapDoors,CANTEEN_ENTRANCE_STEPS:entrySteps,CANTEEN_SPEC:spec,CANTEEN_BOUNDS:bounds,CANTEEN_SHOP:shop,CANTEEN_SHAPES:shapes,CANTEEN_STAIRS:stairs,
  CANTEEN_DOORS:doors,CANTEEN_MAP_POINTS:points,CANTEEN_UPPER_FLOOR:upper,CANTEEN_TABLES:tables,CANTEEN_BOOTHS:booths,CANTEEN_BOOTH_ROWS:rows,CANTEEN_SERVING_WINDOWS:windows,
  CANTEEN_TEACHER:teacher,CANTEEN_TEACHER_TABLES:teacherTables,CANTEEN_TEACHER_COUNTER:teacherCounter,
  CANTEEN_HOT_WATER_BAYS:hotWater,CANTEEN_A_PLANTER:aPlanter,CANTEEN_A_PLANTER_NORTH:aPlanterNorth,CANTEEN_THERMOS_RACK:thermosRack,
  canteenWorld}=await import("../assets/scripts/world/CampusCanteenLayout.ts");
const {createCanteenBatches,canteenShapeGeometry}=await import("../assets/scripts/world/CampusCanteenGeometry.ts");
const {CAMPUS_GROUND_REGIONS:infill}=await import("../assets/scripts/world/CampusGroundLayout.ts");
const {CANTEEN_EAST_SHAPES:eastShapes}=await import("../assets/scripts/world/CampusCanteenEastLayout.ts");
const {DORMITORY_BUILDINGS:buildings}=await import("../assets/scripts/world/CampusDormitoryLayout.ts");
const {createMapDestinations,MAP_BODY_OFFSET_M,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const overlap=(a:typeof bounds,b:typeof bounds)=>a.west<b.east-1e-7&&a.east>b.west+1e-7&&a.north<b.south-1e-7&&a.south>b.north+1e-7;
function entranceHeight(d:typeof doors[number],t:number):number{
  if(!exteriorDoors.includes(d)||t>=0)return base+d.floor*4.2;
  const distance=-t;
  if(distance<=entrySpec.landingDepth)return base;
  const step=entrySpec.steps-Math.floor((distance-entrySpec.landingDepth)/entrySpec.tread);
  return Math.max(0,step)*entrySpec.riser;
}
function blocked(x:number,z:number,y:number,r=.31,height=1.8){return shapes.filter(s=>s.collision&&s.kind==="box"&&
  s.position[1]+s.size[1]/2>y+.3&&s.position[1]-s.size[1]/2<y+height&&
  Math.abs(x-s.position[0])<s.size[0]/2+r&&Math.abs(z-s.position[2])<s.size[2]/2+r);}

test("canteen has two complete storeys east of A, without duplicate campus ground",()=>{
  assert.equal(spec.floors,2);assert.equal(spec.staffWidth,20);assert.ok(spec.width-spec.staffWidth>spec.staffWidth);
  for(const b of buildings)assert.ok(!overlap(bounds,b),`overlaps ${b.id}`);
  for(const r of infill)assert.ok(!overlap(bounds,r),"coplanar infill under the canteen");
  for(const x of [4,12,18,26,46,65])for(const z of [9,20,30,43,51])for(const y of [0,4.2])
    assert.ok(shapes.some(s=>s.name.startsWith("CanteenSlab")&&Math.abs(s.position[1]+s.size[1]/2-(base+y))<1e-8&&
      Math.abs(x-s.position[0])<=s.size[0]/2&&Math.abs(z-s.position[2])<=s.size[2]/2),`no slab ${x},${y},${z}`);
});
test("all nine exterior entrances have three solid steps meeting a raised ground floor",()=>{
  near(base,.45);assert.equal(exteriorDoors.length,9);assert.equal(entrySteps.length,27);
  assert.ok(!exteriorDoors.some(d=>d.id.startsWith('service-')||d.id==='teacher-kitchen'));
  for(const d of exteriorDoors){
    near(d.baseY!,base);
    const steps=entrySteps.filter(s=>s.doorId===d.id);
    for(const [i,step]of steps.entries()){
      near(step.top,(i+1)*.15);
      const shape=shapes.find(s=>s.name===`EntranceStep-${d.id}-${i}`)!;
      assert.ok(shape.collision&&shape.visual);near(shape.position[1]-shape.size[1]/2,0);
      near(shape.position[1]+shape.size[1]/2,step.top);
      const b=step.bounds;assert.equal(step.wrap,wrapDoors.includes(d));
      near(d.axis==='x'?b.east-b.west:b.south-b.north,d.width+.8+(step.wrap?2*(2-i)*entrySpec.tread:0));
      near(d.axis==='x'?b.south-b.north:b.east-b.west,step.wrap?entrySpec.landingDepth+(3-i)*entrySpec.tread+.1:entrySpec.tread);
      const x=(b.west+b.east)/2,z=(b.north+b.south)/2;
      for(const plant of shapes.filter(s=>s.collision&&/^(HotWater|ThermosRack|AEastPlanter)/.test(s.name)))
        assert.ok(Math.abs(x-plant.position[0])>=shape.size[0]/2+plant.size[0]/2||Math.abs(z-plant.position[2])>=shape.size[2]/2+plant.size[2]/2,`${d.id} overlaps outdoor fixture`);
    }
    const landing=shapes.find(s=>s.name===`EntranceLanding-${d.id}`||s.name===`EntranceStep-${d.id}-2`)!;
    near(landing.position[1]+landing.size[1]/2,base);
  }
  for(const p of points.filter(p=>['hall0','shop-inside','teacher-hall','staff0'].includes(p.id)))near(p.y,base);
  for(const p of points.filter(p=>['south','north','east','shop-outside','teacher-outside','hot-water','thermos-rack'].includes(p.id)))near(p.y,0);
});
test("only the five public entrances have continuous front and side treads",()=>{
  assert.deepEqual(wrapDoors.map(d=>d.id),['north','south','east','shop','teacher']);
  for(const d of wrapDoors){
    const steps=entrySteps.filter(s=>s.doorId===d.id);
    for(let i=0;i<2;i++){
      const outer=steps[i].bounds,inner=steps[i+1].bounds;
      near(d.axis==='x'?inner.west-outer.west:inner.north-outer.north,entrySpec.tread);
      near(d.axis==='x'?outer.east-inner.east:outer.south-inner.south,entrySpec.tread);
      near(d.axis==='x'?outer.south-outer.north-inner.south+inner.north:outer.east-outer.west-inner.east+inner.west,entrySpec.tread);
    }
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const offset=side*(d.width/2+entrySpec.widthMargin+(1.5-i)*entrySpec.tread);
      const x=d.x-d.inward[0]*.45+(d.axis==='x'?offset:0),z=d.z-d.inward[2]*.45+(d.axis==='z'?offset:0);
      const support=steps.filter(s=>x>=s.bounds.west&&x<=s.bounds.east&&z>=s.bounds.north&&z<=s.bounds.south);
      near(Math.max(...support.map(s=>s.top)),(i+1)*entrySpec.riser);
    }
  }
  assert.ok(entrySteps.filter(s=>s.doorId.startsWith('staff-')).every(s=>!s.wrap));
});
test("four wide gentle return stairs hug north/south walls and preserve clear upper wells",()=>{
  assert.equal(stairs.length,4);
  for(const s of stairs){
    near(s.northSide?s.north:s.south,s.northSide?0:60);
    assert.ok(spec.flightWidth>=2.8);assert.ok(Math.atan2(2.1,Math.abs(s.innerX-s.outerX))*180/Math.PI<20);
    assert.ok(s.westSide?s.innerX>s.outerX:s.innerX<s.outerX);
    for(const flight of ["out","return"]){
      const steps=shapes.filter(p=>p.name.startsWith(`Step-${s.id}-${flight}-`));assert.equal(steps.length,14);
      steps.forEach((p,i)=>near(p.position[1]+p.size[1]/2,base+(flight==="out"?0:2.1)+(i+1)*.15));
      near(steps[0].size[2],2.8);assert.ok(steps[0].size[0]>.45);
    }
    for(const r of upper)assert.ok(!overlap(r,s.hole),"upper floor caps a stair well");
    for(const side of [-1,1])for(const flight of ["out","return"])
      assert.ok(shapes.some(p=>p.name===`StairRail-${s.id}-${flight}-${side}-collision`),"missing stair guard");
    assert.ok(shapes.some(p=>p.name===`HalfOuter-${s.id}-collision`));
  }
});
test("all upper well outer edges are guarded and half landings close the centre gap",()=>{
  for(const s of stairs){
    const g=shapes.find(p=>p.name===`UpperOuter-${s.id}-collision`)!;
    assert.ok(g&&g.kind==="barrier");near(g.a![0],s.westSide?s.hole.west:s.hole.east);near(g.b![0],g.a![0]);
    near(g.a![1],base+4.2);near(g.b![1],base+4.2);near(g.a![2],s.north);near(g.b![2],s.south);
    assert.ok(g.guardHeight!>=1.1);
    const half=shapes.find(p=>p.name===`HalfMiddle-${s.id}-collision`)!;assert.ok(half);near(half.a![1],base+2.1);near(half.b![1],base+2.1);
  }
  assert.ok(spec.guardInfillSpacing<=.18);
  for(const g of shapes.filter(p=>p.kind==="barrier")){
    assert.ok(shapes.some(p=>p.name===g.name.replace("-collision","-lower")),`${g.name}: open underneath`);
    if(Math.hypot(g.b![0]-g.a![0],g.b![2]-g.a![2])>.18)
      assert.ok(shapes.some(p=>p.name.startsWith(g.name.replace("-collision","-baluster-"))),`${g.name}: large infill gap`);
  }
});
test("adjacent serving bays touch and the west rows include the former middle doorway",()=>{
  assert.equal(booths.length,24);assert.equal(rows.length,5);
  for(const row of rows){
    const west=row.side==="west",members=booths.filter(b=>b.floor===row.floor&&b.side===row.side&&b.west>=row.west-1e-6&&b.east<=row.east+1e-6&&b.north>=row.north-1e-6&&b.south<=row.south+1e-6);
    for(let i=1;i<members.length;i++)near(west?members[i-1].south:members[i-1].east,west?members[i].north:members[i].west);
    near(members.reduce((n,b)=>n+(west?b.south-b.north:b.east-b.west),0),west?row.south-row.north:row.east-row.west);
  }
  for(const floor of [0,1]){
    const row=rows.find(r=>r.floor===floor&&r.side==="west")!,d=doors.find(d=>d.id===`service-${floor}`)!;
    assert.ok(row.north<28.4&&row.south>31.6,"former doorway still divides the counter");
    assert.ok(d.z-d.width/2>row.south+.5,"staff doorway overlaps the joined row");
  }
  const north=rows.find(r=>r.side==="north")!,west=rows.find(r=>r.side==="west"&&r.floor===1)!;
  near(north.south,west.north);near(north.west,west.east);
});
test("enclosures retain closed ends and tops with an uninterrupted middle serving opening",()=>{
  assert.equal(booths.filter(b=>b.floor===1&&b.side==="south"&&b.east<32).length,3);
  const contains=(x:number,y:number,z:number)=>shapes.some(s=>s.collision&&s.kind==="box"&&
    Math.abs(x-s.position[0])<=s.size[0]/2+1e-7&&Math.abs(y-s.position[1])<=s.size[1]/2+1e-7&&Math.abs(z-s.position[2])<=s.size[2]/2+1e-7);
  for(const win of windows){
    const row=rows[win.id],lo=win.axis==="z"?row.north:row.west,hi=win.axis==="z"?row.south:row.east;
    const p=(at:number,height:number)=>win.axis==="z"?[win.coord,base+win.floor*4.2+height,at]:[at,base+win.floor*4.2+height,win.coord];
    near(win.width,hi-lo-.12);
    for(let at=lo+.07;at<hi-.07;at+=.25)
      assert.equal(contains(...p(at,(win.bottom+win.top)/2) as [number,number,number]),false,`row ${win.id} middle blocked at ${at}`);
    for(const at of [lo+.02,hi-.02])
      assert.equal(contains(...p(at,(win.bottom+win.top)/2) as [number,number,number]),true,`row ${win.id} has open end`);
    for(let at=lo+.07;at<hi-.07;at+=.25)
      assert.equal(contains(...p(at,2.15) as [number,number,number]),true,`row ${win.id} upper glazing gap at ${at}`);
    for(const suffix of ["back-","canopy-"])assert.ok(shapes.some(s=>s.name.startsWith(`BoothRow-${win.id}-${suffix}`)&&s.collision));
    assert.equal(shapes.filter(s=>s.name.startsWith(`BoothRow-${win.id}-side-`)&&s.collision).length,2);
    assert.ok(win.top-win.bottom>=.6);
  }
});
test("all doors have clear approaches and separate shop/teacher south entrances",()=>{
  assert.equal(doors.length,12);assert.equal(new Set(doors.map(d=>d.id)).size,12);
  assert.equal(doors.filter(d=>d.id.startsWith("staff-")).length,4);
  assert.ok(doors.filter(d=>!d.id.startsWith("service-")).every(d=>d.floor===0));
  for(const d of doors)for(let t=-2.4;t<=2.4;t+=.1)
    assert.equal(blocked(d.x+d.inward[0]*t,d.z+d.inward[2]*t,entranceHeight(d,t),.45,2.15).length,0,`blocked ${d.id} at ${t}`);
  // Fully open service leaves must leave the staff's longitudinal aisle clear.
  for(const d of doors.filter(d=>d.id.startsWith("service-")))
    assert.ok(d.x-d.width/(d.double?2:1)-18.4>.31+.07,"open service leaf blocks the staff aisle");
  const door=doors.find(d=>d.id==="shop")!;assert.equal(door.z,60);near(door.x,(shop.west+shop.east)/2);
  assert.ok(shapes.some(s=>s.name==="ShopFruitCounter"));assert.ok(shapes.some(s=>s.name==="ShopBreadShelf"));
  for(const name of ['ShopNorthWall','ShopWestWall','ShopEastWall'])assert.ok(shapes.some(s=>s.name===name&&s.collision),`${name} no longer encloses the shop`);
});
test("table seating, serving counters and wash stands leave continuous cross and central aisles",()=>{
  assert.ok(tables.length>100);assert.equal(tables.filter(t=>t.floor===0).length,tables.filter(t=>t.floor===1).length);
  assert.equal(shapes.filter(s=>s.name.includes("round-seat")).length,(tables.length+teacherTables.length)*6);
  for(const material of ["seatBlue","seatGreen","seatRed","seatYellow"])
    assert.ok(shapes.some(s=>s.material===material));
  assert.ok(booths.some(b=>b.floor===1&&b.side==="north"));assert.ok(booths.some(b=>b.floor===1&&b.side==="south"));
  for(const y of [0,4.2]){
    for(let z=8;z<=52;z+=.15)assert.equal(blocked(46,z,base+y).length,0,`central aisle ${y},${z}`);
    for(let x=25;x<=66.5;x+=.15)assert.equal(blocked(x,30,base+y).length,0,`cross aisle ${x},${y}`);
    for(let z=10;z<=50;z+=.15)assert.equal(blocked(66.5,z,base+y).length,0,`wash aisle ${y},${z}`);
  }
});
test("all new map landings have clear capsules and actual ground, retaining old destination numbers",()=>{
  const destinations=createMapDestinations(createCourtLayout());assert.equal(points.length,37);assert.ok(destinations.length>=174);
  assert.equal(destinations[57].id,"avenue-west");assert.equal(destinations[61].id,"avenue-promenade");
  assert.ok(destinations.slice(0,137).every(d=>d.group!=="食堂"));
  assert.deepEqual(destinations.slice(137,174).map(d=>d.id),points.map(p=>`canteen-${p.id}`));
  for(const p of points){
    const d=destinations.find(d=>d.id===`canteen-${p.id}`)!;assert.ok(isWithinMapWorld(d.position));near(d.position.y,p.y+MAP_BODY_OFFSET_M);
    assert.equal(blocked(p.x,p.z,p.y).length,0,`${p.id} capsule obstructed`);
    const world=canteenWorld(p.x,p.z);
    assert.ok(shapes.some(s=>s.collision&&s.kind==="box"&&Math.abs(s.position[1]+s.size[1]/2-p.y)<1e-8&&
      Math.abs(p.x-s.position[0])<=s.size[0]/2&&Math.abs(p.z-s.position[2])<=s.size[2]/2)||
      infill.some(r=>world.x>=r.west&&world.x<=r.east&&world.z>=r.north&&world.z<=r.south)||
      eastShapes.some(s=>s.collision&&s.kind==="box"&&Math.abs(s.position[1]+s.size[1]/2-p.y)<1e-8&&
        Math.abs(world.x-s.position[0])<=s.size[0]/2&&Math.abs(world.z-s.position[2])<=s.size[2]/2),`${p.id} unsupported`);
  }
});
test("canteen geometry has nondegenerate faces and all batches fit 16-bit indices",()=>{
  for(const s of shapes){
    const g=canteenShapeGeometry(s);
    assert.ok(g.positions.every(Number.isFinite)&&g.normals.every(Number.isFinite));
    for(let i=0;i<g.indices.length;i+=3){const p=g.indices.slice(i,i+3).map(n=>g.positions.slice(n*3,n*3+3));
      const a=p[1].map((n,k)=>n-p[0][k]),b=p[2].map((n,k)=>n-p[0][k]);
      assert.ok(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-10,s.name);
    }
  }
  for(const collision of [false,true])for(const b of createCanteenBatches(shapes,collision)){
    const n=b.positions.length/3;assert.ok(n<=50000);assert.ok(b.indices.every(i=>i>=0&&i<n));
    assert.equal(b.normals.length,n*3);assert.equal(b.uvs.length,n*2);
  }
});
test("generated canteen asset matches the shared mesh source and stays under the asset size budget",async()=>{
  const bytes=await readFile("assets/resources/models/CampusCanteenVisual.glb");
  const manifest=JSON.parse(await readFile("tools/canteen-reference-manifest.json","utf8"));
  assert.equal(manifest.sha256,createHash("sha256").update(bytes).digest("hex"));assert.equal(manifest.glbBytes,bytes.length);
  const batches=createCanteenBatches(shapes);assert.equal(manifest.triangles,batches.reduce((n,b)=>n+b.indices.length/3,0));
  assert.ok(bytes.length<30*1024*1024);assert.ok(manifest.maxBatchVertices<=50000);
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  // Exported flat shading can split more vertices than the shared source mesh.
  for(const mesh of gltf.meshes)for(const p of mesh.primitives)
    assert.ok(gltf.accessors[p.attributes.POSITION].count<65536,"exported batch exceeds 16-bit vertex capacity");
  assert.ok(gltf.nodes.some((n:{name:string})=>n.name==="CanteenSign-小食堂"));
  assert.ok(gltf.nodes.some((n:{name:string})=>n.name==="CanteenSign-食堂"));
  assert.ok(gltf.nodes.some((n:{name:string})=>n.name==="CanteenSign-老师食堂"));
  assert.ok(gltf.nodes.some((n:{name:string})=>n.name==="CanteenSign-热水"));
});
test("teacher dining reuses the southern footprint without changing stairs or second-floor rooms",()=>{
  assert.equal(bounds.east-bounds.west,70);assert.equal(bounds.south-bounds.north,60);
  assert.ok(teacher.east<spec.width/2&&teacher.east>=30);assert.ok(teacher.north>0&&teacher.south===60);
  const shopDoor=doors.find(d=>d.id==='shop')!,teacherDoor=doors.find(d=>d.id==='teacher')!,studentDoor=doors.find(d=>d.id==='south')!;
  assert.ok(shopDoor.x<teacherDoor.x&&teacherDoor.x<studentDoor.x);assert.equal(teacherDoor.floor,0);assert.equal(teacherDoor.z,60);
  assert.ok(teacherTables.length>=12&&teacherTables.every(t=>t.floor===0&&t.x>teacher.diningWest&&t.x<teacher.east&&t.z>teacher.north&&t.z<shop.north-2));
  assert.ok(teacherCounter.east===teacher.diningWest&&teacherCounter.north>teacher.north);
  for(const t of teacherTables)assert.equal(blocked(t.x+1.55,t.z,base).filter(s=>!s.name.startsWith('Table-')).length,0);
  for(let z=36;z<=62;z+=.1)assert.equal(blocked(teacherDoor.x,z,entranceHeight(teacherDoor,60-z)).length,0,`teacher entrance aisle ${z}`);
  for(const row of rows.filter(r=>r.floor===0))assert.ok(row.south<teacher.north);
  for(const s of shapes.filter(s=>/^Teacher/.test(s.name)))assert.ok(s.position[1]+s.size[1]/2<=base+4.2+1e-7);
});
test("facade hot-water fixtures have visible taps and retain all west staff door approaches",()=>{
  assert.ok(hotWater.length>=2);assert.ok(shapes.filter(s=>s.name.startsWith('HotWater-nozzle-')).length>=8);
  for(const d of doors.filter(d=>d.id.startsWith('staff-')))for(const b of hotWater)
    assert.ok(d.z+d.width/2+.5<b.north||d.z-d.width/2-.5>b.south,`water bay blocks ${d.id}`);
  const tray=shapes.find(s=>s.name.startsWith('HotWater-drip-tray-'))!,nozzle=shapes.find(s=>s.name.startsWith('HotWater-nozzle-'))!;
  assert.ok(nozzle.b![1]-(tray.position[1]+tray.size[1]/2)>.45,'a thermos cannot fit under the tap');
});
test("A east wall planter is low and thermos racks have two real levels and a flush south end",()=>{
  const a=buildings.find(b=>b.id==='A')!;near(aPlanter.west,a.east);near(aPlanter.north,a.north);near(aPlanter.south,a.south);
  assert.ok(aPlanter.wallHeight>=.25&&aPlanter.wallHeight<=.4);assert.ok(aPlanter.plantTop<.65);
  assert.ok(aPlanter.east-aPlanter.west>=2);near(thermosRack.west,aPlanter.east);near(thermosRack.east-thermosRack.west,.65);
  assert.deepEqual(thermosRack.shelfHeights,[.38,1.02]);near(thermosRack.south,aPlanter.south);near(thermosRack.north,a.z+1.1);
  near(thermosRack.south-thermosRack.north,33.1);
  near(aPlanterNorth.west,a.east);near(aPlanterNorth.east-aPlanterNorth.west,4.5);near(aPlanterNorth.north,a.north);
  near(aPlanterNorth.south,thermosRack.north);
  for(const b of shapes.filter(s=>s.name.startsWith('ThermosRack-shelf-'))){assert.equal(b.kind,'box');assert.ok(canteenWorld(b.position[0],b.position[2]+b.size[2]/2).z<=a.south+1e-7);}
  assert.ok(shapes.some(s=>s.name.startsWith('Thermos-body-')));
  const plants=shapes.filter(s=>s.name.startsWith('AEastPlant-'));
  assert.ok(plants.some(p=>canteenWorld(p.position[0],p.position[2]).x<aPlanter.west+.6));
  assert.ok(plants.some(p=>canteenWorld(p.position[0],p.position[2]).x>aPlanter.east-.6));
  const northPlants=plants.filter(p=>canteenWorld(p.position[0],p.position[2]).z<aPlanterNorth.south);
  assert.ok(northPlants.some(p=>canteenWorld(p.position[0],p.position[2]).x>aPlanterNorth.east-.6));
  assert.ok(plants.filter(p=>canteenWorld(p.position[0],p.position[2]).z>=aPlanterNorth.south)
    .every(p=>canteenWorld(p.position[0],p.position[2]).x+p.size[0]/2<=aPlanter.east));
});
