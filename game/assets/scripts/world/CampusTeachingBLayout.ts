import {TEACHING_A_ORIGIN,TEACHING_A_GROUND_BOUNDS,TEACHING_A_DESTINATIONS} from "./CampusTeachingALayout";
import {subtractGroundRegions} from "./GroundSurfaceGeometry";
import {CAMPUS_ENTRANCE_AXIS_X} from "./CampusEntranceLayout";
import {NORTH_BLOCK_OFFSET_Z} from "./CampusNorthBlockLayout";
// Retain B's accepted site when A moves north with the upper campus block.
const aFront=TEACHING_A_DESTINATIONS.find(p=>p.id==="front-outside")!;
export const TEACHING_B_SOUTH_ENTRY_Z=50;
export const TEACHING_B_ORIGIN={x:CAMPUS_ENTRANCE_AXIS_X,
  z:TEACHING_A_ORIGIN.z-NORTH_BLOCK_OFFSET_Z+aFront.z-TEACHING_B_SOUTH_ENTRY_Z};
export const TEACHING_B_OUTER_APOTHEM=32;
// Ground-level east/west passage below the upper exterior stair flight.
export const TEACHING_B_STAIR_UNDERPASS={northZ:32.15,southZ:38.2,clearHeightM:2.25,maxClearHeightM:3.57,slabThicknessM:.18,undersideProfile:[[32,3.57],[34.4,3.57],[39.86,1.695],[42.66,1.695],[48.12,-.18]]};
export function teachingBStairUnderside(z:number):number {
  const profile=TEACHING_B_STAIR_UNDERPASS.undersideProfile;
  for(let i=1;i<profile.length;i++){
    const [z0,y0]=profile[i-1],[z1,y1]=profile[i];
    if(z<=z1+1e-7)return y0+(y1-y0)*Math.max(0,Math.min(1,(z-z0)/(z1-z0)));
  }return profile[profile.length-1][1];
}
export const TEACHING_B_GROUND_BOUNDS={west:TEACHING_B_ORIGIN.x-43,east:TEACHING_B_ORIGIN.x+43,north:TEACHING_B_ORIGIN.z-38,south:TEACHING_B_ORIGIN.z+54};
export const TEACHING_B_SITE_REGIONS=subtractGroundRegions([TEACHING_B_GROUND_BOUNDS],[TEACHING_A_GROUND_BOUNDS]);
export const TEACHING_B_DESTINATIONS=[
  {id:"south-entry",label:"教学B楼南侧大楼梯",x:0,y:0,z:TEACHING_B_SOUTH_ENTRY_Z,yaw:0},
  {id:"south-upper",label:"教学B楼二层南平台",x:0,y:3.75,z:33,yaw:0},
  {id:"courtyard",label:"教学B楼庭院",x:0,y:0,z:-8,yaw:180},
  {id:"southwest-passage",label:"教学B楼西南通口",x:-22,y:0,z:22,yaw:225},
  ...Array.from({length:4},(_,floor)=>({id:`floor-${floor+1}`,label:`教学B楼${floor+1}层走廊`,x:0,y:.15+floor*3.6,z:-21.5,yaw:90})),
  ...Array.from({length:4},(_,floor)=>({id:`room-${floor+1}01`,label:`教学B楼${floor+1}01教室`,x:-4.5,y:.15+floor*3.6,z:-27.62,yaw:180})),
];
export const teachingBWorld=(p:{x:number;y:number;z:number})=>({x:p.x+TEACHING_B_ORIGIN.x,y:p.y,z:p.z+TEACHING_B_ORIGIN.z});
export function createTeachingBMapElements():string {
  const points=(a:number)=>[[-1,-.4142135624],[-.4142135624,-1],[.4142135624,-1],[1,-.4142135624],[1,.4142135624],[.4142135624,1],[-.4142135624,1],[-1,.4142135624]].map(([x,z])=>`${x*a},${z*a}`).join(" ");
  return `<g transform="translate(${TEACHING_B_ORIGIN.x},${TEACHING_B_ORIGIN.z})"><polygon points="${points(32)}" fill="#d4bd79" stroke="#8e774a" stroke-width=".3"/><polygon points="${points(20)}" fill="#b9bcb5" stroke="#647577" stroke-width=".25"/><path d="M-24,24L-12,12" stroke="#b9bcb5" stroke-width="4.6"/><path d="M-5,32L5,32L9,48.12L-9,48.12Z" fill="#dedbd0" stroke="#8e774a" stroke-width=".2"/><path data-b-stair-underpass d="M-11.5,35.175H11.5" fill="none" stroke="#899d98" stroke-width="6.05" stroke-dasharray=".6 .35"/><rect x="-5" y="11.1" width="10" height="8.9" fill="#eeeade"/><circle r="4.8" fill="#648656" stroke="#e5e5d9" stroke-width=".65"/><text x="0" y="-8" text-anchor="middle" font-size="3.2" font-weight="600" fill="#31484b">教学 B · 4层</text></g>`;
}
