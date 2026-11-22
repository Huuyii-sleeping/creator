import {type CanteenBatch,createCanteenBatches} from "./CampusCanteenGeometry";
import {type CanteenShape} from "./CampusCanteenLayout";
import {groundSurfaceMeshData} from "./GroundSurfaceGeometry";
import {CANTEEN_EAST_GARDEN,CANTEEN_EAST_ROAD,CANTEEN_EAST_SPEC,CANTEEN_EAST_SHAPES,CANTEEN_EAST_PLANTS,CANTEEN_EAST_STRIP_PLANTS,canteenEastPathDistance} from "./CampusCanteenEastLayout";

const empty=(name:string,material:string):CanteenBatch=>({name,material,floor:0,positions:[],normals:[],uvs:[],indices:[]});
interface SurfaceVertex {x:number;z:number;value:number;}
function clip(vertices:SurfaceVertex[],grass:boolean):SurfaceVertex[]{
  const out:SurfaceVertex[]=[];
  const inside=(v:SurfaceVertex)=>grass?v.value>=0:v.value<=0;
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length],ia=inside(a),ib=inside(b);
    if(ia)out.push(a);
    if(ia!==ib){const t=a.value/(a.value-b.value);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,value:0});}
  }
  return out;
}
function polygon(batch:CanteenBatch,vertices:SurfaceVertex[]):void{
  if(vertices.length<3)return;
  const area=vertices.reduce((a,p,i)=>a+p.x*vertices[(i+1)%vertices.length].z-p.z*vertices[(i+1)%vertices.length].x,0);
  if(Math.abs(area)<1e-9)return;
  const base=batch.positions.length/3;
  for(const p of vertices){batch.positions.push(p.x,0,p.z);batch.normals.push(0,1,0);batch.uvs.push(p.x,p.z);}
  for(let i=1;i<vertices.length-1;i++)batch.indices.push(base,base+i,base+i+1);
}
let surfaces:readonly CanteenBatch[]|null=null;
export function createCanteenEastSurfaces():readonly CanteenBatch[]{
  if(surfaces)return surfaces;
  const g=CANTEEN_EAST_GARDEN,grass=empty("CanteenEastGrass","seatGreen"),paving=empty("CanteenEastPaving","tile");
  const nx=Math.ceil((g.east-g.west)/CANTEEN_EAST_SPEC.groundGrid),nz=Math.ceil((g.south-g.north)/CANTEEN_EAST_SPEC.groundGrid);
  const vertices:SurfaceVertex[][]=[];
  for(let z=0;z<=nz;z++){
    const row:SurfaceVertex[]=[];
    for(let x=0;x<=nx;x++){const wx=g.west+(g.east-g.west)*x/nx,wz=g.north+(g.south-g.north)*z/nz;
      row.push({x:wx,z:wz,value:canteenEastPathDistance(wx,wz)-CANTEEN_EAST_SPEC.pathWidth/2});}
    vertices.push(row);
  }
  // Complementary clipped triangles give grass and paving one shared boundary,
  // at the same height with no overlapping top faces or hidden concrete underneath.
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const a=vertices[z][x],b=vertices[z+1][x],c=vertices[z+1][x+1],d=vertices[z][x+1];
    for(const triangle of [[a,b,c],[a,c,d]]){polygon(grass,clip(triangle,true));polygon(paving,clip(triangle,false));}
  }
  const road=groundSurfaceMeshData([CANTEEN_EAST_ROAD]),base=paving.positions.length/3;
  paving.positions.push(...road.positions);paving.normals.push(...road.normals);paving.uvs.push(...road.uvs);paving.indices.push(...road.indices.map(n=>n+base));
  surfaces=[grass,paving];return surfaces;
}
export function createCanteenEastBatches():CanteenBatch[]{
  const foliage:CanteenShape[]=[];
  for(const [i,p]of CANTEEN_EAST_PLANTS.entries()){
    foliage.push({name:`East-Garden-stem-${i}`,kind:"cylinder",position:[p.x,p.height*.25,p.z],size:[.035,p.height*.5,.035],material:"wood",floor:0,collision:false,visual:true});
    for(let lobe=0;lobe<3;lobe++){
      const angle=lobe*2.4+p.seed*.27,offset=lobe?p.radius*.4:0;
      foliage.push({name:`East-Garden-leaves-${i}-${lobe}`,kind:"sphere",position:[p.x+Math.cos(angle)*offset,p.height*(lobe?.6:.7),p.z+Math.sin(angle)*offset],
        size:[p.radius*(lobe?1.3:1.5),p.height*(lobe?.65:.6),p.radius*(lobe?1.3:1.5)],material:p.edge?"planterGreen":lobe===1?"seatGreen":"leaf",floor:0,collision:false,visual:true});
    }
  }
  for(const [i,p]of CANTEEN_EAST_STRIP_PLANTS.entries()){
    const bottom=.3,height=p.height-bottom;
    foliage.push({name:`East-StripPlanter-leaves-${i}`,kind:"sphere",position:[p.x,bottom+height/2,p.z],
      size:[p.radius*2,height,p.radius*2],material:i%5===0?"leaf":"planterGreen",floor:0,collision:false,visual:true});
  }
  // Faceted foliage may split normals further during GLB export; leave capacity for those vertices.
  const batches=createCanteenBatches([...CANTEEN_EAST_SHAPES,...foliage],false,32000);
  for(const b of batches)b.name=b.name.replace("Canteen_","CanteenEast_");
  return [...batches,...createCanteenEastSurfaces()];
}
