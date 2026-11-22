import {TEACHING_A_ORIGIN as a,TEACHING_A_SPEC} from './CampusTeachingALayout';
import {TEACHING_B_ORIGIN as b,TEACHING_B_OUTER_APOTHEM} from './CampusTeachingBLayout';
import {OFFICE_D_ORIGIN as d,OFFICE_D_SPEC} from './CampusOfficeDLayout';
import {CANTEEN_EAST_GARDEN} from './CampusCanteenEastLayout';
import {OFFICE_D_GARDEN_BOUNDS,OFFICE_D_GARDEN_PATHS,OFFICE_D_GARDEN_SPEC} from './CampusOfficeDGardenLayout';
import {TEACHING_C_LANDSCAPE_SPEC} from './CampusTeachingCLandscapeLayout';
export const BUILDING_PLANTER_SPEC=TEACHING_C_LANDSCAPE_SPEC;
export type PlanterPoint=[number,number];
export type PlanterBuilding='A'|'B'|'D';
export interface BuildingPlanterSegment {building:PlanterBuilding;inner0:PlanterPoint;inner1:PlanterPoint;outer0:PlanterPoint;outer1:PlanterPoint;capStart:boolean;capEnd:boolean;}
export interface PlanterEntrance {id:string;building:PlanterBuilding;center:PlanterPoint;tangent:PlanterPoint;outward:PlanterPoint;halfWidth:number;outside:number;inside:number;insideY:number;}
const point=(o:{x:number;z:number},angle:number,r:number):PlanterPoint=>[o.x+r*Math.sin(angle),o.z-r*Math.cos(angle)];
const rad=(v:number)=>v*Math.PI/180;
const segments:BuildingPlanterSegment[]=[];
export const BUILDING_PLANTER_ENTRANCES:PlanterEntrance[]=[];
for(const [id,angle,width,run]of [['front',135,10,6.4],['rear',315,5,5.2],['passage',225,3.6,3]] as Array<[string,number,number,number]>){
  const t=rad(angle),r=TEACHING_A_SPEC.outerRadius;
  BUILDING_PLANTER_ENTRANCES.push({id:`A-${id}`,building:'A',center:point(a,t,r),tangent:[Math.cos(t),Math.sin(t)],outward:[Math.sin(t),-Math.cos(t)],halfWidth:width/2+.6,outside:run+.7,inside:id==='passage'?3:1,insideY:id==='passage'?0:.45});
}
// Circular A: preserve its wide raised porches, southwest passage and the narrow park-side walk.
const aRadius=TEACHING_A_SPEC.outerRadius+.1;
const aGaps=BUILDING_PLANTER_ENTRANCES.map(e=>{const angle=e.id==='A-front'?135:e.id==='A-rear'?315:225;return [rad(angle)-Math.asin(e.halfWidth/aRadius),rad(angle)+Math.asin(e.halfWidth/aRadius)];});
let start=0;
for(const [lo,hi]of [...aGaps.sort((x,y)=>x[0]-y[0]),[2*Math.PI,2*Math.PI]]){
  const width=(angle:number)=>{
    const sin=Math.sin(angle);
    // Keep at least 1.1m of pavement between the bed and the existing park.
    return sin<0?Math.min(1.5,(a.x-CANTEEN_EAST_GARDEN.east-1.1)/-sin-aRadius):1.5;
  };
  const count=Math.ceil((lo-start)*aRadius/.7);
  for(let i=0;i<count;i++){
    const t0=start+(lo-start)*i/count,t1=start+(lo-start)*(i+1)/count;
    segments.push({building:'A',inner0:point(a,t0,aRadius),inner1:point(a,t1,aRadius),outer0:point(a,t0,aRadius+width(t0)),outer1:point(a,t1,aRadius+width(t1)),capStart:i===0&&start!==0,capEnd:i===count-1&&lo!==2*Math.PI});
  }start=hi;
}
function edge(building:PlanterBuilding,inner0:PlanterPoint,inner1:PlanterPoint,outer0:PlanterPoint,outer1:PlanterPoint,gaps:number[][]=[]):void {
  const length=Math.hypot(inner1[0]-inner0[0],inner1[1]-inner0[1]),mix=(p:PlanterPoint,q:PlanterPoint,t:number):PlanterPoint=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const outerAt=(t:number):PlanterPoint=>{
    const q=mix(outer0,outer1,t);if(t<1e-8||t>1-1e-8)return q;
    const p=mix(inner0,inner1,t),tx=(inner1[0]-inner0[0])/length,tz=(inner1[1]-inner0[1])/length,shift=(q[0]-p[0])*tx+(q[1]-p[1])*tz;
    return [q[0]-shift*tx,q[1]-shift*tz];
  };
  let from=0;
  for(const [lo,hi]of [...gaps.sort((x,y)=>x[0]-y[0]),[length,length]]){
    const count=lo-from<.5?0:Math.ceil((lo-from)/.7);
    for(let i=0;i<count;i++){
      const t0=(from+(lo-from)*i/count)/length,t1=(from+(lo-from)*(i+1)/count)/length;
      segments.push({building,inner0:mix(inner0,inner1,t0),inner1:mix(inner0,inner1,t1),outer0:outerAt(t0),outer1:outerAt(t1),capStart:i===0&&from>0,capEnd:i===count-1&&lo<length});
    }from=hi;
  }
}
const octagon=(r:number):PlanterPoint[]=>[[-1,-Math.SQRT2+1],[-Math.SQRT2+1,-1],[Math.SQRT2-1,-1],[1,-Math.SQRT2+1],[1,Math.SQRT2-1],[Math.SQRT2-1,1],[-Math.SQRT2+1,1],[-1,Math.SQRT2-1]].map(([x,z])=>[b.x+x*r,b.z+z*r]);
const bi=octagon(TEACHING_B_OUTER_APOTHEM+.1),bo=octagon(TEACHING_B_OUTER_APOTHEM+1.6);
for(let i=0;i<8;i++){
  const j=(i+1)%8,len=Math.hypot(bi[j][0]-bi[i][0],bi[j][1]-bi[i][1]);
  // South grand stair includes its existing planted side walls; the southwest is the sole level passage.
  const half=i===5?11:i===6?2.95:0;
  edge('B',bi[i],bi[j],bo[i],bo[j],half?[[len/2-half,len/2+half]]:[]);
}
// Approved separate beds beside the lower grand stair. Keep the upper underpass open.
export const TEACHING_B_STAIR_SIDE_PLANTER_SPEC={widthM:9.75,depthM:4.5,centerOffsetXM:16.65,centerZM:44.5};
export const TEACHING_B_STAIR_SIDE_PLANTERS=[-1,1].map(sign=>{
  const s=TEACHING_B_STAIR_SIDE_PLANTER_SPEC,x=b.x+sign*s.centerOffsetXM,z=b.z+s.centerZM;
  return {building:'B' as const,inner0:[x-s.widthM/2,z-s.depthM/2] as PlanterPoint,
    inner1:[x+s.widthM/2,z-s.depthM/2] as PlanterPoint,
    outer0:[x-s.widthM/2,z+s.depthM/2] as PlanterPoint,
    outer1:[x+s.widthM/2,z+s.depthM/2] as PlanterPoint,capStart:true,capEnd:true};
});
segments.push(...TEACHING_B_STAIR_SIDE_PLANTERS);
BUILDING_PLANTER_ENTRANCES.push(
  {id:'B-grand',building:'B',center:[b.x,b.z+32],tangent:[1,0],outward:[0,1],halfWidth:7.2,outside:18,inside:0,insideY:3.75},
  {id:'B-passage',building:'B',center:[b.x-32/Math.SQRT2,b.z+32/Math.SQRT2],tangent:[Math.SQRT1_2,Math.SQRT1_2],outward:[-Math.SQRT1_2,Math.SQRT1_2],halfWidth:2.95,outside:4,inside:7,insideY:0});
const dx=OFFICE_D_SPEC.widthM/2+.12,dz=OFFICE_D_SPEC.depthM/2+.12;
const rectangle=(offset:number):PlanterPoint[]=>[[-dx-offset,-dz-offset],[dx+offset,-dz-offset],[dx+offset,dz+offset],[-dx-offset,dz+offset]].map(([x,z])=>[d.x+x,d.z+z]);
const di=rectangle(0),doo=rectangle(1.5);
const gardenConnections=OFFICE_D_GARDEN_PATHS.reduce<number[]>((out,route)=>out.concat(route.filter(p=>p[0]>OFFICE_D_GARDEN_SPEC.widthM-2.5).map(p=>OFFICE_D_GARDEN_BOUNDS.north+p[1])),[]);
for(let i=0;i<4;i++){
  const j=(i+1)%4,gaps:number[][]=[];
  if(i===3){
    const zs=[{z:d.z,half:4},...gardenConnections.map(z=>({z,half:1.1}))];
    for(const {z,half}of zs)gaps.push([di[i][1]-z-half,di[i][1]-z+half]);
  }
  const merged:number[][]=[];
  for(const gap of gaps.sort((x,y)=>x[0]-y[0])){const last=merged[merged.length-1];if(last&&gap[0]<=last[1])last[1]=Math.max(last[1],gap[1]);else merged.push([...gap]);}
  edge('D',di[i],di[j],doo[i],doo[j],merged);
}
BUILDING_PLANTER_ENTRANCES.push({id:'D-main',building:'D',center:[d.x-22,d.z],tangent:[0,1],outward:[-1,0],halfWidth:4,outside:5,inside:6,insideY:.08});
export const BUILDING_PLANTER_SEGMENTS=segments;
export const buildingPlanterPolygon=(s:BuildingPlanterSegment):PlanterPoint[]=>[s.inner0,s.inner1,s.outer1,s.outer0];
export function createBuildingPlanterMapElements():string {
  return `<g aria-label="A、B、D楼环绕绿叶花池">${segments.map(s=>`<polygon points="${buildingPlanterPolygon(s).map(p=>p.join(',')).join(' ')}" fill="${BUILDING_PLANTER_SPEC.colors.leaf}"/>`).join('')}</g>`;
}
