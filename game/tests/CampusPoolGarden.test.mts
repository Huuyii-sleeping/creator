import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {registerHooks} from "node:module";
import test from "node:test";
registerHooks({resolve(specifier, context, nextResolve) {
  if (context.parentURL?.includes("/assets/scripts/") && specifier.startsWith(".") && !specifier.endsWith(".ts")) return nextResolve(`${specifier}.ts`, context);
  return nextResolve(specifier, context);
}});
const {POOL_GARDEN_LAYOUT:l, POOL_GARDEN_SPEC:s, POOL_GARDEN_BOXES:boxes, createGardenCollisionMeshes, gardenGroundMesh, isGardenPath} = await import("../assets/scripts/world/CampusPoolGardenLayout.ts");
const {ROUND_PLANTER_LAYOUT:round} = await import("../assets/scripts/world/CampusRoundPlanterLayout.ts");
const {createCourtLayout} = await import("../assets/scripts/world/CourtLayout.ts");
const {createMapDestinations, isWithinMapWorld} = await import("../assets/scripts/world/CampusMapModel.ts");
const {PLAYGROUND_LAYOUT} = await import("../assets/scripts/world/PlaygroundLayout.ts");
const {CAMPUS_MAP_REFERENCE} = await import("../assets/scripts/world/CampusMapReference.ts");

test("courtyard matches approved footprint and leaves the old six-metre car lane intact", () => {
  assert.equal(s.radiusM,20); assert.equal(s.waterDropM,.6); assert.equal(s.railingHeightM,1.1);
  assert.equal(l.site.east,round.extensionGround.west);
  assert.equal(l.site.south,createCourtLayout().outerBounds.north);
  assert.equal(l.entryStone.heightM,1.8); assert.equal(l.entryStone.widthM,3);
  assert.ok(Math.hypot(l.entryStone.x-l.center.x,l.entryStone.z-l.center.z)>l.pathOuterRadiusM);
});
test("ground has finite upward faces and a real 40m hole, rather than a floor hiding the water", () => {
  const m=gardenGroundMesh(), p=m.positions;
  assert.ok(p.every(Number.isFinite));
  let area=0;
  for(let i=0;i<m.indices.length;i+=3){
    const [a,b,c]=m.indices.slice(i,i+3).map(j=>p.slice(j*3,j*3+3));
    const cross=(u:number[],v:number[])=>u[0]*v[2]-u[2]*v[0];
    const ab=b.map((v,j)=>v-a[j]),ac=c.map((v,j)=>v-a[j]);
    const signed=cross(ab,ac); assert.ok(signed<0,"ground normal must face up"); area-=signed/2;
    const points=[a,b,c], signs=points.map((v,j)=>cross(points[(j+1)%3].map((x,k)=>x-v[k]),[l.center.x-v[0],0,l.center.z-v[2]]));
    assert.ok(!(signs.every(v=>v>=0)||signs.every(v=>v<=0)),"a floor triangle covers pond centre");
  }
  const expected=(l.site.east-l.site.west)*(l.site.south-l.site.north)-Math.PI*400;
  assert.ok(Math.abs(area-expected)<1,"ground must cover the entire rectangle outside pond");
  for(const m of createGardenCollisionMeshes())assert.ok(m.positions.every(Number.isFinite)&&m.indices.every(i=>i>=0&&i<m.positions.length/3));
});
test("both corridor sides use centred sheets with small side gaps and clear middle doorways", () => {
  for(const axis of ["south","west"]){
    const panels=boxes.filter(b=>b.name.startsWith(`PoolGardenCorridorSheet-${axis}`));
    const component=axis==="south"?0:2;
    const posts=boxes.filter(b=>b.name.startsWith(`PoolGardenCorridorPost-${axis}`));
    const door=l.corridorDoors.find(d=>d.id===axis)!;
    assert.ok(panels.some(p=>p.name.includes("-inner-"))&&panels.some(p=>p.name.includes("-outer-")));
    for(const panel of panels){
      const nearest=posts.map(p=>p.position[component]).sort((a,b)=>a-b);
      const left=nearest.filter(x=>x<panel.position[component]).at(-1)!;
      const right=nearest.find(x=>x>panel.position[component])!;
      const sheetLeft=panel.position[component]-panel.size[component]/2, sheetRight=panel.position[component]+panel.size[component]/2;
      if(panel.name.includes("-inner-")){
        assert.ok(sheetRight<=door.along-s.corridorDoorWidthM/2||sheetLeft>=door.along+s.corridorDoorWidthM/2,"sheet blocks pond doorway");
      }
      if(panel.name.startsWith("PoolGardenCorridorSheet-south-inner-0-")){
        assert.ok(sheetLeft>=l.corridor.x+s.corridorWidthM/2,"sheet closes the L-turn");
        continue;
      }
      assert.ok(Math.abs(sheetLeft-left-(right-sheetRight))<1e-8);
      assert.ok(panel.size[component]/(right-left)>=.79);
      assert.ok((right-sheetRight)/(right-left)<.11);
    }
  }
});
test("west corridor ends at the playground fence while the gate bypass stays open", () => {
  const boundary = CAMPUS_MAP_REFERENCE.entrances.find(e => e.number === 4)!.z;
  assert.equal(l.corridor.structureNorth, boundary);
  const structure = boxes.filter(b => /^PoolGardenCorridor(Roof|Post|Sheet)-west/.test(b.name));
  for (const b of structure) assert.ok(b.position[2] - b.size[2] / 2 >= boundary - 1e-8, `${b.name} protrudes past fence`);
  const roof = structure.find(b => b.name.includes("Roof"))!;
  assert.ok(Math.abs(roof.position[2] - roof.size[2] / 2 - boundary) < 1e-8);
  for (const side of [-1, 1]) {
    const front = structure.find(b => b.name === `PoolGardenCorridorPost-west-0-${side}`)!;
    assert.ok(Math.abs(front.position[2] - front.size[2] / 2 - boundary) < 1e-8);
  }
  // Keep the original approach around the six-metre open gate and the pond doorway.
  assert.equal(l.corridor.north, -94.6);
  assert.equal(l.corridorDoors[1].z, -62.55);
});
test("both pond doorways connect through dry paths with standing-capsule clearance",()=>{
  assert.equal(l.corridorDoors.length,2);
  assert.equal(l.corridorAccessPaths.length,2);
  const obstacles=[...boxes,...PLAYGROUND_LAYOUT.collisions].filter(b=>b.position[1]-b.size[1]/2<1.8&&b.position[1]+b.size[1]/2>.3);
  for(const [j,path] of l.corridorAccessPaths.entries()){
    const [a,b]=path.points,door=l.corridorDoors[j],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.15);
    assert.ok(door.inwardX===1||door.inwardZ===-1,"door must face garden");
    for(let i=0;i<=steps;i++){
      const x=a[0]+(b[0]-a[0])*i/steps,z=a[1]+(b[1]-a[1])*i/steps;
      assert.ok(isGardenPath(x,z));
      for(const o of obstacles){
        const angle=(("rotation" in o&&o.rotation?.[1])||0)*Math.PI/180,dx=x-o.position[0],dz=z-o.position[2];
        const lx=dx*Math.cos(angle)-dz*Math.sin(angle),lz=dx*Math.sin(angle)+dz*Math.cos(angle);
        const distance=Math.hypot(Math.max(Math.abs(lx)-o.size[0]/2,0),Math.max(Math.abs(lz)-o.size[2]/2,0));
        assert.ok(distance>.48,`${path.id} blocked by ${o.name}`);
      }
    }
    assert.ok(Math.hypot(b[0]-l.center.x,b[1]-l.center.z)>s.radiusM+s.copingWidthM+1.2);
  }
});
test("paths join the ring and both sides of the inscription slab allow walking", () => {
  for(const path of l.accessPaths){
    const end=path.points.at(-1)!; assert.ok(isGardenPath(end[0],end[1]));
    assert.ok(Math.hypot(end[0]-l.center.x,end[1]-l.center.z)-1.5>s.radiusM+.4);
  }
  for(const z of [l.entryStone.z-2,l.entryStone.z+2]) assert.ok(isGardenPath(l.entryStone.x,z));
  assert.ok(l.connector.east===l.site.west&&l.connector.north<l.corridor.north&&l.connector.south>l.corridor.north);
});
test("review jumps are on dry ground, inside campus and clear of the new obstacles", () => {
  const destinations=createMapDestinations(createCourtLayout()).filter(d=>d.group==="水池与走廊");
  assert.equal(destinations.length,8);
  for(const d of destinations){
    assert.ok(isWithinMapWorld(d.position));
    assert.ok(Math.hypot(d.position.x-l.center.x,d.position.z-l.center.z)>20.8);
    for(const b of boxes.filter(b=>b.position[1]-b.size[1]/2<1.8&&b.position[1]+b.size[1]/2>.3)){
      const dx=Math.max(Math.abs(d.position.x-b.position[0])-b.size[0]/2,0);
      const dz=Math.max(Math.abs(d.position.z-b.position[2])-b.size[2]/2,0);
      assert.ok(Math.hypot(dx,dz)>.45,`${d.id} intersects ${b.name}`);
    }
  }
});
test("corridor turns and its outside connection stay clear for a full-width player capsule",()=>{
  const c=l.corridor;
  const corners=[[c.east-1,c.z],[c.x,c.z],[c.x,c.north-.75],[-43.823445,c.north-.75],[-43.823445,-89.27]];
  const obstacles=[...boxes,...PLAYGROUND_LAYOUT.collisions].filter(b=>b.position[1]-b.size[1]/2<1.8&&b.position[1]+b.size[1]/2>.3);
  for(let j=1;j<corners.length;j++){
    const a=corners[j-1],b=corners[j],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.2);
    for(let i=0;i<=steps;i++){
      const x=a[0]+(b[0]-a[0])*i/steps,z=a[1]+(b[1]-a[1])*i/steps;
      for(const obstacle of obstacles){
        const dx=Math.max(Math.abs(x-obstacle.position[0])-obstacle.size[0]/2,0);
        const dz=Math.max(Math.abs(z-obstacle.position[2])-obstacle.size[2]/2,0);
        assert.ok(Math.hypot(dx,dz)>.48,`corridor route blocked by ${obstacle.name}`);
      }
    }
  }
});
test("three large willows match the marked grass positions and west crown spans playground and pond",()=>{
  assert.equal(l.willows.length,3);
  for(const t of l.willows){
    assert.ok(t.heightM>=18&&t.crownRadiusM>=17.5);
    assert.equal(isGardenPath(t.x,t.z,1.2),false,"willow roots must stay clear of paths");
    assert.ok(Math.hypot(t.x-l.center.x,t.z-l.center.z)>l.pathOuterRadiusM+1.2);
  }
  const west=l.willows[0];
  assert.ok(west.x-west.crownRadiusM<l.site.west-4,"willow must extend over playground");
  assert.ok(Math.hypot(west.x-l.center.x,west.z-l.center.z)-west.crownRadiusM<s.radiusM-2,"willow must extend over pond");
  assert.ok(s.willowLowestBranchM>2.7,"low shoots should not occupy character head height");
  const trunk=createGardenCollisionMeshes().find(m=>m.name.includes('Willow'))!;
  assert.ok(trunk.positions.every(Number.isFinite)&&trunk.indices.every(i=>i>=0&&i<trunk.positions.length/3));
});
test("exported garden uses the same metre-based layout and stays within Web geometry budget",async()=>{
  const bytes=await readFile('assets/resources/models/CampusPoolGardenVisual.glb');
  const manifest=JSON.parse(await readFile('tools/pool-garden-reference-manifest.json','utf8'));
  assert.equal(manifest.glbSha256,createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(manifest.layout.layout,l); assert.deepEqual(manifest.layout.spec,s);
  assert.equal(manifest.inscription,'blank');
  assert.ok(bytes.length<20*1024*1024); assert.ok(manifest.meshBatches.length<=16);
  assert.equal(manifest.willows.length,3);
  assert.ok(manifest.meshBatches.reduce((sum:number,b:{triangles:number})=>sum+b.triangles,0)<240000);
});
