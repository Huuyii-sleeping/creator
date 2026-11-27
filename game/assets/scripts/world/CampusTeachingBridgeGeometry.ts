import {TEACHING_BRIDGES,TEACHING_BRIDGE_SPEC as s,teachingBridgeHeight,teachingBridgeApproachEnd,type TeachingBridge} from "./CampusTeachingBridgeLayout";
import {teachingFace,emptyTeachingMesh,createTeachingBatches,type TeachingMesh,type TeachingShape,type TeachingVec} from "./CampusTeachingAGeometry";
export function createTeachingBridgeShapes():TeachingShape[]{
  const shapes:TeachingShape[]=[];
  const strip=(b:TeachingBridge,name:string,mat:keyof typeof s.colors,x0:number,x1:number,z:number,width:number,low:number,high:number):void=>{
    // Short segments keep the character controller stable on the gently sloped deck.
    const n=Math.max(1,Math.ceil((x1-x0)/3));
    for(let i=0;i<n;i++){
      const a=x0+(x1-x0)*i/n,c=x0+(x1-x0)*(i+1)/n,ay=teachingBridgeHeight(b,a),cy=teachingBridgeHeight(b,c);
      const vs:TeachingVec[]=[[a,ay+low,z-width/2],[c,cy+low,z-width/2],[c,cy+low,z+width/2],[a,ay+low,z+width/2],
        [a,ay+high,z-width/2],[c,cy+high,z-width/2],[c,cy+high,z+width/2],[a,ay+high,z+width/2]];
      if(name==="ApproachWall")for(const p of vs){
        // End caps follow the original corridor wall rather than the wider floor/cut overlap.
        if(Math.abs(p[0]-b.insideWest)<1e-7)p[0]=teachingBridgeApproachEnd(b,"west",p[2]);
        if(Math.abs(p[0]-b.insideEast)<1e-7)p[0]=teachingBridgeApproachEnd(b,"east",p[2]);
      }
      const mesh:TeachingMesh=emptyTeachingMesh();
      for(const f of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])teachingFace(mesh,[...f].reverse().map(j=>vs[j]));
      shapes.push({name:`Bridge-${b.id}-${name}-${i}`,material:mat,mesh,floor:1,role:"shell",collision:true,visual:true});
    }
  };
  const half=s.clearWidth/2+s.wall/2;
  for(const b of TEACHING_BRIDGES){
    strip(b,"Deck","floor",b.insideWest,b.insideEast,b.z,s.clearWidth+s.wall*2,-s.slab,0);
    strip(b,"Roof","trim",b.west,b.east,b.z,s.roofWidth,s.wallHeight,s.wallHeight+s.roof);
    // Internal approach walls reserve an independent route through the edge classrooms.
    for(const side of [-1,1]){
      const z=b.z+side*half;
      for(const [x0,x1]of [[b.insideWest,b.west],[b.east,b.insideEast]]){
        const height=b.id==="ab"&&x0===b.insideWest?3.44:3.42;
        strip(b,"ApproachWall","inside",x0,x1,z,s.wall,0,height);
      }
      strip(b,"WallBelowWindows","wall",b.west,b.east,z,s.wall,0,s.windowSill);
      strip(b,"WallAboveWindows","wall",b.west,b.east,z,s.wall,s.windowTop,s.wallHeight);
      let start=b.west;
      for(let i=0;i<s.windowCount;i++){
        const x=b.west+(b.east-b.west)*(i+.5)/s.windowCount,l=x-s.windowWidth/2,r=x+s.windowWidth/2;
        strip(b,"WindowPier","wall",start,l,z,s.wall,s.windowSill,s.windowTop);
        strip(b,"InsetGlass","glass",l,r,z,.035,s.windowSill,s.windowTop);
        for(const u of [l,x,r])strip(b,"WindowFrame","frame",u-.0325,u+.0325,z,.15,s.windowSill,s.windowTop);
        for(const y of [s.windowSill,2.13,s.windowTop])strip(b,"WindowFrame","frame",l,r,z,.15,y-.0325,y+.0325);
        strip(b,"WindowSill","trim",l-.08,r+.08,z,.29,s.windowSill-.06,s.windowSill);
        start=r;
      }
      strip(b,"EndPier","wall",start,b.east,z,s.wall,s.windowSill,s.windowTop);
    }
  }return shapes;
}
export const createTeachingBridgeBatches=()=>createTeachingBatches(createTeachingBridgeShapes());
