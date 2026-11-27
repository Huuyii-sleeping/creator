import {type Bounds2D} from "./CourtLayout";
import {TEACHING_C_ORIGIN,TEACHING_C_SPEC,TEACHING_C_GROUND_BOUNDS} from "./CampusTeachingCLayout";
import {ROUND_PLANTER_LAYOUT} from "./CampusRoundPlanterLayout";
import {CAMPUS_ENTRANCE_LAYOUT} from "./CampusEntranceLayout";
import {groundSurfaceMeshData,subtractGroundRegions,tileGroundRegions} from "./GroundSurfaceGeometry";

// User-approved Office D: square ring of offices, three storeys, glazed atrium.
export const OFFICE_D_SPEC={widthM:44,depthM:42,floors:3,floorHeightM:3.6,firstFloorM:.08,
  atriumWidthM:22,atriumDepthM:20,corridorWidthM:2.5,neighbourGapM:8,poolSizeM:[5.7,4.4]};
// Follow the east-side shift while retaining D's accepted north/south position by the round lawn.
export const OFFICE_D_NORTH=Math.max(ROUND_PLANTER_LAYOUT.center.z,
  TEACHING_C_ORIGIN.z+TEACHING_C_SPEC.straightLengthM/2+TEACHING_C_SPEC.outerRadiusM)+OFFICE_D_SPEC.neighbourGapM;
export const OFFICE_D_ORIGIN={x:TEACHING_C_ORIGIN.x,z:OFFICE_D_NORTH+OFFICE_D_SPEC.depthM/2};
export const OFFICE_D_FOOTPRINT:Bounds2D={west:OFFICE_D_ORIGIN.x-22,east:OFFICE_D_ORIGIN.x+22,
  north:OFFICE_D_NORTH,south:OFFICE_D_NORTH+42};
export const OFFICE_D_GROUND_BOUNDS:Bounds2D={west:OFFICE_D_FOOTPRINT.west-8,east:OFFICE_D_FOOTPRINT.east+6,
  north:OFFICE_D_FOOTPRINT.north-4,south:OFFICE_D_FOOTPRINT.south+4};
// The garden may extend beyond the round-lawn apron after the east-side shift.
// Reserve it here too, so its grass and pebbles never overlap D's own paving.
export const OFFICE_D_WEST_GARDEN_SPEC={widthM:7.2,depthM:16,wallFaceOffsetM:.12,northOffsetM:.8};
const garden=OFFICE_D_WEST_GARDEN_SPEC;
export const OFFICE_D_WEST_GARDEN_BOUNDS:Bounds2D={west:OFFICE_D_FOOTPRINT.west-garden.wallFaceOffsetM-garden.widthM,
  east:OFFICE_D_FOOTPRINT.west-garden.wallFaceOffsetM,north:OFFICE_D_NORTH+garden.northOffsetM,
  south:OFFICE_D_NORTH+garden.northOffsetM+garden.depthM};
export const OFFICE_D_SITE_REGIONS=subtractGroundRegions([OFFICE_D_GROUND_BOUNDS],
  [OFFICE_D_FOOTPRINT,OFFICE_D_WEST_GARDEN_BOUNDS,TEACHING_C_GROUND_BOUNDS,...ROUND_PLANTER_LAYOUT.groundSections,CAMPUS_ENTRANCE_LAYOUT.ground]);
export function createOfficeDSiteGround(){
  return groundSurfaceMeshData(tileGroundRegions(OFFICE_D_SITE_REGIONS,5).map(b=>({
    west:b.west-OFFICE_D_ORIGIN.x,east:b.east-OFFICE_D_ORIGIN.x,
    north:b.north-OFFICE_D_ORIGIN.z,south:b.south-OFFICE_D_ORIGIN.z})));
}
export const officeDWorld=(p:{x:number;y:number;z:number})=>({x:OFFICE_D_ORIGIN.x+p.x,y:p.y,z:OFFICE_D_ORIGIN.z+p.z});
export const OFFICE_D_DESTINATIONS=[
  {id:"entrance",label:"办公D楼 · 西侧正门外",x:-26,y:0,z:0,yaw:90},
  {id:"lobby",label:"办公D楼 · 一层门厅",x:-16,y:.08,z:0,yaw:90},
  {id:"pool",label:"办公D楼 · 中庭花鱼池",x:-4,y:.025,z:0,yaw:90},
  ...Array.from({length:3},(_,f)=>({id:`gallery-${f+1}`,label:`办公D楼 · ${f+1}层环廊`,x:0,y:.08+f*3.6,z:-11.25,yaw:180})),
  ...Array.from({length:3},(_,f)=>({id:`office-${f+1}`,label:`办公D楼 · ${f+1}层办公室`,x:0,y:.08+f*3.6,z:-15,yaw:0})),
  {id:"stairs-west",label:"办公D楼 · 西侧楼梯入口",x:-12.25,y:.08,z:-6.1,yaw:270},
  {id:"stairs-east",label:"办公D楼 · 东侧楼梯入口",x:12.25,y:.08,z:.3,yaw:90},
];
export function createOfficeDMapElements():string {
  const {x,z}=OFFICE_D_ORIGIN;
  return `<g aria-label="办公D楼，三层，西侧正门"><rect x="${x-22}" y="${z-21}" width="44" height="42" fill="#dccb9d" stroke="#927e58" stroke-width=".3"/>
    <rect x="${x-13.5}" y="${z-12.5}" width="27" height="25" fill="#d0dfd9"/>
    <rect x="${x-11}" y="${z-10}" width="22" height="20" fill="#e4dfd2" stroke="#7d9894" stroke-width=".18"/>
    <path d="M${x-22},${z}h11" stroke="#e4dfd2" stroke-width="3.6"/>
    <ellipse cx="${x}" cy="${z}" rx="2.85" ry="2.2" fill="#7db2b8" stroke="#aaa184" stroke-width=".3"/>
    <path d="M${x-1.5},${z-1.7}h3M${x-1.5},${z+1.7}h3" stroke="#829d5f" stroke-width=".55"/>
    <rect x="${x-18.9}" y="${z-8.25}" width="4.5" height="4.3" fill="#a3b5bc"/>
    <rect x="${x+14.4}" y="${z-1.85}" width="4.5" height="4.3" fill="#a3b5bc"/>
    <text x="${x}" y="${z-5}" text-anchor="middle" fill="#31484b" font-size="3" font-weight="600">办公 D · 3层</text>
    <text x="${x}" y="${z+6}" text-anchor="middle" fill="#557475" font-size="1.8">玻璃顶中庭 · 花鱼池</text></g>`;
}
