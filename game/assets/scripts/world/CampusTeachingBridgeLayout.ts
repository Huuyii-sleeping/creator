import {TEACHING_A_ORIGIN as a,TEACHING_A_SPEC} from "./CampusTeachingALayout";
import {TEACHING_B_ORIGIN as b,TEACHING_B_OUTER_APOTHEM} from "./CampusTeachingBLayout";
import {TEACHING_C_ORIGIN as c,TEACHING_C_SPEC} from "./CampusTeachingCSiteLayout";
import {type MeshCutBox} from "./MeshBoxCut";
export type BridgeBuilding="A"|"B"|"C";
export const TEACHING_BRIDGE_SPEC={clearWidth:3.2,wall:.22,wallHeight:2.9,slab:.22,roof:.2,roofWidth:3.95,
  windowCount:4,windowWidth:1.7,windowSill:1.05,windowTop:2.45,
  colors:{inside:"#eeeade",wall:"#d6c184",trim:"#ebe6d5",floor:"#c7cbc1",frame:"#eeeae0",glass:"#b9d0d5"}} as const;
export interface TeachingBridge {id:string;label:string;west:number;east:number;z:number;westY:number;eastY:number;insideWest:number;insideEast:number;}
const ay=TEACHING_A_SPEC.firstFloor+TEACHING_A_SPEC.floorHeight,by=.15+3.6,cy=TEACHING_C_SPEC.firstFloorM+TEACHING_C_SPEC.floorHeightM;
export const TEACHING_BRIDGES:readonly TeachingBridge[]=[
  {id:"ab",label:"A—B二层连廊",west:a.x+TEACHING_A_SPEC.outerRadius,east:b.x-TEACHING_B_OUTER_APOTHEM,z:a.z,westY:ay,eastY:by,insideWest:a.x+18.9,insideEast:b.x-22.95},
  {id:"bc",label:"B—C二层连廊",west:b.x+TEACHING_B_OUTER_APOTHEM,east:c.x-TEACHING_C_SPEC.outerRadiusM,z:a.z,westY:by,eastY:cy,insideWest:b.x+22.95,insideEast:c.x-14.6},
];
/** Corridor-facing surface of the existing classroom wall, including curved end walls. */
export function teachingBridgeApproachEnd(bridge:TeachingBridge,end:"west"|"east",z:number):number {
  const dz=Math.abs(z-bridge.z);
  if(bridge.id==="ab"&&end==="west"){
    const radius=TEACHING_A_SPEC.roomRadius-TEACHING_A_SPEC.wall/2;
    return a.x+Math.sqrt(radius*radius-dz*dz);
  }
  if(bridge.id==="bc"&&end==="east"){
    const radius=TEACHING_C_SPEC.courtyardRadiusM+TEACHING_C_SPEC.corridorWidthM-.09;
    return c.x-(z<bridge.z?Math.sqrt(radius*radius-dz*dz):radius);
  }
  // B classroom fronts: 32m outside apothem - .18m outer wall - 8.4m room depth.
  const front=TEACHING_B_OUTER_APOTHEM-.18-8.4-.09;
  return b.x+(end==="west"?front:-front);
}
export function teachingBridgeHeight(bridge:TeachingBridge,x:number):number {
  return bridge.westY+(bridge.eastY-bridge.westY)*Math.max(0,Math.min(1,(x-bridge.west)/(bridge.east-bridge.west)));
}
export function teachingBridgeCuts(building:BridgeBuilding):MeshCutBox[]{
  const half=TEACHING_BRIDGE_SPEC.clearWidth/2+TEACHING_BRIDGE_SPEC.wall;
  const box=(x0:number,x1:number,z0:number,z1:number,y:number):MeshCutBox=>({min:[x0,y-.23,z0],max:[x1,y+TEACHING_BRIDGE_SPEC.wallHeight,z1]});
  if(building==="A")return [box(18.9,28.3,-half,half,ay)];
  if(building==="B")return [box(-32.3,-22.95,-half,half,by),box(22.95,32.3,-half,half,by)];
  // C rotates -90 degrees: local +Z faces world west; local -X is the north semicircle.
  const northX=-TEACHING_C_SPEC.straightLengthM/2;
  return [box(northX-half,northX+half,14.6,24.3,cy)];
}
export function teachingBridgeDoorRemoved(building:BridgeBuilding,p:readonly number[]):boolean {
  return teachingBridgeCuts(building).some(b=>p.every((v,i)=>v>b.min[i]-.15&&v<b.max[i]+.15));
}
export const TEACHING_BRIDGE_DESTINATIONS=TEACHING_BRIDGES.map(bridge=>({id:bridge.id,label:bridge.label,
  x:(bridge.west+bridge.east)/2,z:bridge.z,y:teachingBridgeHeight(bridge,(bridge.west+bridge.east)/2),yaw:90}));
export function createTeachingBridgeMapElements():string {
  return TEACHING_BRIDGES.map(b=>`<g data-teaching-bridge="${b.id}"><rect x="${b.west}" y="${b.z-1.82}" width="${b.east-b.west}" height="3.64" fill="#ebe6d5" stroke="#9c885b" stroke-width=".28"/><path d="M${b.west},${b.z}H${b.east}" stroke="#648892" stroke-width=".4" stroke-dasharray=".7 .4"/><text x="${(b.west+b.east)/2}" y="${b.z-2.7}" text-anchor="middle" font-size="1.8" fill="#38595e">二层连廊</text></g>`).join("");
}
