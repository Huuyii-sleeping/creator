import assert from 'node:assert/strict';
import test from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,n){return n(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const l=await import('../assets/scripts/world/CampusTableTennisLayout.ts');
const {createTableTennisGeometry}=await import('../assets/scripts/world/CampusTableTennisGeometry.ts');
const {TEACHING_C_ORIGIN,TEACHING_C_SPEC}=await import('../assets/scripts/world/CampusTeachingCSiteLayout.ts');
const {TEACHING_C_LANDSCAPE_SPEC}=await import('../assets/scripts/world/CampusTeachingCLandscapeLayout.ts');
const {EAST_BOUNDARY_INNER_X}=await import('../assets/scripts/world/CampusEastBoundaryLayout.ts');
const {createCampusMapSvg}=await import('../assets/scripts/world/CampusMapDrawing.ts');
const {createMapDestinations}=await import('../assets/scripts/world/CampusMapModel.ts');
const {createCourtLayout}=await import('../assets/scripts/world/CourtLayout.ts');
const tables=l.TABLE_TENNIS_TABLES,parts=l.createTableTennisParts(),collisions=l.createTableTennisCollisions();
const blocked=(x:number,z:number)=>collisions.some(c=>Math.hypot(Math.max(0,Math.abs(x-c.position[0])-c.size[0]/2),Math.max(0,Math.abs(z-c.position[2])-c.size[2]/2))<.45-1e-7);
const approx=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('only the southern three approved tables remain at their original positions',()=>{
  const approved={tables:[-115.89655121145937,-105.32241340859453,-94.74827560572969].map(z=>({x:184.91,z})),southLimitZ:-91.24827560572969};
  assert.equal(tables.length,3);
  tables.forEach((t,i)=>{approx(t.x,approved.tables[i].x);approx(t.z,approved.tables[i].z);approx(EAST_BOUNDARY_INNER_X-t.x,3);
    if(i)approx(t.z-tables[i-1].z,l.TABLE_TENNIS_SPACING_M);});
  approx(l.tableTennisPlayBounds(tables[tables.length-1]).south,approved.southLimitZ);
  for(const z of [-137.04482681718906,-126.47068901432421]){
    assert.ok(!blocked(184.91,z),"removed northern tables leave no collision");
    assert.ok(!parts.some(p=>Math.abs(p.position[2]-z)<3),"removed northern tables leave no visual parts");
  }
});
test('playing areas leave a vehicle-width lane, wall-side passage and empty southern ground',()=>{
  const hedgeEast=TEACHING_C_ORIGIN.x+TEACHING_C_SPEC.outerRadiusM+TEACHING_C_LANDSCAPE_SPEC.wallFaceOffsetM+TEACHING_C_LANDSCAPE_SPEC.planterWidthM;
  for(const t of tables){const b=l.tableTennisPlayBounds(t);assert.ok(b.west-hedgeEast>6.5);assert.ok(EAST_BOUNDARY_INNER_X-b.east>=.75-1e-7);
    for(const end of [-1,1])for(let x=t.x-2;x<=t.x+1.85;x+=.1)assert.ok(!blocked(x,t.z+end*2.3));
    assert.ok(blocked(t.x,t.z),'table body must be solid');}
  for(let z=tables[0].z-4;z<=tables[tables.length-1].z+15;z+=.2){assert.ok(!blocked(l.TABLE_TENNIS_DESTINATION.x,z));assert.ok(!blocked(tables[0].x+1.85,z));}
  for(let z=l.TABLE_TENNIS_SOUTH_LIMIT_Z+.5;z<l.TABLE_TENNIS_SOUTH_LIMIT_Z+15;z+=.5)
    for(let x=hedgeEast+.6;x<EAST_BOUNDARY_INNER_X-.6;x+=.5)assert.ok(!blocked(x,z));
});
test('standard-height tables have four metal legs and do not add a platform',()=>{
  for(const t of tables){const p=parts.filter(p=>p.name.startsWith(`TableTennis-${t.id}-`));
    assert.equal(p.filter(p=>p.name.includes('-Leg-')&&p.collision).length,4);
    const top=p.find(p=>p.name.endsWith('-Top'))!;assert.ok(top.collision);approx(top.position[1]+top.size[1]/2,.76);
    approx(top.size[0],1.525);approx(top.size[2],2.74);
    const band=p.find(p=>p.name.endsWith('NetTopBand'))!;approx(band.position[1]+band.size[1]/2,.9125);
    for(const b of p){assert.ok(b.position[1]-b.size[1]/2>=-1e-7);assert.ok(b.size.every(v=>v>0));assert.ok(b.size[0]<2&&b.size[2]<=2.74);}}
});
test('geometry is finite, outward wound and below Cocos index limits',()=>{
  const batches=createTableTennisGeometry();assert.equal(batches.size,5);
  for(const g of batches.values()){assert.ok(g.positions.length/3<48000);assert.equal(g.positions.length,g.normals.length);assert.ok(g.positions.every(Number.isFinite));
    assert.ok(g.indices.every(i=>Number.isInteger(i)&&i>=0&&i<g.positions.length/3));
    for(let i=0;i<g.indices.length;i+=3){const [a,b,c]=g.indices.slice(i,i+3).map(v=>v*3),u=[0,1,2].map(k=>g.positions[b+k]-g.positions[a+k]),v=[0,1,2].map(k=>g.positions[c+k]-g.positions[a+k]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];assert.ok(n.reduce((sum,v,k)=>sum+v*g.normals[a+k],0)>0);}}
});
test('both maps show three tables and a safe teleport destination is added',()=>{
  const court=createCourtLayout();for(const mini of [false,true]){const svg=createCampusMapSvg(court,[],mini);assert.equal((svg.match(/data-table-tennis-table=/g)||[]).length,3);}
  const d=createMapDestinations(court).find(d=>d.id===l.TABLE_TENNIS_DESTINATION.id)!;assert.ok(d);assert.ok(!blocked(d.position.x,d.position.z));
});
