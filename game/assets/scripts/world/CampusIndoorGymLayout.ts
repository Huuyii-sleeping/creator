import {type Bounds2D} from "./CourtLayout";
import {DORMITORY_BUILDINGS} from "./CampusDormitoryLayout";
import {CAMPUS_MAP_REFERENCE} from "./CampusMapReference";
import {NORTH_BLOCK_OFFSET_Z} from "./CampusNorthBlockLayout";

// Approved scheme B and campus placement, 2026-11-21. Dimensions are scene estimates.
export const INDOOR_GYM_SPEC = {
  widthM:19.6, lengthM:70, buildingNorthM:4, floorY:1.05,
  eaveHeightM:8, ridgeHeightM:10.4, courtWidthM:12, courtLengthM:26,
  courtCenterX:11, courtNorths:[9,40], roomDepthM:2.6,
  roomSpans:[[10,18],[28,36],[48,56]],
  benchX:18.75, benchZs:[14,23,31,45,54,62], benchWidthM:.48, benchLengthM:1.8,
  northDoor:{x:9.8,z:4,widthM:4.4,heightM:4.4},
  southDoor:{x:17.8,z:69.85,widthM:2.4,heightM:2.5,interactive:false},
  stairs:{count:7,riseM:.15,treadM:.3,landingWest:7,landingEast:12.6,north:1.5,south:4},
  colors:{wall:"#e9e7db",wood:"#c59660",wood2:"#d7ae78",wood3:"#b88755",
    steel:"#465252",black:"#1e2329",frame:"#6b7778",glass:"#adcdd4",white:"#f6f4df",
    orange:"#d97638",paint:"#566f73",concrete:"#b9bdb6",roof:"#8b9998",blue:"#6b95a9",mat:"#608593",ball:"#bb6331"},
} as const;
const s=INDOOR_GYM_SPEC;
const dormD=DORMITORY_BUILDINGS.find(b=>b.id==="D")!;
// Move with D dormitory and the wood corridor, retaining the original D/gym gap.
const south=CAMPUS_MAP_REFERENCE.grounds[1].south+NORTH_BLOCK_OFFSET_Z;
export const INDOOR_GYM_BOUNDS:Bounds2D={west:dormD.west,east:dormD.west+s.widthM,north:south-s.lengthM,south};
export const INDOOR_GYM_ORIGIN={x:INDOOR_GYM_BOUNDS.west,z:INDOOR_GYM_BOUNDS.north};
export const indoorGymWorld=(x:number,y:number,z:number)=>({x:INDOOR_GYM_ORIGIN.x+x,y,z:INDOOR_GYM_ORIGIN.z+z});
export interface GymBox {name:string;position:[number,number,number];size:[number,number,number];material:keyof typeof s.colors;}
export function createIndoorGymCollisions():GymBox[] {
  const out:GymBox[]=[];
  const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number,material:GymBox["material"]="wall")=>out.push({name:`Gym-${name}`,position:[x,y,z],size:[w,h,d],material});
  box("Floor",9.8,s.floorY-.15,37,19.6,.3,66,"wood");
  box("WestWall",.15,s.floorY+4,37,.3,8,66);
  // Continuous colliders across the glazing: players and the camera cannot pass through windows.
  box("EastWindowWall",19.45,s.floorY+4,37,.3,8,66,"glass");
  box("NorthWestWall",3.8,s.floorY+4,4,7.6,8,.3);
  box("NorthEastWall",15.8,s.floorY+4,4,7.6,8,.3);
  box("NorthLintel",9.8,s.floorY+6.2,4,4.4,3.6,.3);
  box("SouthWall",9.8,s.floorY+4,69.85,19.6,8,.3);
  box("SouthClosedDoor",17.8,s.floorY+1.25,69.66,2.4,2.5,.12,"steel");
  box("NorthLanding",9.8,s.floorY/2,2.75,5.6,s.floorY,2.5,"concrete");
  for(const side of [-1,1]) {
    for(let i=0;i<7;i++)box(`Stair-${side}-${i}`,9.8+side*(2.8+(6-i)*.3+.15),(i+1)*.15/2,2.75,.3,(i+1)*.15,2.5,"concrete");
    // Thin rails guard the front/rear edges while the top/bottom ends remain open.
    for(const z of [1.5,4])for(let i=0;i<7;i++)box(`StairRail-${side}-${z}-${i}`,9.8+side*(2.8+i*.3+.15),s.floorY-i*.15+.45,z,.3,.9,.07,"steel");
  }
  box("LandingFrontRail",9.8,s.floorY+.48,1.5,5.6,.96,.07,"steel");
  for(const [i,[a,b]] of s.roomSpans.entries()) {
    const middle=(a+b)/2;
    for(const z of [a,b])box(`Room-${i}-Divider-${z}`,1.55,s.floorY+1.5,z,2.9,3,.15);
    for(const [l,r] of [[a,middle-.65],[middle+.65,b]])box(`Room-${i}-Front-${l}`,2.95,s.floorY+1.5,(l+r)/2,.14,3,r-l);
    box(`Room-${i}-Header`,2.95,s.floorY+2.65,middle,.14,.7,1.3);
    box(`Room-${i}-Ceiling`,1.55,s.floorY+3.06,middle,2.9,.12,b-a);
    for(const z of [a+1.3,b-1.4])box(`Room-${i}-Shelf-${z}`,1,s.floorY+1,z,1.2,2,1.9,"steel");
    box(`Room-${i}-Mats`,1.05,s.floorY+.4,middle,1.2,.8,1.9,"mat");
  }
  for(const z of s.benchZs)box(`Bench-${z}`,s.benchX,s.floorY+.25,z,.48,.5,1.8,"wood2");
  for(const a of s.courtNorths)for(const [end,sign] of [[a,1],[a+s.courtLengthM,-1]]) {
    box(`HoopBase-${end}`,s.courtCenterX,s.floorY+.5,end-sign*1.45,1.35,1,1.85,"black");
    box(`HoopSupport-${end}`,s.courtCenterX,s.floorY+2.05,end-sign*1.3,.32,3.1,.6,"black");
  }
  // Roof collision is above head clearance; the gable shape is visual.
  box("Ceiling",9.8,s.floorY+10.4,37,19.6,.25,66,"roof");
  return out;
}

export const INDOOR_GYM_DESTINATIONS=[
  {id:"north-approach",label:"篮球馆 · 北门外",x:9.8,y:0,z:-1,yaw:180},
  {id:"north-landing",label:"篮球馆 · 卷帘门平台",x:9.8,y:s.floorY,z:2.75,yaw:180},
  {id:"north-court",label:"篮球馆 · 北场中圈",x:11,y:s.floorY,z:22,yaw:180},
  {id:"south-court",label:"篮球馆 · 南场中圈",x:11,y:s.floorY,z:53,yaw:0},
  ...s.roomSpans.map(([a,b],i)=>({id:`equipment-${i+1}`,label:`篮球馆 · 器材室 ${i+1}`,x:2.3,y:s.floorY,z:(a+b)/2+1.4,yaw:90})),
  {id:"east-windows",label:"篮球馆 · 东窗与长凳",x:17.8,y:s.floorY,z:26,yaw:90},
  {id:"south-door",label:"篮球馆 · 南侧关闭门",x:17.8,y:s.floorY,z:68,yaw:180},
];

export function createIndoorGymMapElements():string {
  const rect=(x:number,z:number,w:number,d:number,fill:string,stroke="none")=>`<rect x="${x}" y="${z}" width="${w}" height="${d}" fill="${fill}" stroke="${stroke}" stroke-width=".18"/>`;
  const shapes=[rect(0,4,19.6,66,"#d7af77","#7e6950"),rect(7,1.5,5.6,2.5,"#bec5bc")];
  for(let i=0;i<7;i++)for(const x of [4.9+i*.3,12.6+i*.3])shapes.push(rect(x,1.5,.3,2.5,"#d7dcd4","#86938b"));
  for(const [a,b] of s.roomSpans)shapes.push(rect(.3,a,2.6,b-a,"#e4e5da","#556b65"));
  for(const z of s.benchZs)shapes.push(rect(18.51,z-.9,.48,1.8,"#6c563e"));
  for(const a of s.courtNorths){
    shapes.push(`<rect x="5" y="${a}" width="12" height="26" fill="none" stroke="#fff" stroke-width=".13"/><path d="M5,${a+13}h12" stroke="#fff" stroke-width=".13"/><circle cx="11" cy="${a+13}" r="1.8" fill="none" stroke="#fff" stroke-width=".13"/>`);
    for(const [end,sign] of [[a,1],[a+26,-1]])shapes.push(rect(10.325,end-sign*1.45-.925,1.35,1.85,"#22292d"),`<path d="M11,${end-sign*1.45}v${sign*2.6}m-.9,0h1.8" stroke="#39484c" stroke-width=".18"/>`);
  }
  shapes.push(rect(19.25,5,.35,63,"#9ac8d0"),rect(7.6,3.8,4.4,.4,"#738d8b"),rect(16.6,69.5,2.4,.4,"#405858"));
  shapes.push(`<text x="9.8" y="39.2" text-anchor="middle" font-size="2.15" font-weight="600" fill="#36534f">室内篮球馆</text>`);
  return `<g aria-label="室内篮球馆，两个南北串联全场" transform="translate(${INDOOR_GYM_ORIGIN.x} ${INDOOR_GYM_ORIGIN.z})">${shapes.join("")}</g>`;
}
