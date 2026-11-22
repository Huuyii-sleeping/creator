import assert from "node:assert/strict";
import {test} from "node:test";
import {registerHooks} from "node:module";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
registerHooks({resolve(s,c,next){if(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts'))return next(s+'.ts',c);return next(s,c);}});
const l=await import('../assets/scripts/world/CampusTeachingALayout.ts');
const {TEACHING_A_SITE_EXCLUSIONS:exclusions,TEACHING_A_SITE_SHAPES:siteShapes,TEACHING_A_SITE_REGIONS:regions,TEACHING_A_LOCAL_GROUND_TILES:tiles}=await import('../assets/scripts/world/CampusTeachingASite.ts');
const {CANTEEN_EAST_ROAD:road,CANTEEN_EAST_BOILER:boiler,CANTEEN_EAST_GARDEN:garden,CANTEEN_EAST_MAP_POINTS}=await import('../assets/scripts/world/CampusCanteenEastLayout.ts');
const {CAMPUS_GROUND_REGIONS:infill}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {createMapDestinations,isWithinMapWorld}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const area=(b:{west:number;east:number;north:number;south:number})=>(b.east-b.west)*(b.south-b.north);
const overlaps=(a:typeof road,b:typeof road)=>a.west<b.east&&a.east>b.west&&a.north<b.south&&a.south>b.north;
test('A apron and road form one ground layer, with short collision triangles and no infill overlay',()=>{
  const bounds=l.TEACHING_A_GROUND_BOUNDS;
  const covered=exclusions.map(c=>({west:Math.max(bounds.west,c.west),east:Math.min(bounds.east,c.east),north:Math.max(bounds.north,c.north),south:Math.min(bounds.south,c.south)})).filter(b=>b.west<b.east&&b.north<b.south);
  assert.ok(Math.abs(regions.reduce((n,b)=>n+area(b),0)+covered.reduce((n,b)=>n+area(b),0)-area(bounds))<1e-7);
  assert.ok(regions.every(b=>exclusions.every(c=>!overlaps(b,c))));
  assert.ok(infill.every(b=>!overlaps(b,bounds)));
  assert.ok(Math.abs(tiles.reduce((n,b)=>n+area(b),0)-regions.reduce((n,b)=>n+area(b),0))<1e-7);
  assert.ok(tiles.every(b=>b.east-b.west<=8&&b.south-b.north<=8));
  for(let i=0;i<tiles.length;i++)for(let j=0;j<i;j++)assert.ok(!overlaps(tiles[i],tiles[j]));
});
test('authored teaching building and planters clear existing road, boiler and garden',()=>{
  for(const s of siteShapes.filter(s=>s.collision)){
    const m=s.mesh;
    for(let i=0;i<m.indices.length;i+=3){
      const points=m.indices.slice(i,i+3).map(n=>m.positions.slice(n*3,n*3+3));
      const x=points.map(p=>p[0]+l.TEACHING_A_ORIGIN.x),z=points.map(p=>p[2]+l.TEACHING_A_ORIGIN.z);
      const b={west:Math.min(...x),east:Math.max(...x),north:Math.min(...z),south:Math.max(...z)};
      for(const existing of [road,boiler,garden])assert.ok(!overlaps(b,existing),s.name);
    }
  }
});
test('all A map destinations append after existing destinations and fit the campus bounds',()=>{
  const points=createMapDestinations(createCourtLayout()),start=174+CANTEEN_EAST_MAP_POINTS.length;
  assert.equal(points.filter(p=>p.group==="教学A楼").length,l.TEACHING_A_DESTINATIONS.length);
  assert.equal(points[173].id,'canteen-a-low-planter');
  for(const [i,p] of l.TEACHING_A_DESTINATIONS.entries()){
    const d=points[start+i],[x,y,z]=l.teachingWorld([p.x,p.y,p.z]);
    assert.equal(d.id,`teaching-a-${p.id}`);assert.equal(d.group,'教学A楼');
    assert.deepEqual(d.position,{x,y:y+.98,z,yawDeg:p.yaw});assert.ok(isWithinMapWorld(d.position));
  }
});
test('main-campus visual reuses the approved A model while replacing its site terrain',async()=>{
  const bytes=await readFile('assets/resources/models/CampusTeachingAVisual.glb');
  const manifest=JSON.parse(await readFile('../models/teaching-a/model-manifest.json','utf8'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);assert.equal(bytes.length,manifest.bytes);
  const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.equal(gltf.nodes.filter((n:{name:string})=>/^TeachingA_-1_terrain_concrete_/.test(n.name)).length,1);
  assert.ok(gltf.nodes.some((n:{name:string})=>/^TeachingA_-1_terrain_leaf_/.test(n.name)));
});

test('expanded campus infill keeps its full area with short physics triangles',async()=>{
  const {tileGroundRegions}=await import('../assets/scripts/world/GroundSurfaceGeometry.ts');
  const tiled=tileGroundRegions(infill);
  assert.ok(tiled.every(b=>b.east-b.west<=8+1e-8&&b.south-b.north<=8+1e-8));
  assert.ok(Math.abs(tiled.reduce((n,b)=>n+area(b),0)-infill.reduce((n,b)=>n+area(b),0))<1e-6);
  const x=l.TEACHING_A_ORIGIN.x+32,z=l.TEACHING_A_GROUND_BOUNDS.south+4;
  const {TEACHING_B_SITE_REGIONS}=await import("../assets/scripts/world/CampusTeachingBLayout.ts");
  const {ROUND_PLANTER_LAYOUT}=await import("../assets/scripts/world/CampusRoundPlanterLayout.ts");
  assert.ok([...tiled,...TEACHING_B_SITE_REGIONS,...ROUND_PLANTER_LAYOUT.groundSections].some(b=>x>=b.west&&x<=b.east&&z>=b.north&&z<=b.south));
});

test('A stands tightly beside the existing rectangular park without a duplicate west planter',()=>{
  assert.equal(l.TEACHING_A_ORIGIN.x-l.TEACHING_A_SPEC.outerRadius-garden.east,2);
  const south=Math.max(...l.TEACHING_A_PASSAGE_OUTER_EDGE.map(p=>l.teachingWorld(p)[2]));
  assert.ok(Math.abs(south-garden.south)<1e-9);
  assert.ok(!siteShapes.some(s=>s.name.startsWith("SmallGarden")));
  assert.ok(siteShapes.some(s=>s.name==="PlanterWall"));
  assert.ok(road.east<=l.TEACHING_A_ORIGIN.x-l.TEACHING_A_SPEC.outerRadius);
  assert.equal(road.south-road.north,12);
});
