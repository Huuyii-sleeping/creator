import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const l=await import('../assets/scripts/world/CampusRockeryPondLayout.ts');
const {createRockeryPondGeometry}=await import('../assets/scripts/world/CampusRockeryPondGeometry.ts');
const {CAMPUS_GROUND_REGIONS}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {createMapDestinations}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const {createNorthBoundaryWall}=await import('../assets/scripts/world/CampusEastBoundaryLayout.ts');
const {CAMPUS_WORLD_BOUNDS}=await import('../assets/scripts/world/CampusWorldBounds.ts');
const {TEACHING_B_ORIGIN}=await import('../assets/scripts/world/CampusTeachingBLayout.ts');
const data=createRockeryPondGeometry();
function floorHeights(g:{positions:number[];indices:number[]},x:number,z:number):number[]{
  const result:number[]=[];
  for(let i=0;i<g.indices.length;i+=3){
    const [a,b,c]=g.indices.slice(i,i+3).map(k=>g.positions.slice(k*3,k*3+3));
    const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(det)<1e-9)continue;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
    if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)result.push(u*a[1]+v*b[1]+(1-u-v)*c[1]);
  }return result;
}
function shrubBlocked(x:number,z:number):boolean {
  return l.ROCKERY_POND_SHRUB_COLLISIONS.some(b=>Math.hypot(Math.max(0,Math.abs(x-b.position[0])-b.size[0]/2),Math.max(0,Math.abs(z-b.position[2])-b.size[2]/2))<.45-1e-5);
}
test('both southern entrances and the full inner loop clear the actual .9m character',()=>{
  const check=(x:number,z:number)=>{
    assert.ok(!shrubBlocked(x,z),`shrub blocks capsule ${x},${z}`);
    for(const [dx,dz]of [[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45]])
      assert.ok(floorHeights(data.collision.get('DryGround')!,x+dx,z+dz).some(y=>Math.abs(y)<1e-7),`missing level ground at ${x+dx},${z+dz}`);
  };
  for(const e of l.ROCKERY_POND_ENTRANCES){
    for(let z=4;z>=1.95;z-=.05){
      assert.ok(!shrubBlocked(e.x,z),`${e.id} entry blocked`);
      if(z<3.3)for(const dx of [-.2,0,.2])check(e.x+dx,z);
    }
  }
  for(let i=0;i<360;i++){const t=i*Math.PI/180;check(...l.pondWalkPoint(t));}
});
test('inner ground stays at grade, basin is recessed and water has no walkable collision',()=>{
  assert.ok(floorHeights(data.collision.get('DryGround')!,0,2.35).every(y=>y===0));
  for(const [x,z]of [[-2.3,0],[2.3,0],[0,1.3]]){
    assert.equal(floorHeights(data.collision.get('DryGround')!,x,z).length,0,'dry ground must not cover water');
    assert.ok(Math.max(...floorHeights(data.collision.get('BasinFloor')!,x,z))<-.3);
    const w=l.rockeryPondWorld([x,z]);
    assert.ok(!CAMPUS_GROUND_REGIONS.some(b=>w.x>b.west&&w.x<b.east&&w.z>b.north&&w.z<b.south),'campus infill must not fill basin');
  }
  assert.ok(!data.collision.has('water'));
  for(const key of ['paving','water'] as const)assert.ok(data.visual.get(key)!.normals.filter((_,i)=>i%3===1).every(y=>y>.99));
});
test('small north-site footprint fits inside the wall and preserves the road behind B',()=>{
  const p=l.ROCKERY_POND_WATER_POLYGON,xs=p.map(p=>p[0]),zs=p.map(p=>p[1]);
  const length=Math.max(...xs)-Math.min(...xs),width=Math.max(...zs)-Math.min(...zs);
  assert.ok(Math.abs(length-6.4)<1e-8&&Math.abs(width-3.2)<1e-8);assert.ok(Math.abs(length/width-2)<1e-8);
  // Rounded end retains more than half its width near the tip, unlike a pointed lens.
  assert.ok(p.some(([x,z])=>x>2.8&&z>.8));
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length];assert.ok((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])>0,'basin must stay convex for ground subtraction');}
  const wall=createNorthBoundaryWall(CAMPUS_WORLD_BOUNDS);
  assert.ok(l.ROCKERY_POND_BOUNDS.north>wall.position[2]+wall.size[2]/2+.4);
  assert.ok(TEACHING_B_ORIGIN.z-32-l.ROCKERY_POND_BOUNDS.south>8);
});
test('map retains old numbering and appends safe pond entry and waterside destinations',()=>{
  const all=createMapDestinations(createCourtLayout()),newPoints=all.filter(p=>p.group==='假山水潭');
  assert.equal(all[310].id,'hot-water-house-east-taps');assert.equal(all[312].id,'teaching-bridge-ab');
  assert.equal(newPoints.length,3);assert.equal(all[314].id,'rockery-pond-southwest');
  for(const p of newPoints){const x=p.position.x-l.ROCKERY_POND_ORIGIN.x,z=p.position.z-l.ROCKERY_POND_ORIGIN.z;assert.ok(!shrubBlocked(x,z));assert.ok(floorHeights(data.collision.get('DryGround')!,x,z).length);}
  assert.match(l.createRockeryPondMapElements(),/data-pond-entry="southwest"/);assert.match(l.createRockeryPondMapElements(),/data-pond-entry="southeast"/);
});
test('rockery, greenery and floating leaves are bounded finite batches',()=>{
  assert.ok(data.visual.size<=14);
  for(const g of [...data.visual.values(),...data.collision.values()]){
    assert.ok(g.positions.every(Number.isFinite));assert.equal(g.normals.length,g.positions.length);
    assert.ok(g.indices.every(i=>Number.isInteger(i)&&i>=0&&i<g.positions.length/3));assert.ok(g.positions.length/3<65535);
  }
  assert.ok(data.visual.get('duckweed')!.indices.length>1000);
  const rock=[...data.visual.entries()].filter(([k])=>k.startsWith('rock')).flatMap(([,g])=>g.positions.filter((_,i)=>i%3===1));
  assert.ok(Math.max(...rock)<2.3&&Math.max(...rock)>2);
  const firstShrub=l.ROCKERY_POND_SHRUBS.find(p=>p.index%3===0)!,leaves=data.visual.get('leaf')!;
  for(let i=0;i<90;i+=3){
    const d=[leaves.positions[i]-firstShrub.x,leaves.positions[i+1]-firstShrub.height*.48,leaves.positions[i+2]-firstShrub.z];
    assert.ok(d.reduce((sum,v,j)=>sum+v*leaves.normals[i+j],0)>0,'foliage normals must face outward');
  }
});
