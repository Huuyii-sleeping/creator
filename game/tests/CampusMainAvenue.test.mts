import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {registerHooks} from "node:module";
import test from "node:test";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {MAIN_AVENUE_LAYOUT:l,MAIN_AVENUE_SPEC:s,MAIN_AVENUE_BOXES:boxes,createAvenueBumpMeshes}=await import("../assets/scripts/world/CampusMainAvenueLayout.ts");
const {PLAYGROUND_LAYOUT}=await import("../assets/scripts/world/PlaygroundLayout.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
const {createMapDestinations,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const {DORMITORY_BUILDINGS}=await import("../assets/scripts/world/CampusDormitoryLayout.ts");
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
test("avenue preserves mirrored planting except the north-west bed extended to the 121 passage",()=>{
  near(l.road.west,-197.005);near(l.road.east,-127.755);near(l.road.south-l.road.north,23.2);
  near(l.road.south,-98.92);near(l.corridor.south,-124.82);near(l.corridor.north,-127.82);
  assert.equal(l.planters.length,7);assert.equal(l.pines.length,2);assert.equal(l.bumps.length,3);
  assert.ok(l.road.south<-95.02&&l.corridor.south<l.road.north);
  for(let i=0;i<3;i++){
    const north=l.planters.filter(p=>p.id===`north-${i}`||p.id.startsWith(`north-${i}-`)),south=l.planters.find(p=>p.id===`south-${i}`)!;
    assert.equal(north.length,i===1?2:1);
    for(const p of north){near(p.north,l.corridor.south);near(p.south-p.north,1.6);near(l.road.north-p.south,1.1);near(p.north+south.south,2*l.roadZ);near(p.south+south.north,2*l.roadZ);}
    if(i===0){near(north[0].west,l.corridorCrossing.east);near(south.west,l.road.west+.02*(l.road.east-l.road.west));}
    else near(north[0].west,south.west);
    near(north[north.length-1].east,i===2?l.corridor.east:south.east);
    if(i===1){const ab=l.corridorCrossings.find(c=>c.id==='ab')!;near(north[0].east,ab.west);near(north[1].west,ab.east);}
  }
  const openingHalf=(l.corridorCrossing.east-l.corridorCrossing.west)/2;
  for(const b of boxes.filter(b=>b.name.startsWith("AvenuePlanter-north-0")))assert.ok(b.position[0]-b.size[0]/2>=l.cAccessX+openingHalf-1e-7,`${b.name} narrows 121 passage`);
});
test("road and promenade clear legacy stand geometry and maintain a full walking lane",()=>{
  for(const b of boxes.filter(b=>!b.name.includes("Ground"))){
    for(const old of PLAYGROUND_LAYOUT.collisions.filter(o=>o.position[1]+o.size[1]/2>.1)){
      const overlapX=b.position[0]+b.size[0]/2>old.position[0]-old.size[0]/2&&b.position[0]-b.size[0]/2<old.position[0]+old.size[0]/2;
      const overlapZ=b.position[2]+b.size[2]/2>old.position[2]-old.size[2]/2&&b.position[2]-b.size[2]/2<old.position[2]+old.size[2]/2;
      assert.ok(!(overlapX&&overlapZ),`${b.name} overlaps ${old.name}`);
    }
  }
  for(const b of boxes.filter(b=>b.position[1]-b.size[1]/2<2&&b.position[1]+b.size[1]/2>.35)){
    assert.ok(Math.abs(b.position[2]-l.corridorZ)-b.size[2]/2>.6,`${b.name} blocks central promenade lane`);
  }
  assert.ok(l.ground.south> -95.02,"paving must join rear stand support");
});
test("two equal steps at both ends meet the platform without gaps",()=>{
  for(const side of [-1,1]){
    const outer=boxes.find(b=>b.name===`AvenueStair-${side}-outer`)!,inner=boxes.find(b=>b.name===`AvenueStair-${side}-inner`)!;
    near(outer.position[1]+outer.size[1]/2,s.stepRiseM);near(inner.position[1]+inner.size[1]/2,s.platformHeightM);
    near(Math.abs(outer.position[0]-inner.position[0]),s.stepTreadM);
    const edge=side<0?l.corridor.west:l.corridor.east-2*s.stepTreadM;near(Math.abs(inner.position[0]-edge),s.stepTreadM/2);
  }
});
test("A facade, east promenade end and north planter stop on one boundary with inset stairs",()=>{
  const a=DORMITORY_BUILDINGS.find(b=>b.id==='A')!;near(l.corridor.east,a.east);
  for(const b of boxes.filter(b=>/AvenueCorridor|AvenueMarbleSeat|AvenueSeatBase|AvenueStair-1|AvenuePlanter-north/.test(b.name)))
    assert.ok(b.position[0]+b.size[0]/2<=a.east+1e-7,`${b.name} extends beyond A`);
  for(const p of l.planters.filter(p=>p.side==='north'))assert.ok(p.east<=a.east+1e-7);
  const outer=boxes.find(b=>b.name==='AvenueStair-1-outer')!,inner=boxes.find(b=>b.name==='AvenueStair-1-inner')!;
  near(outer.position[0]+outer.size[0]/2,a.east);near(inner.position[0]+inner.size[0]/2,outer.position[0]-outer.size[0]/2);
});
test("speed bumps have finite upward surfaces and a low step-friendly profile",()=>{
  for(const mesh of createAvenueBumpMeshes()){
    assert.ok(mesh.positions.every(Number.isFinite));
    near(Math.max(...mesh.positions.filter((_,i)=>i%3===1)),s.speedBumpHeightM);
    for(let i=0;i<mesh.indices.length;i+=3){
      const [a,b,c]=mesh.indices.slice(i,i+3).map(j=>mesh.positions.slice(j*3,j*3+3));
      assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0);
    }
  }
});
test("new map jumps land on dry traversable surfaces and preserve numbered reference points",()=>{
  const points=createMapDestinations(createCourtLayout());assert.equal(points[17].id,"stand-left-a");assert.equal(points[22].id,"room-middle");
  const destinations=points.filter(p=>p.group==="主干道与木廊");assert.equal(destinations.length,7);
  for(const d of destinations){
    assert.ok(isWithinMapWorld(d.position));
    for(const b of boxes.filter(b=>b.position[1]+b.size[1]/2>d.position.y-.8&&b.position[1]-b.size[1]/2<d.position.y+.8)){
      const dx=Math.max(Math.abs(d.position.x-b.position[0])-b.size[0]/2,0),dz=Math.max(Math.abs(d.position.z-b.position[2])-b.size[2]/2,0);
      assert.ok(Math.hypot(dx,dz)>.45,`${d.id} intersects ${b.name}`);
    }
  }
});
test("avenue art matches common layout and remains within the static geometry budget",async()=>{
  const bytes=await readFile('assets/resources/models/CampusMainAvenueVisual.glb'),m=JSON.parse(await readFile('tools/main-avenue-reference-manifest.json','utf8'));
  assert.equal(m.glbSha256,createHash('sha256').update(bytes).digest('hex'));assert.deepEqual(m.layout.layout,l);assert.deepEqual(m.layout.spec,s);
  assert.ok(bytes.length<12*1024*1024);assert.ok(m.meshBatches.length<=12);assert.ok(m.meshBatches.reduce((sum:number,b:{triangles:number})=>sum+b.triangles,0)<160000);
});
