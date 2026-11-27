import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const g=await import('../assets/scripts/world/CampusOfficeDGardenLayout.ts');
const {OFFICE_D_FOOTPRINT:d,OFFICE_D_SITE_REGIONS}=await import('../assets/scripts/world/CampusOfficeDLayout.ts');
const {ROUND_PLANTER_LAYOUT:r,ROUND_PLANTER_SPEC:rs}=await import('../assets/scripts/world/CampusRoundPlanterLayout.ts');
const {createMapDestinations}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const b=g.OFFICE_D_GARDEN_BOUNDS,s=g.OFFICE_D_GARDEN_SPEC;
const area=(r:any)=>(r.east-r.west)*(r.south-r.north);
const overlap=(a:any,b:any)=>Math.max(0,Math.min(a.east,b.east)-Math.max(a.west,b.west))*Math.max(0,Math.min(a.south,b.south)-Math.max(a.north,b.north));
test('garden meets the D wall face and leaves the through road beside the round planter',()=>{
  // The closest point of this rectangle to the raised lawn is its northwest corner.
  const gap=Math.hypot(b.west-r.center.x,b.north-r.center.z)-rs.radiusM-rs.tileOuterProjectionM;
  assert.ok(gap>6,'west road must stay open between the garden and round planter');
  assert.ok(Math.abs(b.east-(d.west-.12))<1e-8,'no empty road strip along the D wall');
  assert.ok(b.south<d.north+21-3.6);
  assert.equal(OFFICE_D_SITE_REGIONS.reduce((sum,q)=>sum+overlap(q,b),0),0);
  assert.ok(g.OFFICE_D_GARDEN_ROUND_PAVING.every(q=>overlap(q,b)===0));
  assert.ok(Math.abs(r.groundSections.reduce((sum,q)=>sum+area(q),0)-g.OFFICE_D_GARDEN_ROUND_PAVING.reduce((sum,q)=>sum+area(q),0)-r.groundSections.reduce((sum,q)=>sum+overlap(q,b),0))<1e-7);
});
test('grass and pebble bedding partition the whole garden with upward level triangles',()=>{
  const ground=g.createOfficeDGardenGround();let total=0;
  for(const mesh of Object.values(ground)){
    for(let i=1;i<mesh.positions.length;i+=3)assert.equal(mesh.positions[i],0);
    for(let i=0;i<mesh.indices.length;i+=3){
      const [a,b,c]=mesh.indices.slice(i,i+3).map(k=>mesh.positions.slice(k*3,k*3+3));
      const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
      assert.ok(up>=-1e-10);total+=up/2;
    }
  }
  assert.ok(Math.abs(total-s.widthM*s.depthM)<1e-7);
});
test('all branches connect to the stone table area with a player-width route',()=>{
  const step=.1,w=Math.round(s.widthM/step)+1,h=Math.round(s.depthM/step)+1;
  const open=(x:number,z:number)=>x>=0&&x<w&&z>=0&&z<h&&g.officeDGardenPathField(x*step,z*step)>.26;
  const center=[Math.round(g.OFFICE_D_GARDEN_CENTER[0]/step),80],seen=new Set([center.join(',')]),queue=[center];
  for(let i=0;i<queue.length;i++)for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=queue[i][0]+dx,z=queue[i][1]+dz,key=`${x},${z}`;
    if(open(x,z)&&!seen.has(key)){seen.add(key);queue.push([x,z]);}
  }
  for(const route of g.OFFICE_D_GARDEN_PATHS)for(const p of [route[0],route[route.length-1]])
    assert.ok(seen.has(`${Math.round(p[0]/step)},${Math.round(p[1]/step)}`),p.join(','));
  assert.equal(g.OFFICE_D_GARDEN_STOOLS.length,4);
  const points=createMapDestinations(createCourtLayout());
  assert.equal(points[297].id,'office-d-west-garden');assert.equal(points[286].id,'office-d-entrance');
  const p=points[297].position;assert.ok(p.x>b.west&&p.x<b.east&&p.z>b.north&&p.z<b.south);
});
test('natural pebble tops stay embedded and wholly inside the paved network',()=>{
  const stones=g.createOfficeDGardenPebbles();assert.ok(stones.length>1500);
  assert.deepEqual(stones,g.createOfficeDGardenPebbles());
  for(const p of stones){const radius=Math.max(p.rx,p.rz);assert.ok(g.officeDGardenPathField(p.x,p.z)>=radius+.018);}
  for(const m of g.createOfficeDGardenPebbleMeshes()){
    assert.ok(m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<m.positions.length/3));
    for(let i=1;i<m.positions.length;i+=3)assert.ok(m.positions[i]>=0&&m.positions[i]<=.006);
  }
});
