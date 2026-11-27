/** Clips triangle surfaces against an axis-aligned passage, preserving interpolated attributes. */
export interface MeshCutBox {min:readonly number[];max:readonly number[];}
export interface CuttableMesh {positions:number[];normals:number[];indices:number[];uvs?:number[];}
type Vertex={p:number[];n:number[];uv:number[]};
const EPS=1e-8;
function half(poly:Vertex[],axis:number,at:number,sign:number):Vertex[]{
  const result:Vertex[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=(a.p[axis]-at)*sign,db=(b.p[axis]-at)*sign;
    const ia=da>=-EPS,ib=db>=-EPS;
    if(ia)result.push(a);
    if(ia!==ib){const t=da/(da-db),lerp=(a:number[],b:number[])=>a.map((v,k)=>v+(b[k]-v)*t);
      result.push({p:lerp(a.p,b.p),n:lerp(a.n,b.n),uv:lerp(a.uv,b.uv)});}
  }return result;
}
export function subtractMeshBoxes<T extends CuttableMesh>(source:T,boxes:readonly MeshCutBox[]):T {
  if(!boxes.length||!source.indices.length)return source;
  let mesh=source;
  for(const box of boxes){
    // Most building batches (other floors, opposite wings) never touch the cut.
    let overlaps=true;
    for(let k=0;k<3;k++){let lo=Infinity,hi=-Infinity;for(let i=k;i<mesh.positions.length;i+=3){lo=Math.min(lo,mesh.positions[i]);hi=Math.max(hi,mesh.positions[i]);}
      if(hi<box.min[k]+EPS||lo>box.max[k]-EPS)overlaps=false;}
    if(!overlaps)continue;
    const positions:number[]=[],normals:number[]=[],indices:number[]=[],uvs:number[]=[];
    const emit=(poly:Vertex[]):void=>{
      for(let j=1;j+1<poly.length;j++){
        const tri=[poly[0],poly[j],poly[j+1]],u=tri[1].p.map((v,k)=>v-tri[0].p[k]),v=tri[2].p.map((v,k)=>v-tri[0].p[k]);
        if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<EPS)continue;
        for(const p of tri){indices.push(positions.length/3);positions.push(...p.p);const n=Math.hypot(...p.n)||1;normals.push(...p.n.map(v=>v/n));if(source.uvs)uvs.push(...p.uv);}
      }
    };
    for(let i=0;i<mesh.indices.length;i+=3){
      const tri=mesh.indices.slice(i,i+3).map(k=>({p:mesh.positions.slice(k*3,k*3+3),n:mesh.normals.slice(k*3,k*3+3),uv:mesh.uvs?.slice(k*2,k*2+2)??[]}));
      if([0,1,2].some(k=>tri.every(v=>v.p[k]<=box.min[k]+EPS)||tri.every(v=>v.p[k]>=box.max[k]-EPS))){emit(tri);continue;}
      let remaining=tri;
      for(let k=0;k<3&&remaining.length>=3;k++)for(const [at,insideSign]of [[box.min[k],1],[box.max[k],-1]]){
        emit(half(remaining,k,at,-insideSign));remaining=half(remaining,k,at,insideSign);
      }
    }
    mesh={...mesh,positions,normals,indices,...(source.uvs?{uvs}:{})};
  }return mesh;
}
