import {CANTEEN_EAST_ROAD,CANTEEN_EAST_BOILER,CANTEEN_EAST_GARDEN} from "./CampusCanteenEastLayout";
import {TEACHING_A_GROUND_BOUNDS,TEACHING_A_ORIGIN,TEACHING_A_SHAPES} from "./CampusTeachingALayout";
import {subtractGroundRegions,tileGroundRegions} from "./GroundSurfaceGeometry";

// Existing authored surfaces own the overlapping area; A fills only the remainder.
export const TEACHING_A_SITE_EXCLUSIONS=[CANTEEN_EAST_ROAD,CANTEEN_EAST_BOILER,CANTEEN_EAST_GARDEN];
// The existing rectangular park replaces the standalone model's small west planter.
export const TEACHING_A_SITE_SHAPES=TEACHING_A_SHAPES.filter(s=>!s.name.startsWith("TeachingGround-")&&!s.name.startsWith("SmallGarden"));
export const TEACHING_A_SITE_REGIONS=subtractGroundRegions([TEACHING_A_GROUND_BOUNDS],TEACHING_A_SITE_EXCLUSIONS);
export const TEACHING_A_LOCAL_GROUND_TILES=tileGroundRegions(TEACHING_A_SITE_REGIONS).map(b=>({
  west:b.west-TEACHING_A_ORIGIN.x,east:b.east-TEACHING_A_ORIGIN.x,
  north:b.north-TEACHING_A_ORIGIN.z,south:b.south-TEACHING_A_ORIGIN.z,
}));
