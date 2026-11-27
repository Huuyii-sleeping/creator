import {TEACHING_C_PLAZA} from "./CampusTeachingCLandscapeLayout";
import {TEACHING_A_GROUND_BOUNDS} from "./CampusTeachingALayout";
import {TEACHING_B_GROUND_BOUNDS} from "./CampusTeachingBLayout";
import {ROUND_PLANTER_LAYOUT} from "./CampusRoundPlanterLayout";
import {CAMPUS_ENTRANCE_LAYOUT} from "./CampusEntranceLayout";
import {subtractGroundRegions,tileGroundRegions} from "./GroundSurfaceGeometry";
import {TEACHING_C_SPEC,TEACHING_C_NORTH,TEACHING_C_WEST,TEACHING_C_ORIGIN} from "./CampusTeachingCSiteLayout";
export {TEACHING_C_SPEC,TEACHING_C_NORTH,TEACHING_C_WEST,TEACHING_C_ORIGIN} from "./CampusTeachingCSiteLayout";
const s=TEACHING_C_SPEC;
export const TEACHING_C_GROUND_BOUNDS={west:TEACHING_C_WEST-6,east:TEACHING_C_ORIGIN.x+s.outerRadiusM+6,
  north:TEACHING_C_NORTH-6,south:TEACHING_C_ORIGIN.z+s.straightLengthM/2+s.outerRadiusM+6};
// Existing A/B and round-planter aprons own their shared boundaries.
export const TEACHING_C_SITE_REGIONS=subtractGroundRegions([TEACHING_C_GROUND_BOUNDS],
  [TEACHING_C_PLAZA,TEACHING_A_GROUND_BOUNDS,TEACHING_B_GROUND_BOUNDS,...ROUND_PLANTER_LAYOUT.groundSections,CAMPUS_ENTRANCE_LAYOUT.ground]);
// Original model +Z front rotates to west; its original long X axis becomes north/south.
export const teachingCWorld=(p:{x:number;y:number;z:number})=>({x:TEACHING_C_ORIGIN.x-p.z,y:p.y,z:TEACHING_C_ORIGIN.z+p.x});
export const TEACHING_C_DESTINATIONS=[
  {id:"front-outside",label:"教学C楼 · 西侧正门外",x:0,y:0,z:27,yaw:90},
  {id:"lobby",label:"教学C楼 · 一层大厅",x:0,y:s.firstFloorM,z:17,yaw:90},
  {id:"courtyard",label:"教学C楼 · 露天庭院",x:0,y:0,z:-3,yaw:270},
  ...Array.from({length:4},(_,floor)=>({id:`floor-${floor+1}`,label:`教学C楼${floor+1}层走廊`,x:0,y:s.firstFloorM+floor*3.6,z:-13.5,yaw:180})),
  ...Array.from({length:4},(_,floor)=>({id:`room-${floor+1}`,label:`教学C楼${floor+1}层长方形教室`,x:28.2594823,y:s.firstFloorM+floor*3.6,z:-19.5,yaw:180})),
  {id:"north-end",label:"教学C楼 · 北端外侧",x:-s.straightLengthM/2-27,y:0,z:0,yaw:180},
  {id:"south-end",label:"教学C楼 · 南端外侧",x:s.straightLengthM/2+27,y:0,z:0,yaw:0},
  ...Array.from({length:4},(_,floor)=>{const a=Math.PI/2+Math.PI/16;return{id:`arc-room-${floor+1}`,label:`教学C楼${floor+1}层弧形教室`,
    x:-s.straightLengthM/2+19.5*Math.cos(a),y:s.firstFloorM+floor*3.6,z:19.5*Math.sin(a),yaw:a*180/Math.PI};}),
];
export function teachingCOutline(radius=s.outerRadiusM):Array<[number,number]>{
  const l=s.straightLengthM/2,points:Array<[number,number]>=[];
  for(const [cx,start]of [[l,-Math.PI/2],[-l,Math.PI/2]])for(let i=0;i<=64;i++){
    const a=start+i*Math.PI/64,p=teachingCWorld({x:cx+radius*Math.cos(a),y:0,z:radius*Math.sin(a)});points.push([p.x,p.z]);
  }return points;
}
// Clip apron tiles against the actual curved footprint. The model supplies the
// ground-floor slab and courtyard, so every visible ground point has one owner.
export function createTeachingCSiteGround(){
  const positions:number[]=[],normals:number[]=[],indices:number[]=[];
  const outline=teachingCOutline();
  const clip=(poly:number[][],a:number[],b:number[],inside:boolean)=>{
    const out:number[][]=[],cross=(p:number[])=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
    for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],dp=cross(p),dq=cross(q);
      const ip=inside?dp>=0:dp<=0,iq=inside?dq>=0:dq<=0;
      if(ip)out.push(p);if(ip!==iq){const t=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
    }return out;
  };
  const emit=(poly:number[][])=>{if(poly.length<3)return;
    const base=positions.length/3;for(const p of poly){positions.push(p[0]-TEACHING_C_ORIGIN.x,0,p[1]-TEACHING_C_ORIGIN.z);normals.push(0,1,0);}
    for(let i=1;i<poly.length-1;i++)indices.push(base,base+i+1,base+i);
  };
  for(const b of tileGroundRegions(TEACHING_C_SITE_REGIONS,5)){
    let pending=[[b.west,b.north],[b.east,b.north],[b.east,b.south],[b.west,b.south]];
    for(let i=0;i<outline.length&&pending.length;i++){
      const a=outline[i],q=outline[(i+1)%outline.length];emit(clip(pending,a,q,false));pending=clip(pending,a,q,true);
    }
  }return {positions,normals,indices};
}
export function createTeachingCMapElements():string {
  const poly=(r:number)=>teachingCOutline(r).map(p=>p.join(',')).join(' ');
  const o=TEACHING_C_ORIGIN;
  return `<g><polygon points="${poly(s.outerRadiusM)}" fill="#d4bd79" stroke="#8e774a" stroke-width=".3"/><polygon points="${poly(s.courtyardRadiusM)}" fill="#b9bcb5" stroke="#647577" stroke-width=".25"/><path d="M${o.x-24},${o.z}L${o.x-15},${o.z}" stroke="#b9bcb5" stroke-width="5"/><rect x="${o.x-12}" y="${o.z-4.85}" width="9" height="9.7" fill="#eeeade"/><text x="${o.x}" y="${o.z}" text-anchor="middle" font-size="3.2" font-weight="600" fill="#31484b">教学 C · 4层</text></g>`;
}
