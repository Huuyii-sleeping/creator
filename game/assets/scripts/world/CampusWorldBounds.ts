import {OFFICE_D_GROUND_BOUNDS} from "./CampusOfficeDLayout";
import {EAST_BOUNDARY_OUTER_X} from "./CampusEastBoundaryLayout";
import {TEACHING_C_PLAZA} from "./CampusTeachingCLandscapeLayout";
import {TEACHING_C_GROUND_BOUNDS} from "./CampusTeachingCLayout";
import {TEACHING_B_GROUND_BOUNDS} from "./CampusTeachingBLayout";
import { PLAYGROUND_LAYOUT } from "./PlaygroundLayout";
import { CAMPUS_ENTRANCE_LAYOUT } from "./CampusEntranceLayout";
import { type Bounds2D } from "./CourtLayout";
import { ROUND_PLANTER_LAYOUT } from "./CampusRoundPlanterLayout";
import { POOL_GARDEN_LAYOUT } from "./CampusPoolGardenLayout";
import {MAIN_AVENUE_LAYOUT} from "./CampusMainAvenueLayout";
import {DORMITORY_WORLD_BOUNDS} from "./CampusDormitoryLayout";
import {DORMITORY_YARD_BOUNDS} from "./CampusDormitoryYardLayout";

import {TEACHING_A_GROUND_BOUNDS} from "./CampusTeachingALayout";

export const CAMPUS_WORLD_BOUNDS: Bounds2D = {
  west: Math.min(PLAYGROUND_LAYOUT.worldBounds.west, CAMPUS_ENTRANCE_LAYOUT.ground.west, ROUND_PLANTER_LAYOUT.extensionGround.west, DORMITORY_WORLD_BOUNDS.west),
  east: Math.max(EAST_BOUNDARY_OUTER_X,OFFICE_D_GROUND_BOUNDS.east,TEACHING_C_GROUND_BOUNDS.east,TEACHING_B_GROUND_BOUNDS.east,TEACHING_A_GROUND_BOUNDS.east,PLAYGROUND_LAYOUT.worldBounds.east, CAMPUS_ENTRANCE_LAYOUT.ground.east, ROUND_PLANTER_LAYOUT.extensionGround.east),
  north: Math.min(TEACHING_C_PLAZA.north-4,TEACHING_C_GROUND_BOUNDS.north,TEACHING_B_GROUND_BOUNDS.north,PLAYGROUND_LAYOUT.worldBounds.north, CAMPUS_ENTRANCE_LAYOUT.ground.north, ROUND_PLANTER_LAYOUT.extensionGround.north, POOL_GARDEN_LAYOUT.connector.north, MAIN_AVENUE_LAYOUT.ground.north, DORMITORY_WORLD_BOUNDS.north,DORMITORY_YARD_BOUNDS.north),
  south: Math.max(OFFICE_D_GROUND_BOUNDS.south,TEACHING_B_GROUND_BOUNDS.south,PLAYGROUND_LAYOUT.worldBounds.south, CAMPUS_ENTRANCE_LAYOUT.ground.south),
};
