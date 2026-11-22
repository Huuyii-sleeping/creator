import {type Bounds2D} from "./CourtLayout";
import {CANTEEN_BOUNDS,type CanteenDoor,type CanteenShape,type P3,type CanteenMaterial} from "./CampusCanteenLayout";
import {NORTH_BLOCK_OFFSET_Z} from "./CampusNorthBlockLayout";
import {PHYSICAL_DIMENSIONS} from "./PhysicalDimensions";

const northBlockZ=(z:number):number=>z+NORTH_BLOCK_OFFSET_Z;

// Approved east-side plan. Sizes and the boiler building's exterior are estimates.
export const CANTEEN_EAST_SPEC={buildingHeight:4.8,wall:.18,pathWidth:1.7,edgePlantTop:1.55,innerPlantTop:.68,groundGrid:.3};
export const CANTEEN_EAST_BOILER:Bounds2D={west:-31,east:-19,north:northBlockZ(-179),south:northBlockZ(-160)};
export const CANTEEN_EAST_GARDEN:Bounds2D={west:CANTEEN_EAST_BOILER.west,east:CANTEEN_EAST_BOILER.east,north:northBlockZ(-141),south:northBlockZ(-120)};
export const CANTEEN_EAST_ROAD:Bounds2D={west:-41,east:-17.5,north:northBlockZ(-156),south:northBlockZ(-144)};
export const CANTEEN_EAST_BOUNDS:Bounds2D={west:-41,east:-17.5,north:northBlockZ(-181.5),south:northBlockZ(-117)};
// User-marked strip outside the canteen east wall. Keep the full road and door approach open.
export const CANTEEN_EAST_PLANTER_SPEC={width:3.2,wallHeight:.3,wallThickness:.1,plantTop:PHYSICAL_DIMENSIONS.playerHeightM,roadClearance:.5};
export const CANTEEN_EAST_PLANTERS:Bounds2D[]=[
  {west:CANTEEN_BOUNDS.east+.4,east:CANTEEN_BOUNDS.east+.4+CANTEEN_EAST_PLANTER_SPEC.width,
    north:CANTEEN_BOUNDS.north,south:CANTEEN_EAST_ROAD.north-CANTEEN_EAST_PLANTER_SPEC.roadClearance},
  {west:CANTEEN_BOUNDS.east+.4,east:CANTEEN_BOUNDS.east+.4+CANTEEN_EAST_PLANTER_SPEC.width,
    north:CANTEEN_EAST_ROAD.south+CANTEEN_EAST_PLANTER_SPEC.roadClearance,south:CANTEEN_BOUNDS.south},
];
export type EastPoint=[number,number];
type Curve=[EastPoint,EastPoint,EastPoint,EastPoint];
const mainCurves:Curve[]=[[[.5,0],[.5,.12],[.24,.1],[.24,.24]],[[.24,.24],[.24,.35],[.73,.35],[.73,.5]],
  [[.73,.5],[.73,.64],[.3,.62],[.3,.77]],[[.3,.77],[.3,.88],[.5,.9],[.5,1]]];
const westCurves:Curve[]=[[[0,.55],[.18,.55],[.26,.43],[.485,.355]]];
const garden=CANTEEN_EAST_GARDEN;
const world=(p:EastPoint):EastPoint=>[garden.west+p[0]*(garden.east-garden.west),garden.north+p[1]*(garden.south-garden.north)];
function sampleCurves(curves:Curve[]):EastPoint[]{
  const points:EastPoint[]=[];
  for(const [index,c]of curves.entries())for(let i=index?1:0;i<=24;i++){
    const t=i/24,u=1-t;
    points.push(world([0,1].map(a=>u*u*u*c[0][a]+3*u*u*t*c[1][a]+3*u*t*t*c[2][a]+t*t*t*c[3][a]) as EastPoint));
  }
  return points;
}
export const CANTEEN_EAST_PATHS=[{id:"main",points:sampleCurves(mainCurves)},{id:"west",points:sampleCurves(westCurves)}];
export const CANTEEN_EAST_ENTRANCES=[{id:"north",x:-25,z:garden.north,outside:[-25,northBlockZ(-143)] as EastPoint},
  {id:"south",x:-25,z:garden.south,outside:[-25,northBlockZ(-118.5)] as EastPoint},
  {id:"west",x:garden.west,z:garden.north+(garden.south-garden.north)*.55,outside:[-32.5,northBlockZ(-129.45)] as EastPoint}];
function segmentDistance(x:number,z:number,a:EastPoint,b:EastPoint):number{
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
}
export function canteenEastPathDistance(x:number,z:number):number{
  let distance=Infinity;
  for(const path of CANTEEN_EAST_PATHS)for(let i=1;i<path.points.length;i++)distance=Math.min(distance,segmentDistance(x,z,path.points[i-1],path.points[i]));
  return distance;
}
export interface EastPlant {x:number;z:number;radius:number;height:number;edge:boolean;seed:number;}
export const CANTEEN_EAST_PLANTS:EastPlant[]=[];
const addPlant=(x:number,z:number,edge:boolean,seed:number):void=>{
  const radius=edge?.54:.43;
  if(canteenEastPathDistance(x,z)<CANTEEN_EAST_SPEC.pathWidth/2+radius+.3)return;
  CANTEEN_EAST_PLANTS.push({x,z,radius,height:(edge?CANTEEN_EAST_SPEC.edgePlantTop:CANTEEN_EAST_SPEC.innerPlantTop)+Math.sin(seed*1.7)*(edge?.045:.12),edge,seed});
};
for(let i=0,z=garden.north+.6;z<garden.south-.6;z+=.85,i++)for(const x of [garden.west+.6,garden.east-.6])addPlant(x,z,true,i+(x===garden.west+.6?1:100));
for(let i=0,x=garden.west+1.4;x<garden.east-1.2;x+=.85,i++)for(const z of [garden.north+.6,garden.south-.6])addPlant(x,z,true,i+(z===garden.north+.6?200:300));
for(let row=0,z=garden.north+2;z<garden.south-1.8;z+=1.25,row++)for(let col=0,x=garden.west+2;x<garden.east-1.8;x+=1.2,col++)
  addPlant(x+Math.sin(row*3+col)*.16,z+Math.cos(row+col*2)*.16,false,400+row*11+col);
export const CANTEEN_EAST_STRIP_PLANTS:EastPlant[]=[];
for(const [section,bed]of CANTEEN_EAST_PLANTERS.entries()){
  const rows=Math.ceil((bed.south-bed.north-1.3)/.8);
  for(let row=0;row<=rows;row++)for(let col=0;col<3;col++)CANTEEN_EAST_STRIP_PLANTS.push({
    x:bed.west+.65+col*(CANTEEN_EAST_PLANTER_SPEC.width-1.3)/2,
    z:bed.north+.65+(bed.south-bed.north-1.3)*row/rows,radius:.46,
    height:CANTEEN_EAST_PLANTER_SPEC.plantTop,edge:true,seed:1000+section*1000+row*3+col});
}

export const CANTEEN_EAST_DOORS:CanteenDoor[]=[
  {id:"boiler-north",label:"锅炉房北门",x:-25,z:northBlockZ(-179),width:2.4,height:2.7,axis:"x",floor:0,double:true,inward:[0,0,1],openAngle:-90},
  {id:"boiler-south",label:"锅炉房南门",x:-25,z:northBlockZ(-160),width:2.4,height:2.7,axis:"x",floor:0,double:true,inward:[0,0,-1],openAngle:90},
  {id:"boiler-west",label:"锅炉房西门",x:-31,z:northBlockZ(-169.5),width:2.4,height:2.7,axis:"z",floor:0,double:true,inward:[1,0,0],openAngle:90},
  {id:"boiler-east",label:"锅炉房东门",x:-19,z:northBlockZ(-169.5),width:2.4,height:2.7,axis:"z",floor:0,double:true,inward:[-1,0,0],openAngle:-90},
];
export interface EastWindow {wall:string;axis:"x"|"z";at:number;center:number;width:number;bottom:number;top:number;}
export const CANTEEN_EAST_WINDOWS:EastWindow[]=[];
export const CANTEEN_EAST_SHAPES:CanteenShape[]=[];
const box=(name:string,p:P3,size:P3,material:CanteenMaterial,collision=true,visual=true):void=>{
  if(size.every(s=>s>1e-8))CANTEEN_EAST_SHAPES.push({name,kind:"box",position:p,size,material,floor:0,collision,visual});
};
for(const [i,bed]of CANTEEN_EAST_PLANTERS.entries()){
  const s=CANTEEN_EAST_PLANTER_SPEC,x=(bed.west+bed.east)/2,z=(bed.north+bed.south)/2,depth=bed.south-bed.north;
  for(const side of [bed.west+s.wallThickness/2,bed.east-s.wallThickness/2])
    box(`East-StripPlanter-${i}-side-${side}`,[side,s.wallHeight/2,z],[s.wallThickness,s.wallHeight,depth],"planterGreen");
  for(const end of [bed.north+s.wallThickness/2,bed.south-s.wallThickness/2])
    box(`East-StripPlanter-${i}-end-${end}`,[x,s.wallHeight/2,end],[s.width,s.wallHeight,s.wallThickness],"planterGreen");
  box(`East-StripPlanter-${i}-soil`,[x,.23,z],[s.width-.2,.06,depth-.2],"soil",false);
  box(`East-StripPlanter-${i}-hedge-collision`,[x,s.plantTop/2,z],[s.width-.2,s.plantTop,depth-.2],"leaf",true,false);
}
for(const [id,b]of [["BoilerFloor",CANTEEN_EAST_BOILER],["GardenFloor",garden],["RoadGround",CANTEEN_EAST_ROAD]] as const)
  box(`East-${id}`,[(b.west+b.east)/2,-.08,(b.north+b.south)/2],[b.east-b.west,.16,b.south-b.north],"tile",true,id==="BoilerFloor");
for(const door of CANTEEN_EAST_DOORS){
  const axis=door.axis,lo=axis==="x"?CANTEEN_EAST_BOILER.west:CANTEEN_EAST_BOILER.north;
  const hi=axis==="x"?CANTEEN_EAST_BOILER.east:CANTEEN_EAST_BOILER.south,at=axis==="x"?door.z:door.x,center=axis==="x"?door.x:door.z;
  const windowCenters=[center-(axis==="x"?3.8:5.2),center+(axis==="x"?3.8:5.2)];
  const openings=[{center,width:door.width,bottom:0,top:door.height},...windowCenters.map(center=>({center,width:axis==="x"?1.8:2.6,bottom:1.25,top:2.9}))];
  const coords=[lo,hi];
  for(const o of openings)coords.push(o.center-o.width/2,o.center+o.width/2);
  coords.sort((a,b)=>a-b);
  const heights=[0,1.25,door.height,2.9,CANTEEN_EAST_SPEC.buildingHeight];
  for(let i=1;i<coords.length;i++)for(let j=1;j<heights.length;j++){
    const a=coords[i-1],b=coords[i],low=heights[j-1],high=heights[j],mid=(a+b)/2,y=(low+high)/2;
    if(openings.some(o=>mid>o.center-o.width/2-1e-8&&mid<o.center+o.width/2+1e-8&&y>o.bottom-1e-8&&y<o.top+1e-8))continue;
    box(`East-${door.id}-wall-${i}-${j}`,axis==="x"?[mid,y,at]:[at,y,mid],axis==="x"?[b-a,high-low,.18]:[.18,high-low,b-a],"wall");
  }
  for(const [i,c]of windowCenters.entries()){
    const width=axis==="x"?1.8:2.6,bottom=1.25,top=2.9;
    CANTEEN_EAST_WINDOWS.push({wall:door.id,axis,at,center:c,width,bottom,top});
    const part=(name:string,u:number,y:number,w:number,h:number,m:CanteenMaterial):void=>
      box(`East-${door.id}-window-${i}-${name}`,axis==="x"?[u,y,at]:[at,y,u],axis==="x"?[w,h,.06]:[.06,h,w],m,m==="glass");
    for(const u of [c-width/2+.04,c,c+width/2-.04])part(`vertical-${u}`,u,(bottom+top)/2,.08,top-bottom,"frame");
    for(const y of [bottom+.04,top-.04])part(`horizontal-${y}`,c,y,width,.08,"frame");
    part("glass",c,(bottom+top)/2,width-.16,top-bottom-.16,"glass");
  }
  for(const u of [center-door.width/2-.04,center+door.width/2+.04])
    box(`East-${door.id}-door-frame-${u}`,axis==="x"?[u,door.height/2,at]:[at,door.height/2,u],axis==="x"?[.08,door.height,.22]:[.22,door.height,.08],"frame");
}
box("East-Boiler-flat-roof",[-25,4.92,northBlockZ(-169.5)],[12.5,.24,19.5],"roof");
for(const x of [-31.1,-18.9])box(`East-Boiler-roof-edge-x-${x}`,[x,5.14,northBlockZ(-169.5)],[.16,.2,19.5],"trim");
for(const z of [northBlockZ(-179.1),northBlockZ(-159.9)])box(`East-Boiler-roof-edge-z-${z}`,[-25,5.14,z],[12.5,.2,.16],"trim");
for(const [i,p]of CANTEEN_EAST_PLANTS.entries()){
  if(p.edge)box(`East-Garden-hedge-collision-${i}`,[p.x,.58,p.z],[p.radius*1.65,1.16,p.radius*1.65],"leaf",true,false);
}
export const CANTEEN_EAST_MAP_POINTS=[
  {id:"road-west",label:"食堂东门 · 宽道路",x:-37,z:northBlockZ(-150),y:0,yaw:90},
  {id:"road-east",label:"食堂东侧 · 宽道路东端",x:CANTEEN_EAST_ROAD.east-2,z:northBlockZ(-150),y:0,yaw:270},
  ...CANTEEN_EAST_DOORS.map(d=>({id:d.id,label:d.label,x:d.x-d.inward[0]*2,z:d.z-d.inward[2]*2,y:0,yaw:d.id.endsWith("north")?180:d.id.endsWith("south")?0:d.id.endsWith("west")?90:270})),
  {id:"boiler-inside",label:"锅炉房 · 室内",x:-25,z:northBlockZ(-169.5),y:0,yaw:0},
  ...CANTEEN_EAST_ENTRANCES.map(e=>({id:"garden-"+e.id,label:`小花园 · ${e.id==="north"?"北":e.id==="south"?"南":"西"}入口`,x:e.outside[0],z:e.outside[1],y:0,yaw:e.id==="north"?180:e.id==="south"?0:90})),
  {id:"garden-junction",label:"小花园 · 弯路交汇",x:-25.18,z:northBlockZ(-133.545),y:0,yaw:180},
  {id:"garden-south-bend",label:"小花园 · 南侧弯道",x:-27.4,z:northBlockZ(-124.83),y:0,yaw:0},
];
