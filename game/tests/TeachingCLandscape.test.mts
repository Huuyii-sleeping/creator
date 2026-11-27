import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import test from "node:test";
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const l=await import("../assets/scripts/world/CampusTeachingCLandscapeLayout.ts");
const c=await import("../assets/scripts/world/CampusTeachingCLayout.ts");
const {CAMPUS_GROUND_REGIONS}=await import("../assets/scripts/world/CampusGroundLayout.ts");
const {createMapDestinations,isWithinMapWorld}=await import("../assets/scripts/world/CampusMapModel.ts");
const {createCourtLayout}=await import("../assets/scripts/world/CourtLayout.ts");
type Poly=Array<[number,number]>;
const inside=(p:Poly,x:number,z:number)=>p.every((a,i)=>{
  const b=p[(i+1)%p.length];return (b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])>=-1e-8;
});
const overlap=(a:any,b:any)=>a.west<b.east-1e-7&&a.east>b.west+1e-7&&a.north<b.south-1e-7&&a.south>b.north+1e-7;

test("C plaza paving and grass cover the approved outline exactly once, including both entrance cuts",()=>{
  const b=l.TEACHING_C_PLAZA,all=[...l.TEACHING_C_GRASS_POLYGONS,...l.TEACHING_C_PAVING_POLYGONS];
  const area=all.reduce((n,p)=>n+l.landscapePolygonArea(p),0);
  assert.ok(Math.abs(area-(b.east-b.west)*(b.south-b.north))<1e-6);
  for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)
    assert.ok(l.landscapePolygonArea(l.clipLandscapePolygon(all[i],all[j]))<1e-7,"no doubled top faces");
  const paving=(x:number,z:number)=>l.TEACHING_C_PAVING_POLYGONS.some(p=>inside(p,x,z));
  // Diagonal northwest passage crosses both edge bands, and joins the central paving.
  for(let d=.1;d<5;d+=.31)assert.ok(paving(b.west+d,b.north+d));
  const t=l.TEACHING_C_LANDSCAPE_SPEC.grassWidthM,se=b.east-t-1.8;
  for(let d=.1;d<5;d+=.31)assert.ok(paving(se,b.south-d));
  assert.ok(!paving(b.east-.3,b.south-.3),"east lawn continues to southeast corner");
  assert.ok(!paving(b.west+.3,b.north+6),"northwest opening leaves the western lawn intact below it");
  assert.ok(paving((b.west+b.east)/2,(b.north+b.south)/2),"centre is paving");
});

test("C square paving, grout and lawn are all flush at zero, without holes or raised tile overlays",()=>{
  const surfaces=l.createTeachingCLandscapeSurfaces(),b=l.TEACHING_C_PLAZA;let total=0;
  for(const [key,m]of Object.entries(surfaces)){
    assert.ok(m.positions.every(Number.isFinite));assert.equal(m.positions.length,m.normals.length);
    for(let i=1;i<m.positions.length;i+=3)assert.equal(m.positions[i],0,`${key} at campus grade`);
    for(let i=0;i<m.indices.length;i+=3){
      const [a,b,c]=m.indices.slice(i,i+3).map(k=>[m.positions[k*3],m.positions[k*3+2]]);
      const cross=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
      assert.ok(cross>=-1e-9,`${key} upward triangle winding`);total+=cross/2;
    }
  }
  assert.ok(Math.abs(total-(b.east-b.west)*(b.south-b.north))<1e-5,"tiles, grout and grass have no missing or doubled area");
  // At least one complete interior tile has equal side lengths and four vertices.
  const m=surfaces.tile,side=l.TEACHING_C_LANDSCAPE_SPEC.tileSizeM-l.TEACHING_C_LANDSCAPE_SPEC.jointWidthM;
  assert.ok(m.indices.some((_,i)=>{
    if(i%3)return false;const p=m.indices.slice(i,i+3).map(k=>[m.positions[k*3],m.positions[k*3+2]]);
    const w=Math.max(...p.map(v=>v[0]))-Math.min(...p.map(v=>v[0])),h=Math.max(...p.map(v=>v[1]))-Math.min(...p.map(v=>v[1]));
    return Math.abs(w-side)<1e-7&&Math.abs(h-side)<1e-7;
  }));
});

test("C plaza replaces existing infill and C apron, while planters preserve the west entrance and both steps",()=>{
  assert.ok(CAMPUS_GROUND_REGIONS.every(r=>!overlap(r,l.TEACHING_C_PLAZA)));
  assert.ok(c.TEACHING_C_SITE_REGIONS.every(r=>!overlap(r,l.TEACHING_C_PLAZA)));
  // The 5m door has .35m step margins; retain an additional .45m capsule clearance.
  const door=c.TEACHING_C_ORIGIN.z,approach={west:104,east:c.TEACHING_C_WEST,north:door-3.3,south:door+3.3};
  for(const p of l.TEACHING_C_PLANTERS.slice(0,2)){
    assert.ok(!overlap(p,approach));assert.ok(Math.abs(p.east-(c.TEACHING_C_WEST-.09))<1e-8,"beds meet the exterior wall face");
    assert.ok(Math.abs(p.east-p.west-1.5)<1e-8,"two-person-wide beds");
  }
  assert.ok(Math.abs((door-l.TEACHING_C_PLANTERS[0].south)-(l.TEACHING_C_PLANTERS[1].north-door))<1e-8,"both beds end equally close to the entrance");
  assert.ok(l.TEACHING_C_LANDSCAPE_SPEC.plantTopM>=1.2&&l.TEACHING_C_LANDSCAPE_SPEC.plantTopM<=1.4);
});

test("C perimeter planters follow both straight walls and curved ends while all outer entrance steps remain clear",async()=>{
  const {readFile}=await import('node:fs/promises');
  const physics=JSON.parse(await readFile('assets/resources/layouts/TeachingCPhysics.json','utf8'));
  const polygons=[...l.TEACHING_C_PLANTERS.map(l.landscapeRectangle),...l.TEACHING_C_CURVED_PLANTERS.map(p=>p.polygon)];
  assert.equal(l.TEACHING_C_PLANTERS.length,3);assert.equal(l.TEACHING_C_PLANTER_ARCS.length,4);
  for(const entry of physics.entranceSteps.filter((p:any)=>!p.id.includes('Courtyard'))){
    const f=entry.frame,half=entry.widthM/2+.45;
    // Probe the whole width of the steps and their exterior approach, with player clearance.
    for(let u=-half;u<=half;u+=.15)for(let v=23.5;v<=27.5;v+=.15){
      const p=c.teachingCWorld({x:f[0]+f[2]*u+f[4]*v,y:0,z:f[1]+f[3]*u+f[5]*v});
      assert.ok(polygons.every(poly=>!inside(poly,p.x,p.z)),`${entry.id} step blocked at ${u},${v}`);
    }
  }
  const r=l.TEACHING_C_PLANTER_INNER_RADIUS;
  for(const p of l.TEACHING_C_CURVED_PLANTERS)for(const [x,z]of p.polygon){
    const distance=Math.hypot(x-c.TEACHING_C_ORIGIN.x,z-p.centerZ);
    assert.ok(distance>=r-1e-8&&distance<=r+1.5+1e-8);
  }
  const {createTeachingCCurvedPlanterGeometry}=await import('../assets/scripts/world/CampusTeachingCPlanterGeometry.ts');
  const {splitIndexedGeometry}=await import('../assets/scripts/world/MeshGeometryChunks.ts');
  for(const mesh of Object.values(createTeachingCCurvedPlanterGeometry())){
    assert.ok(mesh.positions.every(Number.isFinite));assert.ok(mesh.indices.length>0);
    assert.ok(mesh.indices.every(i=>i>=0&&i<mesh.positions.length/3));
    for(const chunk of splitIndexedGeometry(mesh))assert.ok(chunk.positions.length/3<=60000);
  }
});

test("new C landscape destinations append after the existing C classrooms and land on open, level paving",()=>{
  const all=createMapDestinations(createCourtLayout()),points=all.filter(p=>p.id.startsWith("teaching-c-landscape-"));
  assert.equal(all.findIndex(p=>p.group==="C楼周边"),284);assert.equal(points.length,2);
  for(const p of points){
    assert.ok(isWithinMapWorld(p.position));assert.equal(p.position.y,.98);
    assert.ok(l.TEACHING_C_PLANTERS.every(b=>!inside(l.landscapeRectangle(b),p.position.x,p.position.z)));
  }
});
