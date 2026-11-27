import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const c=await import('../assets/scripts/world/CampusTeachingCLayout.ts');
const a=await import('../assets/scripts/world/CampusTeachingALayout.ts');
const b=await import('../assets/scripts/world/CampusTeachingBLayout.ts');
const {ROUND_PLANTER_LAYOUT:round}=await import('../assets/scripts/world/CampusRoundPlanterLayout.ts');
const {CAMPUS_GROUND_REGIONS}=await import('../assets/scripts/world/CampusGroundLayout.ts');
const {createMapDestinations,isWithinMapWorld}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const data=JSON.parse(await readFile('assets/resources/layouts/TeachingCPhysics.json','utf8'));
const overlap=(a:any,b:any)=>a.west<b.east&&a.east>b.west&&a.north<b.south&&a.south>b.north;
function contains(mesh:any,x:number,z:number,y=0):boolean {
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map((k:number)=>mesh.positions.slice(k*3,k*3+3));
    if(![a,b,c].every(v=>Math.abs(v[1]-y)<1e-5))continue;
    const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(det)<1e-9)continue;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det;
    const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det;
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)return true;
  }return false;
}
test('C northern semicircle aligns with A/B, widens the road and retains its west door',()=>{
  const s=c.TEACHING_C_SPEC,l=s.straightLengthM/2+s.outerRadiusM;
  assert.equal(c.TEACHING_C_ORIGIN.z-s.straightLengthM/2,a.TEACHING_A_ORIGIN.z);
  assert.equal(c.TEACHING_C_ORIGIN.z-s.straightLengthM/2,b.TEACHING_B_ORIGIN.z);
  assert.ok(Math.abs(c.TEACHING_C_ORIGIN.z+l-(round.center.z-8))<1e-8);
  assert.ok(Math.abs(c.TEACHING_C_WEST-(b.TEACHING_B_ORIGIN.x+32)-11.7)<1e-8);
  const front=c.teachingCWorld({x:0,y:0,z:24});assert.ok(Math.abs(front.x-c.TEACHING_C_WEST)<1e-8);
  assert.equal(s.firstFloorM,data.spec.firstFloorM);assert.equal(s.yawDeg,-90);assert.equal(s.straightLengthM,data.spec.straightLengthM);
});
test('C visual, physics and adapted generator preserve shared geometry and three stair systems',async()=>{
  const asset=await readFile('assets/resources/models/CampusTeachingCVisual.glb');
  assert.deepEqual(asset,await readFile('../models/teaching-c/CampusTeachingCVisual.glb'));
  assert.equal(createHash('sha256').update(asset).digest('hex'),data.sourceSha256);
  assert.equal(data.rooms.length,104);assert.equal(data.doors.length,222);assert.equal(data.stairs.length,21);
  assert.equal(new Set(data.doors.map((d:any)=>d.label)).size,215);
  assert.ok(data.batches.some((v:any)=>v.name==='Courtyard_yard'));
  assert.ok(data.batches.every((v:any)=>!v.name.startsWith('Door_')));
  for(const m of data.batches){assert.ok(m.positions.every(Number.isFinite));
    for(let i=0;i<m.indices.length;i+=3){const v=m.indices.slice(i,i+3).map((k:number)=>m.positions.slice(k*3,k*3+3));
      if(Math.max(...v.map((p:number[])=>p[1]))-Math.min(...v.map((p:number[])=>p[1]))>1e-5)continue;
      for(let j=0;j<3;j++)assert.ok(Math.hypot(...v[j].map((p:number,k:number)=>p-v[(j+1)%3][k]))<=8.00001,m.name);
    }
  }
});
test('C apron clips the stadium floor and existing areas without paving over the model',()=>{
  const mesh=c.createTeachingCSiteGround(),o=c.TEACHING_C_ORIGIN,s=c.TEACHING_C_SPEC;
  assert.ok(mesh.positions.length>0&&mesh.positions.every(Number.isFinite));
  assert.ok(c.TEACHING_C_SITE_REGIONS.every(r=>!overlap(r,a.TEACHING_A_GROUND_BOUNDS)&&!overlap(r,b.TEACHING_B_GROUND_BOUNDS)));
  assert.ok(CAMPUS_GROUND_REGIONS.every(r=>!overlap(r,c.TEACHING_C_GROUND_BOUNDS)));
  for(let x=c.TEACHING_C_WEST-5.713;x<c.TEACHING_C_GROUND_BOUNDS.east;x+=3.1)
    for(let z=c.TEACHING_C_NORTH-5.437;z<c.TEACHING_C_GROUND_BOUNDS.south;z+=3.1){
      if(!c.TEACHING_C_SITE_REGIONS.some(r=>x>r.west&&x<r.east&&z>r.north&&z<r.south))continue;
      const dx=x-o.x,dz=Math.max(0,Math.abs(z-o.z)-s.straightLengthM/2),inside=Math.hypot(dx,dz)<s.outerRadiusM-.02;
      const apron=contains(mesh,x-o.x,z-o.z);
      assert.equal(apron,!inside,`${x},${z}: apron owns only outside footprint`);
      if(inside)assert.ok(data.batches.some((m:any)=>(contains(m,z-o.z,o.x-x)||contains(m,z-o.z,o.x-x,s.firstFloorM))),`model floor missing at ${x},${z}`);
    }
});
test('C map appends after B, preserves old numbering and has real floor support',()=>{
  const all=createMapDestinations(createCourtLayout()),points=all.filter(p=>p.group==='教学C楼');
  assert.equal(points.length,17);assert.equal(all.findIndex(p=>p.group==='教学C楼'),267);
  for(const [i,p]of c.TEACHING_C_DESTINATIONS.entries()){
    const w=c.teachingCWorld(p);assert.deepEqual(points[i].position,{...w,y:w.y+.98,yawDeg:p.yaw});assert.ok(isWithinMapWorld(points[i].position));
    if(p.y>0)assert.ok(data.batches.some((m:any)=>contains(m,p.x,p.z,p.y)),p.label);
  }
  assert.match(c.createTeachingCMapElements(),/教学 C · 4层/);
});

test('C has two short climbable steps at every outdoor and courtyard entrance',()=>{
  const entries=data.entranceSteps;
  const doors=data.portals.filter((p:any)=>p.floor===0&&!p.name.startsWith('Classroom_')&&p.name!=='MainLobbyRoute');
  assert.equal(entries.length,7);assert.deepEqual(entries.map((e:any)=>e.id).sort(),doors.map((p:any)=>p.name).sort());
  for(const e of entries){
    assert.equal(e.count,2);assert.equal(e.heightM,.3);assert.ok(e.extentM<1.5);
    const p=doors.find((p:any)=>p.name===e.id),f=e.frame;
    for(const [distance,height]of [[1.18,.15],[.5,.298]]){
      const x=p.centerM[0]+f[4]*e.direction*distance,z=p.centerM[2]+f[5]*e.direction*distance;
      assert.ok(data.batches.some((m:any)=>contains(m,x,z,height)),`${e.id} step ${height}`);
    }
    assert.equal(e.insideM[1],.3);assert.equal(e.outsideM[1],0);
  }
  for(const room of data.rooms)assert.ok(Math.abs(room.centerM[1]-(.3+room.floor*3.6))<1e-8);
});

test('every C classroom has two real door openings and furnished, unobstructed interior',()=>{
  const doorNames=new Set(data.doors.map((d:any)=>d.label));let seats=0;
  for(const room of data.rooms){
    assert.equal(room.doorLabels.length,2);assert.notEqual(room.doorLabels[0],room.doorLabels[1]);
    for(const label of room.doorLabels){assert.ok(doorNames.has(label));assert.equal(data.doors.filter((d:any)=>d.label===label).length,1);}
    const interior=room.interior;assert.ok(interior);assert.ok(interior.centralAisleM>1.5);assert.ok(interior.rearAisleM>.7);
    assert.equal(interior.seats.length,room.shape==='rectangle'?30:24);seats+=interior.seats.length;
    const mats=data.batches.filter((b:any)=>b.name.startsWith('ClassroomInterior_'+room.name+'_')).map((b:any)=>b.material);
    for(const mat of ['wood','chair','board','screen','light'])assert.ok(mats.includes(mat),`${room.name}: ${mat}`);
    for(const seat of interior.seats){
      for(const p of [seat.deskM,seat.chairM]){
        if(room.shape==='rectangle'){
          const f=interior.boardFrame,dx=p[0]-f[0],dz=p[2]-f[1],u=dx*f[2]+dz*f[3],v=dx*f[4]+dz*f[5];
          assert.ok(Math.abs(u)+.325<room.depthM/2-.3,`${room.name}: side aisle`);
          assert.ok(v-.225>1.5&&v+.225<room.widthM-.65,`${room.name}: front/rear aisle`);
          assert.ok(Math.abs(u)>.9,`${room.name}: centre aisle`);
          if(u>2.8)for(const label of room.doorLabels){
            const d=data.doors.find((d:any)=>d.label===label),x=d.position[0]+d.center[0]-f[0],z=d.position[2]+d.center[2]-f[1];
            const doorV=x*f[4]+z*f[5];
            assert.ok(Math.abs(v-doorV)>(p===seat.deskM ? .7 : .72),`${room.name}: open door body clearance`);
          }
        }else{
          const dx=p[0]-room.centerX,r=Math.hypot(dx,p[2]);let a=Math.atan2(p[2],dx);if(a<room.angleRange[0])a+=2*Math.PI;
          assert.ok(r>room.innerRadiusM+1.8&&r<room.outerRadiusM-.65,`${room.name}: radius`);
          const edge=Math.min(a-room.angleRange[0],room.angleRange[1]-a)*r;
          assert.ok(edge>.5,`${room.name}: curved partition clearance`);
        }
      }
    }
  }
  assert.equal(seats,2832);
});
