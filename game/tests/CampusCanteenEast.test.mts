import assert from "node:assert/strict";
import test from "node:test";
import {registerHooks} from "node:module";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
registerHooks({resolve(specifier,context,nextResolve){if(context.parentURL?.includes('/assets/scripts/')&&specifier.startsWith('.')&&!specifier.endsWith('.ts'))return nextResolve(specifier+'.ts',context);return nextResolve(specifier,context);}});
const l=await import('../assets/scripts/world/CampusCanteenEastLayout.ts'),g=await import('../assets/scripts/world/CampusCanteenEastGeometry.ts');
const {CAMPUS_GROUND_REGIONS:infill}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {TEACHING_A_SITE_REGIONS:teachingGround}=await import('../assets/scripts/world/CampusTeachingASite.ts');
const {createMapDestinations,isWithinMapWorld}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const {CANTEEN_DOORS,CANTEEN_ORIGIN}=await import('../assets/scripts/world/CampusCanteenLayout.ts');
const near=(a:number,b:number,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const {CANTEEN_EAST_BOILER:b,CANTEEN_EAST_GARDEN:yard,CANTEEN_EAST_ROAD:road,CANTEEN_EAST_DOORS:doors,CANTEEN_EAST_PATHS:paths,CANTEEN_EAST_SHAPES:shapes}=l;
const blocked=(x:number,z:number)=>shapes.some(s=>s.collision&&s.kind==='box'&&s.position[1]+s.size[1]/2>.4&&s.position[1]-s.size[1]/2<2.0&&
  Math.abs(s.position[0]-x)<s.size[0]/2+.45&&Math.abs(s.position[2]-z)<s.size[2]/2+.45);
test('boiler-room door approaches remain clear through all four facades',()=>{
  assert.equal(doors.length,4);assert.equal(l.CANTEEN_EAST_WINDOWS.length,8);
  for(const d of doors){assert.ok(d.width>=2.4);for(let t=-1.5;t<=1.5;t+=.15)assert.ok(!blocked(d.x+d.inward[0]*t,d.z+d.inward[2]*t),d.id);}
  assert.equal(road.south-road.north,12);assert.equal(road.west,-41);
});
test('aligned garden has three connected entrances and leaves a full capsule clearance',()=>{
  near(yard.west,b.west);near(yard.east,b.east);assert.deepEqual(l.CANTEEN_EAST_ENTRANCES.map(e=>e.id),['north','south','west']);
  const main=paths[0].points,west=paths[1].points,junction=west.at(-1)!;
  assert.ok(main.some(p=>Math.hypot(p[0]-junction[0],p[1]-junction[1])<1e-7));
  near(main[0][1],yard.north);near(main.at(-1)![1],yard.south);near(west[0][0],yard.west);
  for(const path of paths)for(const p of path.points)assert.ok(!blocked(p[0],p[1]),`blocked garden route ${p}`);
  for(const e of l.CANTEEN_EAST_ENTRANCES)assert.ok(!blocked(e.x,e.z),e.id);
});
test('shoulder-height perimeter planting is taller than inner planting and avoids the path edges',()=>{
  const plants=l.CANTEEN_EAST_PLANTS,edges=plants.filter(p=>p.edge),inner=plants.filter(p=>!p.edge);
  assert.ok(edges.length>30&&inner.length>15);
  assert.ok(edges.every(p=>p.height>1.5&&p.height<1.6));assert.ok(inner.every(p=>p.height>.55&&p.height<.81));
  for(const p of plants)assert.ok(l.canteenEastPathDistance(p.x,p.z)>=l.CANTEEN_EAST_SPEC.pathWidth/2+p.radius+.3);
});
test('east-wall planters have person-height greenery and leave the entire east-door road open',()=>{
  const beds=l.CANTEEN_EAST_PLANTERS,plants=l.CANTEEN_EAST_STRIP_PLANTS;
  assert.equal(beds.length,2);assert.ok(plants.length>100);
  for(const plant of plants){
    near(plant.height,1.8);
    // Keep a small margin around the full foliage radius.
    const radius=plant.radius*1.05;
    assert.ok(beds.some(b=>plant.x-radius>b.west+.1&&plant.x+radius<b.east-.1&&plant.z-radius>b.north+.1&&plant.z+radius<b.south-.1));
  }
  const door=CANTEEN_DOORS.find(d=>d.id==='east')!,z=door.z+CANTEEN_ORIGIN.z;
  for(let x=-40.5;x<=-32;x+=.3)for(let along=road.north+.5;along<=road.south-.5;along+=.3)
    assert.ok(!blocked(x,along),`road blocked at ${x}, ${along}`);
  for(let x=-40.5;x<=-32;x+=.3)for(const offset of [-1.5,0,1.5])assert.ok(!blocked(x,z+offset),'east-door approach blocked');
  for(const bed of beds){
    assert.ok(bed.south<=road.north-.5||bed.north>=road.south+.5);
    assert.ok(blocked((bed.west+bed.east)/2,(bed.north+bed.south)/2),'planting can be walked through');
  }
});
test('grass and concrete cover the garden exactly once at ground level without an infill overlay',()=>{
  const surfaces=g.createCanteenEastSurfaces();let area=0;
  for(const surface of surfaces)for(let i=0;i<surface.indices.length;i+=3){
    const p=surface.indices.slice(i,i+3).map(n=>surface.positions.slice(n*3,n*3+3));assert.ok(p.every(v=>v[1]===0));
    const triangleArea=Math.abs((p[1][0]-p[0][0])*(p[2][2]-p[0][2])-(p[1][2]-p[0][2])*(p[2][0]-p[0][0]))/2;
    assert.ok(triangleArea>1e-10);area+=triangleArea;
  }
  near(area,(yard.east-yard.west)*(yard.south-yard.north)+(road.east-road.west)*(road.south-road.north),1e-5);
  for(const cut of [yard,road,b])for(const r of infill)assert.ok(r.west>=cut.east||r.east<=cut.west||r.north>=cut.south||r.south<=cut.north);
});
test('east-side destinations append after all 174 existing destinations with supported clear landings',()=>{
  const points=createMapDestinations(createCourtLayout());assert.ok(points.length>=174+l.CANTEEN_EAST_MAP_POINTS.length);
  assert.equal(points[173].id,'canteen-a-low-planter');
  for(const p of points.slice(174,174+l.CANTEEN_EAST_MAP_POINTS.length)){
    assert.equal(p.group,'食堂东侧');assert.ok(isWithinMapWorld(p.position));assert.ok(!blocked(p.position.x,p.position.z));
    assert.ok([yard,road,b,...infill,...teachingGround].some(r=>p.position.x>=r.west&&p.position.x<=r.east&&p.position.z>=r.north&&p.position.z<=r.south));
  }
});
test('exported east-side model matches source geometry and stays inside 16-bit batch limits',async()=>{
  const bytes=await readFile('assets/resources/models/CampusCanteenEastVisual.glb'),manifest=JSON.parse(await readFile('tools/canteen-east-reference-manifest.json','utf8'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);assert.equal(bytes.length,manifest.glbBytes);assert.ok(bytes.length<12*1024*1024);
  const batches=g.createCanteenEastBatches();assert.equal(manifest.triangles,batches.reduce((n,b)=>n+b.indices.length/3,0));
  for(const batch of batches){const n=batch.positions.length/3;assert.ok(n<50001);assert.ok(batch.indices.every(i=>i>=0&&i<n));}
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  for(const mesh of gltf.meshes)for(const p of mesh.primitives)assert.ok(gltf.accessors[p.attributes.POSITION].count<65536);
});
