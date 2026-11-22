export type TeachingVec = [number, number, number];
export type TeachingPoint = [number, number];
export interface TeachingMesh {positions:number[];normals:number[];uvs:number[];indices:number[];}
export interface TeachingShape {name:string;mesh:TeachingMesh;material:string;floor:number;role:"shell"|"interior"|"terrain";visual:boolean;collision:boolean;}
export interface TeachingBatch extends TeachingMesh {name:string;material:string;floor:number;role:TeachingShape["role"];}
export const emptyTeachingMesh=():TeachingMesh=>({positions:[],normals:[],uvs:[],indices:[]});
export function appendTeachingMesh(target:TeachingMesh,part:TeachingMesh):void {
  const base=target.positions.length/3;
  for(const v of part.positions)target.positions.push(v);
  for(const v of part.normals)target.normals.push(v);
  for(const v of part.uvs)target.uvs.push(v);
  for(const v of part.indices)target.indices.push(v+base);
}
export function teachingFace(g:TeachingMesh,points:TeachingVec[]):void {
  if(points.length<3)return;
  const a=points[0],b=points[1],c=points[2],u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n);
  if(length<1e-10)return;
  const base=g.positions.length/3;
  points.forEach((p,i)=>{g.positions.push(...p);g.normals.push(...n.map(x=>x/length));g.uvs.push(i===1||i===2?1:0,i>=2?1:0);});
  for(let i=1;i<points.length-1;i++)g.indices.push(base,base+i,base+i+1);
}
export function teachingPolar(angle:number,radius:number,y=0):TeachingVec {
  const a=angle*Math.PI/180;return [radius*Math.sin(a),y,-radius*Math.cos(a)];
}
export function teachingLocal(angle:number,u:number,radius:number,y=0):TeachingVec {
  const a=angle*Math.PI/180;return [radius*Math.sin(a)+u*Math.cos(a),y,-radius*Math.cos(a)+u*Math.sin(a)];
}
export function teachingBox(position:TeachingVec,size:TeachingVec,yaw=0):TeachingMesh {
  const g=emptyTeachingMesh(),a=yaw*Math.PI/180;
  const corners:TeachingVec[]=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  const p=corners.map(c=>{const x=c[0]*size[0]/2,z=c[2]*size[2]/2;return [position[0]+x*Math.cos(a)+z*Math.sin(a),position[1]+c[1]*size[1]/2,position[2]-x*Math.sin(a)+z*Math.cos(a)] as TeachingVec;});
  for(const f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])teachingFace(g,f.map(i=>p[i]));
  return g;
}
export function teachingBeam(a:TeachingVec,b:TeachingVec,radius:number,sides=8):TeachingMesh {
  const g=emptyTeachingMesh(),length=Math.hypot(...b.map((x,i)=>x-a[i]));if(length<1e-6)return g;
  const d=b.map((x,i)=>(x-a[i])/length),up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];
  const x=[d[1]*up[2]-d[2]*up[1],d[2]*up[0]-d[0]*up[2],d[0]*up[1]-d[1]*up[0]],n=Math.hypot(...x);
  const u=x.map(x=>x/n),v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];
  const point=(t:number,end:TeachingVec):TeachingVec=>end.map((c,i)=>c+radius*(Math.cos(t)*u[i]+Math.sin(t)*v[i])) as TeachingVec;
  for(let i=0;i<sides;i++){const c=i/sides*Math.PI*2,e=(i+1)/sides*Math.PI*2;
    teachingFace(g,[point(c,a),point(e,a),point(e,b),point(c,b)]);
    teachingFace(g,[a,point(e,a),point(c,a)]);teachingFace(g,[b,point(c,b),point(e,b)]);
  }return g;
}
export function teachingEllipsoid(center:TeachingVec,size:TeachingVec):TeachingMesh {
  const g=emptyTeachingMesh(),point=(u:number,v:number):TeachingVec=>[center[0]+Math.sin(v)*Math.cos(u)*size[0]/2,center[1]+Math.cos(v)*size[1]/2,center[2]+Math.sin(v)*Math.sin(u)*size[2]/2];
  for(let v=0;v<6;v++)for(let u=0;u<10;u++){
    const a=u*Math.PI/5,b=(u+1)*Math.PI/5,c=v*Math.PI/6,d=(v+1)*Math.PI/6;
    if(v===0)teachingFace(g,[point(a,c),point(a,d),point(b,d)]);
    else if(v===5)teachingFace(g,[point(a,c),point(a,d),point(b,c)]);
    else teachingFace(g,[point(a,c),point(a,d),point(b,d),point(b,c)]);
  }return g;
}
function area(p:TeachingPoint[]):number {return p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;}
function halfPlane(p:TeachingPoint[],a:TeachingPoint,b:TeachingPoint,sign:number,inside:boolean):TeachingPoint[] {
  const distance=(p:TeachingPoint)=>sign*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]));
  const out:TeachingPoint[]=[];
  for(let i=0;i<p.length;i++){
    const c=p[i],d=p[(i+1)%p.length],dc=distance(c),dd=distance(d),ic=inside?dc>=-1e-9:dc<=1e-9,id=inside?dd>=-1e-9:dd<=1e-9;
    if(ic)out.push(c);if(ic!==id){const t=dc/(dc-dd);out.push([c[0]+t*(d[0]-c[0]),c[1]+t*(d[1]-c[1])]);}
  }return out.filter((p,i)=>i===0||Math.hypot(p[0]-out[i-1][0],p[1]-out[i-1][1])>1e-8);
}
export function subtractTeachingHole(p:TeachingPoint[],hole:TeachingPoint[]):TeachingPoint[][] {
  const result:TeachingPoint[][]=[],sign=area(hole)>0?1:-1;let remaining=p;
  for(let i=0;i<hole.length&&remaining.length>=3;i++){
    const a=hole[i],b=hole[(i+1)%hole.length],out=halfPlane(remaining,a,b,sign,false);
    if(out.length>=3&&Math.abs(area(out))>1e-7)result.push(out);
    remaining=halfPlane(remaining,a,b,sign,true);
  }return result;
}
export function teachingPrism(polygon:TeachingPoint[],top:number,thickness:number):TeachingMesh {
  const g=emptyTeachingMesh();if(polygon.length<3||Math.abs(area(polygon))<1e-8)return g;
  const p=area(polygon)>0?[...polygon].reverse():polygon;
  teachingFace(g,p.map(([x,z])=>[x,top,z]));teachingFace(g,[...p].reverse().map(([x,z])=>[x,top-thickness,z]));
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];teachingFace(g,[[a[0],top,a[1]],[a[0],top-thickness,a[1]],[b[0],top-thickness,b[1]],[b[0],top,b[1]]]);}
  return g;
}
export function teachingSector(a:number,b:number,r0:number,r1:number,top:number,thickness:number,holes:TeachingPoint[][]=[]):TeachingMesh {
  const g=emptyTeachingMesh(),count=Math.max(1,Math.ceil((b-a)/2.5)),radial=Math.max(1,Math.ceil((r1-r0)/4));
  for(let i=0;i<count;i++)for(let j=0;j<radial;j++){
    const aa=a+(b-a)*i/count,bb=a+(b-a)*(i+1)/count,lo=r0+(r1-r0)*j/radial,hi=r0+(r1-r0)*(j+1)/radial;
    let pieces:TeachingPoint[][]=[[teachingPolar(aa,lo),teachingPolar(bb,lo),teachingPolar(bb,hi),teachingPolar(aa,hi)].map(p=>[p[0],p[2]])];
    for(const hole of holes){const next:TeachingPoint[][]=[];for(let k=0;k<pieces.length;k++)next.push(...subtractTeachingHole(pieces[k],hole));pieces=next;}
    for(let k=0;k<pieces.length;k++)appendTeachingMesh(g,teachingPrism(pieces[k],top,thickness));
  }return g;
}
export function createTeachingBatches(shapes:readonly TeachingShape[],collision=false,maxVertices=48000):TeachingBatch[] {
  const result:TeachingBatch[]=[],groups=new Map<string,TeachingBatch>();
  for(const s of shapes){
    if(collision?!s.collision:!s.visual)continue;
    const key=collision?`${s.floor}-${s.role}`:`${s.floor}-${s.role}-${s.material}`;
    let b=groups.get(key);
    if(!b||b.positions.length/3+s.mesh.positions.length/3>maxVertices){b={...emptyTeachingMesh(),name:`TeachingA_${s.floor}_${s.role}_${collision?"collision":s.material}_${result.length}`,material:s.material,floor:s.floor,role:s.role};groups.set(key,b);result.push(b);}
    appendTeachingMesh(b,s.mesh);
  }return result;
}
