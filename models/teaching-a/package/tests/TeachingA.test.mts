import assert from "node:assert/strict";
import {test} from "node:test";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,next){if(context.parentURL?.includes('/assets/scripts/')&&specifier.startsWith('.')&&!specifier.endsWith('.ts'))return next(specifier+'.ts',context);return next(specifier,context);}});
const l=await import('../assets/scripts/world/CampusTeachingALayout.ts'),g=await import('../assets/scripts/world/CampusTeachingAGeometry.ts');
function floorHeight(mesh:g.TeachingMesh,x:number,z:number,ceiling:number):number|null {
  let result:number|null=null;
  for(let i=0;i<mesh.indices.length;i+=3){
    const v=mesh.indices.slice(i,i+3).map(n=>mesh.positions.slice(n*3,n*3+3)),[a,b,c]=v;
    const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);if(Math.abs(det)<1e-8)continue;
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det,
      w=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det,vv=1-u-w;
    if(u< -1e-6||w< -1e-6||vv< -1e-6)continue;
    const y=u*a[1]+w*b[1]+vv*c[1];if(y<=ceiling+1e-6&&(result===null||y>result))result=y;
  }return result;
}
test('four storeys have the approved filled classroom ring and two doors per room',()=>{
  assert.deepEqual([0,1,2,3].map(f=>l.TEACHING_A_ROOMS.filter(r=>r.floor===f).length),[9,10,10,10]);
  assert.equal(l.TEACHING_A_DOORS.length,80);assert.equal(l.TEACHING_A_DOORS.filter(d=>d.wood).length,78);
  assert.equal(l.TEACHING_A_SHAPES.filter(s=>/^Desk-.*-top$/.test(s.name)).length,39*36);
});
test('front stairs face the entrance, rise inward and return to the corridor on every level',()=>{
  for(const s of l.TEACHING_A_STAIRS.filter(s=>s.id==='front')){
    const p=s.points,r=p.map(p=>Math.hypot(p[0],p[2]));assert.ok(r[0]>r[1]+5);assert.ok(r[3]>r[2]+5);
    assert.equal(Number((p[3][1]-p[0][1]).toFixed(6)),3.6);
    for(let i=0;i<12;i++){
      const first=l.TEACHING_A_SHAPES.find(x=>x.name===`FrontFlightOut-${s.floor}-${i}`)!;
      const second=l.TEACHING_A_SHAPES.find(x=>x.name===`FrontFlightIn-${s.floor}-${i}`)!;
      const a=g.teachingLocal(135,-1.4,14.8-i*.4),b=g.teachingLocal(135,1.4,10.4+i*.4),fy=l.teachingFloor(s.floor);
      assert.ok(Math.abs(floorHeight(first.mesh,a[0],a[2],fy+4)!-(fy+(i+1)*.15))<1e-6);
      assert.ok(Math.abs(floorHeight(second.mesh,b[0],b[2],fy+4)!-(fy+1.8+(i+1)*.15))<1e-6);
    }
    for(const shape of l.TEACHING_A_SHAPES.filter(x=>x.name.startsWith(`FrontFlight`)&&x.floor===s.floor))
      for(let i=0;i<shape.mesh.positions.length;i+=3)assert.ok(Math.hypot(shape.mesh.positions[i],shape.mesh.positions[i+2])<15.75);
  }
});
test('corridor slabs stay clear of stair holes outside the ground-level passage',()=>{
  for(let f=0;f<4;f++){
    const mesh=l.TEACHING_A_SHAPES.find(s=>s.name===`TeachingFloor-${f}`)!.mesh;
    for(let angle=0;angle<360;angle+=5)for(const radius of [16.3,17.5,18.7]){
      const p=g.teachingPolar(angle,radius),fy=l.teachingFloor(f);
      const u=radius*Math.sin((angle-225)*Math.PI/180),v=radius*Math.cos((angle-225)*Math.PI/180);
      if(f===0&&(Math.abs(u)<1.8&&v>15.4))continue;
      assert.ok(Math.abs(floorHeight(mesh,p[0],p[2],fy+.1)!-fy)<1e-5,`floor ${f} angle ${angle} r${radius}`);
    }
  }
});
test('southwest passage stays at courtyard grade without side steps',()=>{
  const mesh=l.TEACHING_A_SHAPES.find(s=>s.name==='TeachingFloor-0')!.mesh;
  for(const r of [16,17.5,20,24,27.5]){const p=g.teachingPolar(225,r);assert.equal(floorHeight(mesh,p[0],p[2],.55),null);}
  assert.equal(l.TEACHING_A_SHAPES.filter(s=>s.name.startsWith('SouthwestRingStep-')).length,0);
  assert.ok(!l.TEACHING_A_SHAPES.some(s=>s.name==='InnerColumn-0-225'));
});
test('upper floors have real front and rear stair holes rather than solid slabs',()=>{
  for(let f=1;f<4;f++){
    const mesh=l.TEACHING_A_SHAPES.find(s=>s.name===`TeachingFloor-${f}`)!.mesh,fy=l.teachingFloor(f);
    for(const p of [g.teachingLocal(135,-1.4,10),g.teachingPolar(324.5,24)])assert.equal(floorHeight(mesh,p[0],p[2],fy+.1),null);
  }
});
test('twelve 15cm treads, turns, and well protection exist on all six stair links',()=>{
  for(let f=0;f<3;f++)for(const name of ['FrontFlightOut','FrontFlightIn','RearFlightOut','RearFlightIn'])assert.equal(l.TEACHING_A_SHAPES.filter(s=>s.name.startsWith(name+'-'+f+'-')).length,12);
  for(let f=0;f<3;f++)for(const prefix of ['FrontTurnInnerWell','FrontUpperHoleOuter','RearTurnInnerWell'])assert.ok(l.TEACHING_A_SHAPES.some(s=>s.name.startsWith(prefix+'-'+f)&&s.collision));
});
test('five courtyard entries retain three shallow steps',()=>{
  assert.equal(l.TEACHING_A_DESTINATIONS.filter(p=>p.id.startsWith('courtyard-entry-')).length,5);
  for(let i=0;i<5;i++)assert.equal(l.TEACHING_A_SHAPES.filter(s=>s.name.startsWith(`CourtyardStep-${i}-`)).length,3);
});
test('shared room partitions are emitted once and walls stop below slabs',()=>{
  const seen=new Set<string>();for(const s of l.TEACHING_A_SHAPES.filter(s=>s.name.startsWith('ClassPartition-'))){
    const key=s.floor+':'+s.mesh.positions.map(v=>Math.round(v*1000)).join(',');assert.ok(!seen.has(key));seen.add(key);
    const ys=s.mesh.positions.filter((_,i)=>i%3===1);assert.ok(Math.max(...ys)<=l.teachingFloor(s.floor)+3.44+1e-6);
  }
});
test('visual batches are finite, bounded, and compatible with 16-bit indices',()=>{
  for(const b of g.createTeachingBatches(l.TEACHING_A_SHAPES)){
    assert.ok(b.positions.length/3<=48000);assert.equal(b.normals.length,b.positions.length);assert.equal(b.uvs.length,b.positions.length/3*2);
    assert.ok(b.positions.every(Number.isFinite));assert.ok(b.indices.every(n=>n>=0&&n<b.positions.length/3));
  }
});

// Intersect real generated triangles with a horizontal radial ray, including glazing.
function radialContact(shapes:readonly g.TeachingShape[],angle:number,y:number):boolean {
  const t=angle*Math.PI/180;return rayContact(shapes,[0,y,0],[Math.sin(t),0,-Math.cos(t)],16.2);
}
function rayContact(shapes:readonly g.TeachingShape[],origin:number[],d:number[],limit:number):boolean {
  const sub=(a:number[],b:number[])=>a.map((v,i)=>v-b[i]);
  const cross=(a:number[],b:number[])=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a:number[],b:number[])=>a.reduce((n,v,i)=>n+v*b[i],0);
  for(const shape of shapes){const m=shape.mesh;
    for(let i=0;i<m.indices.length;i+=3){
      const [a,b,c]=m.indices.slice(i,i+3).map(n=>m.positions.slice(n*3,n*3+3));
      const e1=sub(b,a),e2=sub(c,a),h=cross(d,e2),det=dot(e1,h);if(Math.abs(det)<1e-8)continue;
      const v=sub(origin,a),u=dot(v,h)/det;if(u< -1e-7||u>1+1e-7)continue;
      const q=cross(v,e1),w=dot(d,q)/det;if(w< -1e-7||u+w>1+1e-7)continue;
      const r=dot(e2,q)/det;if(r>0&&r<limit)return true;
    }
  }return false;
}
test('all four courtyard corridors have full-height enclosure, including window collision',()=>{
  assert.ok(!l.TEACHING_A_SHAPES.some(s=>s.name.startsWith('InnerGuard-')));
  for(let f=0;f<4;f++){
    const walls=l.TEACHING_A_SHAPES.filter(s=>s.collision&&s.floor===f&&/^(CourtyardEnclosure-|StairTowerInner-|StairTowerSide-|StairEntranceCheek-)/.test(s.name));
    for(let a=1;a<360;a+=3){
      if(f===0&&([100,170,315,205,245].some(center=>Math.abs(a-center)<5.3)||a>=218&&a<=232))continue;
      for(const h of [1.4,3.1])assert.ok(radialContact(walls,a,l.teachingFloor(f)+h),`floor ${f+1}, angle ${a}, height ${h}`);
    }
    const windows=l.TEACHING_A_COURTYARD_WINDOWS.filter(w=>w.floor===f);assert.ok(windows.length>=15);
    for(const w of windows)assert.ok(radialContact(walls,(w.a+w.b)/2,l.teachingFloor(f)+2),'window has no barrier');
  }
});

test('southwest passage sides are solid to the ceiling while the central route remains open',()=>{
  const walls=l.TEACHING_A_SHAPES.filter(s=>s.name.startsWith('SouthwestPassageWall-'));
  assert.ok(walls.every(s=>s.collision&&s.visual));
  for(const r of [15.7,17.5,19.5,24,27.9])for(const h of [.1,1.5,3.75])for(const sign of [-1,1]){
    const start=g.teachingLocal(225,0,r,h),end=g.teachingLocal(225,sign*3,r,h);
    const direction=end.map((v,i)=>(v-start[i])/3);
    assert.ok(rayContact(walls,start,direction,3),`side ${sign}, radius ${r}, height ${h}`);
  }
  const solid=l.TEACHING_A_SHAPES.filter(s=>s.collision);
  for(const u of [-1.2,0,1.2]){
    const start=g.teachingLocal(225,u,14,1.5),end=g.teachingLocal(225,u,30,1.5);
    assert.ok(!rayContact(solid,start,end.map((v,i)=>(v-start[i])/16),16),`central route u=${u}`);
  }
});

test('front stair-hall mouth closes around both flights while their approaches remain clear',()=>{
  const angle=135*Math.PI/180,inward=[-Math.sin(angle),0,Math.cos(angle)];
  for(let f=0;f<4;f++){
    const cheeks=l.TEACHING_A_SHAPES.filter(s=>s.floor===f&&s.name.startsWith('StairEntranceCheek-'));
    for(const a of [112,120,150,158])for(const h of [.2,1.5,3.3])
      assert.ok(radialContact(cheeks,a,l.teachingFloor(f)+h),`unfilled side at floor ${f} angle ${a}`);
    for(const u of [-2.65,-1.4,0,1.4,2.65])
      assert.ok(!rayContact(cheeks,g.teachingLocal(135,u,17,l.teachingFloor(f)+1.5),inward,3),`blocked stair approach ${f} ${u}`);
  }
});
