import {TEACHING_A_ORIGIN} from "./CampusTeachingALayout";
import {TEACHING_B_ORIGIN,TEACHING_B_OUTER_APOTHEM,TEACHING_BUILDING_CLEAR_ROAD_M} from "./CampusTeachingBLayout";

// Shared building placement for the campus, attached planting beds and map.
export const TEACHING_C_SPEC={floors:4,floorHeightM:3.6,firstFloorM:.3,outerRadiusM:24,courtyardRadiusM:12,
  corridorWidthM:3,straightLengthM:64.59310242291877,neighbourGapM:TEACHING_BUILDING_CLEAR_ROAD_M+1.6+1.59,yawDeg:-90};
const s=TEACHING_C_SPEC;
// Align the northern semicircle centre, rather than the whole capsule centre.
export const TEACHING_C_NORTH_ARC_CENTER_Z=TEACHING_A_ORIGIN.z;
export const TEACHING_C_NORTH=TEACHING_C_NORTH_ARC_CENTER_Z-s.outerRadiusM;
export const TEACHING_C_WEST=TEACHING_B_ORIGIN.x+TEACHING_B_OUTER_APOTHEM+s.neighbourGapM;
export const TEACHING_C_ORIGIN={x:TEACHING_C_WEST+s.outerRadiusM,z:TEACHING_C_NORTH_ARC_CENTER_Z+s.straightLengthM/2};
