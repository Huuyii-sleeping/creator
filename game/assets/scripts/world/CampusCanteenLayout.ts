import {type Bounds2D} from "./CourtLayout";
import {DORMITORY_BUILDINGS} from "./CampusDormitoryLayout";
import {NORTH_BLOCK_OFFSET_Z} from "./CampusNorthBlockLayout";

// User-approved cafeteria drawings, 2026-11-04. Dimensions are implementation estimates.
export const CANTEEN_SPEC={width:70,depth:60,floors:2,floorHeight:4.2,wall:.16,slab:.16,
  staffWidth:20,stairLength:10,stairDepth:6.4,flightWidth:2.8,landingDepth:3,stepsPerFlight:14,
  guardHeight:1.1,guardInfillSpacing:.18,boothHeight:2.6,servingBottom:1.04,servingTop:1.7,
  colors:{wall:"#d4bd79",trim:"#e4ddc5",tile:"#c6c8bf",inside:"#e6e4da",roof:"#b9b9ad",
    stainless:"#aeb9bd",frame:"#edece5",glass:"#b7d0d5",counter:"#d8dcd4",bowl:"#eeeade",
    leaf:"#78925d",food:"#cc9c62",rice:"#d6d0b8",seatBlue:"#699ab6",seatGreen:"#86a56e",
    seatRed:"#b97666",seatYellow:"#d1b55f",wood:"#ad8e65",light:"#f7f2df",planterGreen:"#548163",soil:"#655b45"}} as const;
export type CanteenMaterial=keyof typeof CANTEEN_SPEC.colors;
export type P3=[number,number,number];
export const CANTEEN_ENTRANCE_SPEC={steps:3,riser:.15,tread:.55,landingDepth:.65,widthMargin:.4} as const;
export const CANTEEN_BASE_HEIGHT=CANTEEN_ENTRANCE_SPEC.steps*CANTEEN_ENTRANCE_SPEC.riser;
export interface CanteenShape {name:string;kind:"box"|"cylinder"|"sphere"|"beam"|"barrier"|"slopedSlab";position:P3;size:P3;
  material:CanteenMaterial;floor:number;visual:boolean;collision:boolean;a?:P3;b?:P3;radius?:number;guardHeight?:number;}
export interface CanteenDoor {id:string;label:string;x:number;z:number;width:number;height:number;axis:"x"|"z";
  floor:number;double:boolean;inward:P3;openAngle:number;baseY?:number;}
export interface CanteenStair extends Bounds2D {id:string;westSide:boolean;northSide:boolean;firstZ:number;returnZ:number;
  innerX:number;outerX:number;turnX:number;hole:Bounds2D;}
export const CANTEEN_ORIGIN={x:-111,z:-180+NORTH_BLOCK_OFFSET_Z};
export const CANTEEN_BOUNDS:Bounds2D={west:-111,east:-41,north:CANTEEN_ORIGIN.z,south:CANTEEN_ORIGIN.z+CANTEEN_SPEC.depth};
export const CANTEEN_SHOP={west:13.5,east:20,north:55.5,south:60,doorX:16.75};
export const CANTEEN_TEACHER={west:0,east:31.4,north:34,south:60,diningWest:6.4,doorX:25.9};
const aBuilding=DORMITORY_BUILDINGS.find(b=>b.id==="A")!;
export const CANTEEN_A_PLANTER={west:aBuilding.east,east:aBuilding.east+2.4,north:aBuilding.north,south:aBuilding.south,
  wallHeight:.3,plantTop:.55};
export const CANTEEN_THERMOS_RACK={west:CANTEEN_A_PLANTER.east,east:CANTEEN_A_PLANTER.east+.65,north:aBuilding.z+1.1,south:CANTEEN_A_PLANTER.south,
  shelfHeights:[.38,1.02],height:1.5};
// The northern section has no rack; widen only that section and join the southern bed.
export const CANTEEN_A_PLANTER_NORTH={...CANTEEN_A_PLANTER,east:aBuilding.east+4.5,south:CANTEEN_THERMOS_RACK.north};
// West facade dispensing bays leave each existing staff doorway accessible.
export const CANTEEN_HOT_WATER_BAYS=[{north:34,south:36.7},{north:40.3,south:48.7},{north:52.3,south:58}];
export const CANTEEN_STAIRS:CanteenStair[]=[
  {id:"north-west",x:32,z:0,westSide:true,northSide:true},{id:"north-east",x:50,z:0,westSide:false,northSide:true},
  {id:"south-west",x:32,z:53.6,westSide:true,northSide:false},{id:"south-east",x:50,z:53.6,westSide:false,northSide:false},
].map(p=>({id:p.id,westSide:p.westSide,northSide:p.northSide,west:p.x,east:p.x+10,north:p.z,south:p.z+6.4,
  firstZ:p.z+(p.northSide?1.6:4.8),returnZ:p.z+(p.northSide?4.8:1.6),innerX:p.x+(p.westSide?9.8:.2),
  outerX:p.x+(p.westSide?3:7),turnX:p.x+(p.westSide?1.5:8.5),
  hole:{west:p.x+(p.westSide?0:.2),east:p.x+(p.westSide?9.8:10),north:p.z,south:p.z+6.4}}));
export const CANTEEN_DOORS:CanteenDoor[]=([
  {id:"north",label:"北门",x:46,z:0,width:4,height:2.9,axis:"x",floor:0,double:true,inward:[0,0,1],openAngle:-90},
  {id:"south",label:"南门",x:46,z:60,width:4,height:2.9,axis:"x",floor:0,double:true,inward:[0,0,-1],openAngle:90},
  {id:"east",label:"东门",x:70,z:30,width:4,height:2.9,axis:"z",floor:0,double:true,inward:[-1,0,0],openAngle:-90},
  ...[6,20.5,38.5,50.5].map((z,i)=>({id:`staff-${i}`,label:["仓储后勤门","备餐后勤门","加工后勤门","清洗后勤门"][i],
    x:0,z,width:1.8,height:2.5,axis:"z" as const,floor:0,double:false,inward:[1,0,0] as P3,openAngle:90})),
  {id:"shop",label:"小食堂",x:16.75,z:60,width:1.8,height:2.4,axis:"x",floor:0,double:false,inward:[0,0,-1],openAngle:90},
  {id:"teacher",label:"老师食堂南门",x:CANTEEN_TEACHER.doorX,z:60,width:2.4,height:2.6,axis:"x",floor:0,double:true,inward:[0,0,-1],openAngle:90},
  {id:"teacher-kitchen",label:"老师食堂备餐门",x:3.2,z:34,width:1.8,height:2.5,axis:"x",floor:0,double:false,inward:[0,0,1],openAngle:90},
  ...[0,1].map(floor=>({id:`service-${floor}`,label:floor?"2层后勤通道":"老师食堂与学生区通道",x:floor?20:CANTEEN_TEACHER.east,z:floor?54.05:52.35,width:2.0,height:2.5,
    axis:"z" as const,floor,double:true,inward:[-1,0,0] as P3,openAngle:-90})),
] satisfies CanteenDoor[]).map(d=>({...d,baseY:CANTEEN_BASE_HEIGHT}));
export const CANTEEN_EXTERIOR_DOORS=CANTEEN_DOORS.filter(d=>d.floor===0&&(d.x===0||d.x===CANTEEN_SPEC.width||d.z===0||d.z===CANTEEN_SPEC.depth));
export const CANTEEN_WRAP_ENTRANCES=CANTEEN_EXTERIOR_DOORS.filter(d=>["north","south","east","shop","teacher"].indexOf(d.id)>=0);
export const CANTEEN_TABLES:Array<{floor:number;x:number;z:number}>=[];
for(let floor=0;floor<2;floor++)for(const z of [14,17,20,23,26,34,37,40,43,46])
  for(const x of [33,36.6,40.2,43.8,50.2,53.8,57.4,61,64.6])
    CANTEEN_TABLES.push({floor,x:floor===0&&z>=CANTEEN_TEACHER.north&&x===33?33.6:x,z});
export const CANTEEN_TEACHER_TABLES:Array<{floor:number;x:number;z:number}>=[];
for(const z of [38,42,46,50])for(const x of [10,16,23,28])CANTEEN_TEACHER_TABLES.push({floor:0,x,z});
export interface CanteenBooth extends Bounds2D {floor:number;side:"west"|"north"|"south";}
export const CANTEEN_BOOTHS:CanteenBooth[]=[];
for(let floor=0;floor<2;floor++){
  const first=floor?3.2:10,pitch=floor?4.5:5,end=floor?52.3:CANTEEN_TEACHER.north-1.5;
  for(let z=first;z<Math.min(50,end);z+=pitch){
    CANTEEN_BOOTHS.push({floor,side:"west",west:20.15,east:22.65,
      north:floor&&z===first?2.7:z,south:Math.min(z+pitch,end)});
  }
  if(floor===1)for(const [lo,hi,z,count,side]of [[22.65,31.4,1.3,3,"north"],[22.65,31.4,57.3,3,"south"],[42.8,49.2,57.3,2,"south"]] as const){
    const bay=(hi-lo)/count;for(let i=0;i<count;i++)CANTEEN_BOOTHS.push({floor,side,west:lo+i*bay,east:lo+(i+1)*bay,north:z,south:z+1.4});
  }
}
// Nominal serving bays share one counter/enclosure. Only true row ends have side walls.
export const CANTEEN_BOOTH_ROWS:CanteenBooth[]=[];
for(const b of CANTEEN_BOOTHS){
  const prev=CANTEEN_BOOTH_ROWS[CANTEEN_BOOTH_ROWS.length-1],west=b.side==="west";
  const touches=prev&&prev.floor===b.floor&&prev.side===b.side&&(west?
    prev.west===b.west&&prev.east===b.east&&Math.abs(prev.south-b.north)<1e-6:
    prev.north===b.north&&prev.south===b.south&&Math.abs(prev.east-b.west)<1e-6);
  if(touches){if(west)prev.south=b.south;else prev.east=b.east;}
  else CANTEEN_BOOTH_ROWS.push({...b});
}
export const CANTEEN_SERVING_WINDOWS=CANTEEN_BOOTH_ROWS.map((b,id)=>{
  const west=b.side==="west",span=west?b.south-b.north:b.east-b.west;
  return {id,floor:b.floor,axis:west?"z" as const:"x" as const,at:west?(b.north+b.south)/2:(b.west+b.east)/2,
    coord:west?b.east:b.side==="north"?b.south:b.north,width:span-.12,
    bottom:CANTEEN_SPEC.servingBottom,top:CANTEEN_SPEC.servingTop,
    normal:(west?[1,0,0]:[0,0,b.side==="north"?1:-1]) as P3};
});
export const CANTEEN_TEACHER_COUNTER:CanteenBooth={floor:0,side:"west",west:4.6,east:6.4,north:35.2,south:53.5};
export const CANTEEN_TEACHER_BOOTHS:CanteenBooth[]=Array.from({length:3},(_,i)=>({...CANTEEN_TEACHER_COUNTER,
  north:35.2+i*6.1,south:35.2+(i+1)*6.1}));
export const CANTEEN_TEACHER_WINDOW={id:-1,floor:0,axis:"z" as const,at:(35.2+53.5)/2,coord:6.4,width:53.5-35.2-.12,
  bottom:CANTEEN_SPEC.servingBottom,top:CANTEEN_SPEC.servingTop,normal:[1,0,0] as P3};
export const CANTEEN_SHAPES:CanteenShape[]=[];
function shape(name:string,kind:CanteenShape["kind"],position:P3,size:P3,material:CanteenMaterial,floor:number,collision=false,visual=true):CanteenShape{
  const s:CanteenShape={name,kind,position,size,material,floor,collision,visual};CANTEEN_SHAPES.push(s);return s;
}
function box(name:string,x:number,y:number,z:number,w:number,h:number,d:number,m:CanteenMaterial,f=-1,c=true,v=true):void{
  if(w>0&&h>0&&d>0)shape(name,"box",[x,y,z],[w,h,d],m,f,c,v);
}
function cyl(name:string,x:number,y:number,z:number,r:number,h:number,m:CanteenMaterial,f:number):void{shape(name,"cylinder",[x,y,z],[r*2,h,r*2],m,f);}
function ball(name:string,x:number,y:number,z:number,r:number,m:CanteenMaterial,f:number):void{shape(name,"sphere",[x,y,z],[r*2,r*2,r*2],m,f);}
function tube(name:string,a:P3,b:P3,r:number,m:CanteenMaterial,f:number):void{
  const s=shape(name,"beam",[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[r*2,Math.hypot(...a.map((v,i)=>b[i]-v)),r*2],m,f);
  s.a=a;s.b=b;s.radius=r;
}
function guard(name:string,a:P3,b:P3,f:number):void{
  const h=CANTEEN_SPEC.guardHeight;
  tube(name+"-top",[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.035,"stainless",f);
  tube(name+"-mid",[a[0],a[1]+.52,a[2]],[b[0],b[1]+.52,b[2]],.025,"stainless",f);
  tube(name+"-lower",[a[0],a[1]+.12,a[2]],[b[0],b[1]+.12,b[2]],.02,"stainless",f);
  const length=Math.hypot(b[0]-a[0],b[2]-a[2]),count=Math.max(1,Math.ceil(length/.65));
  for(let i=0;i<=count;i++){const t=i/count,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;
    tube(name+`-post-${i}`,[x,y,z],[x,y+h,z],.025,"stainless",f);}
  const infill=Math.max(1,Math.ceil(length/CANTEEN_SPEC.guardInfillSpacing));
  for(let i=1;i<infill;i++){const t=i/infill,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;
    tube(name+`-baluster-${i}`,[x,y+.12,z],[x,y+h,z],.013,"stainless",f);}
  const g=shape(name+"-collision","barrier",[0,0,0],[.06,h,.06],"stainless",f,true,false);g.a=a;g.b=b;g.guardHeight=h;
}
function splitInterval(lo:number,hi:number,gaps:number[][]):number[][]{
  let p=[[lo,hi]];for(const [a,b]of gaps){const next:number[][]=[];
    for(const [u,v]of p)next.push(...(v<=a||u>=b?[[u,v]]:[[u,Math.min(a,v)],[Math.max(b,u),v]].filter(([x,y])=>y>x)));
    p=next;
  }return p;
}
export function subtractCanteenBounds(a:Bounds2D,b:Bounds2D):Bounds2D[]{
  const w=Math.max(a.west,b.west),e=Math.min(a.east,b.east),n=Math.max(a.north,b.north),s=Math.min(a.south,b.south);
  if(w>=e||n>=s)return[a];return[{west:a.west,east:a.east,north:a.north,south:n},{west:a.west,east:a.east,north:s,south:a.south},
    {west:a.west,east:w,north:n,south:s},{west:e,east:a.east,north:n,south:s}].filter(r=>r.east-r.west>1e-6&&r.south-r.north>1e-6);
}
export let CANTEEN_UPPER_FLOOR:Bounds2D[]=[{west:0,east:70,north:0,south:60}];
for(const stair of CANTEEN_STAIRS){const next:Bounds2D[]=[];for(const r of CANTEEN_UPPER_FLOOR)next.push(...subtractCanteenBounds(r,stair.hole));CANTEEN_UPPER_FLOOR=next;}
function floorSlab(region:Bounds2D,y:number,name:string,mat:CanteenMaterial,f:number):void{
  // Ammo needs short surface triangles, including on the 70m dining floor.
  const nx=Math.ceil((region.east-region.west)/10),nz=Math.ceil((region.south-region.north)/10);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const w=(region.east-region.west)/nx,d=(region.south-region.north)/nz;
    box(`${name}-${i}-${j}`,region.west+w*(i+.5),y-.08,region.north+d*(j+.5),w,.16,d,mat,f);}
}
floorSlab({west:0,east:70,north:0,south:60},0,"CanteenSlab0","tile",0);
CANTEEN_UPPER_FLOOR.forEach((r,i)=>floorSlab(r,4.2,`CanteenSlab1-${i}`,"tile",1));
floorSlab({west:-.22,east:70.22,north:-.22,south:60.22},8.4,"CanteenRoof","roof",-1);
interface Opening {at:number;width:number;bottom:number;top:number;glass?:boolean;}
function wall(axis:"x"|"z",coord:number,length:number,openings:Opening[],floor:number,name:string,mat:CanteenMaterial,start=0):void{
  const y=floor*4.2,sorted=[...openings].sort((a,b)=>a.at-b.at);let last=start;
  const part=(a:number,b:number,bottom:number,top:number,label:string)=>axis==="x"?
    box(name+label,(a+b)/2,y+(bottom+top)/2,coord,b-a,top-bottom,.16,mat,-1):box(name+label,coord,y+(bottom+top)/2,(a+b)/2,.16,top-bottom,b-a,mat,-1);
  for(const [i,o]of sorted.entries()){
    const a=o.at-o.width/2,b=o.at+o.width/2;part(last,a,0,4.2,`-pier-${i}`);if(o.bottom>0)part(a,b,0,o.bottom,`-sill-${i}`);
    part(a,b,o.top,4.2,`-head-${i}`);
    if(o.glass){
      if(axis==="x")box(name+`-glass-${i}`,o.at,y+(o.bottom+o.top)/2,coord,o.width,o.top-o.bottom,.025,"glass",-1);
      else box(name+`-glass-${i}`,coord,y+(o.bottom+o.top)/2,o.at,.025,o.top-o.bottom,o.width,"glass",-1);
      for(const t of [-.5,0,.5]){const p=o.at+t*o.width;
        if(axis==="x")box(name+`-mullion-${i}-${t}`,p,y+(o.bottom+o.top)/2,coord,.055,o.top-o.bottom+.06,.20,"frame",-1,false);
        else box(name+`-mullion-${i}-${t}`,coord,y+(o.bottom+o.top)/2,p,.20,o.top-o.bottom+.06,.055,"frame",-1,false);}
      for(const h of [o.bottom,o.top])if(axis==="x")box(name+`-window-rail-${i}-${h}`,o.at,y+h,coord,o.width,.055,.20,"frame",-1,false);
      else box(name+`-window-rail-${i}-${h}`,coord,y+h,o.at,.20,.055,o.width,"frame",-1,false);
    }last=b;
  }part(last,length,0,4.2,"-end");
}
for(let f=0;f<2;f++)for(const [axis,coord,length,name]of [["x",0,70,"North"],["x",60,70,"South"],["z",0,60,"West"],["z",70,60,"East"]] as const){
  const doors=CANTEEN_DOORS.filter(d=>d.floor===f&&d.axis===axis&&(axis==="x"?d.z:d.x)===coord);
  const openings:Opening[]=doors.map(d=>({at:axis==="x"?d.x:d.z,width:d.width,bottom:0,top:d.height}));
  for(const at of axis==="x"?[5,13,25,34,56,64]:[6,14.5,23,38.5,47,55]){
    const width=5.8;if(openings.some(o=>Math.abs(o.at-at)<(o.width+width)/2+.15))continue;
    openings.push({at,width,bottom:.95,top:3.25,glass:true});
  }
  if(f===0&&name==="South")openings.push({at:18.7,width:1.5,bottom:.95,top:2.25,glass:true},{at:10.7,width:4.8,bottom:.95,top:3.25,glass:true});
  wall(axis,coord,length,openings,f,`Canteen${name}-${f}`,"wall");
}
// Plain perimeter roof and complete internal staff areas on both storeys.
for(const z of [0,60])box(`ParapetNS-${z}`,35,8.6,z,70,.4,.18,"trim");
for(const x of [0,70])box(`ParapetEW-${x}`,x,8.6,30,.18,.4,60,"trim");
for(let f=0;f<2;f++){
  const door=CANTEEN_DOORS.find(d=>d.id===`service-${f}`)!;
  wall("z",20,f?60:CANTEEN_TEACHER.north,f?[{at:door.z,width:door.width,bottom:0,top:door.height}]:[],f,`StaffPartition-${f}`,"inside");
  for(const z of [12,27,44]){
    if(f===0&&z>=CANTEEN_TEACHER.north)continue;
    box(`StaffDivision-${f}-${z}`,8.5,f*4.2+2.1,z,17,4.2,.12,"inside",f);
    box(`StaffDivisionEast-${f}-${z}`,19.8,f*4.2+2.1,z,.4,4.2,.12,"inside",f);
    box(`StaffDivisionHead-${f}-${z}`,18.4,f*4.2+3.45,z,2.4,1.5,.12,"inside",f);
  }
}
const teacherService=CANTEEN_DOORS.find(d=>d.id==="service-0")!;
wall("z",CANTEEN_TEACHER.east,60,[{at:teacherService.z,width:teacherService.width,bottom:0,top:teacherService.height}],0,"TeacherEastWall","inside",CANTEEN_TEACHER.north);
wall("x",CANTEEN_TEACHER.north,CANTEEN_TEACHER.east,[{at:3.2,width:1.8,bottom:0,top:2.5}],0,"TeacherNorthWall","inside");
// The little shop is inset, with its own south-facing street door.
box("ShopNorthWall",16.75,2.1,55.5,6.5,4.2,.12,"inside",0);
box("ShopWestWall",13.5,2.1,57.75,.12,4.2,4.5,"inside",0);
// This side used to be the old staff divider; keep the little shop enclosed
// when that divider is moved to form the teacher dining room.
box("ShopEastWall",20,2.1,57.75,.12,4.2,4.5,"inside",0);
for(const stair of CANTEEN_STAIRS){
  const {innerX,outerX,turnX,firstZ,returnZ}=stair,half=2.1,run=Math.abs(innerX-outerX),tread=run/14;
  const halfX=stair.westSide?stair.west+1.5:stair.east-1.5;
  box(`StairLanding-${stair.id}`,halfX,half-.12,(stair.north+stair.south)/2,3,.24,6.4,"tile",-1);
  for(const [flight,z,start,end,y0]of [["out",firstZ,innerX,outerX,0],["return",returnZ,outerX,innerX,half]] as const){
    const base=shape(`StairSoffit-${stair.id}-${flight}`,"slopedSlab",[(start+end)/2,y0+half/2-.04,z],[run,.22,2.8],"tile",-1);
    base.a=[start,y0-.04,z];base.b=[end,y0+half-.04,z];
    for(let i=0;i<14;i++)box(`Step-${stair.id}-${flight}-${i}`,(start+end)/2+(i-6.5)*(end-start)/14,y0+(i+1)*.15-.1,z,tread,.2,2.8,"tile",-1);
    for(const side of [-1,1])guard(`StairRail-${stair.id}-${flight}-${side}`,[start,y0,z+side*1.48],[end,y0+half,z+side*1.48],-1);
  }
  const edgeX=stair.westSide?stair.west+.08:stair.east-.08;
  guard(`HalfOuter-${stair.id}`,[edgeX,half,stair.north+.08],[edgeX,half,stair.south-.08],-1);
  for(const z of [stair.north+.08,stair.south-.08])guard(`HalfSide-${stair.id}-${z}`,[edgeX,half,z],[outerX,half,z],-1);
  const middleLo=Math.min(firstZ,returnZ)+1.48,middleHi=Math.max(firstZ,returnZ)-1.48;
  guard(`HalfMiddle-${stair.id}`,[outerX,half,middleLo],[outerX,half,middleHi],-1);
  // The upper floor's open well is bounded, except where the returning run reaches it.
  const endZ=stair.northSide?stair.south:stair.north;
  guard(`UpperWellFront-${stair.id}`,[stair.hole.west,4.2,endZ],[stair.hole.east,4.2,endZ],1);
  // The floor also borders the OUTER side of every well, above the half landing.
  // This edge previously had only a lower-storey landing rail and could be walked off.
  const outerEdge=stair.westSide?stair.hole.west:stair.hole.east;
  guard(`UpperOuter-${stair.id}`,[outerEdge,4.2,stair.north],[outerEdge,4.2,stair.south],1);
  const edge=innerX,openLo=returnZ-1.4,openHi=returnZ+1.4;
  for(const [a,b]of splitInterval(stair.north,stair.south,[[openLo,openHi]]))guard(`UpperInner-${stair.id}-${a}`,[edge,4.2,a],[edge,4.2,b],1);
}
for(const [i,t]of [...CANTEEN_TABLES,...CANTEEN_TEACHER_TABLES].entries()){
  const y=t.floor*4.2,p=`Table-${i}`;
  box(p+"-top",t.x,y+.735,t.z,1.8,.055,.75,"stainless",t.floor,false);
  box(p+"-collision",t.x,y+.40,t.z,1.8,.8,.75,"stainless",t.floor,true,false);
  for(const x of [-.62,.62]){cyl(p+`-leg-${x}`,t.x+x,y+.36,t.z,.033,.72,"stainless",t.floor);
    tube(p+`-cross-${x}`,[t.x+x,y+.12,t.z-.9],[t.x+x,y+.12,t.z+.9],.03,"stainless",t.floor);}
  tube(p+"-centre",[t.x-.8,y+.26,t.z],[t.x+.8,y+.26,t.z],.03,"stainless",t.floor);
  for(const side of [-1,1]){
    tube(p+`-seat-frame-${side}`,[t.x-.82,y+.15,t.z+side*.78],[t.x+.82,y+.15,t.z+side*.78],.03,"stainless",t.floor);
    for(const [n,x]of [-.62,0,.62].entries()){
      cyl(p+`-seat-post-${side}-${n}`,t.x+x,y+.295,t.z+side*.78,.025,.29,"stainless",t.floor);
      const color=(["seatBlue","seatGreen","seatRed","seatYellow"] as const)[(i+n+(side>0?1:0))%4];
      cyl(p+`-round-seat-${side}-${n}`,t.x+x,y+.45,t.z+side*.78,.24,.06,color,t.floor);
    }
    box(p+`-seats-collision-${side}`,t.x,y+.22,t.z+side*.78,1.72,.46,.48,"stainless",t.floor,true,false);
  }
}
function buildBoothRow(i:number|string,row:CanteenBooth,win:typeof CANTEEN_SERVING_WINDOWS[number],bays:readonly CanteenBooth[]):void{
  const y=row.floor*4.2,face=win.coord,lo=win.axis==="z"?row.north:row.west,hi=win.axis==="z"?row.south:row.east;
  const top=CANTEEN_SPEC.boothHeight,openLo=win.at-win.width/2,openHi=win.at+win.width/2;
  const front=(name:string,a:number,b:number,bottom:number,height:number,m:CanteenMaterial,depth=.08,collision=true):void=>{
    if(win.axis==="z")box(`BoothRow-${i}-${name}`,face,y+bottom+height/2,(a+b)/2,depth,height,b-a,m,row.floor,collision);
    else box(`BoothRow-${i}-${name}`,(a+b)/2,y+bottom+height/2,face,b-a,height,depth,m,row.floor,collision);
  };
  // Touching short segments retain Ammo's reliable surface triangles without visual gaps.
  for(const [part,b]of bays.entries()){
    const x=(b.west+b.east)/2,z=(b.north+b.south)/2,w=b.east-b.west,d=b.south-b.north;
    const a=win.axis==="z"?b.north:b.west,c=win.axis==="z"?b.south:b.east;
    box(`BoothRow-${i}-base-${part}`,x,y+.44,z,w,.88,d,"counter",row.floor);
    box(`BoothRow-${i}-top-${part}`,x,y+.925,z,w,.09,d,"stainless",row.floor,false);
    front(`front-apron-${part}`,a,c,.97,win.bottom-.97,"counter");
    front(`front-upper-glass-${part}`,a,c,win.top,top-.12-win.top,"glass",.025);
    front(`front-fascia-${part}`,a,c,top-.12,.12,"counter");
    box(`BoothRow-${i}-canopy-${part}`,x,y+top,z,w,.08,d,"counter",row.floor);
    if(win.axis==="z")box(`BoothRow-${i}-back-${part}`,row.west,y+(.97+top)/2,z,.10,top-.97,d,"inside",row.floor);
    else box(`BoothRow-${i}-back-${part}`,x,y+(.97+top)/2,row.side==="north"?row.north:row.south,w,top-.97,.10,"inside",row.floor);
    // Mullions support the upper glazing; none cross the continuous serving opening.
    if(c<hi-1e-6)front(`upper-mullion-${part}`,c-.025,c+.025,win.top,top-win.top,"stainless",.12,false);
  }
  for(const h of [win.bottom,win.top])front(`window-rail-${h}`,openLo,openHi,h-.03,.06,"frame",.12,false);
  for(const at of [lo,hi])front(`end-stile-${at}`,at-.03,at+.03,.97,top-.97,"stainless",.12);
  if(win.axis==="z"){
    for(const side of [row.north,row.south])box(`BoothRow-${i}-side-${side}`,(row.west+row.east)/2,y+(.97+top)/2,side,row.east-row.west,top-.97,.10,"inside",row.floor);
    box(`BoothRow-${i}-serving-sill`,face+.09,y+win.bottom-.02,win.at,.26,.04,win.width,"stainless",row.floor,false);
  }else{
    for(const side of [row.west,row.east])box(`BoothRow-${i}-side-${side}`,side,y+(.97+top)/2,(row.north+row.south)/2,.10,top-.97,row.south-row.north,"inside",row.floor);
    box(`BoothRow-${i}-serving-sill`,win.at,y+win.bottom-.02,face+win.normal[2]*.09,win.width,.04,.26,"stainless",row.floor,false);
  }
}
for(const [i,row]of CANTEEN_BOOTH_ROWS.entries())buildBoothRow(i,row,CANTEEN_SERVING_WINDOWS[i],CANTEEN_BOOTHS.filter(b=>b.floor===row.floor&&b.side===row.side&&b.west>=row.west-1e-6&&b.east<=row.east+1e-6&&b.north>=row.north-1e-6&&b.south<=row.south+1e-6));
buildBoothRow("teacher",CANTEEN_TEACHER_COUNTER,CANTEEN_TEACHER_WINDOW,CANTEEN_TEACHER_BOOTHS);
for(const [i,b]of [...CANTEEN_BOOTHS,...CANTEEN_TEACHER_BOOTHS].entries()){
  const y=b.floor*4.2,x=(b.west+b.east)/2,z=(b.north+b.south)/2,w=b.east-b.west,d=b.south-b.north;
  for(let n=0;n<4;n++){
    const px=b.side==="west"?b.east-.6:b.west+w*(n+.5)/4,pz=b.side==="west"?b.north+d*(n+.5)/4:z;
    cyl(`Bowl-${i}-${n}`,px,y+1.02,pz,.20,.10,"bowl",b.floor);cyl(`BowlFood-${i}-${n}`,px,y+1.075,pz,.17,.025,(["leaf","food","rice"] as const)[n%3],b.floor);
  }
}
for(let f=0;f<2;f++){
  const y=f*4.2;
  for(const [z,len]of [[10,17],[33,17]]){
    box(`WashCounter-${f}-${z}`,68.675,y+.4,z+len/2,1.35,.8,len,"counter",f);
    box(`WashSurface-${f}-${z}`,68.675,y+.84,z+len/2,1.35,.08,len,"stainless",f,false);
    for(let t=z+1;t<z+len;t+=2){box(`WashBasin-${f}-${t}`,68.55,y+.892,t,.55,.025,.6,"bowl",f,false);
      tube(`FaucetStem-${f}-${t}`,[69,y+.87,t],[69,y+1.15,t],.025,"stainless",f);
      tube(`FaucetSpout-${f}-${t}`,[69,y+1.15,t],[68.72,y+1.15,t],.025,"stainless",f);}
  }
  for(const [z,len]of [[3,7],[15,9],[30,11],[46,8]]){
    for(const [a,b]of splitInterval(z,z+len,[6,20.5,38.5,50.5].map(p=>[p-1.8,p+1.8])))
      box(`StaffBench-${f}-${z}-${a}`,1.2,y+.42,(a+b)/2,1.4,.84,b-a,"stainless",f);
    if(z===30){box(`KitchenHood-${f}`,1.2,y+2.65,z+len/2,1.55,.35,len,"stainless",f,false);
      for(let t=z+1;t<z+len;t+=2)cyl(`KitchenPot-${f}-${t}`,1.2,y+.98,t,.30,.20,"stainless",f);}
    if(z===46)for(let t=z+1;t<z+len;t+=2){box(`KitchenSink-${f}-${t}`,1.2,y+.86,t,.7,.04,.8,"bowl",f,false);
      tube(`KitchenTap-${f}-${t}`,[.8,y+.88,t],[.8,y+1.25,t],.025,"stainless",f);}
  }
  for(const x of [4,8,12,16])for(const h of [.3,1.1,1.9])box(`StoreShelf-${f}-${x}-${h}`,x,y+h,2,3.2,.08,1.15,"wood",f);
  for(const x of [29,40,51,62])for(const z of [14,30,46]){
    box(`CeilingFixture-${f}-${x}-${z}`,x,y+3.91,z,2,.10,.22,"stainless",f,false);
    box(`CeilingLamp-${f}-${x}-${z}`,x,y+3.855,z,1.84,.018,.16,"light",f,false);
  }
}
for(const x of [30,48,63])for(const z of [11,28.5,48.5])box(`CanteenColumn-${x}-${z}`,x,4.2,z,.45,8.4,.45,"inside");
box("ShopFruitCounter",16.75,.45,56.1,5.95,.9,.8,"wood",0);
box("ShopBreadShelf",19.5,.48,58.2,.75,.96,2.7,"wood",0);
for(let i=0;i<10;i++)ball(`ShopFruit-${i}`,14.3+i*.52,1.01,56.1,.14,i%2?"food":"leaf",0);
for(let i=0;i<5;i++)shape(`ShopBread-${i}`,"sphere",[19.5,1.03,57.2+i*.46],[.42,.20,.25],"food",0);

// Elevate the entire building together, including stair guards and their collision endpoints.
for(const s of CANTEEN_SHAPES){
  s.position[1]+=CANTEEN_BASE_HEIGHT;
  if(s.a)s.a[1]+=CANTEEN_BASE_HEIGHT;
  if(s.b)s.b[1]+=CANTEEN_BASE_HEIGHT;
}
const foundationTop=CANTEEN_BASE_HEIGHT-CANTEEN_SPEC.slab;
for(let x=0;x<CANTEEN_SPEC.width;x+=10)for(let z=0;z<CANTEEN_SPEC.depth;z+=10)
  box(`CanteenFoundation-${x}-${z}`,x+5,foundationTop/2,z+5,10,foundationTop,10,"tile",-1);
export const CANTEEN_ENTRANCE_STEPS:Array<{doorId:string;index:number;bounds:Bounds2D;top:number;wrap:boolean}>=[];
for(const d of CANTEEN_EXTERIOR_DOORS){
  const spec=CANTEEN_ENTRANCE_SPEC,width=d.width+spec.widthMargin*2,wrap=CANTEEN_WRAP_ENTRANCES.some(door=>door===d);
  const block=(name:string,distance:number,depth:number,top:number,span=width):Bounds2D=>{
    const x=d.x-d.inward[0]*distance,z=d.z-d.inward[2]*distance,w=d.axis==="x"?span:depth,l=d.axis==="x"?depth:span;
    box(name,x,top/2,z,w,top,l,"tile",0);
    return {west:x-w/2,east:x+w/2,north:z-l/2,south:z+l/2};
  };
  if(!wrap)block(`EntranceLanding-${d.id}`,(spec.landingDepth-.1)/2,spec.landingDepth+.1,CANTEEN_BASE_HEIGHT);
  for(let i=0;i<spec.steps;i++){
    const top=(i+1)*spec.riser,distance=spec.landingDepth+(spec.steps-i-.5)*spec.tread;
    // Nested platforms expose a full tread on the front and both sides.
    const reach=spec.landingDepth+(spec.steps-i)*spec.tread;
    const bounds=wrap?block(`EntranceStep-${d.id}-${i}`,(reach-.1)/2,reach+.1,top,width+2*(spec.steps-i-1)*spec.tread):
      block(`EntranceStep-${d.id}-${i}`,distance,spec.tread,top);
    CANTEEN_ENTRANCE_STEPS.push({doorId:d.id,index:i,bounds,top,wrap});
  }
}

// Outdoor low green planter and two-level thermos racks follow A's east facade.
const localX=(x:number)=>x-CANTEEN_ORIGIN.x,localZ=(z:number)=>z-CANTEEN_ORIGIN.z;
const ap=CANTEEN_A_PLANTER,an=CANTEEN_A_PLANTER_NORTH;
const planterSections=[an,{...ap,north:an.south}];
function planterSide(id:string,x:number,north:number,south:number):void{
  for(let z=localZ(north);z<localZ(south);z+=6){const end=Math.min(z+6,localZ(south));
    box(`AEastPlanter-side-${id}-${z}`,localX(x),ap.wallHeight/2,(z+end)/2,.08,ap.wallHeight,end-z,"planterGreen",0);
  }
}
planterSide("west",ap.west+.04,ap.north,ap.south);
for(const [section,bed]of planterSections.entries()){
  const px=localX((bed.west+bed.east)/2),pn=localZ(bed.north),ps=localZ(bed.south),pw=bed.east-bed.west;
  planterSide(`east-${section}`,bed.east-.04,bed.north,bed.south);
  for(let z=pn;z<ps;z+=6){const end=Math.min(z+6,ps);
    box(`AEastPlanter-soil-${section}-${z}`,px,.22,(z+end)/2,pw-.16,.04,end-z,"soil",0,false);
  }
  const plantColumns=Math.max(2,Math.round((pw-.16)/.75)),plantPitch=(pw-.16)/plantColumns;
  for(let z=pn+.35;z<ps-.34;z+=.65)for(let i=0;i<plantColumns;i++){
    const x=localX(bed.west)+.08+(i+.5)*plantPitch;
    shape(`AEastPlant-${section}-${z}-${i}`,"sphere",[x,.41,z],[plantPitch*.97,.24,.68],"leaf",0);
  }
}
box("AEastPlanter-end-north",localX((an.west+an.east)/2),ap.wallHeight/2,localZ(an.north+.04),an.east-an.west,ap.wallHeight,.08,"planterGreen",0);
box("AEastPlanter-end-south",localX((ap.west+ap.east)/2),ap.wallHeight/2,localZ(ap.south-.04),ap.east-ap.west,ap.wallHeight,.08,"planterGreen",0);
box("AEastPlanter-width-return",localX((ap.east+an.east)/2),ap.wallHeight/2,localZ(an.south-.04),an.east-ap.east,ap.wallHeight,.08,"planterGreen",0);
const rack=CANTEEN_THERMOS_RACK,rx=localX((rack.west+rack.east)/2),rn=localZ(rack.north),rs=localZ(rack.south),rw=rack.east-rack.west;
const rackSegments=Math.ceil((rs-rn)/3),rackPitch=(rs-rn)/rackSegments;
for(let i=0;i<rackSegments;i++){
  const n=rn+i*rackPitch,s=rn+(i+1)*rackPitch;
  for(const h of rack.shelfHeights){
    box(`ThermosRack-shelf-${i}-${h}`,rx,h,(n+s)/2,rw,.055,s-n,"stainless",0,false);
    for(const side of [-1,1])tube(`ThermosRack-edge-${i}-${h}-${side}`,[rx+side*(rw/2-.03),h+.04,n],[rx+side*(rw/2-.03),h+.04,s],.016,"stainless",0);
    for(let z=n+.45;z<s-.25;z+=.7){
      const m=(i+Math.round(z*10))%2?"seatBlue":"seatRed";
      cyl(`Thermos-body-${i}-${h}-${z}`,rx,h+.2,z,.105,.32,m,0);cyl(`Thermos-neck-${i}-${h}-${z}`,rx,h+.385,z,.052,.05,"stainless",0);
      cyl(`Thermos-lid-${i}-${h}-${z}`,rx,h+.43,z,.06,.04,"frame",0);
      tube(`Thermos-handle-${i}-${h}-${z}`,[rx+.14,h+.12,z],[rx+.14,h+.3,z],.02,m,0);
      for(const y of [h+.12,h+.3])tube(`Thermos-handle-arm-${i}-${h}-${z}-${y}`,[rx+.08,y,z],[rx+.14,y,z],.015,m,0);
    }
  }
  box(`ThermosRack-collision-${i}`,rx,.75,(n+s)/2,rw,1.5,s-n,"stainless",0,true,false);
}
for(let i=0;i<=rackSegments;i++)for(const side of [-1,1]){
  const z=i===rackSegments?rs-.025:i===0?rn+.025:rn+i*rackPitch;
  tube(`ThermosRack-post-${i}-${side}`,[rx+side*(rw/2-.025),0,z],[rx+side*(rw/2-.025),rack.height,z],.025,"stainless",0);
}
for(const [i,bay]of CANTEEN_HOT_WATER_BAYS.entries()){
  const z=(bay.north+bay.south)/2,length=bay.south-bay.north;
  // Segment the facade fixtures so even the long bay has short collision triangles.
  const count=Math.ceil(length/3),span=length/count;
  for(let j=0;j<count;j++){
    const at=bay.north+(j+.5)*span;
    box(`HotWater-boiler-${i}-${j}`,-.28,1.56,at,.48,1.12,span,"stainless",0);
    box(`HotWater-trough-base-${i}-${j}`,-.73,.325,at,.8,.65,span,"counter",0);
    box(`HotWater-drip-tray-${i}-${j}`,-.73,.68,at,.8,.045,span,"stainless",0,false);
    for(let k=0;k<3;k++)box(`HotWater-drip-slot-${i}-${j}-${k}`,-.88+k*.15,.708,at,.025,.008,span-.12,"frame",0,false);
  }
  tube(`HotWater-feed-${i}`,[-.56,1.35,bay.north+.2],[-.56,1.35,bay.south-.2],.025,"stainless",0);
  for(let at=bay.north+.6;at<bay.south-.35;at+=1.1){
    tube(`HotWater-tap-${i}-${at}`,[-.56,1.35,at],[-.97,1.35,at],.028,"stainless",0);
    tube(`HotWater-nozzle-${i}-${at}`,[-.97,1.35,at],[-.97,1.23,at],.028,"stainless",0);
    box(`HotWater-handle-${i}-${at}`,-.72,1.43,at,.18,.035,.06,"seatRed",0,false);
  }
}
box("HotWater-sign-panel",-1.15,2.25,44.5,.06,.65,3.2,"seatBlue",0,false);
for(const z of [43.1,45.9])tube(`HotWater-sign-support-${z}`,[-.4,2.0,z],[-1.15,2.55,z],.025,"stainless",0);

export function canteenWorld(x:number,z:number,y=0):{x:number;y:number;z:number}{return{x:CANTEEN_ORIGIN.x+x,y,z:CANTEEN_ORIGIN.z+z};}
export function canteenLocal(x:number,z:number):{x:number;z:number}{return{x:x-CANTEEN_ORIGIN.x,z:z-CANTEEN_ORIGIN.z};}
export const CANTEEN_CONNECTIONS=[{id:"south",points:[[-126.905,-114.32],[-65,-114.32],[-65,-120]]},
  {id:"north",points:[[-65,-180],[-65,-191.22]]}].map(c=>({...c,points:c.points.map(([x,z])=>[x,z+NORTH_BLOCK_OFFSET_Z])}));
export const CANTEEN_MAP_POINTS:Array<{id:string;label:string;x:number;z:number;y:number;yaw:number}>=[];
const point=(id:string,label:string,x:number,z:number,y=0,yaw=0):void=>{CANTEEN_MAP_POINTS.push({id,label,x,z,y,yaw});};
const indoorPoint=(id:string,label:string,x:number,z:number,y=0,yaw=0):void=>point(id,label,x,z,y+CANTEEN_BASE_HEIGHT,yaw);
point("south","南门外",46,63);point("north","北门外",46,-3,0,180);point("east","东门外",73,30,0,270);
indoorPoint("hall0","一层用餐区",46,30);indoorPoint("hall1","二层用餐区",46,34,4.2);
indoorPoint("counter0","一层取餐过道",26,30,0,270);indoorPoint("counter1","二层西侧取餐过道",26,26,4.2,270);
indoorPoint("counter-north","二层北侧档口",26.5,5.5,4.2,0);indoorPoint("counter-south","二层南侧档口",46,55.5,4.2,180);
indoorPoint("wash0","一层洗手台",66.5,18,0,90);indoorPoint("wash1","二层洗手台",66.5,42,4.2,90);
point("shop-outside","小食堂独立南门",16.75,63);indoorPoint("shop-inside","小食堂 · 水果与面包",16.75,58.1);
for(const d of CANTEEN_DOORS.filter(d=>d.id.startsWith("staff-")))point(d.id,d.label,-3,d.z,0,90);
indoorPoint("staff0","一层后勤区",10,20.5);indoorPoint("staff1","二层后勤区",18.5,30,4.2,90);
for(const stair of CANTEEN_STAIRS){
  const sign=stair.westSide?1:-1;
  indoorPoint(stair.id+"-start",`${stair.northSide?"北":"南"}侧${stair.westSide?"西":"东"}宽楼梯口`,stair.innerX+sign*.8,stair.firstZ,0,stair.westSide?270:90);
  indoorPoint(stair.id+"-half",`${stair.northSide?"北":"南"}侧${stair.westSide?"西":"东"}半层平台`,stair.turnX,(stair.firstZ+stair.returnZ)/2,2.1);
  indoorPoint(stair.id+"-top",`${stair.northSide?"北":"南"}侧${stair.westSide?"西":"东"}二楼到达处`,stair.innerX+sign*.8,stair.returnZ,4.2,stair.westSide?90:270);
}
point("teacher-outside","老师食堂 · 独立南门",CANTEEN_TEACHER.doorX,63);
indoorPoint("teacher-hall","老师食堂 · 用餐区",25.9,44);
indoorPoint("teacher-counter","老师食堂 · 取餐处",8.1,44,0,270);
point("hot-water","食堂西侧 · 热水龙头",-2,44,0,90);
point("thermos-rack","A栋东侧 · 双层热水壶架",localX(rack.east+1.2),localZ((rack.north+rack.south)/2),0,270);
point("a-low-planter","A栋东侧 · 北段加宽绿池",localX(an.east+1.2),localZ((an.north+an.south)/2),0,270);
