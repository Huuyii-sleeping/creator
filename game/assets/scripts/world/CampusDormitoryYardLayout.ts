import {type Bounds2D} from "./CourtLayout";
import {DORMITORY_BUILDINGS,DORMITORY_PATHS,DORMITORY_PATH_BOXES} from "./CampusDormitoryLayout";
import {MAIN_AVENUE_LAYOUT} from "./CampusMainAvenueLayout";
import {subtractGroundRegions} from "./GroundSurfaceGeometry";

const [c,,b,a]=DORMITORY_BUILDINGS;
const cRouteX=MAIN_AVENUE_LAYOUT.cAccessX,abRouteX=(b.east+a.west)/2;
export const DORMITORY_YARD_SPEC={
  poleHeightM:2.1,poleRadiusM:.035,ropeHeightM:1.98,ropeSagM:.06,
  bambooSpacingM:1.5,bambooMinHeightM:4.8,bambooMaxHeightM:6.3,bambooRadiusM:.035,
  dryingEntranceWidthM:1.6,planterWidthM:.65,planterWallHeightM:.3,planterWallThicknessM:.08,planterPlantTopM:1.25,
  colors:{metal:"#8f999a",rope:"#b0afa0",stem:"#648047",node:"#819658",leaf:"#4e7542",leafLight:"#648951",ground:"#627e4f",
    planterWall:"#548163",planterSoil:"#655b45"},
} as const;
export const DORMITORY_DRYING_AREAS:Array<Bounds2D&{id:string}>=[
  {id:"C",west:c.east+1,east:cRouteX-3,north:c.z+3.5,south:MAIN_AVENUE_LAYOUT.corridor.north-3},
  {id:"B",west:b.east+1,east:abRouteX-3,north:b.z+4.5,south:b.south-3.5},
  {id:"A",west:abRouteX+3.2,east:a.west-1,north:a.z+4.5,south:a.south-3.5},
];
export const DORMITORY_DRYING_ENTRANCES=DORMITORY_DRYING_AREAS.map(area=>{
  const side=area.id==="A"?"east":"west",width=DORMITORY_YARD_SPEC.dryingEntranceWidthM;
  return {id:area.id,side,width,x:side==="east"?area.east-width/2:area.west+width/2,z:area.north};
});
// The user's red U-shaped borders enclose three sides; the blue north corner remains an open entrance.
export const DORMITORY_DRYING_PLANTERS:Array<Bounds2D&{id:string;area:string}>=[];
for(const area of DORMITORY_DRYING_AREAS){
  const width=DORMITORY_YARD_SPEC.planterWidthM,entry=DORMITORY_DRYING_ENTRANCES.find(e=>e.id===area.id)!;
  DORMITORY_DRYING_PLANTERS.push({id:`${area.id}-north`,area:area.id,north:area.north,south:area.north+width,
    west:entry.side==="west"?area.west+entry.width:area.west,east:entry.side==="east"?area.east-entry.width:area.east},
    {id:`${area.id}-outer`,area:area.id,north:area.north+width,south:area.south-width,
      west:entry.side==="west"?area.east-width:area.west,east:entry.side==="west"?area.east:area.west+width},
    {id:`${area.id}-south`,area:area.id,north:area.south-width,south:area.south,west:area.west,east:area.east});
}
export interface DryingPlanterBox {name:string;position:[number,number,number];size:[number,number,number];material:"planterWall"|"planterSoil";collision:boolean;}
export const DORMITORY_DRYING_PLANTER_BOXES:DryingPlanterBox[]=[];
for(const p of DORMITORY_DRYING_PLANTERS){
  const wall=DORMITORY_YARD_SPEC.planterWallThicknessM,height=DORMITORY_YARD_SPEC.planterWallHeightM;
  const x=(p.west+p.east)/2,z=(p.north+p.south)/2,w=p.east-p.west,d=p.south-p.north;
  for(const side of [-1,1]){
    DORMITORY_DRYING_PLANTER_BOXES.push({name:`DryingPlanter-${p.id}-x-${side}`,position:[x,height/2,z+side*(d-wall)/2],size:[w,height,wall],material:"planterWall",collision:true},
      {name:`DryingPlanter-${p.id}-z-${side}`,position:[x+side*(w-wall)/2,height/2,z],size:[wall,height,d-2*wall],material:"planterWall",collision:true});
  }
  DORMITORY_DRYING_PLANTER_BOXES.push({name:`DryingPlanter-${p.id}-soil`,position:[x,height-.07,z],size:[w-2*wall,.035,d-2*wall],material:"planterSoil",collision:false});
}
export const DORMITORY_BAMBOO_AREAS:Array<Bounds2D&{id:string}>=[
  {id:"C-east",west:cRouteX+3,east:b.west-1.2,north:c.z-3,south:MAIN_AVENUE_LAYOUT.corridor.north-3},
  {id:"C-front",west:c.east+1,east:b.west-1.2,north:Math.min(c.north,b.north)-3,south:c.z-3},
  {id:"AB-front",west:b.east+1.2,east:a.west-1.2,north:b.north+2,south:b.z-4.5},
];
const pathBounds=DORMITORY_PATH_BOXES.map(p=>({west:p.position[0]-p.size[0]/2,east:p.position[0]+p.size[0]/2,
  north:p.position[2]-p.size[2]/2,south:p.position[2]+p.size[2]/2}));
// Cut planting surfaces as well as trunks so the bamboo passage shows gray paving all the way through.
export const DORMITORY_BAMBOO_GROUND_REGIONS=DORMITORY_BAMBOO_AREAS.map(area=>({id:area.id,
  regions:subtractGroundRegions([area],pathBounds)}));
const areas=[...DORMITORY_DRYING_AREAS,...DORMITORY_BAMBOO_AREAS];
export const DORMITORY_YARD_BOUNDS:Bounds2D={west:Math.min(...areas.map(p=>p.west)),east:Math.max(...areas.map(p=>p.east)),
  north:Math.min(...areas.map(p=>p.north))-1,south:Math.max(...areas.map(p=>p.south))};
export interface DryingLine {area:string; x:number; north:number;south:number;poles:number[];}
export const DORMITORY_DRYING_LINES:DryingLine[]=[];
for(const area of DORMITORY_DRYING_AREAS)for(let i=0;i<3;i++){
  const north=area.north+1.2,south=area.south-1.2,segments=Math.ceil((south-north)/6);
  DORMITORY_DRYING_LINES.push({area:area.id,x:area.west+(area.east-area.west)*(i+1)/4,north,south,
    poles:Array.from({length:segments+1},(_,j)=>north+(south-north)*j/segments)});
}
export interface YardBamboo {area:string;x:number;z:number;height:number;seed:number;}
export const DORMITORY_YARD_BAMBOO:YardBamboo[]=[];
let seed=20261101;
function random():number {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
for(const area of DORMITORY_BAMBOO_AREAS){
  for(let x=area.west+.65;x<area.east-.4;x+=DORMITORY_YARD_SPEC.bambooSpacingM)
    for(let z=area.north+.65;z<area.south-.4;z+=DORMITORY_YARD_SPEC.bambooSpacingM){
      const px=x+(random()-.5)*.55,pz=z+(random()-.5)*.55;
      // Retain open room approaches even where a bamboo patch meets a branch of the path.
      if(DORMITORY_PATHS.some(path=>path.points.slice(1).some(([tx,tz],i)=>{
        const [sx,sz]=path.points[i],dx=tx-sx,dz=tz-sz,t=Math.max(0,Math.min(1,((px-sx)*dx+(pz-sz)*dz)/(dx*dx+dz*dz||1)));
        return Math.hypot(px-sx-t*dx,pz-sz-t*dz)<path.width/2+1;
      })))continue;
      DORMITORY_YARD_BAMBOO.push({area:area.id,x:px,z:pz,height:4.8+random()*1.5,seed:seed});
    }
}
