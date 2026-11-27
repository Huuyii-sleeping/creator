import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const l=await import('../assets/scripts/world/CampusNorthEastPlantingLayout.ts');
const {createNorthEastPlantingGeometry}=await import('../assets/scripts/world/CampusNorthEastPlantingGeometry.ts');
const {ROCKERY_POND_ORIGIN:o,ROCKERY_POND_ENTRANCES,pondWalkPoint}=await import('../assets/scripts/world/CampusRockeryPondLayout.ts');
const {EAST_BOUNDARY_INNER_X,createNorthBoundaryWall}=await import('../assets/scripts/world/CampusEastBoundaryLayout.ts');
const {CAMPUS_WORLD_BOUNDS}=await import('../assets/scripts/world/CampusWorldBounds.ts');
const {TEACHING_C_PLAZA,TEACHING_C_PLAZA_ENTRANCES}=await import('../assets/scripts/world/CampusTeachingCLandscapeLayout.ts');
const {createCampusMapSvg}=await import('../assets/scripts/world/CampusMapDrawing.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const e=l.NORTH_EAST_PLANTING_EAST_RETURN,b=l.NORTH_EAST_PLANTING_BOUNDS,s=l.NORTH_EAST_PLANTING_SPEC,boxes=l.createNorthEastPlantingCollisions();
const batches=createNorthEastPlantingGeometry();
const blocked=(x:number,z:number)=>boxes.filter(c=>!c.name.includes('Curb')).some(c=>Math.hypot(
  Math.max(0,Math.abs(x-c.position[0])-c.size[0]/2),Math.max(0,Math.abs(z-c.position[2])-c.size[2]/2))<.45-1e-7);
test('bed fills the approved strip between pond, north wall, east wall and C plaza',()=>{
  const wall=createNorthBoundaryWall(CAMPUS_WORLD_BOUNDS);
  assert.ok(Math.abs(b.north-wall.position[2]-wall.size[2]/2)<1e-7);
  assert.equal(b.east,EAST_BOUNDARY_INNER_X);assert.equal(b.south,TEACHING_C_PLAZA.north);assert.equal(b.west,o.x+4.5);
  assert.ok(b.south-b.north>6&&b.south-b.north<7);
  assert.equal(s.curbHeightM,.12);assert.ok(s.soilTopM<.05);
  for(const c of boxes){assert.ok(c.position[0]-c.size[0]/2>=b.west-1e-7);assert.ok(c.position[0]+c.size[0]/2<=b.east+1e-7);
    assert.ok(c.position[2]-c.size[2]/2>=b.north-1e-7);assert.ok(c.position[2]+c.size[2]/2<=e.south+1e-7);}
});
test('three 17m pines have equal spacing and their crowns remain inside the wall',()=>{
  assert.equal(l.NORTH_EAST_PINES.length,3);
  const xs=[b.west,...l.NORTH_EAST_PINES.map(p=>p.x),b.east],span=(b.east-b.west)/4;
  for(let i=1;i<xs.length;i++)assert.ok(Math.abs(xs[i]-xs[i-1]-span)<1e-7);
  for(const p of l.NORTH_EAST_PINES){assert.equal(p.heightM,17);assert.ok(p.z-p.radiusM>b.north);assert.ok(p.z+p.radiusM<b.south);}
  const pine=batches.filter(g=>g.material==='leafDark').flatMap(g=>g.mesh.positions.filter((_,i)=>i%3===1));
  assert.ok(Math.abs(Math.max(...pine)-17)<1e-7);
});
test('planting leaves pond entrances, complete inner loop and south-side approaches clear for the capsule',()=>{
  for(const e of ROCKERY_POND_ENTRANCES)for(let z=1.95;z<=4.5;z+=.1)assert.ok(!blocked(o.x+e.x,o.z+z));
  for(let i=0;i<360;i++){const [x,z]=pondWalkPoint(i*Math.PI/180);assert.ok(!blocked(o.x+x,o.z+z),`pond loop at ${i}`);}
  for(let x=b.west-1;x<e.west-.6;x+=.25)assert.ok(!blocked(x,b.south+.6));
  // The northwest plaza entrance remains reachable from its western side.
  const entry=TEACHING_C_PLAZA_ENTRANCES[0];
  for(const [x,z]of entry)assert.ok(!blocked(x,z+.5));
});
test('foliage is batched below the Cocos index limit, finite and outside both walls',()=>{
  assert.ok(batches.length<24);
  for(const {mesh:g}of batches){
    assert.ok(g.positions.length/3<=48000);assert.equal(g.positions.length,g.normals.length);assert.ok(g.positions.every(Number.isFinite));
    assert.ok(g.indices.every(i=>Number.isInteger(i)&&i>=0&&i<g.positions.length/3));
    for(let i=0;i<g.positions.length;i+=3){assert.ok(g.positions[i]>=b.west-1e-6&&g.positions[i]<=b.east+1e-6);
      assert.ok(g.positions[i+2]>=b.north-1e-6&&g.positions[i+2]<=e.south+1e-6);}
    // Face winding agrees with its outward normal (avoids dark, inside-out foliage).
    for(let i=0;i<g.indices.length;i+=3){const [a,c,d]=g.indices.slice(i,i+3).map(i=>i*3);
      const u=[0,1,2].map(k=>g.positions[c+k]-g.positions[a+k]),v=[0,1,2].map(k=>g.positions[d+k]-g.positions[a+k]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      assert.ok(n.reduce((sum,x,k)=>sum+x*g.normals[a+k],0)>=-1e-8);}
  }
});
test('full and mini maps both include the continuous bed and exactly three pine markers',()=>{
  for(const mini of [false,true]){const svg=createCampusMapSvg(createCourtLayout(),[],mini);assert.match(svg,/data-north-east-planting/);assert.equal((svg.match(/data-tall-pine=/g)||[]).length,3);}
});

test('east return joins the main bed and stops flush with the plaza south edge without occupying paving',()=>{
  assert.equal(e.west,TEACHING_C_PLAZA.east);assert.equal(e.east,EAST_BOUNDARY_INNER_X);
  assert.equal(e.north,b.south);assert.equal(e.south,TEACHING_C_PLAZA.south);
  assert.ok(blocked((e.west+e.east)/2,(e.north+e.south)/2));
  for(let z=e.north+.6;z<=e.south;z+=.2)assert.ok(!blocked(e.west-.6,z),'plaza east paving stays clear');
  for(let x=e.west-.6;x<e.east-.6;x+=.2)assert.ok(!blocked(x,e.south+.6),'south side stays open');
  for(const c of l.NORTH_EAST_PLANTING_CURBS)assert.ok(!(c.size[0]>1&&Math.abs(c.position[2]-e.north)<.2&&c.position[0]+c.size[0]/2>e.west+.01),'no curb across shared join');
  assert.match(l.createNorthEastPlantingMapElements(),/data-planting-east-return/);
});
