import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){return next(c.parentURL?.includes('/assets/scripts/')&&s.startsWith('.')&&!s.endsWith('.ts')?s+'.ts':s,c);}});
const {subtractMeshBoxes}=await import('../assets/scripts/world/MeshBoxCut.ts');
const {TEACHING_BRIDGES,teachingBridgeCuts,teachingBridgeHeight,TEACHING_BRIDGE_SPEC:s}=await import('../assets/scripts/world/CampusTeachingBridgeLayout.ts');
const {createTeachingBridgeShapes}=await import('../assets/scripts/world/CampusTeachingBridgeGeometry.ts');
const {TEACHING_A_SITE_SHAPES}=await import('../assets/scripts/world/CampusTeachingASite.ts');
// Independent segment/triangle intersection, used against the actual campus geometry.
function hits(mesh:any,from:number[],to:number[]):number {
  const d=to.map((v,k)=>v-from[k]),cross=(a:number[],b:number[])=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a:number[],b:number[])=>a.reduce((n,v,k)=>n+v*b[k],0);
  let count=0;
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map((k:number)=>mesh.positions.slice(k*3,k*3+3));
    const e=b.map((v:number,k:number)=>v-a[k]),f=c.map((v:number,k:number)=>v-a[k]),h=cross(d,f),det=dot(e,h);
    if(Math.abs(det)<1e-9)continue;
    const v=from.map((v,k)=>v-a[k]),u=dot(v,h)/det,q=cross(v,e),w=dot(d,q)/det,t=dot(f,q)/det;
    if(u>=-1e-8&&w>=-1e-8&&u+w<=1+1e-8&&t>=0&&t<=1)count++;
  }return count;
}
test('mesh cutting preserves outside triangles, normals and UVs while opening a real hole',()=>{
  const mesh={positions:[-3,-3,0,3,-3,0,3,3,0,-3,3,0],normals:[0,0,1,0,0,1,0,0,1,0,0,1],uvs:[0,0,1,0,1,1,0,1],indices:[0,1,2,0,2,3]};
  const cut=subtractMeshBoxes(mesh,[{min:[-1,-1,-1],max:[1,1,1]}]);
  assert.equal(hits(cut,[0,0,-2],[0,0,2]),0);
  assert.ok(hits(cut,[2,.3,-2],[2,.3,2])>0);
  assert.equal(cut.uvs.length,cut.positions.length/3*2);assert.equal(cut.normals.length,cut.positions.length);
  assert.equal(subtractMeshBoxes(mesh,[{min:[8,8,8],max:[9,9,9]}]),mesh);
});
test('all four building connections open through actual walls and room furniture on floor two only',async()=>{
  for(const building of ['A','B','C'] as const){
    const source=building==='A'?TEACHING_A_SITE_SHAPES.map(s=>s.mesh):JSON.parse(await readFile(`assets/resources/layouts/Teaching${building}Physics.json`,'utf8')).batches;
    const cuts=teachingBridgeCuts(building),adapted=source.map((m:any)=>subtractMeshBoxes(m,cuts));
    for(const c of cuts){
      const along=building==='C'?2:0,across=building==='C'?0:2,base=c.min[1]+.23;
      for(const offset of [-1.1,0,1.1])for(const height of [.2,1,1.8,2.7]){
        const p=c.min.map((v,k)=>(v+c.max[k])/2),q=[...p];p[1]=q[1]=base+height;p[across]+=offset;q[across]+=offset;
        p[along]=c.min[along]-.001;q[along]=c.max[along]+.001;
        assert.equal(adapted.reduce((n:number,m:any)=>n+hits(m,p,q),0),0,`${building} ${offset} ${height}`);
      }
      const p=c.min.map((v,k)=>(v+c.max[k])/2),q=[...p];p[1]=q[1]=base+3.8;p[along]=c.min[along]-.001;q[along]=c.max[along]+.001;
      assert.ok(adapted.some((m:any)=>hits(m,p,q)>0),'third floor remains enclosed');
    }
  }
});
test('bridges have embedded windows, continuous decks, side barriers and vehicle clearance',()=>{
  const shapes=createTeachingBridgeShapes();
  assert.equal(shapes.filter(s=>s.name.includes('InsetGlass')).length,16);
  for(const deck of shapes.filter(s=>s.name.includes('Deck'))){
    const m=deck.mesh;
    // Exterior top faces must point up so the rendered deck and collision agree.
    assert.ok(m.normals.some((n,i)=>i%3===1&&n>.99));
    for(let i=0;i<m.positions.length;i+=3)if(m.normals[i+1]>.99){
      const b=TEACHING_BRIDGES.find(b=>deck.name.startsWith(`Bridge-${b.id}-`))!;
      assert.ok(Math.abs(m.positions[i+1]-teachingBridgeHeight(b,m.positions[i]))<1e-6);
    }
  }
  for(const b of TEACHING_BRIDGES){
    for(let x=b.insideWest+.1;x<b.insideEast;x+=.53)for(const dz of [-1,0,1]){
      const y=teachingBridgeHeight(b,x);
      assert.ok(shapes.some(s=>hits(s.mesh,[x,y+.1,b.z+dz],[x,y-.3,b.z+dz])>0),`missing deck ${b.id} ${x}`);
    }
    for(const side of [-1,1])for(const h of [.7,1.7,2.7]){
      const x=(b.west+b.east)/2,y=teachingBridgeHeight(b,x);
      assert.ok(shapes.some(s=>hits(s.mesh,[x,y+h,b.z],[x,y+h,b.z+side*2])>0));
    }
    const x=(b.west+b.east)/2;
    assert.ok(Math.min(b.westY,b.eastY)-s.slab>3.5);
    for(const dx of [-1.25,0,1.25])for(const y of [.2,1,2.4])assert.ok(shapes.every(s=>hits(s.mesh,[x+dx,y,b.z-8],[x+dx,y,b.z+8])===0));
  }
});

test('approach wall ends leave the original A/B/C circulation corridors clear',()=>{
  const shapes=createTeachingBridgeShapes();
  const z=TEACHING_BRIDGES[0].z;
  // Independently measured original corridor-facing classroom wall surfaces.
  const fronts=[{id:'ab',end:'west',x:11+19.25-.08,r:19.25-.08,cx:11},
    {id:'ab',end:'east',x:82.71-23.33},
    {id:'bc',end:'west',x:82.71+23.33},
    {id:'bc',end:'east',x:150.41-14.91,r:14.91,cx:150.41}];
  for(const f of fronts){
    const b=TEACHING_BRIDGES.find(b=>b.id===f.id)!;
    const wallShapes=shapes.filter(s=>s.name.startsWith(`Bridge-${f.id}-ApproachWall`));
    for(const dz of [-1.77,-1.65,1.65,1.77]){
      const front=f.r&&f.cx!==undefined?(f.end==='west'?f.cx+Math.sqrt(f.r*f.r-dz*dz):f.cx-(dz<0?Math.sqrt(f.r*f.r-dz*dz):f.r)):f.x;
      const x=front+(f.end==='west'?-.03:.03),y=(f.end==='west'?b.westY:b.eastY)+1.3;
      assert.ok(wallShapes.every(s=>hits(s.mesh,[x,y,z+dz-.015],[x,y,z+dz+.015])===0),`${f.id} ${f.end}: wall protrudes into ring corridor`);
    }
  }
});
