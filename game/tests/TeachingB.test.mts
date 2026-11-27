import assert from "node:assert/strict";
import {test} from "node:test";
import {registerHooks} from "node:module";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
registerHooks({resolve(s,c,next){if(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts'))return next(s+'.ts',c);return next(s,c);}});
const b=await import('../assets/scripts/world/CampusTeachingBLayout.ts');
const a=await import('../assets/scripts/world/CampusTeachingALayout.ts');
const {CAMPUS_GROUND_REGIONS}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {createMapDestinations,isWithinMapWorld}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const data=JSON.parse(await readFile('assets/resources/layouts/TeachingBPhysics.json','utf8'));
const overlap=(a:any,b:any)=>a.west<b.east&&a.east>b.west&&a.north<b.south&&a.south>b.north;
test('B visual and physics use the approved standalone asset and all 80 door leaves',async()=>{
  const original=await readFile('../models/teaching-b/CampusTeachingBVisual.glb');
  const main=await readFile('assets/resources/models/CampusTeachingBVisual.glb');
  assert.deepEqual(main,original);assert.equal(createHash('sha256').update(main).digest('hex'),data.sourceSha256);
  assert.equal(data.doors.length,80);assert.equal(data.rooms.length,56);
  assert.equal(new Set(data.doors.map((d:any)=>d.id)).size,80);
  assert.ok(data.doors.every((d:any)=>d.width>0.9&&d.width<1.31&&Math.abs(d.angle)===95));
  assert.ok(data.batches.every((v:any)=>!v.name.startsWith('Door_')&&v.name!=='Courtyard_yard'));
});
test('B centre aligns east/west with A with the widened A/B road',async()=>{
  const {CAMPUS_ENTRANCE_AXIS_X,CAMPUS_ENTRANCE_LAYOUT:entrance}=await import('../assets/scripts/world/CampusEntranceLayout.ts');
  const {ROUND_PLANTER_LAYOUT:round}=await import('../assets/scripts/world/CampusRoundPlanterLayout.ts');
  assert.ok(Math.abs(b.TEACHING_B_ORIGIN.x-82.71)<1e-8);
  assert.equal(round.center.x,CAMPUS_ENTRANCE_AXIS_X);
  assert.ok(Math.abs(round.center.x-(entrance.vehicle.west+entrance.guard.west)/2)<1e-9);
  assert.equal(b.TEACHING_B_ORIGIN.z,a.TEACHING_A_ORIGIN.z);
  const t=Math.SQRT2-1,o=b.TEACHING_B_ORIGIN;
  const polygon=[[-t,-1],[t,-1],[1,-t],[1,t],[t,1],[-t,1],[-1,t],[-1,-t]].map(([x,z])=>[o.x+x*32,o.z+z*32]);
  const distances=polygon.map((p,i)=>{
    const q=polygon[(i+1)%8],dx=q[0]-p[0],dz=q[1]-p[1];
    const f=Math.max(0,Math.min(1,((a.TEACHING_A_ORIGIN.x-p[0])*dx+(a.TEACHING_A_ORIGIN.z-p[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(p[0]+f*dx-a.TEACHING_A_ORIGIN.x,p[1]+f*dz-a.TEACHING_A_ORIGIN.z)-28;
  });
  assert.ok(Math.min(...distances)>6.6,'clear passage between A and B exterior walls');
  assert.ok(o.x-10.35>a.TEACHING_A_ORIGIN.x+28,'southern stairs and side beds clear A');
});
test('relocated B retains exactly one continuous site surface with A and campus ground',()=>{
  assert.ok(b.TEACHING_B_SITE_REGIONS.every(r=>!overlap(r,a.TEACHING_A_GROUND_BOUNDS)));
  assert.ok(CAMPUS_GROUND_REGIONS.every(r=>!overlap(r,b.TEACHING_B_GROUND_BOUNDS)));
  const all=[a.TEACHING_A_GROUND_BOUNDS,...b.TEACHING_B_SITE_REGIONS,...CAMPUS_GROUND_REGIONS];
  const bounds=b.TEACHING_B_GROUND_BOUNDS;
  for(let x=bounds.west+.371;x<bounds.east;x+=2)for(let z=bounds.north+.371;z<bounds.south;z+=2){
    const owners=all.filter(r=>x>r.west&&x<r.east&&z>r.north&&z<r.south);
    assert.equal(owners.length,1,`${x},${z}`);
  }
});
test('horizontal B physics triangles have no edge longer than eight metres',()=>{
  for(const batch of data.batches){
    assert.equal(batch.positions.length,batch.normals.length);
    assert.ok(batch.positions.every(Number.isFinite));
    for(let i=0;i<batch.indices.length;i+=3){const vs=batch.indices.slice(i,i+3).map((k:number)=>batch.positions.slice(k*3,k*3+3));
      if(Math.max(...vs.map((v:number[])=>v[1]))-Math.min(...vs.map((v:number[])=>v[1]))>1e-5)continue;
      for(let j=0;j<3;j++)assert.ok(Math.hypot(...vs[j].map((v:number,k:number)=>v-vs[(j+1)%3][k]))<=8.00001,batch.name);
    }
  }
});
test('B map locations append after A without renumbering A or earlier destinations',()=>{
  const all=createMapDestinations(createCourtLayout()),points=all.filter(p=>p.group==='教学B楼');
  assert.equal(points.length,12);assert.equal(all[all.findIndex(p=>p.group==='教学B楼')-1].group,'教学A楼');
  for(const [i,p]of b.TEACHING_B_DESTINATIONS.entries()){
    const w=b.teachingBWorld(p);assert.deepEqual(points[i].position,{...w,y:w.y+.98,yawDeg:p.yaw});assert.ok(isWithinMapWorld(points[i].position));
  }
  assert.match(b.createTeachingBMapElements(),/教学 B · 4层/);
});

test('B grand stair underpass has full-height east/west clearance with continuous treads above',()=>{
  const tunnel=data.grandStairUnderpass;assert.deepEqual(tunnel,b.TEACHING_B_STAIR_UNDERPASS);
  const batches=data.batches.filter((v:any)=>v.name.startsWith('SouthGrandStair_'));
  // Intersect triangles with horizontal east/west rays through head and body height.
  const ray=(z:number,y:number)=>{
    let hits=0;
    for(const batch of batches)for(let i=0;i<batch.indices.length;i+=3){
      const vs=batch.indices.slice(i,i+3).map((k:number)=>batch.positions.slice(k*3,k*3+3));
      const [a,c,d]=vs,e1=c.map((v:number,k:number)=>v-a[k]),e2=d.map((v:number,k:number)=>v-a[k]);
      const det=e1[2]*e2[1]-e1[1]*e2[2];if(Math.abs(det)<1e-9)continue;
      const dy=y-a[1],dz=z-a[2],u=(dz*e2[1]-dy*e2[2])/det,v=(e1[2]*dy-e1[1]*dz)/det;
      if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)hits++;
    }return hits;
  };
  for(let z=tunnel.northZ+.1;z<tunnel.southZ;z+=.19)for(const y of [.1,.9,1.8,1.98])assert.equal(ray(z,y),0,`blocked at ${z},${y}`);
  assert.equal(ray(tunnel.northZ-.1,1.8),0,'upper landing has no ground-supported end wall');
  assert.equal(ray(tunnel.southZ+.15,1.8),0,'no vertical pier at former tunnel edge');
  assert.ok(tunnel.southZ-tunnel.northZ>=6.0,'opening extends into both marked side walls');
  for(let z=32.05;z<47.6;z+=.23){
    const underside=b.teachingBStairUnderside(z);
    if(underside>.1)assert.equal(ray(z,underside-.05),0,`continuous open underside at ${z}`);
    assert.ok(ray(z,underside+.08)>0,`raised shell remains at ${z}`);
  }
  assert.equal(b.teachingBStairUnderside(40),b.teachingBStairUnderside(42),'middle landing underside is horizontal');
  for(const batch of batches)assert.ok(batch.positions.every(Number.isFinite));
});


test('B west entrance crosses the entire ground-floor ring and former southwest edge is closed',async()=>{
  const spec=JSON.parse(await readFile('../models/teaching-b/spec.json','utf8'));
  assert.equal(spec.courtyardPassageSide,6);
  const ray=(from:number[],to:number[])=>{
    const delta=to.map((v,k)=>v-from[k]),length=Math.hypot(...delta),d=delta.map(v=>v/length);
    let nearest=Infinity;
    const cross=(a:number[],b:number[])=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const dot=(a:number[],b:number[])=>a.reduce((n,v,k)=>n+v*b[k],0);
    for(const batch of data.batches)for(let i=0;i<batch.indices.length;i+=3){
      const [a,b,c]=batch.indices.slice(i,i+3).map((k:number)=>batch.positions.slice(k*3,k*3+3));
      const e1=b.map((v:number,k:number)=>v-a[k]),e2=c.map((v:number,k:number)=>v-a[k]),h=cross(d,e2),det=dot(e1,h);
      if(Math.abs(det)<1e-8)continue;
      const f=1/det,s=from.map((v,k)=>v-a[k]),u=f*dot(s,h);if(u<0||u>1)continue;
      const q=cross(s,e1),v=f*dot(d,q);if(v<0||u+v>1)continue;
      const t=f*dot(e2,q);if(t>=0&&t<=length)nearest=Math.min(nearest,t);
    }return nearest<Infinity;
  };
  // Probe full body height and an ordinary doorway's width, including its flush threshold.
  for(const z of [-1.7,-.8,0,.8,1.7])for(const y of [.08,.3,.95,1.8,2.5,3.1])
    assert.equal(ray([-35,y,z],[-18,y,z]),false,`west passage blocked at ${z},${y}`);
  assert.equal(ray([-35,3.4,0],[-30,3.4,0]),true,'wall above the opening remains');
  assert.equal(ray([-26,1.2,26],[-20,1.2,20]),true,'former southwest opening restored to wall');
  assert.ok(data.doors.some((d:any)=>d.label==='WestCorridor_-1'));
  assert.ok(data.doors.every((d:any)=>!d.label.startsWith('SouthwestCorridor_')));
  const {BUILDING_PLANTER_ENTRANCES:entries}=await import('../assets/scripts/world/CampusBuildingPlanterLayout.ts');
  const e=entries.find(p=>p.id==='B-passage')!;
  assert.deepEqual(e.center,[b.TEACHING_B_ORIGIN.x-32,b.TEACHING_B_ORIGIN.z]);assert.deepEqual(e.outward,[-1,0]);
  const pin=b.TEACHING_B_DESTINATIONS.find(p=>p.id==='southwest-passage')!;
  assert.equal(pin.x,-31);assert.equal(pin.z,0);assert.match(pin.label,/西侧/);
  assert.match(b.createTeachingBMapElements(),/M-34,0H-18/);
});
