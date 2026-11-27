import {OFFICE_D_GROUND_BOUNDS} from "./CampusOfficeDLayout";
import {TEACHING_C_PLAZA} from "./CampusTeachingCLandscapeLayout";
import {TEACHING_C_GROUND_BOUNDS} from "./CampusTeachingCLayout";
import {TEACHING_B_GROUND_BOUNDS} from "./CampusTeachingBLayout";
import {CAMPUS_WORLD_BOUNDS} from "./CampusWorldBounds";
import {DORMITORY_BUILDINGS,DORMITORY_PATH_BOXES} from "./CampusDormitoryLayout";
import {MAIN_AVENUE_LAYOUT} from "./CampusMainAvenueLayout";
import {CAMPUS_ENTRANCE_LAYOUT} from "./CampusEntranceLayout";
import {ROUND_PLANTER_LAYOUT} from "./CampusRoundPlanterLayout";
import {POOL_GARDEN_LAYOUT} from "./CampusPoolGardenLayout";
import {CAMPUS_MAP_REFERENCE} from "./CampusMapReference";
import {PLAYGROUND_LAYOUT} from "./PlaygroundLayout";
import {createCourtLayout,type Bounds2D} from "./CourtLayout";
import {CANTEEN_BOUNDS} from "./CampusCanteenLayout";
import {CANTEEN_EAST_BOILER,CANTEEN_EAST_GARDEN,CANTEEN_EAST_ROAD} from "./CampusCanteenEastLayout";

import {TEACHING_A_GROUND_BOUNDS} from "./CampusTeachingALayout";
import {ROCKERY_POND_BOUNDS} from "./CampusRockeryPondLayout";

export const CAMPUS_GROUND_COLOR="#b9bcb5";
// A complete dry ground surface around authored areas; no surface spans the recessed pool.
export const CAMPUS_GROUND_BOUNDS:Bounds2D={...CAMPUS_WORLD_BOUNDS};
const court=createCourtLayout();
const exclusions:Bounds2D[]=[ROCKERY_POND_BOUNDS,OFFICE_D_GROUND_BOUNDS,TEACHING_C_PLAZA,TEACHING_C_GROUND_BOUNDS,TEACHING_B_GROUND_BOUNDS,TEACHING_A_GROUND_BOUNDS,CANTEEN_BOUNDS,CANTEEN_EAST_BOILER,CANTEEN_EAST_GARDEN,CANTEEN_EAST_ROAD,court.outerBounds,MAIN_AVENUE_LAYOUT.ground,MAIN_AVENUE_LAYOUT.corridorExtensionGround,CAMPUS_ENTRANCE_LAYOUT.ground,
  POOL_GARDEN_LAYOUT.site,...ROUND_PLANTER_LAYOUT.groundSections,...CAMPUS_MAP_REFERENCE.grounds,...DORMITORY_BUILDINGS,
  ...PLAYGROUND_LAYOUT.collisions.filter(b=>/Ground/.test(b.name)&&b.rotation.every(a=>a===0)).map(b=>({
    west:b.position[0]-b.size[0]/2,east:b.position[0]+b.size[0]/2,north:b.position[2]-b.size[2]/2,south:b.position[2]+b.size[2]/2})),
  ...DORMITORY_PATH_BOXES.map(b=>({west:b.position[0]-b.size[0]/2,east:b.position[0]+b.size[0]/2,
    north:b.position[2]-b.size[2]/2,south:b.position[2]+b.size[2]/2}))];
function subtract(a:Bounds2D,b:Bounds2D):Bounds2D[]{
  const west=Math.max(a.west,b.west),east=Math.min(a.east,b.east),north=Math.max(a.north,b.north),south=Math.min(a.south,b.south);
  if(west>=east||north>=south)return [a];
  return [{west:a.west,east:a.east,north:a.north,south:north},
    {west:a.west,east:a.east,north:south,south:a.south},
    {west:a.west,east:west,north,south},{west:east,east:a.east,north,south}]
    .filter(r=>r.east-r.west>.0001&&r.south-r.north>.0001);
}
let regions:Bounds2D[]=[CAMPUS_GROUND_BOUNDS];
for(const exclusion of exclusions){const next:Bounds2D[]=[];for(const region of regions)next.push(...subtract(region,exclusion));regions=next;}
export const CAMPUS_GROUND_REGIONS=regions;
export const CAMPUS_GROUND_BOXES=regions.map((b,i)=>({name:`CampusInfillGround-${i}`,
  position:[(b.west+b.east)/2,-.075,(b.north+b.south)/2] as [number,number,number],
  size:[b.east-b.west,.15,b.south-b.north] as [number,number,number]}));
