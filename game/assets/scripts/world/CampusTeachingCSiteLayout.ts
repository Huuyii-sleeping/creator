import {TEACHING_A_ORIGIN,TEACHING_A_SPEC} from "./CampusTeachingALayout";
import {TEACHING_B_ORIGIN,TEACHING_B_OUTER_APOTHEM} from "./CampusTeachingBLayout";
import {ROUND_PLANTER_LAYOUT} from "./CampusRoundPlanterLayout";
import {NORTH_BLOCK_OFFSET_Z} from "./CampusNorthBlockLayout";

// Shared building placement for the campus, attached planting beds and map.
export const TEACHING_C_SPEC={floors:4,floorHeightM:3.6,firstFloorM:.3,outerRadiusM:24,courtyardRadiusM:12,
  corridorWidthM:3,straightLengthM:64.59310242291877,neighbourGapM:8.7,yawDeg:-90};
const s=TEACHING_C_SPEC;
// C is outside the marked block; retain its previously accepted site.
export const TEACHING_C_NORTH=TEACHING_A_ORIGIN.z-NORTH_BLOCK_OFFSET_Z-TEACHING_A_SPEC.outerRadius;
export const TEACHING_C_WEST=TEACHING_B_ORIGIN.x+TEACHING_B_OUTER_APOTHEM+s.neighbourGapM;
export const TEACHING_C_ORIGIN={x:TEACHING_C_WEST+s.outerRadiusM,z:(TEACHING_C_NORTH+ROUND_PLANTER_LAYOUT.center.z)/2};
