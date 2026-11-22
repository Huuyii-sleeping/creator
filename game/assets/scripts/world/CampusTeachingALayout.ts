import {CANTEEN_EAST_GARDEN} from "./CampusCanteenEastLayout";
import {appendTeachingMesh,emptyTeachingMesh,teachingBeam,teachingBox,teachingEllipsoid,teachingFace,teachingLocal,teachingPolar,teachingSector,type TeachingMesh,type TeachingPoint,type TeachingShape,type TeachingVec} from "./CampusTeachingAGeometry";

// Dimensions are the user's approved fourth design drawing, not surveyed measurements.
export const TEACHING_A_SPEC={floors:4,outerRadius:28,courtyardRadius:15.75,roomRadius:19.25,firstFloor:.45,
  floorHeight:3.6,slab:.16,wall:.16,planterRadius:5.8,planterHeight:1.65,guardHeight:1.1,
  frontAngle:135,rearAngle:315,passageAngle:225,stepsPerFlight:12,stepHeight:.15,
  frontStairOpeningWidth:6.2,
  corridorEnclosure:{radius:15.77,windowSill:.85,windowTop:2.85,moduleAngle:15,windowAngle:10},
  colors:{wall:"#d6c184",trim:"#ebe6d5",inside:"#e9e6db",floor:"#c7cbc1",concrete:"#b9bcb5",roof:"#bcbeb3",
    frame:"#eeeae0",glass:"#b9d0d5",metal:"#78858a",rail:"#a0acac",wood:"#d3ad68",chair:"#a88960",
    door:"#c5a260",board:"#344f40",screen:"#28434e",screenText:"#a9c6ce",soil:"#66614e",leaf:"#71935c",leafLight:"#8ca876",bark:"#7a6955",light:"#f3eed8"}} as const;
export type TeachingMaterial=keyof typeof TEACHING_A_SPEC.colors;
// Align the marked southwest passage's southern outer corner with the park's south edge.
export const TEACHING_A_PASSAGE={angle:TEACHING_A_SPEC.passageAngle,width:3.6,outsideRadius:31,insideRadius:11};
export const TEACHING_A_PASSAGE_OUTER_EDGE=[-1,1].map(sign=>teachingLocal(
  TEACHING_A_PASSAGE.angle,sign*TEACHING_A_PASSAGE.width/2,TEACHING_A_PASSAGE.outsideRadius));
export const TEACHING_A_PASSAGE_SOUTH_OFFSET=Math.max(...TEACHING_A_PASSAGE_OUTER_EDGE.map(p=>p[2]));
export const TEACHING_A_GARDEN_GAP=2;
export const TEACHING_A_ORIGIN={x:CANTEEN_EAST_GARDEN.east+TEACHING_A_GARDEN_GAP+TEACHING_A_SPEC.outerRadius,
  z:CANTEEN_EAST_GARDEN.south-TEACHING_A_PASSAGE_SOUTH_OFFSET};
export const TEACHING_A_GROUND_BOUNDS={west:TEACHING_A_ORIGIN.x-43,east:TEACHING_A_ORIGIN.x+38,
  north:TEACHING_A_ORIGIN.z-38,south:TEACHING_A_ORIGIN.z+38};
export interface TeachingRoom {id:string;floor:number;a:number;b:number;center:number;}
export interface TeachingDoor {id:string;label:string;floor:number;x:number;z:number;y:number;width:number;height:number;yaw:number;double:boolean;wood:boolean;}
export interface TeachingStair {id:"front"|"rear";floor:number;points:TeachingVec[];}
export interface TeachingDestination {id:string;label:string;x:number;y:number;z:number;yaw:number;}
export const TEACHING_A_SHAPES:TeachingShape[]=[];
export const TEACHING_A_DOORS:TeachingDoor[]=[];
export const TEACHING_A_ROOMS:TeachingRoom[]=[];
export const TEACHING_A_STAIRS:TeachingStair[]=[];
export const TEACHING_A_DESTINATIONS:TeachingDestination[]=[];
export const TEACHING_A_COURTYARD_WINDOWS:Array<{floor:number;a:number;b:number}>=[];
const S=TEACHING_A_SPEC;
export const teachingFloor=(floor:number):number=>S.firstFloor+floor*S.floorHeight;
export const teachingWorld=(p:TeachingVec):TeachingVec=>[p[0]+TEACHING_A_ORIGIN.x,p[1],p[2]+TEACHING_A_ORIGIN.z];
function emit(name:string,mesh:TeachingMesh,material:TeachingMaterial,floor=-1,role:TeachingShape["role"]="shell",collision=true,visual=true):void {
  TEACHING_A_SHAPES.push({name,mesh,material,floor,role,collision,visual});
}
function box(name:string,p:TeachingVec,size:TeachingVec,mat:TeachingMaterial,f=-1,role:TeachingShape["role"]="shell",collision=true,yaw=0):void {emit(name,teachingBox(p,size,yaw),mat,f,role,collision);}
function polarBox(name:string,a:number,u:number,r:number,y:number,size:TeachingVec,mat:TeachingMaterial,f=-1,role:TeachingShape["role"]="shell",collision=true):void {box(name,teachingLocal(a,u,r,y),size,mat,f,role,collision,-a);}
function beam(name:string,a:TeachingVec,b:TeachingVec,r:number,mat:TeachingMaterial,f:number,role:TeachingShape["role"]="shell"):void {emit(name,teachingBeam(a,b,r),mat,f,role,false);}
function guard(name:string,a:TeachingVec,b:TeachingVec,f:number):void {
  const h=S.guardHeight,span=Math.hypot(b[0]-a[0],b[2]-a[2]),count=Math.max(1,Math.ceil(span/.18));
  for(const y of [.1,.5,h])beam(name+`-rail-${y}`,[a[0],a[1]+y,a[2]],[b[0],b[1]+y,b[2]],y===h?.035:.022,"rail",f);
  for(let i=0;i<=count;i++){const t=i/count,p=a.map((v,j)=>v+(b[j]-v)*t) as TeachingVec;beam(name+`-bar-${i}`,[p[0],p[1]+.1,p[2]],[p[0],p[1]+h,p[2]],i===0||i===count?.026:.013,"rail",f);}
  const dx=b[0]-a[0],dz=b[2]-a[2],n=span||1,o:[number,number]=[-dz/n*.035,dx/n*.035];
  const mesh=emptyTeachingMesh();
  // Build two sloped vertical faces and side caps with the same bottom/top endpoints.
  const v:TeachingVec[]=[a,b,[b[0],b[1]+h,b[2]],[a[0],a[1]+h,a[2]]];
  const left=v.map(p=>[p[0]+o[0],p[1],p[2]+o[1]] as TeachingVec),right=v.map(p=>[p[0]-o[0],p[1],p[2]-o[1]] as TeachingVec);
  teachingFace(mesh,left);teachingFace(mesh,[...right].reverse());
  for(let i=0;i<4;i++)teachingFace(mesh,[left[i],right[i],right[(i+1)%4],left[(i+1)%4]]);
  emit(name+"-collision",mesh,"rail",f,"shell",true,false);
}
function arcGuard(name:string,a:number,b:number,r:number,y:number,f:number):void {
  const n=Math.max(1,Math.ceil((b-a)/4));for(let i=0;i<n;i++)guard(name+`-${i}`,teachingPolar(a+(b-a)*i/n,r,y),teachingPolar(a+(b-a)*(i+1)/n,r,y),f);
}
function split(lo:number,hi:number,gaps:[number,number][]):[number,number][] {
  let parts:[number,number][]=[[lo,hi]];
  for(const [a,b]of gaps){const next:[number,number][]=[];for(let i=0;i<parts.length;i++){const [u,v]=parts[i];if(v<=a||u>=b)next.push([u,v]);else{if(Math.min(a,v)>u)next.push([u,Math.min(a,v)]);if(v>Math.max(b,u))next.push([Math.max(b,u),v]);}}parts=next;}
  return parts;
}
function addDoor(angle:number,radius:number,width:number,height:number,floor:number,id:string,label:string,double=false,wood=true):[number,number] {
  const p=teachingPolar(angle,radius),delta=Math.asin(width/(2*radius))*180/Math.PI;
  TEACHING_A_DOORS.push({id,label,floor,x:p[0],z:p[2],y:teachingFloor(floor),width,height,yaw:-angle,double,wood});
  for(const sign of [-1,1])polarBox(id+`-jamb-${sign}`,angle,sign*(width/2+.045),radius,teachingFloor(floor)+height/2,[.09,height,.22],"frame",floor);
  polarBox(id+"-head",angle,0,radius,teachingFloor(floor)+height+.045,[width+.18,.09,.22],"frame",floor);
  return [angle-delta-.08,angle+delta+.08];
}
function wallArc(name:string,a:number,b:number,r:number,bottom:number,top:number,mat:TeachingMaterial,f:number):void {
  if(b-a<1e-6||top-bottom<1e-6)return;emit(name,teachingSector(a,b,r-S.wall/2,r+S.wall/2,top,top-bottom),mat,f);
}
function windowWall(name:string,a:number,b:number,r:number,f:number,openings:Array<{a:number;b:number;bottom:number;top:number;glass:boolean}>,mat:TeachingMaterial="wall"):void {
  const fy=teachingFloor(f),sorted=[...openings].sort((x,y)=>x.a-y.a);let last=a;
  for(const [i,o]of sorted.entries()){
    wallArc(name+`-pier-${i}`,last,o.a,r,fy,fy+S.floorHeight-S.slab,mat,f);
    wallArc(name+`-sill-${i}`,o.a,o.b,r,fy,fy+o.bottom,mat,f);wallArc(name+`-head-${i}`,o.a,o.b,r,fy+o.top,fy+S.floorHeight-S.slab,mat,f);
    if(o.glass){
      emit(name+`-glass-${i}`,teachingSector(o.a,o.b,r-.012,r+.012,fy+o.top,o.top-o.bottom),"glass",f);
      for(const at of [o.a,(o.a+o.b)/2,o.b])polarBox(name+`-mullion-${i}-${at}`,at,0,r,fy+(o.bottom+o.top)/2,[.055,o.top-o.bottom+.07,.22],"frame",f,"shell",false);
      for(const h of [o.bottom,o.top])emit(name+`-frame-${i}-${h}`,teachingSector(o.a,o.b,r-.12,r+.12,fy+h+.028,.055),"frame",f,"shell",false);
    }last=o.b;
  }wallArc(name+"-end",last,b,r,fy,fy+S.floorHeight-S.slab,mat,f);
}
const frontHole:TeachingPoint[]=[[-2.85,8.6],[2.85,8.6],[2.85,15],[-2.85,15]].map(([u,r])=>{const p=teachingLocal(135,u,r);return[p[0],p[2]];});
const swPassageHole:TeachingPoint[]=[[-1.88,15.4],[1.88,15.4],[1.88,28.3],[-1.88,28.3]].map(([u,r])=>{const p=teachingLocal(225,u,r);return[p[0],p[2]];});
function ringFloor(f:number):void {
  const fy=teachingFloor(f),mesh=emptyTeachingMesh();
  if(f===0)appendTeachingMesh(mesh,teachingSector(0,360,S.courtyardRadius,S.outerRadius,fy,S.slab,[swPassageHole]));
  else {
    appendTeachingMesh(mesh,teachingSector(0,321,S.courtyardRadius,28,fy,S.slab));
    appendTeachingMesh(mesh,teachingSector(321,335,S.courtyardRadius,21.8,fy,S.slab));
    appendTeachingMesh(mesh,teachingSector(335,360,S.courtyardRadius,28,fy,S.slab));
  }
  appendTeachingMesh(mesh,teachingSector(107,163,7.2,S.courtyardRadius,fy,S.slab,f?[frontHole]:[]));
  emit(`TeachingFloor-${f}`,mesh,"floor",f);
}
// Complete terrain apron, split into short cells to avoid long-triangle Ammo contact errors.
for(let x=-43;x<38;x+=9)for(let z=-38;z<38;z+=9){const w=Math.min(9,38-x),d=Math.min(9,38-z);box(`TeachingGround-${x}-${z}`,[x+w/2,-.08,z+d/2],[w,.16,d],"concrete",-1,"terrain");}
for(let f=0;f<4;f++){
  ringFloor(f);
  for(const [a,b,count]of [[335,475,5],[155,205,2],[245,295,2]] as const)for(let i=0;i<count;i++){
    const lo=a+(b-a)*i/count,hi=a+(b-a)*(i+1)/count;
    TEACHING_A_ROOMS.push({id:`${f+1}-${TEACHING_A_ROOMS.filter(r=>r.floor===f).length+1}`,floor:f,a:lo,b:hi,center:(lo+hi)/2});
  }
  if(f>0)TEACHING_A_ROOMS.push({id:`${f+1}-10`,floor:f,a:205,b:245,center:225});
  const outerOpen:Array<{a:number;b:number;bottom:number;top:number;glass:boolean}>=[];
  for(const room of TEACHING_A_ROOMS.filter(r=>r.floor===f))for(const offset of [-4.6,4.6]){
    const at=room.center+offset;outerOpen.push({a:at-3.4,b:at+3.4,bottom:.9,top:2.9,glass:true});
  }
  if(f===0){
    const front=addDoor(135,28.08,6,2.75,0,"front","教学A楼 · 正门",true,false),rear=addDoor(315,28.08,3.0,2.6,0,"rear","教学A楼 · 后门",true,false);
    outerOpen.push({a:front[0],b:front[1],bottom:0,top:2.75,glass:false},{a:rear[0],b:rear[1],bottom:0,top:2.6,glass:false},
      {a:221.25,b:228.75,bottom:0,top:2.65,glass:false});
  }
  // Handle openings crossing north by splitting the outer wall into a range beginning at 335°.
  const mapped=outerOpen.map(o=>({...o,a:o.a<335?o.a+360:o.a,b:o.a<335?o.b+360:o.b}));
  windowWall(`TeachingOuterWall-${f}`,335,695,28,f,mapped);
  emit(`TeachingFacadeBand-${f}`,teachingSector(0,360,27.9,28.16,teachingFloor(f)+S.floorHeight-.06,.12),"trim",f,"shell",false);
  const partitionAngles=new Set<number>();
  for(const room of TEACHING_A_ROOMS.filter(r=>r.floor===f)){
    const fy=teachingFloor(f),doorSpans=[room.a+2.8,room.b-2.8].map((angle,i)=>addDoor(angle,19.25,1.4,2.35,f,`class-${room.id}-${i}`,`${f+1}层 · ${room.id.split('-')[1]}号教室${i?'右':'左'}门`));
    windowWall(`ClassFront-${room.id}`,room.a,room.b,19.25,f,doorSpans.map(([a,b])=>({a,b,bottom:0,top:2.35,glass:false})),"inside");
    for(const a of [room.a,room.b]){
      const canonical=Math.round((a%360)*1e5);if(partitionAngles.has(canonical))continue;partitionAngles.add(canonical);
      polarBox(`ClassPartition-${room.id}-${a}`,a,0,(19.25+28)/2,fy+1.72,[.14,3.44,8.75],"inside",f,"shell",true);
    }
    const boardAngle=room.center,boardRadius=19.39;
    polarBox(`SmartBoardFrame-${room.id}`,boardAngle,0,boardRadius,fy+1.55,[2.75,1.52,.085],"frame",f,"interior",false);
    polarBox(`SmartBoard-${room.id}`,boardAngle,0,boardRadius+.05,fy+1.55,[2.55,1.32,.035],"screen",f,"interior",false);
    for(const u of [-2.0,2.0])polarBox(`Chalkboard-${room.id}-${u}`,boardAngle,u,boardRadius,fy+1.55,[1.0,1.45,.07],"board",f,"interior",false);
    polarBox(`ClassCeilingLight-${room.id}`,boardAngle,0,23.6,fy+3.20,[1.25,.035,.38],"light",f,"interior",false);
    for(const y of [1.34,1.56,1.78])polarBox(`ScreenLesson-${room.id}-${y}`,boardAngle,0,boardRadius+.073,fy+y,[1.55,.024,.008],"screenText",f,"interior",false);
    polarBox(`TeacherDeskTop-${room.id}`,boardAngle,0,20.6,fy+.78,[1.4,.065,.6],"wood",f,"interior");
    for(const u of [-.55,.55])polarBox(`TeacherDeskLeg-${room.id}-${u}`,boardAngle,u,20.6,fy+.36,[.055,.72,.48],"metal",f,"interior",false);
    for(let row=0;row<6;row++)for(let column=0;column<6;column++){
      const u=[-3.2,-2.24,-1.28,1.28,2.24,3.2][column],r=21.3+row*.96,angle=boardAngle+Math.atan2(u,r)*180/Math.PI,rr=Math.hypot(u,r),name=`Desk-${room.id}-${row}-${column}`;
      polarBox(name+"-top",angle,0,rr,fy+.75,[.65,.055,.45],"wood",f,"interior",false);
      for(const xx of [-.25,.25])for(const zz of [-.15,.15])polarBox(name+`-leg-${xx}-${zz}`,angle,xx,rr+zz,fy+.35,[.035,.70,.035],"metal",f,"interior",false);
      polarBox(name+"-cross",angle,0,rr,fy+.27,[.55,.025,.025],"metal",f,"interior",false);
      polarBox(name+"-collision",angle,0,rr,fy+.39,[.65,.78,.45],"wood",f,"interior",true);
      TEACHING_A_SHAPES[TEACHING_A_SHAPES.length-1].visual=false;
      const chair=rr+.51;
      polarBox(name+"-chair-seat",angle,0,chair,fy+.44,[.39,.06,.40],"chair",f,"interior",false);
      polarBox(name+"-chair-back",angle,0,chair+.18,fy+.74,[.39,.42,.04],"chair",f,"interior",false);
      for(const xx of [-.155,.155])for(const zz of [-.155,.155])polarBox(name+`-chair-leg-${xx}-${zz}`,angle,xx,chair+zz,fy+.2,[.027,.4,.027],"metal",f,"interior",false);
      polarBox(name+"-chair-collision",angle,0,chair,fy+.49,[.39,.98,.40],"chair",f,"interior",true);
      TEACHING_A_SHAPES[TEACHING_A_SHAPES.length-1].visual=false;
    }
  }
  const gaps:[number,number][]=[[107,163]];
  if(f===0){for(const a of [100,170,315,205,245])gaps.push([a-5.2,a+5.2]);gaps.push([218,232]);}
  // Every floor has an enclosed corridor facing the open courtyard. Full-height piers,
  // glazed windows, sills and lintels replace the former half-height balcony railing.
  const enclosure=S.corridorEnclosure;
  for(const [segment,[a,b]]of split(0,360,gaps).entries()){
    const openings:Array<{a:number;b:number;bottom:number;top:number;glass:boolean}>=[];
    const count=Math.max(1,Math.ceil((b-a)/enclosure.moduleAngle)),module=(b-a)/count;
    for(let i=0;i<count;i++){
      const center=a+(i+.5)*module,width=Math.min(enclosure.windowAngle,module-3);
      if(width<3)continue;
      const window={floor:f,a:center-width/2,b:center+width/2};
      TEACHING_A_COURTYARD_WINDOWS.push(window);
      openings.push({...window,bottom:enclosure.windowSill,top:enclosure.windowTop,glass:true});
    }
    windowWall(`CourtyardEnclosure-${f}-${segment}`,a,b,enclosure.radius,f,openings,"inside");
  }
  // Close the oversized stair-hall mouth around the two flights, leaving 6.2m clear.
  const entryDelta=Math.asin(S.frontStairOpeningWidth/(2*enclosure.radius))*180/Math.PI;
  for(const [side,a,b]of [["left",107,S.frontAngle-entryDelta],["right",S.frontAngle+entryDelta,163]] as const)
    wallArc(`StairEntranceCheek-${f}-${side}`,a,b,enclosure.radius,teachingFloor(f),teachingFloor(f)+S.floorHeight-S.slab,"wall",f);
  windowWall(`StairTowerInner-${f}`,107,163,7.2,f,[{a:120,b:150,bottom:.85,top:2.9,glass:true}],"wall");
  for(const a of [107,163])polarBox(`StairTowerSide-${f}-${a}`,a,0,(7.2+15.75)/2,teachingFloor(f)+1.72,[.16,3.44,8.55],"wall",f);
}
// Roof follows the ring and the inner projecting stair tower; the courtyard remains open.
const roof=teachingFloor(4),roofMesh=emptyTeachingMesh();
appendTeachingMesh(roofMesh,teachingSector(0,360,15.75,28.18,roof,S.slab));
appendTeachingMesh(roofMesh,teachingSector(107,163,7.1,15.75,roof,S.slab));emit("TeachingRoof",roofMesh,"roof");
emit("TeachingParapet",teachingSector(0,360,27.96,28.18,roof+.48,.48),"trim");

// Front stairs start on the entrance/corridor side, rise inward, then return outward.
for(let f=0;f<3;f++){
  const fy=teachingFloor(f),half=1.8,n=12,tread=4.8/n;
  for(let i=0;i<n;i++){
    const lo=15-i*tread,hi=lo-tread,y=fy+(i+1)*.15;
    polarBox(`FrontFlightOut-${f}-${i}`,135,-1.4,(lo+hi)/2,y-.08,[2.5,.16,tread],"floor",f);
    const out=10.2+i*tread,inner=out+tread,y2=fy+half+(i+1)*.15;
    polarBox(`FrontFlightIn-${f}-${i}`,135,1.4,(out+inner)/2,y2-.08,[2.5,.16,tread],"floor",f);
  }
  polarBox(`FrontTurn-${f}`,135,0,9.4,fy+half-.08,[5.6,.16,1.6],"floor",f);
  // Continuous sloped undersides support the visible treads and prevent gaps under the flights.
  function slope(name:string,u:number,r0:number,r1:number,y0:number,y1:number,width:number):void {
    const p0=teachingLocal(135,u-width/2,r0),p1=teachingLocal(135,u+width/2,r0),p2=teachingLocal(135,u+width/2,r1),p3=teachingLocal(135,u-width/2,r1),mesh=emptyTeachingMesh();
    const p:TeachingVec[]=[[p0[0],y0-.18,p0[2]],[p1[0],y0-.18,p1[2]],[p2[0],y1-.18,p2[2]],[p3[0],y1-.18,p3[2]]];
    teachingFace(mesh,[...p].reverse());teachingFace(mesh,p.map(p=>[p[0],p[1]-.16,p[2]]));
    for(let i=0;i<4;i++)teachingFace(mesh,[p[i],p[(i+1)%4],[p[(i+1)%4][0],p[(i+1)%4][1]-.16,p[(i+1)%4][2]],[p[i][0],p[i][1]-.16,p[i][2]]]);
    emit(name,mesh,"inside",f);
  }
  slope(`FrontUnderOut-${f}`,-1.4,15,10.2,fy,fy+half,2.5);slope(`FrontUnderIn-${f}`,1.4,10.2,15,fy+half,fy+3.6,2.5);
  for(const u of [-2.72,-.15])guard(`FrontOutGuard-${f}-${u}`,teachingLocal(135,u,15,fy),teachingLocal(135,u,10.2,fy+half),f);
  for(const u of [.15,2.72])guard(`FrontInGuard-${f}-${u}`,teachingLocal(135,u,10.2,fy+half),teachingLocal(135,u,15,fy+3.6),f);
  guard(`FrontTurnOuter-${f}`,teachingLocal(135,-2.75,8.6,fy+half),teachingLocal(135,2.75,8.6,fy+half),f);
  guard(`FrontTurnInnerWell-${f}`,teachingLocal(135,-.15,10.2,fy+half),teachingLocal(135,.15,10.2,fy+half),f);
  // Upper hole boundaries leave the entrance-facing arrivals open.
  for(const u of [-2.86,2.86])guard(`FrontUpperHole-${f}-${u}`,teachingLocal(135,u,8.6,fy+3.6),teachingLocal(135,u,14.9,fy+3.6),f+1);
  guard(`FrontUpperHoleOuter-${f}`,teachingLocal(135,-2.86,8.6,fy+3.6),teachingLocal(135,2.86,8.6,fy+3.6),f+1);
  TEACHING_A_STAIRS.push({id:"front",floor:f,points:[teachingLocal(135,-1.4,15.6,fy),teachingLocal(135,-1.4,9.4,fy+half),teachingLocal(135,1.4,9.4,fy+half),teachingLocal(135,1.4,15.6,fy+3.6)]});
  for(let i=0;i<12;i++){
    const lo=21.8+i*4.6/12,hi=lo+4.6/12;
    emit(`RearFlightOut-${f}-${i}`,teachingSector(321.5,327.4,lo,hi,fy+(i+1)*.15,.16),"floor",f);
    const out=26.4-i*4.6/12,inner=out-4.6/12;
    emit(`RearFlightIn-${f}-${i}`,teachingSector(328.6,334.5,inner,out,fy+half+(i+1)*.15,.16),"floor",f);
  }
  emit(`RearTurn-${f}`,teachingSector(321,335,26.4,27.92,fy+half,.16),"floor",f);
  for(const [a,b,reverse]of [[321.5,327.4,false],[328.6,334.5,true]] as const){
    const mesh=emptyTeachingMesh(),n=Math.ceil(b-a);
    for(let i=0;i<n;i++){
      const aa=a+(b-a)*i/n,bb=a+(b-a)*(i+1)/n;
      const yi=reverse?fy+3.6:fy,yo=fy+half;
      const p=[teachingPolar(aa,21.8,yi-.18),teachingPolar(bb,21.8,yi-.18),teachingPolar(bb,26.4,yo-.18),teachingPolar(aa,26.4,yo-.18)];
      teachingFace(mesh,p);teachingFace(mesh,[...p].reverse().map(p=>[p[0],p[1]-.16,p[2]]));
      for(let j=0;j<4;j++){const k=(j+1)%4;teachingFace(mesh,[p[j],[p[j][0],p[j][1]-.16,p[j][2]],[p[k][0],p[k][1]-.16,p[k][2]],p[k]]);}
    }emit(`RearUnderside-${f}-${a}`,mesh,"inside",f);
  }
  for(const a of [321.3,327.6])guard(`RearOutGuard-${f}-${a}`,teachingPolar(a,21.8,fy),teachingPolar(a,26.4,fy+half),f);
  for(const a of [328.4,334.7])guard(`RearInGuard-${f}-${a}`,teachingPolar(a,26.4,fy+half),teachingPolar(a,21.8,fy+3.6),f);
  arcGuard(`RearTurnOuter-${f}`,321,335,27.88,fy+half,f);
  arcGuard(`RearTurnInnerWell-${f}`,327.6,328.4,26.4,fy+half,f);
  for(const a of [321,335])guard(`RearUpperHole-${f}-${a}`,teachingPolar(a,21.9,fy+3.6),teachingPolar(a,27.8,fy+3.6),f+1);
  TEACHING_A_STAIRS.push({id:"rear",floor:f,points:[teachingPolar(324.5,21.2,fy),teachingPolar(324.5,27.2,fy+half),teachingPolar(331.5,27.2,fy+half),teachingPolar(331.5,21.2,fy+3.6)]});
}

// Five courtyard access points have three shallow risers to the 0.45m first floor.
for(const [index,a]of [100,170,315,205,245].entries()){
  const delta=5.1;
  for(let i=0;i<3;i++)emit(`CourtyardStep-${index}-${i}`,teachingSector(a-delta,a+delta,14.55+i*.4,14.95+i*.4,(i+1)*.15,(i+1)*.15),"floor",0);
  for(const sign of [-1,1])polarBox(`CourtyardPortal-${index}-${sign}`,a,sign*1.37,15.85,1.8,[.13,2.7,.24],"trim",0);
  polarBox(`CourtyardPortalHead-${index}`,a,0,15.85,3.13,[2.87,.15,.24],"trim",0);
  TEACHING_A_DESTINATIONS.push({id:`courtyard-entry-${index+1}`,label:`内院入口 ${index+1} · 三级台阶`,x:teachingPolar(a,14.0)[0],y:0,z:teachingPolar(a,14.0)[2],yaw:a});
}
// The level southwest passage has solid sides from ground to the next slab.
// First-floor corridor access uses the adjacent courtyard entries at 205° and 245°.
const passageWallTop=teachingFloor(1)-S.slab;
for(const sign of [-1,1])polarBox(`SouthwestPassageWall-${sign}`,225,sign*(1.8+S.wall/2),
  (15.62+28.1)/2,passageWallTop/2,[S.wall,passageWallTop,28.1-15.62],"inside",0);
// Raised entry porches and shallow external approaches, connected to the complete apron.
for(const [a,width,depth]of [[135,10,5],[315,5,3.8]] as const){
  polarBox(`Porch-${a}`,a,0,28+depth/2,.225,[width,.45,depth],"floor",0);
  for(let i=0;i<3;i++)polarBox(`PorchApproach-${a}-${i}`,a,0,28+depth+.2+(2-i)*.4,(i+1)*.075,[width,.15*(i+1),.4],"floor",0);
}

emit("PlanterWall",teachingSector(0,360,5.48,5.8,1.65,1.65),"trim",-1,"terrain");
emit("PlanterCoping",teachingSector(0,360,5.42,5.86,1.7,.08),"frame",-1,"terrain");
emit("PlanterSoil",teachingSector(0,360,.01,5.43,1.58,.16),"soil",-1,"terrain",false);
for(let i=0;i<72;i++){
  const a=i*137.508,r=Math.sqrt((i+.5)/72)*5.05,p=teachingPolar(a,r,1.91+.11*Math.sin(i));
  emit(`PlanterLeaf-${i}`,teachingEllipsoid(p,[.78,.62,.72]),i%3?"leaf":"leafLight",-1,"terrain",false);
}
box("SmallGardenCurb",[-37.5,.12,15],[3,.24,16],"trim",-1,"terrain");
box("SmallGardenSoil",[-37.5,.255,15],[2.64,.05,15.64],"soil",-1,"terrain",false);
for(let i=0;i<27;i++)emit(`SmallGardenLeaf-${i}`,teachingEllipsoid([-37.5+(i%3-1)*.76,.58,7.6+Math.floor(i/3)*1.8],[.86,.65,1.6]),i%3?"leaf":"leafLight",-1,"terrain",false);

for(let f=0;f<4;f++){
  const fy=teachingFloor(f);
  for(const a of [0,90,180,270]){const p=teachingPolar(a,17.5,fy);TEACHING_A_DESTINATIONS.push({id:`floor-${f+1}-${a}`,label:`${f+1}层环廊 · ${a}°`,x:p[0],y:fy,z:p[2],yaw:(a+180)%360});}
  for(const r of TEACHING_A_ROOMS.filter(r=>r.floor===f)){
    const p=teachingLocal(r.center,-1.8,20.0,fy);TEACHING_A_DESTINATIONS.push({id:`room-${r.id}`,label:`${f+1}层 · ${r.id.split('-')[1]}号教室`,x:p[0],y:fy,z:p[2],yaw:(r.center+180)%360});
  }
}
for(const s of TEACHING_A_STAIRS){const p=s.points[0];TEACHING_A_DESTINATIONS.push({id:`stairs-${s.id}-${s.floor+1}`,label:`${s.floor+1}层 · ${s.id==="front"?"正门":"后门"}楼梯起点`,x:p[0],y:p[1],z:p[2],yaw:s.id==="front"?315:324.5});}
TEACHING_A_DESTINATIONS.push({id:"front-outside",label:"教学A楼 · 正门外",x:teachingPolar(135,35.1)[0],y:0,z:teachingPolar(135,35.1)[2],yaw:315},
  {id:"rear-outside",label:"教学A楼 · 后门外",x:teachingPolar(315,33.9)[0],y:0,z:teachingPolar(315,33.9)[2],yaw:135},
  {id:"courtyard",label:"内院 · 中心高花池",x:-7.5,y:0,z:3.5,yaw:65});
