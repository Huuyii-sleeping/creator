import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const d=await import('../assets/scripts/world/CampusOfficeDLayout.ts');
const c=await import('../assets/scripts/world/CampusTeachingCLayout.ts');
const {CAMPUS_GROUND_REGIONS}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {createMapDestinations,isWithinMapWorld}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const data=JSON.parse(await readFile('assets/resources/layouts/OfficeDPhysics.json','utf8'));
const overlap=(a:any,b:any)=>a.west<b.east&&a.east>b.west&&a.north<b.south&&a.south>b.north;
function contains(mesh:any,x:number,z:number,y:number):boolean {
  if(mesh.collision===false)return false;
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map((k:number)=>mesh.positions.slice(k*3,k*3+3));
    if(![a,b,c].every(v=>Math.abs(v[1]-y)<1e-5))continue;
    const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(det)<1e-9)continue;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det;
    const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)return true;
  }return false;
}
test('D follows C east, preserves its round-lawn position, faces west and owns ground once',()=>{
  assert.equal(d.OFFICE_D_ORIGIN.x,c.TEACHING_C_ORIGIN.x);
  assert.ok(Math.abs(d.OFFICE_D_NORTH-(c.TEACHING_C_ORIGIN.z+c.TEACHING_C_SPEC.straightLengthM/2+24)-16)<1e-8);
  assert.ok(Math.abs(d.OFFICE_D_ORIGIN.z+29.6)<1e-8);
  assert.equal(data.spec.mainEntrance,'west center');assert.equal(data.spec.floors,3);
  assert.ok(CAMPUS_GROUND_REGIONS.every(r=>!overlap(r,d.OFFICE_D_GROUND_BOUNDS)));
  assert.ok(d.OFFICE_D_SITE_REGIONS.every(r=>!overlap(r,d.OFFICE_D_FOOTPRINT)));
  for(let i=1;i<d.createOfficeDSiteGround().positions.length;i+=3)assert.equal(d.createOfficeDSiteGround().positions[i],0);
});
test('D model and physics have the same source and offices have working door leaves',async()=>{
  const asset=await readFile('assets/resources/models/CampusOfficeDVisual.glb');
  assert.deepEqual(asset,await readFile('../models/office-d/CampusOfficeDVisual.glb'));
  assert.equal(createHash('sha256').update(asset).digest('hex'),data.sourceSha256);
  assert.equal(data.rooms.length,53);assert.equal(data.doors.length,55);
  for(const r of data.rooms)assert.equal(data.doors.filter((l:any)=>l.label===r.id).length,1);
  const main=data.doors.filter((l:any)=>l.label==='MainEntrance');assert.equal(main.length,2);
  assert.ok(main.every((l:any)=>Math.abs(l.position[0]+22)<1e-5&&Math.abs(l.center[2])>.89));
  assert.ok(main[0].center[2]*main[1].center[2]<0,'double leaves hinge at opposite jambs');
});
test('D has a clear three-storey atrium, a solid pool rim and decorative flowers, foliage and fish',()=>{
  for(const y of [3.68,7.28])assert.ok(!data.batches.some((m:any)=>contains(m,0,0,y)));
  assert.ok(data.batches.some((m:any)=>m.name==='GlassRoof_roofglass'&&m.collision));
  assert.ok(data.batches.some((m:any)=>m.name==='CentralFlowerFishPool_poolstone'&&m.collision));
  for(const mat of ['flowerpink','flowerred','floweryellow','flowerpurple','leaf','leaflight','fishorange','fishwhite','fishred'])
    assert.ok(data.batches.some((m:any)=>m.material===mat&&m.collision===false),mat);
  assert.deepEqual(data.spec.pool.centerM,[0,0]);assert.equal(data.spec.pool.fishCount,6);
});
test('D map appends after existing destinations and all landing points have actual floors',()=>{
  const all=createMapDestinations(createCourtLayout()),points=all.filter(p=>p.group==='办公D楼');
  assert.equal(all.findIndex(p=>p.group==='办公D楼'),286);assert.equal(points.length,11);
  for(const [i,p]of d.OFFICE_D_DESTINATIONS.entries()){
    assert.ok(isWithinMapWorld(points[i].position));
    if(p.y>0)assert.ok(data.batches.some((m:any)=>contains(m,p.x,p.z,p.y)),p.label);
  }
});
test('both compact D stairs have each tread and upper floor holes clear for the capsule',()=>{
  for(const st of data.spec.staircases)for(let f=0;f<2;f++){
    const y=.08+f*3.6,s=st.sign,cy=st.centerNorthM;
    for(let i=0;i<10;i++){
      const h=y+(i+1)*.18,u=.65+(i+.5)*.3;
      assert.ok(data.batches.some((m:any)=>contains(m,s*(13.8+u),-(cy-1.05),h)),`${st.id} ${f} tread ${i}`);
      const h2=y+1.8+(i+1)*.18,u2=.65+(9-i+.5)*.3;
      assert.ok(data.batches.some((m:any)=>contains(m,s*(13.8+u2),-(cy+1.05),h2)));
    }
    assert.ok(!data.batches.some((m:any)=>m.name===`${st.sign<0?'W':'E'}_${f+1}_slab`&&contains(m,s*16.5,-(cy-1.05),y+3.6)),'slab must not cap lower flight');
    // Return flight underside is a thin slope, not a solid block filling the stairs below.
    assert.ok(!data.batches.some((m:any)=>contains(m,s*16.5,-(cy+1.05),y+3.6)));
  }
});
