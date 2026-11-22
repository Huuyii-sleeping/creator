import assert from "node:assert/strict";
import {test} from "node:test";
import {registerHooks} from "node:module";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes("/assets/scripts/")&&s.startsWith(".")&&!s.endsWith(".ts")?s+".ts":s,c);}});
const {INDOOR_GYM_SPEC:s,INDOOR_GYM_BOUNDS:b,INDOOR_GYM_ORIGIN:o,INDOOR_GYM_DESTINATIONS,createIndoorGymCollisions,createIndoorGymMapElements}=await import("../assets/scripts/world/CampusIndoorGymLayout.ts");
const {DORMITORY_BUILDINGS}=await import("../assets/scripts/world/CampusDormitoryLayout.ts");
const {CAMPUS_MAP_REFERENCE:ref}=await import("../assets/scripts/world/CampusMapReference.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
const {createMapDestinations,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const {createCampusMapSvg}=await import("../assets/scripts/world/CampusMapDrawing.ts");
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const boxes=createIndoorGymCollisions();
function blocks(x:number,z:number,floor=s.floorY,r=.45):boolean {
  return boxes.some(c=>{
    if(c.position[1]+c.size[1]/2<=floor+.06||c.position[1]-c.size[1]/2>=floor+1.8)return false;
    const dx=Math.max(0,Math.abs(x-c.position[0])-c.size[0]/2),dz=Math.max(0,Math.abs(z-c.position[2])-c.size[2]/2);
    return dx*dx+dz*dz<r*r-1e-8;
  });
}
test("gym uses approved campus footprint, retains the D gap and does not intrude into the playground",()=>{
  const d=DORMITORY_BUILDINGS.find(v=>v.id==="D")!;
  close(b.west,d.west);close(b.east,d.east);close(b.south,ref.grounds[1].south-12);
  close(b.east-b.west,19.6);close(b.south-b.north,70);assert.ok(b.north-d.south>6.5);
  assert.ok(b.east<ref.grounds[0].west-5);
});
test("scheme B keeps two N/S full courts and frees the west aisle by turning all benches N/S",()=>{
  assert.deepEqual(s.courtNorths,[9,40]);close(s.courtLengthM,26);close(s.courtWidthM,12);
  assert.equal(boxes.filter(c=>c.name.startsWith("Gym-HoopBase-")).length,4);
  const benches=boxes.filter(c=>c.name.startsWith("Gym-Bench-"));assert.equal(benches.length,6);
  for(const c of benches){assert.ok(c.size[2]>c.size[0]);close(c.position[0],18.75);}
  const westEdge=s.courtCenterX-s.courtWidthM/2;
  assert.ok(westEdge-(2.95+.07)>1.9);
  for(const x of [4,17.8])for(let z=6;z<68;z+=.1)assert.ok(!blocks(x,z),`aisle blocked at ${x},${z}`);
});
test("both stair flights are monotonic 15cm steps and meet the platform at the north door",()=>{
  for(const side of [-1,1]){
    const stairs=boxes.filter(c=>c.name.startsWith(`Gym-Stair-${side}-`));assert.equal(stairs.length,7);
    for(const [i,c] of stairs.entries()){
      close(c.position[1]+c.size[1]/2,(i+1)*.15);close(c.size[0],.3);
      if(i)close(Math.abs(c.position[0]-stairs[i-1].position[0]),.3);
    }
    close(stairs.at(-1)!.position[1]+stairs.at(-1)!.size[1]/2,s.floorY);
  }
  assert.ok(!blocks(9.8,2.75));assert.ok(!blocks(9.8,4));
  for(const x of [3,16])assert.ok(blocks(x,4));
});
test("three equipment rooms admit the capsule and have reachable map points; south door/windows are sealed",()=>{
  for(const [a,b] of s.roomSpans){
    const z=(a+b)/2;
    for(let x=4;x>=2.3;x-=.05)assert.ok(!blocks(x,z),`equipment doorway ${z} at ${x}`);
    for(let zz=z;zz<=z+1.4;zz+=.05)assert.ok(!blocks(2.3,zz),`equipment interior ${zz}`);
  }
  for(const p of INDOOR_GYM_DESTINATIONS)assert.ok(!blocks(p.x,p.z,p.y),p.id);
  assert.equal(s.southDoor.interactive,false);assert.ok(blocks(17.8,69.8));assert.ok(blocks(19.45,26));
});
test("map appends the gym after the 301 existing destinations and renders the same footprint at both sizes",()=>{
  const court=createCourtLayout(),points=createMapDestinations(court),gym=points.filter(p=>p.group==="室内篮球馆");
  assert.equal(points[300].id,"staff-parking-aisle");assert.equal(points[301].id,"indoor-gym-north-approach");
  assert.equal(gym.length,9);assert.ok(gym.every(p=>isWithinMapWorld(p.position)));
  for(const p of gym)assert.ok(!blocks(p.position.x-o.x,p.position.z-o.z,p.position.y-.98),p.id);
  for(const mini of [false,true])assert.ok(createCampusMapSvg(court,points,mini).includes(createIndoorGymMapElements()));
});
test("production GLB is batched, shares the exported runtime layout and contains no reference-only surroundings",async()=>{
  const bytes=await readFile("assets/resources/models/CampusIndoorGymVisual.glb");
  const manifest=JSON.parse(await readFile("tools/indoor-gym-reference-manifest.json","utf8"));
  assert.equal(manifest.modelSha256,createHash("sha256").update(bytes).digest("hex"));
  const layout=await readFile("tools/indoor-gym-layout.json");assert.equal(manifest.layoutSha256,createHash("sha256").update(layout).digest("hex"));
  const data=JSON.parse(layout.toString());assert.deepEqual(data.spec,s);assert.deepEqual(data.collisions,boxes);
  assert.equal(bytes.toString("utf8",0,4),"glTF");
  const gltf=JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12)));
  assert.ok(gltf.meshes.length<=20);assert.equal(gltf.cameras,undefined);
  assert.ok(gltf.nodes.every((n:{name?:string})=>!n.name||/^IndoorGym_/.test(n.name)));
  assert.ok(gltf.nodes.some((n:{name?:string})=>n.name==="IndoorGym_glass"));
});
