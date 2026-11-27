import {createTableTennisMapElements,createTableTennisCollisions} from "./CampusTableTennisLayout";
import {createNorthEastPlantingMapElements,createNorthEastPlantingCollisions} from "./CampusNorthEastPlantingLayout";
import {createRockeryPondMapElements,ROCKERY_POND_SHRUB_COLLISIONS,ROCKERY_POND_ORIGIN} from "./CampusRockeryPondLayout";
import {createTeachingBridgeMapElements} from "./CampusTeachingBridgeLayout";
import {createHotWaterHouseMapElements,HOT_WATER_HOUSE_BOXES,HOT_WATER_HOUSE_ORIGIN} from "./CampusHotWaterHouseLayout";
import {createIndoorGymMapElements,createIndoorGymCollisions,INDOOR_GYM_ORIGIN} from "./CampusIndoorGymLayout";
import {createBuildingPlanterMapElements} from "./CampusBuildingPlanterLayout";
import {createStaffParkingPlantingMapElements,createStaffParkingPlantingCollisions} from "./CampusStaffParkingPlantingLayout";
import {createEastBoundaryMapElements,createEastBoundaryWall,createNorthBoundaryMapElements,createNorthBoundaryWall,createWestBoundaryMapElements,createWestBoundaryWalls} from "./CampusEastBoundaryLayout";
import {createStaffParkingMapElements,createStaffParkingCollisions,STAFF_PARKING_BOUNDS} from "./CampusStaffParkingLayout";
import {createOfficeDMapElements} from "./CampusOfficeDLayout";
import {createOfficeDGardenMapElements} from "./CampusOfficeDGardenLayout";
import {createTeachingCLandscapeMapElements} from "./CampusTeachingCLandscapeLayout";
import {createTeachingCMapElements} from "./CampusTeachingCLayout";
import {createTeachingBMapElements} from "./CampusTeachingBLayout";
import { type Bounds2D, type CourtLayoutModel } from "./CourtLayout";
import { CAMPUS_MAP_REFERENCE as ref } from "./CampusMapReference";
import { PLAYGROUND_LAYOUT } from "./PlaygroundLayout";
import { mapCollisionOutline, type MapDestination } from "./CampusMapModel";
import { CAMPUS_ENTRANCE_LAYOUT as entrance, entranceCurvePoint, ENTRANCE_SPEC } from "./CampusEntranceLayout";
import { CAMPUS_WORLD_BOUNDS } from "./CampusWorldBounds";
import { ROUND_PLANTER_LAYOUT as round, ROUND_PLANTER_SPEC as roundSpec } from "./CampusRoundPlanterLayout";
import {POOL_GARDEN_LAYOUT as garden, POOL_GARDEN_SPEC as gardenSpec, createGardenCollisionBoxes} from "./CampusPoolGardenLayout";
import {MAIN_AVENUE_LAYOUT as avenue, MAIN_AVENUE_SPEC as avenueSpec, MAIN_AVENUE_BOXES} from "./CampusMainAvenueLayout";
import {DORMITORY_BUILDINGS, DORMITORY_PATHS, DORMITORY_SPEC as dormSpec, dormWorldPoint} from "./CampusDormitoryLayout";
import {CAMPUS_GROUND_BOUNDS,CAMPUS_GROUND_COLOR} from "./CampusGroundLayout";
import {DORMITORY_BAMBOO_AREAS,DORMITORY_BAMBOO_GROUND_REGIONS,DORMITORY_DRYING_AREAS,DORMITORY_DRYING_LINES,DORMITORY_DRYING_PLANTERS,DORMITORY_DRYING_ENTRANCES,DORMITORY_YARD_SPEC} from "./CampusDormitoryYardLayout";
import {CANTEEN_BOUNDS,CANTEEN_ORIGIN,CANTEEN_SPEC,CANTEEN_ENTRANCE_STEPS,CANTEEN_STAIRS,CANTEEN_DOORS,CANTEEN_BOOTHS,CANTEEN_SHOP,CANTEEN_CONNECTIONS,
  CANTEEN_TEACHER,CANTEEN_A_PLANTER,CANTEEN_A_PLANTER_NORTH,CANTEEN_THERMOS_RACK,CANTEEN_HOT_WATER_BAYS} from "./CampusCanteenLayout";
import {CANTEEN_EAST_BOILER,CANTEEN_EAST_GARDEN,CANTEEN_EAST_ROAD,CANTEEN_EAST_DOORS,CANTEEN_EAST_WINDOWS,CANTEEN_EAST_PATHS,CANTEEN_EAST_SPEC,CANTEEN_EAST_PLANTERS} from "./CampusCanteenEastLayout";

import {createTeachingAMapElements} from "./CampusTeachingAMapDrawing";

export const MAP_VIEW_BOUNDS: Bounds2D = {
  west: CAMPUS_WORLD_BOUNDS.west - 5,
  east: CAMPUS_WORLD_BOUNDS.east + 5,
  north: CAMPUS_WORLD_BOUNDS.north - 5,
  south: CAMPUS_WORLD_BOUNDS.south + 5,
};

export function escapeMapText(text: string): string {
  return text.replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c] ?? c));
}

export function createCampusMapSvg(court: CourtLayoutModel, destinations: readonly MapDestination[], mini = false): string {
  const width = MAP_VIEW_BOUNDS.east - MAP_VIEW_BOUNDS.west;
  const height = MAP_VIEW_BOUNDS.south - MAP_VIEW_BOUNDS.north;
  const shapes: string[] = [];
  const rect = (b: Bounds2D, fill: string, stroke = "none"): void => {
    shapes.push(`<rect x="${b.west}" y="${b.north}" width="${b.east - b.west}" height="${b.south - b.north}" fill="${fill}" stroke="${stroke}" stroke-width=".25"/>`);
  };
  const line = (x1: number, z1: number, x2: number, z2: number, color = "#fff", strokeWidth = 0.22): void => {
    shapes.push(`<path d="M${x1},${z1}L${x2},${z2}" fill="none" stroke="${color}" stroke-width="${strokeWidth}"/>`);
  };
  const label = (x: number, z: number, text: string, size = 3.2, fill = "#fff"): void => {
    if (!mini) shapes.push(`<text x="${x}" y="${z}" text-anchor="middle" fill="${fill}" font-size="${size}" font-weight="600">${escapeMapText(text)}</text>`);
  };
  rect(CAMPUS_GROUND_BOUNDS,CAMPUS_GROUND_COLOR);
  for(const group of DORMITORY_BAMBOO_GROUND_REGIONS)for(const area of group.regions)rect(area,DORMITORY_YARD_SPEC.colors.ground);
  for(const area of DORMITORY_BAMBOO_AREAS)label(area.id==="C-front"?area.east-6:area.id==="AB-front"?area.east-4:(area.west+area.east)/2,(area.north+area.south)/2,"竹林",2.8,"#f0f3e7");
  for(const area of DORMITORY_DRYING_AREAS){rect(area,CAMPUS_GROUND_COLOR,"#969e98");label((area.west+area.east)/2,area.south-1,"晾衣区",2.1,"#3b5050");}
  for(const rope of DORMITORY_DRYING_LINES){line(rope.x,rope.north,rope.x,rope.south,"#eeeeDE",.2);for(const z of rope.poles)shapes.push(`<circle cx="${rope.x}" cy="${z}" r=".22" fill="#687879"/>`);}
  for(const p of DORMITORY_DRYING_PLANTERS)rect(p,DORMITORY_YARD_SPEC.colors.leaf,DORMITORY_YARD_SPEC.colors.planterWall);
  for(const e of DORMITORY_DRYING_ENTRANCES)line(e.x-e.width/2,e.z,e.x+e.width/2,e.z,"#f7f5e9",.18);
  for (const path of DORMITORY_PATHS) {
    const d=path.points.map(([x,z],i)=>`${i?"L":"M"}${x},${z}`).join(" ");
    if(path.id==="north-cross-campus"||path.id==="c-bamboo-north-link"||path.id==="ab-bamboo-north-link")shapes.push(`<path d="${d}" stroke="#8b968d" stroke-width="${path.width+.22}" stroke-linecap="square" fill="none"/>`);
    shapes.push(`<path d="${d}" stroke="${CAMPUS_GROUND_COLOR}" stroke-width="${path.width}" stroke-linecap="square" stroke-linejoin="miter" fill="none"/>`);
  }
  for (const b of DORMITORY_BUILDINGS) {
    rect(b,dormSpec.colors.wall,"#8e774a");
    const p=dormWorldPoint(b,0,dormSpec.depthM/2);line(p.x,p.z-1.5,p.x,p.z+1.5,"#fff",.7);
    label(b.x,b.z-5,`${b.id}栋 · 6层`,3.5,"#4a4534");
  }
  rect(avenue.ground, CAMPUS_GROUND_COLOR);
  rect(avenue.corridorExtensionGround,CAMPUS_GROUND_COLOR);
  rect(avenue.corridor, avenueSpec.colors.wood);
  for(const crossing of avenue.corridorCrossings)rect(crossing,CAMPUS_GROUND_COLOR);
  for (const b of MAIN_AVENUE_BOXES.filter(b => b.name.startsWith("AvenueStair") || b.name.startsWith("AvenueABCrossStep") || b.name.startsWith("AvenueCCrossStep") || b.name.startsWith("AvenueMarbleSeat"))) {
    rect({west: b.position[0] - b.size[0] / 2, east: b.position[0] + b.size[0] / 2,
      north: b.position[2] - b.size[2] / 2, south: b.position[2] + b.size[2] / 2}, avenueSpec.colors.marble);
  }
  for (const p of avenue.planters) rect(p, avenueSpec.colors.leaf, avenueSpec.colors.curb);
  for (const p of avenue.pines) shapes.push(`<circle cx="${p.x}" cy="${p.z}" r="${p.radiusM}" fill="${avenueSpec.colors.pine}" fill-opacity=".5"/><circle cx="${p.x}" cy="${p.z}" r=".36" fill="${avenueSpec.colors.bark}"/>`);
  for (const b of avenue.bumps) {
    rect({west: b.x - .21, east: b.x + .21, north: avenue.road.north + .1, south: avenue.road.south - .1}, avenueSpec.colors.bumpYellow, avenueSpec.colors.bumpBlack);
  }
  label((avenue.road.west + avenue.road.east) / 2, avenue.roadZ + .8, "水泥主干道 · 双向", 2.1, "#334f53");
  label((avenue.road.west + avenue.road.east) / 2, avenue.corridor.north - 1.5, "平顶木廊 · 大理石座面", 2.1, "#334f53");
  for(const c of CANTEEN_CONNECTIONS)for(let i=1;i<c.points.length;i++)line(c.points[i-1][0],c.points[i-1][1],c.points[i][0],c.points[i][1],"#969e98",.4);
  rect(CANTEEN_BOUNDS,CANTEEN_SPEC.colors.wall,"#8e774a");
  const cb=(b:Bounds2D):Bounds2D=>({west:b.west+CANTEEN_ORIGIN.x,east:b.east+CANTEEN_ORIGIN.x,north:b.north+CANTEEN_ORIGIN.z,south:b.south+CANTEEN_ORIGIN.z});
  rect(cb({west:0,east:20,north:0,south:60}),"#b9b99c","#8e774a");
  rect(cb(CANTEEN_TEACHER),"#c9c1a4","#8e774a");
  for(const s of CANTEEN_STAIRS)rect(cb(s),"#d9dcd3","#828e87");
  for(const b of CANTEEN_BOOTHS.filter(b=>b.floor===1))rect(cb(b),"#acb6b5","#828e87");
  rect(cb(CANTEEN_SHOP),"#cad4c2","#8e774a");
  rect(CANTEEN_A_PLANTER,CANTEEN_SPEC.colors.leaf,CANTEEN_SPEC.colors.planterGreen);
  rect(CANTEEN_A_PLANTER_NORTH,CANTEEN_SPEC.colors.leaf,CANTEEN_SPEC.colors.planterGreen);
  rect(CANTEEN_THERMOS_RACK,"#aeb9bd","#6f8287");
  for(const bay of CANTEEN_HOT_WATER_BAYS)rect(cb({west:-1.13,east:-.04,north:bay.north,south:bay.south}),"#aeb9bd","#828e87");
  for(const d of CANTEEN_DOORS.filter(d=>d.floor===0&&!d.id.startsWith("service")))line(CANTEEN_ORIGIN.x+d.x-(d.axis==="x"?d.width/2:0),CANTEEN_ORIGIN.z+d.z-(d.axis==="z"?d.width/2:0),CANTEEN_ORIGIN.x+d.x+(d.axis==="x"?d.width/2:0),CANTEEN_ORIGIN.z+d.z+(d.axis==="z"?d.width/2:0),"#f7f5e9",.7);
  label(CANTEEN_ORIGIN.x+46,CANTEEN_ORIGIN.z+23,"食堂 · 两层",3.4,"#4a4534");
  label(CANTEEN_ORIGIN.x+10,CANTEEN_ORIGIN.z+30,"后勤区",2.8,"#4a4534");
  label(CANTEEN_ORIGIN.x+19,CANTEEN_ORIGIN.z+44,"老师食堂",2.4,"#4a4534");
  rect(CANTEEN_EAST_ROAD,CAMPUS_GROUND_COLOR,"#969e98");
  for(const step of CANTEEN_ENTRANCE_STEPS)rect(cb(step.bounds),CANTEEN_SPEC.colors.tile,"#828e87");
  for(const bed of CANTEEN_EAST_PLANTERS)rect(bed,CANTEEN_SPEC.colors.leaf,CANTEEN_SPEC.colors.planterGreen);
  rect(CANTEEN_EAST_BOILER,CANTEEN_SPEC.colors.wall,"#8e774a");
  for(const d of CANTEEN_EAST_DOORS)line(d.x-(d.axis==="x"?d.width/2:0),d.z-(d.axis==="z"?d.width/2:0),d.x+(d.axis==="x"?d.width/2:0),d.z+(d.axis==="z"?d.width/2:0),"#f7f5e9",.6);
  for(const w of CANTEEN_EAST_WINDOWS)line(w.axis==="x"?w.center-w.width/2:w.at,w.axis==="z"?w.center-w.width/2:w.at,w.axis==="x"?w.center+w.width/2:w.at,w.axis==="z"?w.center+w.width/2:w.at,"#aec8cc",.35);
  rect(CANTEEN_EAST_GARDEN,CANTEEN_SPEC.colors.seatGreen);
  for(const p of CANTEEN_EAST_PATHS)shapes.push(`<path d="${p.points.map(([x,z],i)=>`${i?"L":"M"}${x},${z}`).join(" ")}" fill="none" stroke="${CAMPUS_GROUND_COLOR}" stroke-width="${CANTEEN_EAST_SPEC.pathWidth}" stroke-linecap="round" stroke-linejoin="round"/>`);
  label(-25,(CANTEEN_EAST_BOILER.north+CANTEEN_EAST_BOILER.south)/2,"锅炉房",2.2,"#4a4534");label(-25,CANTEEN_EAST_GARDEN.south+1,"小花园",2.2,"#334f53");label((CANTEEN_EAST_ROAD.west+CANTEEN_EAST_ROAD.east)/2,(CANTEEN_EAST_ROAD.north+CANTEEN_EAST_ROAD.south)/2+1,"宽道路",2.2,"#334f53");
  ref.grounds.forEach(b => rect(b, ref.colors.rubber));
  for (const e of ref.entrances) rect({west: e.x - e.width / 2, east: e.x + e.width / 2, north: e.z, south: ref.grounds[0].north}, ref.colors.rubber);
  const {x, z} = ref.track.trackCenter;
  const half = ref.track.straightM / 2;
  for (let i = 0; i <= ref.track.lanes; i++) {
    const r = ref.track.kerbRadiusM + i * ref.track.laneWidthM;
    shapes.push(`<path d="M${x - half},${z - r}H${x + half}A${r},${r} 0 0 1 ${x + half},${z + r}H${x - half}A${r},${r} 0 0 1 ${x - half},${z - r}Z" fill="none" stroke="#fff" stroke-width="${mini ? .26 : .18}"/>`);
  }
  const pitch: Bounds2D = {west: x - ref.pitch.length / 2, east: x + ref.pitch.length / 2, north: z - ref.pitch.width / 2, south: z + ref.pitch.width / 2};
  rect(pitch, ref.colors.turf, "#fff");
  line(x, pitch.north, x, pitch.south);
  shapes.push(`<circle cx="${x}" cy="${z}" r="9.15" fill="none" stroke="#fff" stroke-width=".22"/>`);
  for (const [baseline, direction] of [[pitch.west, 1], [pitch.east, -1]]) {
    for (const [depth, w] of [[16.5, 20.16], [5.5, 9.16]]) {
      const end = baseline + direction * depth;
      shapes.push(`<path d="M${baseline},${z - w}H${end}V${z + w}H${baseline}" fill="none" stroke="#fff" stroke-width=".22"/>`);
    }
    const goal = baseline - direction * 2;
    line(goal, z - 3.66, goal, z + 3.66, "#fff", .6);
  }
  label(x, z + 16, "人工草皮足球场", 4);
  for (const s of ref.stands) {
    rect(s, ref.colors[s.color], "#fff");
    for (let i = 1; i < s.rows; i++) line(s.west, s.north + (s.south - s.north) * i / s.rows, s.east, s.north + (s.south - s.north) * i / s.rows, "#ffffff70", .18);
    s.externalStairs.forEach(b => rect(b, "#e9e2c9", "#646f72"));
    s.aisles.forEach(b => rect(b, "#ffffff40", "#ffffff80"));
    label((s.west + s.east) / 2, s.north - 1.5, {left: "黄看台", middle: "红看台 · 棚", right: "蓝看台"}[s.id], 3.1, "#334f53");
    if (s.roof) line(s.west, s.north, s.east, s.north, "#536f78", .7);
  }
  ref.runways.forEach(b => rect(b, "#ac5950", "#f6ece4"));
  ref.pits.forEach(b => rect(b, "#dfc396", "#fff"));
  rect(ref.flag, "#ddd6c6", "#fff");
  ref.flagpoles.forEach(p => shapes.push(`<circle cx="${p.x}" cy="${p.z}" r=".65" fill="#74858d"/>`));
  rect(ref.training, "#a94b45", "#f9ede3");
  ref.trainingSections.forEach(s => line(s.west, ref.training.north, s.west, ref.training.south, "#eadbd4", .25));
  label((ref.training.west + ref.training.east) / 2, ref.training.south + 3.3, "红色助跑训练台", 3, "#3f5558");
  ref.fitness.forEach(f => f.equipment.forEach(e => rect(e, "#8bb1a0", "#2d5d4d")));
  const shot = ref.shot.circles[0];
  const sector: Array<[number, number]> = [];
  const span = ref.shot.sectorAngleDeg * Math.PI / 180;
  for (const [radius, reversed] of [[ref.shot.landingSectorLengthM, false], [ref.shot.landingSectorInnerRadiusM, true]] as const) {
    for (let i = 0; i <= 32; i++) {
      const step = reversed ? 32 - i : i;
      const angle = -Math.PI / 2 - span / 2 + span * step / 32;
      sector.push([shot.x + radius * Math.cos(angle), shot.z + radius * Math.sin(angle)]);
    }
  }
  shapes.push(`<polygon points="${sector.map(p => p.join(",")).join(" ")}" fill="#dfc396"/>`);
  shapes.push(`<circle cx="${shot.x}" cy="${shot.z}" r="${ref.shot.circleDiameterM / 2}" fill="#eee9dc" stroke="#fff" stroke-width=".25"/>`);
  rect(entrance.ground, CAMPUS_GROUND_COLOR);
  round.groundSections.forEach(b => rect(b, CAMPUS_GROUND_COLOR));
  const planterPoints = Array.from({length: 65}, (_, i) => entranceCurvePoint(entrance.planter.curve, i / 64));
  shapes.push(`<polygon points="${[...planterPoints, {x: entrance.planter.east, z: entrance.planter.south}, {x: entrance.planter.west, z: entrance.planter.south}].map(p => `${p.x},${p.z}`).join(" ")}" fill="${ENTRANCE_SPEC.colors.shrub}"/>`);
  for (let i = 0; i < planterPoints.length - 1; i++) line(planterPoints[i].x, planterPoints[i].z, planterPoints[i + 1].x, planterPoints[i + 1].z, ENTRANCE_SPEC.colors.greenWall, .5);
  entrance.signs.forEach(s => rect(s, "#9ca4a4", "#59666b"));
  rect(entrance.guard, ENTRANCE_SPEC.colors.guardWall, "#58676c");
  rect(entrance.boundary.nameWall.main, ENTRANCE_SPEC.colors.brownTile);
  rect(entrance.boundary.nameWall.return, ENTRANCE_SPEC.colors.brownTile);
  const nw = entrance.boundary.nameWall.main;
  label((nw.west + nw.east) / 2, nw.north - 2, entrance.boundary.nameWall.text, 2.4, "#fff9ed");
  const rf = entrance.boundary.rightFence;
  line(rf.west, rf.z, rf.east, rf.z, ENTRANCE_SPEC.colors.blackMetal, .55);
  line(entrance.vehicle.packedWest, entrance.vehicle.z, entrance.vehicle.east, entrance.vehicle.z, "#626c70", .45);
  entrance.bodyXs.forEach(x => rect({west: x - .2, east: x + .2, north: entrance.vehicle.z - .8, south: entrance.vehicle.z + .8}, ENTRANCE_SPEC.colors.blackMetal));
  const screen = entrance.screen;
  line(screen.x - screen.tangent.x * 2.5, screen.z - screen.tangent.z * 2.5, screen.x + screen.tangent.x * 2.5, screen.z + screen.tangent.z * 2.5, "#38484f", .45);
  label((entrance.planter.west + entrance.planter.east) / 2, -7.5, "校门与花池", 2.8, "#fff9ed");
  const c = round.center, radius = roundSpec.radiusM - roundSpec.tileRingWidthM;
  shapes.push(`<circle cx="${c.x}" cy="${c.z}" r="${roundSpec.radiusM}" fill="#f6f6f0" stroke="#9daba5" stroke-width=".15"/><circle cx="${c.x}" cy="${c.z}" r="${radius}" fill="${roundSpec.colors.grass}"/>`);
  const edge = Math.sqrt(radius * radius - roundSpec.arcEndOffsetZ ** 2), ez = c.z + roundSpec.arcEndOffsetZ;
  shapes.push(`<path d="M${c.x - edge},${ez}Q${c.x},${c.z + roundSpec.arcControlOffsetZ} ${c.x + edge},${ez}A${radius},${radius} 0 0 1 ${c.x - edge},${ez}Z" fill="${roundSpec.colors.bamboo}"/>`);
  shapes.push(`<ellipse cx="${round.stone.x}" cy="${round.stone.z}" rx="${roundSpec.stoneWidthM / 2}" ry="${roundSpec.stoneDepthM / 2}" fill="${roundSpec.colors.stone}"/><ellipse cx="${round.pond.x}" cy="${round.pond.z}" rx="${roundSpec.pondRadiusXM + roundSpec.pondRimWidthM}" ry="${roundSpec.pondRadiusZM + roundSpec.pondRimWidthM}" fill="${roundSpec.colors.stone}"/><ellipse cx="${round.pond.x}" cy="${round.pond.z}" rx="${roundSpec.pondRadiusXM}" ry="${roundSpec.pondRadiusZM}" fill="${roundSpec.colors.water}"/>`);
  label(c.x, c.z - 2.3, "圆台", 2.4, "#fff9ed");
  rect(garden.site, gardenSpec.colors.grass);
  rect(garden.northCrossPath, CAMPUS_GROUND_COLOR);
  rect(garden.connector, CAMPUS_GROUND_COLOR);
  rect(garden.connectorReturn, CAMPUS_GROUND_COLOR);
  rect({west: garden.corridor.x - 1.5, east: garden.corridor.x + 1.5, north: garden.corridor.north - 1.5, south: garden.site.north}, CAMPUS_GROUND_COLOR);
  const gc = garden.center, e = garden.eastEntry;
  shapes.push(`<circle cx="${gc.x}" cy="${gc.z}" r="${garden.pathOuterRadiusM}" fill="${CAMPUS_GROUND_COLOR}"/><circle cx="${gc.x}" cy="${gc.z}" r="20.4" fill="${gardenSpec.colors.stone}"/><circle cx="${gc.x}" cy="${gc.z}" r="20" fill="${gardenSpec.colors.water}"/>`);
  for (const p of [...garden.accessPaths, ...garden.corridorAccessPaths]) shapes.push(`<path d="${p.points.map(([x, z], i) => `${i ? "L" : "M"}${x},${z}`).join(" ")}" fill="none" stroke="${CAMPUS_GROUND_COLOR}" stroke-width="3" stroke-linejoin="round"/>`);
  shapes.push(`<path d="M${e.innerX},${e.z - 2}Q${e.innerX + 4},${e.z - 2.7} ${e.outerX},${e.z - 7}V${e.z + 7}Q${e.innerX + 4},${e.z + 2.7} ${e.innerX},${e.z + 2}Z" fill="${CAMPUS_GROUND_COLOR}"/>`);
  const stone = garden.entryStone;
  rect({west: stone.x - .3, east: stone.x + .3, north: stone.z - 1.5, south: stone.z + 1.5}, gardenSpec.colors.entryStone);
  const co = garden.corridor;
  shapes.push(`<path d="M${co.east},${co.z}H${co.x}V${co.north}" stroke="${CAMPUS_GROUND_COLOR}" stroke-width="3" fill="none"/>`);
  for (const sheet of createGardenCollisionBoxes().filter(b => /CorridorSheet|CorridorDoorJamb/.test(b.name))) {
    rect({west: sheet.position[0] - sheet.size[0] / 2, east: sheet.position[0] + sheet.size[0] / 2,
      north: sheet.position[2] - sheet.size[2] / 2, south: sheet.position[2] + sheet.size[2] / 2}, gardenSpec.colors.ironDark);
  }
  rect(garden.pergola, gardenSpec.colors.wood);
  line(garden.pergola.west, (garden.pergola.north + garden.pergola.south) / 2, garden.pergola.east, (garden.pergola.north + garden.pergola.south) / 2, gardenSpec.colors.flower, 1.2);
  label(gc.x, gc.z + 2, "圆水池", 2.8, "#fff9ed");
  label(gc.x, garden.pergola.north - 1, "木花架", 2.2, "#536e55");
  for (const tree of garden.willows) {
    shapes.push(`<circle cx="${tree.x}" cy="${tree.z}" r="${tree.crownRadiusM}" fill="${gardenSpec.colors.willowLeaf}" fill-opacity=".24" stroke="${gardenSpec.colors.willowLeaf}" stroke-width=".18"/><circle cx="${tree.x}" cy="${tree.z}" r="${gardenSpec.willowTrunkRadiusM}" fill="${gardenSpec.colors.willowBark}"/>`);
    label(tree.x, tree.z + 1.2, "柳树", 2.3, "#35543b");
  }
  for (const bench of garden.benches) {
    shapes.push(`<rect x="${-gardenSpec.benchLengthM / 2}" y="${-gardenSpec.benchWidthM / 2}" width="${gardenSpec.benchLengthM}" height="${gardenSpec.benchWidthM}" fill="${gardenSpec.colors.benchWood}" stroke="#725739" stroke-width=".12" transform="translate(${bench.x},${bench.z}) rotate(${-bench.yawDeg})"/>`);
  }
  rect(court.outerBounds, CAMPUS_GROUND_COLOR);
  for (const c of court.fullCourts) {
    const b = {west: c.westX, east: c.eastX, north: c.northZ, south: c.southZ};
    rect(b, "#4786ae", "#fff");
    line(c.centerX, c.northZ, c.centerX, c.southZ);
    shapes.push(`<circle cx="${c.centerX}" cy="${c.centerZ}" r="1.8" fill="none" stroke="#fff" stroke-width=".18"/>`);
    for (const end of [c.westX, c.eastX - 5.8]) rect({west: end, east: end + 5.8, north: c.centerZ - 2.45, south: c.centerZ + 2.45}, "#c74743", "#fff");
  }
  label(0, court.outerBounds.north - 2, "篮球场 · 六个全场", 3.3, "#334f53");
  for (const f of ref.fences) line(f.start.x, f.start.z, f.end.x, f.end.z, f.type === "basketball-mesh" ? "#286350" : "#657684", .7);
  court.fences.forEach(f => line(f.centerX - (f.axis === "x" ? f.length / 2 : 0), f.centerZ - (f.axis === "z" ? f.length / 2 : 0), f.centerX + (f.axis === "x" ? f.length / 2 : 0), f.centerZ + (f.axis === "z" ? f.length / 2 : 0), "#286350", .7));
  // Buildings and their planting beds sit above the broad surrounding ground fills.
  shapes.push(createStaffParkingMapElements(),createStaffParkingPlantingMapElements(),createOfficeDMapElements(),createOfficeDGardenMapElements(),createTeachingAMapElements(),createTeachingBMapElements(),createTeachingCMapElements(),createTeachingCLandscapeMapElements(),createBuildingPlanterMapElements(),createTeachingBridgeMapElements());
  shapes.push(createEastBoundaryMapElements(CAMPUS_WORLD_BOUNDS),createNorthBoundaryMapElements(CAMPUS_WORLD_BOUNDS),createWestBoundaryMapElements(CAMPUS_WORLD_BOUNDS));
  shapes.push(createIndoorGymMapElements());
  shapes.push(createHotWaterHouseMapElements());
  shapes.push(createNorthEastPlantingMapElements(),createRockeryPondMapElements(),createTableTennisMapElements());
  const collisionShapes = mini ? "" : [...createTableTennisCollisions().map(c=>({...c,rotation:[0,0,0]})),...createNorthEastPlantingCollisions().map(c=>({...c,rotation:[0,0,0]})),...ROCKERY_POND_SHRUB_COLLISIONS.map(b=>({...b,position:[b.position[0]+ROCKERY_POND_ORIGIN.x,b.position[1],b.position[2]+ROCKERY_POND_ORIGIN.z]})),...HOT_WATER_HOUSE_BOXES.filter(b=>b.collision).map(b=>({...b,position:[b.position[0]+HOT_WATER_HOUSE_ORIGIN.x,b.position[1],b.position[2]+HOT_WATER_HOUSE_ORIGIN.z],rotation:[0,0,0]})),...createIndoorGymCollisions().map(c=>({...c,position:[c.position[0]+INDOOR_GYM_ORIGIN.x,c.position[1],c.position[2]+INDOOR_GYM_ORIGIN.z],rotation:[0,0,0]})),createEastBoundaryWall(CAMPUS_WORLD_BOUNDS),createNorthBoundaryWall(CAMPUS_WORLD_BOUNDS),...createWestBoundaryWalls(CAMPUS_WORLD_BOUNDS),...[...createStaffParkingCollisions(),...createStaffParkingPlantingCollisions()].map(c=>({...c,position:[c.position[0]+STAFF_PARKING_BOUNDS.west,c.position[1],c.position[2]+STAFF_PARKING_BOUNDS.north] as [number,number,number]})),...PLAYGROUND_LAYOUT.collisions, ...entrance.collisions, ...createGardenCollisionBoxes().map(b => ({...b, rotation: b.rotation ?? [0, 0, 0]})), ...MAIN_AVENUE_BOXES.filter(b => b.material !== "soil").map(b => ({...b, rotation: [0, 0, 0]}))].filter(c => !/Ground|apron|Extension|RoomFloor/.test(c.name)).map(c => `<polygon points="${mapCollisionOutline(c).map(p => `${p.x},${p.z}`).join(" ")}"/>`).join("") + `<circle cx="${c.x}" cy="${c.z}" r="${roundSpec.radiusM}"/><circle cx="${gc.x}" cy="${gc.z}" r="20.2"/>`;
  const pins = mini ? "" : destinations.map((d, i) => `<g class="map-pin" data-destination="${d.id}" role="button" tabindex="0" aria-label="定位：${escapeMapText(d.label)}" transform="translate(${d.position.x},${d.position.z})"><title>${escapeMapText(d.label)}</title><circle r="2.05" fill="#fff9ed" stroke="#476768" stroke-width=".35"/><text text-anchor="middle" y=".9" fill="#294f53" font-size="2.6" font-weight="700">${i + 1}</text></g>`).join("");
  const grid: string[] = [];
  if (!mini) {
    for (let gx = Math.ceil(MAP_VIEW_BOUNDS.west / 10) * 10; gx < MAP_VIEW_BOUNDS.east; gx += 10) grid.push(`<path d="M${gx},${MAP_VIEW_BOUNDS.north}V${MAP_VIEW_BOUNDS.south}"/>`);
    for (let gz = Math.ceil(MAP_VIEW_BOUNDS.north / 10) * 10; gz < MAP_VIEW_BOUNDS.south; gz += 10) grid.push(`<path d="M${MAP_VIEW_BOUNDS.west},${gz}H${MAP_VIEW_BOUNDS.east}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MAP_VIEW_BOUNDS.west} ${MAP_VIEW_BOUNDS.north} ${width} ${height}" role="${mini ? "img" : "group"}" aria-label="校园地图，上北下南" style="width:100%;height:100%;display:block;font-family:system-ui,sans-serif"><rect x="${MAP_VIEW_BOUNDS.west}" y="${MAP_VIEW_BOUNDS.north}" width="${width}" height="${height}" rx="2" fill="#f0eee3"/>${shapes.join("")}<g data-map-grid style="display:none" fill="none" stroke="#294f53" stroke-opacity=".25" stroke-width=".15">${grid.join("")}</g><g data-map-collisions style="display:none" fill="#7740bd" fill-opacity=".08" stroke="#6739a2" stroke-width=".23">${collisionShapes}</g>${pins}<g data-map-selection pointer-events="none" visibility="hidden" fill="none" stroke="#c46c19" stroke-width=".55"><circle r="3.4"/></g><g data-map-player pointer-events="none" transform="translate(${court.spawn.x},${court.spawn.z})" fill="#f5b22d" stroke="#253f48" stroke-width=".5"><circle r="${mini ? 2.8 : 1.8}"/><path d="M0,-5 L-2.2,-1 L2.2,-1Z"/></g><text x="${MAP_VIEW_BOUNDS.east - 5}" y="${MAP_VIEW_BOUNDS.north + 6}" text-anchor="end" font-size="${mini ? 6 : 4}" fill="#294f53">北 ↑</text>${mini ? "" : `<path d="M${MAP_VIEW_BOUNDS.west + 6},${MAP_VIEW_BOUNDS.south - 6}h20m-20,-1v2m20,-2v2" fill="none" stroke="#294f53" stroke-width=".4"/><text x="${MAP_VIEW_BOUNDS.west + 16}" y="${MAP_VIEW_BOUNDS.south - 8}" text-anchor="middle" font-size="2.8" fill="#294f53">20m</text>`}</svg>`;
}
