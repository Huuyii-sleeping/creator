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
test('front runs keep the approved opposing radial directions on all links',()=>{
  for(const s of l.TEACHING_A_STAIRS.filter(s=>s.id==='front')){
    const p=s.points,r=p.map(p=>Math.hypot(p[0],p[2]));assert.ok(r[1]>r[0]+5);assert.ok(r[3]<r[2]-5);
    assert.equal(Number((p[3][1]-p[0][1]).toFixed(6)),3.6);
    for(const shape of l.TEACHING_A_SHAPES.filter(x=>x.name.startsWith(`FrontFlight`)&&x.floor===s.floor))
      for(let i=0;i<shape.mesh.positions.length;i+=3)assert.ok(Math.hypot(shape.mesh.positions[i],shape.mesh.positions[i+2])<15.75);
  }
});
test('every level keeps the full 3.5m ring clear of stair holes',()=>{
  for(let f=0;f<4;f++){
    const mesh=l.TEACHING_A_SHAPES.find(s=>s.name===`TeachingFloor-${f}`)!.mesh;
    for(let angle=0;angle<360;angle+=5)for(const radius of [16.3,17.5,18.7]){
      const p=g.teachingPolar(angle,radius),fy=l.teachingFloor(f);
      const u=radius*Math.sin((angle-225)*Math.PI/180),v=radius*Math.cos((angle-225)*Math.PI/180);
      if(f===0&&(Math.abs(u)<1.8&&v>15.4||Math.abs(u)<3&&v>16.25&&v<18.75))continue;
      assert.ok(Math.abs(floorHeight(mesh,p[0],p[2],fy+.1)!-fy)<1e-5,`floor ${f} angle ${angle} r${radius}`);
    }
  }
});
test('southwest passage stays at courtyard grade and has steps back into the raised ring',()=>{
  const mesh=l.TEACHING_A_SHAPES.find(s=>s.name==='TeachingFloor-0')!.mesh;
  for(const r of [16,17.5,20,24,27.5]){const p=g.teachingPolar(225,r);assert.equal(floorHeight(mesh,p[0],p[2],.55),null);}
  assert.equal(l.TEACHING_A_SHAPES.filter(s=>s.name.startsWith('SouthwestRingStep-')).length,6);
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
