import {type CanteenShape,type P3} from "./CampusCanteenLayout";
export interface CanteenGeometry {positions:number[];normals:number[];uvs:number[];indices:number[];}
export interface CanteenBatch extends CanteenGeometry {name:string;floor:number;material:string;}
const empty=():CanteenGeometry=>({positions:[],normals:[],uvs:[],indices:[]});
const sub=(a:P3,b:P3):P3=>a.map((v,i)=>v-b[i]) as P3;
const cross=(a:P3,b:P3):P3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:P3):P3=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n) as P3;};
function face(g:CanteenGeometry,p:P3[]):void{
  const base=g.positions.length/3,n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  p.forEach((v,i)=>{g.positions.push(...v);g.normals.push(...n);g.uvs.push(i===1||i===2?1:0,i>=2?1:0);});
  for(let i=1;i<p.length-1;i++)g.indices.push(base,base+i,base+i+1);
}
export function canteenShapeGeometry(s:CanteenShape):CanteenGeometry{
  const g=empty();
  if(s.kind==="barrier"){
    const a=s.a!,b=s.b!,h=s.guardHeight!,dx=b[0]-a[0],dz=b[2]-a[2],n=Math.hypot(dx,dz)||1,ox=-dz/n*.03,oz=dx/n*.03;
    const pts=[a,b,[b[0],b[1]+h,b[2]] as P3,[a[0],a[1]+h,a[2]] as P3];
    face(g,pts.map(p=>[p[0]+ox,p[1],p[2]+oz]));face(g,[...pts].reverse().map(p=>[p[0]-ox,p[1],p[2]-oz]));return g;
  }
  let axes:P3[]=[[1,0,0],[0,1,0],[0,0,1]];
  if(s.kind==="beam"){const y=unit(sub(s.b!,s.a!)),x=unit(cross(y,Math.abs(y[2])<.9?[0,0,1]:[1,0,0]));axes=[x,y,cross(x,y)];}
  const T=(p:P3):P3=>[0,1,2].map(i=>s.position[i]+p[0]*axes[0][i]+p[1]*axes[1][i]+p[2]*axes[2][i]) as P3;
  if(s.kind==="slopedSlab"){
    const a=s.a!,b=s.b!,left=a[0]<b[0]?a:b,right=a[0]<b[0]?b:a,h=s.size[1],w=s.size[2]/2;
    const corners:P3[]=[[left[0],left[1]-h,left[2]-w],[right[0],right[1]-h,right[2]-w],
      [right[0],right[1],right[2]-w],[left[0],left[1],left[2]-w],
      [left[0],left[1]-h,left[2]+w],[right[0],right[1]-h,right[2]+w],
      [right[0],right[1],right[2]+w],[left[0],left[1],left[2]+w]];
    for(const f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])face(g,f.map(i=>corners[i]));
  }else if(s.kind==="box"){
    const corners:P3[]=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(p=>T(p.map((v,i)=>v*s.size[i]/2) as P3));
    for(const f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])face(g,f.map(i=>corners[i]));
  }else if(s.kind==="sphere"){
    const point=(u:number,v:number):P3=>T([Math.sin(v)*Math.cos(u)*s.size[0]/2,Math.cos(v)*s.size[1]/2,Math.sin(v)*Math.sin(u)*s.size[2]/2]);
    for(let v=0;v<8;v++)for(let u=0;u<16;u++){
      const a=u*Math.PI/8,b=(u+1)*Math.PI/8,c=v*Math.PI/8,d=(v+1)*Math.PI/8;
      if(v===0)face(g,[point(a,c),point(a,d),point(b,d)]);
      else if(v===7)face(g,[point(a,c),point(a,d),point(b,c)]);
      else face(g,[point(a,c),point(a,d),point(b,d),point(b,c)]);
    }
  }else{
    // Thin rails and legs need fewer facets than the visible round seat tops.
    const r=s.size[0]/2,y=s.size[1]/2,N=r<.06?8:16;
    const p=(i:number,h:number):P3=>T([r*Math.cos(i/N*2*Math.PI),h,r*Math.sin(i/N*2*Math.PI)]);
    for(let i=0;i<N;i++){face(g,[p(i,-y),p(i,y),p(i+1,y),p(i+1,-y)]);face(g,[T([0,y,0]),p(i+1,y),p(i,y)]);face(g,[T([0,-y,0]),p(i,-y),p(i+1,-y)]);}
  }return g;
}
export function createCanteenBatches(shapes:readonly CanteenShape[],collision=false,maxVertices=50000):CanteenBatch[]{
  const result:CanteenBatch[]=[],groups=new Map<string,CanteenBatch>();
  for(const s of shapes.filter(s=>collision?s.collision:s.visual)){
    const part=canteenShapeGeometry(s),key=collision?`collision-${s.floor}`:`${s.floor}-${s.material}`;
    let b=groups.get(key);
    if(!b||b.positions.length/3+part.positions.length/3>maxVertices){b={...empty(),name:`Canteen_${s.floor}_${collision?"collision":s.material}_${result.length}`,floor:s.floor,material:s.material};groups.set(key,b);result.push(b);}
    const base=b.positions.length/3;b.positions.push(...part.positions);b.normals.push(...part.normals);b.uvs.push(...part.uvs);b.indices.push(...part.indices.map(i=>i+base));
  }return result;
}
