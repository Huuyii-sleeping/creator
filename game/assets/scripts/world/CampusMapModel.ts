import {TABLE_TENNIS_DESTINATION} from "./CampusTableTennisLayout";
import {ROCKERY_POND_DESTINATIONS,rockeryPondWorld} from "./CampusRockeryPondLayout";
import {TEACHING_BRIDGE_DESTINATIONS} from "./CampusTeachingBridgeLayout";
import {HOT_WATER_HOUSE_DESTINATIONS,hotWaterHouseWorld} from "./CampusHotWaterHouseLayout";
import {INDOOR_GYM_DESTINATIONS,indoorGymWorld} from "./CampusIndoorGymLayout";
import {STAFF_PARKING_ENTRANCES,staffParkingWorld} from "./CampusStaffParkingLayout";
import {OFFICE_D_DESTINATIONS,officeDWorld} from "./CampusOfficeDLayout";
import {officeDGardenWorld} from "./CampusOfficeDGardenLayout";
import {TEACHING_C_LANDSCAPE_DESTINATIONS} from "./CampusTeachingCLandscapeLayout";
import {TEACHING_C_DESTINATIONS,teachingCWorld} from "./CampusTeachingCLayout";
import {TEACHING_B_DESTINATIONS,teachingBWorld} from "./CampusTeachingBLayout";
import { type Bounds2D, type CourtLayoutModel, type SpawnPlacement } from "./CourtLayout";
import { CAMPUS_MAP_REFERENCE } from "./CampusMapReference";
import { PLAYGROUND_LAYOUT } from "./PlaygroundLayout";
import { PHYSICAL_DIMENSIONS } from "./PhysicalDimensions";
import { CAMPUS_ENTRANCE_LAYOUT } from "./CampusEntranceLayout";
import { CAMPUS_WORLD_BOUNDS } from "./CampusWorldBounds";
import { ROUND_PLANTER_LAYOUT as round, ROUND_PLANTER_SPEC as roundSpec } from "./CampusRoundPlanterLayout";
import {POOL_GARDEN_LAYOUT as garden} from "./CampusPoolGardenLayout";
import {MAIN_AVENUE_LAYOUT as avenue} from "./CampusMainAvenueLayout";
import {DORMITORY_DRYING_AREAS,DORMITORY_DRYING_ENTRANCES} from "./CampusDormitoryYardLayout";
import {DORMITORY_BUILDINGS, DORMITORY_ROOMS, DORMITORY_STAIRS, DORMITORY_SPEC as dormSpec,DORMITORY_NORTH_PATH as northPath, dormWorldPoint} from "./CampusDormitoryLayout";
import {CANTEEN_MAP_POINTS,canteenWorld} from "./CampusCanteenLayout";
import {CANTEEN_EAST_MAP_POINTS} from "./CampusCanteenEastLayout";

import {TEACHING_A_DESTINATIONS,teachingWorld} from "./CampusTeachingALayout";

export const MAP_GROUPS = ["篮球场", "操场", "入口", "看台与楼梯", "专项与器械", "校门与花池", "圆台景观", "水池与走廊", "主干道与木廊", "宿舍区","食堂","食堂东侧","教学A楼","教学B楼","教学C楼","C楼周边","办公D楼","D楼周边","教师停车区","室内篮球馆","热水房","二层连廊","假山水潭"] as const;
export type MapGroup = typeof MAP_GROUPS[number];

export interface MapDestination {
  id: string;
  label: string;
  group: MapGroup;
  position: SpawnPlacement;
}

export const MAP_BODY_OFFSET_M = PHYSICAL_DIMENSIONS.playerHeightM / 2 + 0.08;

export function mapToWorld(bounds: Bounds2D, u: number, v: number): {x: number; z: number} {
  return {x: bounds.west + u * (bounds.east - bounds.west), z: bounds.north + v * (bounds.south - bounds.north)};
}

export function worldToMap(bounds: Bounds2D, x: number, z: number): {u: number; v: number} {
  return {u: (x - bounds.west) / (bounds.east - bounds.west), v: (z - bounds.north) / (bounds.south - bounds.north)};
}

export function isWithinMapWorld(position: SpawnPlacement): boolean {
  const b = CAMPUS_WORLD_BOUNDS;
  return [position.x, position.y, position.z, position.yawDeg].every(Number.isFinite) &&
    position.x >= b.west && position.x <= b.east && position.z >= b.north && position.z <= b.south;
}

export function createMapDestinations(court: CourtLayoutModel): MapDestination[] {
  const items: MapDestination[] = [];
  const add = (id: string, label: string, group: MapGroup, x: number, z: number, floor = 0, yawDeg = 0): void => {
    items.push({id, label, group, position: {x, y: floor + MAP_BODY_OFFSET_M, z, yawDeg}});
  };
  items.push({id: "court-spawn", label: "篮球场西南入口", group: "入口", position: {...court.spawn}});
  court.fullCourts.forEach((c, i) => add(c.id, `篮球场 ${i + 1}`, "篮球场", c.centerX, c.centerZ, PHYSICAL_DIMENSIONS.courtSurfaceYM, 90));
  const ne = court.entrances.find(e => e.id === "northeast-wheeled-gate");
  if (ne) add("court-ne", "篮球场东北门", "入口", ne.boundaryCoordinate - 1.5, ne.center, 0, 270);

  const ref = CAMPUS_MAP_REFERENCE;
  const {x, z} = ref.track.trackCenter;
  const r = ref.track.kerbRadiusM + ref.track.laneWidthM * 4;
  const half = ref.track.straightM / 2;
  add("pitch", "足球场中圈", "操场", x, z);
  add("track-south", "跑道南侧直道", "操场", x, z + r, 0, 90);
  add("track-north", "跑道北侧直道", "操场", x, z - r, 0, 270);
  add("track-west", "跑道西侧弯道", "操场", x - half - r, z, 0, 0);
  add("track-east", "跑道东侧弯道", "操场", x + half + r, z, 0, 180);
  for (const e of ref.entrances) add(`entry-${e.number}`, `操场入口 ${e.number}`, "入口", e.x, e.z + 2, 0, 180);

  const names = {left: "黄色看台", middle: "红色看台", right: "蓝色看台"};
  for (const s of ref.stands) {
    const label = names[s.id];
    // Use generated landing colliders, including their actual deck elevations.
    const a = PLAYGROUND_LAYOUT.collisions.find(c => c.name === `A-Landing-${s.id}-west`);
    const b = PLAYGROUND_LAYOUT.collisions.find(c => c.name === `B-EndLanding-${s.id}-west`);
    if (a) add(`stand-${s.id}-a`, `${label} · A休息平台`, "看台与楼梯", a.position[0], a.position[2], a.position[1] + a.size[1] / 2, 180);
    if (b) add(`stand-${s.id}-b`, `${label} · 首排/B通道`, "看台与楼梯", b.position[0], b.position[2] - 0.18, b.position[1] + b.size[1] / 2, 0);
    add(`room-${s.id}`, `${label}下方房间`, "看台与楼梯", (s.west + s.east) / 2, (s.north + s.south) / 2, 0, 180);
  }
  add("stand-front", "红看台前方空地", "操场", x, ref.stands[1].south + 6);
  for (const pit of ref.pits) add(pit.id, pit.id === "long-jump" ? "跳远沙坑" : "三级跳沙坑", "专项与器械", (pit.west + pit.east) / 2, (pit.north + pit.south) / 2, 0, pit.id === "long-jump" ? 270 : 90);
  const shot = ref.shot.circles[0];
  add("shot", "铅球投掷圈", "专项与器械", shot.x, shot.z);
  add("flag", "升旗台前方", "专项与器械", (ref.flag.west + ref.flag.east) / 2, ref.flag.south + 1.2);
  add("training-west", "训练台西侧坡道口", "专项与器械", ref.training.west - 1.2, (ref.training.north + ref.training.south) / 2, 0, 90);
  add("training-top", "助跑训练台平顶", "专项与器械", (ref.training.west + ref.training.east) / 2, (ref.training.north + ref.training.south) / 2, ref.trainingSections[1].eastHeightM, 90);
  add("training-east", "训练台东侧坡道口", "专项与器械", ref.training.east + 1.2, (ref.training.north + ref.training.south) / 2, 0, 270);
  for (const f of ref.fitness) add(f.id, f.id === "southwest-extension" ? "西南单杠区" : "东南攀爬架区", "专项与器械", (f.west + f.east) / 2, f.north + 2);
  const entrance = CAMPUS_ENTRANCE_LAYOUT;
  if (ne) add("court-ne-outside", "东北门外 · 灰色水泥地", "校门与花池", ne.boundaryCoordinate + 4.5, ne.center, 0, 90);
  add("school-vehicle-gate", "校门车辆入口 · 校外侧", "校门与花池", (entrance.vehicle.west + entrance.vehicle.east) / 2, entrance.vehicle.z + 3, 0, 0);
  for (const [i, lane] of entrance.lanes.entries()) add(lane.id, `学生刷脸通道 ${i + 1}`, "校门与花池", lane.x, lane.z + 2, 0, 0);
  add("school-honor-passage", "金属表扬牌通道", "校门与花池", (entrance.signs[0].east + entrance.signs[1].west) / 2,
    (entrance.signs[0].north + entrance.signs[0].south) / 2, 0, 0);
  add("security-room", "保安室北门", "校门与花池", (entrance.guard.west + entrance.guard.east) / 2, entrance.guard.north - 1.4, 0, 180);
  add("publicity-screen", "宣传大屏前方", "校门与花池", entrance.screen.x + entrance.screen.surfaceNormal.x * 6,
    entrance.screen.z + entrance.screen.surfaceNormal.z * 6, 0, -entrance.screen.yawDeg);
  const nameWall = entrance.boundary.nameWall.main;
  add("school-name-wall", "第二中学 · 瓷砖校名墙", "校门与花池", (nameWall.west + nameWall.east) / 2, nameWall.south + 3, 0, 0);
  const fence = entrance.boundary.rightFence;
  add("school-right-fence", "保安室右侧铁围栏", "校门与花池", (fence.west + fence.east) / 2, fence.z + 3, 0, 0);
  const offset = roundSpec.radiusM + roundSpec.tileOuterProjectionM + roundSpec.sidePassageWidthM / 2;
  add("round-front", "圆台南侧 · 刻字石与鱼池", "圆台景观", round.center.x, round.center.z + offset, 0, 0);
  add("round-west", "圆台西侧绕行通道", "圆台景观", round.center.x - offset, round.center.z, 0, 90);
  add("round-east", "圆台东侧绕行通道", "圆台景观", round.center.x + offset, round.center.z, 0, 270);
  add("round-north", "圆台北侧 · 小草", "圆台景观", round.center.x, round.center.z - offset, 0, 180);
  const g = garden.center, ring = 21.95;
  add("garden-east", "水池东入口 · 刻字石", "水池与走廊", 27, garden.eastEntry.z - 2.5, 0, 270);
  add("garden-south", "白色石栏 · 水池南侧", "水池与走廊", g.x, g.z + ring, 0, 0);
  add("garden-west", "水池西侧环路", "水池与走廊", g.x - ring, g.z, 0, 90);
  add("garden-north", "水池北侧环路", "水池与走廊", g.x, g.z - ring, 0, 180);
  add("garden-trellis", "北侧木花架 · 紫色花藤", "水池与走廊", 0, (garden.pergola.north + garden.pergola.south) / 2, 0, 90);
  add("garden-corridor-start", "铁板走廊 · 东南起点", "水池与走廊", garden.corridor.east - 2, garden.corridor.z, 0, 270);
  add("garden-corridor-turn", "铁板走廊 · 西南转角", "水池与走廊", garden.corridor.x, garden.corridor.z, 0, 0);
  add("garden-corridor-exit", "走廊 · 17号出口外", "水池与走廊", -43.823445, -89.27, 0, 180);
  const a = avenue, centerX = (a.road.west + a.road.east) / 2;
  add("avenue-west", "主干道西端 · 对齐18号", "主干道与木廊", a.road.west + 1, a.roadZ, 0, 90);
  add("avenue-middle", "主干道中段 · 减速带", "主干道与木廊", centerX + 2, a.roadZ, 0, 270);
  add("avenue-east", "主干道东端 · 23号附近", "主干道与木廊", a.road.east - 1, a.roadZ, 0, 270);
  add("avenue-stairs-west", "木廊西端 · 两级台阶", "主干道与木廊", a.corridor.west - .85, a.corridorZ, 0, 90);
  add("avenue-promenade", "A/B木廊通口 · 中间平路", "主干道与木廊", a.dormAccessX, a.corridorZ, 0, 0);
  add("avenue-stairs-east", "木廊东端 · 两级台阶", "主干道与木廊", a.corridor.east + .85, a.corridorZ, 0, 270);
  add("avenue-greenery", "双侧低花池 · 高松树", "主干道与木廊", a.pines[0].x, a.road.south + .6, 0, 180);
  for (const b of DORMITORY_BUILDINGS) {
    const point = (id: string, label: string, u: number, v: number, floor=0): void => {
      const p=dormWorldPoint(b,u,v);add(`dorm-${b.id}-${id}`,`${b.id}栋 · ${label}`,"宿舍区",p.x,p.z,floor*3,-b.yaw);
    };
    point("entry","入口",0,dormSpec.depthM/2+1.2); point("hall","一层大厅",0,4);
    for (let floor=0;floor<6;floor++) point(`floor-${floor+1}`,`${floor+1}层走廊`,0,0,floor);
    point("wash","水房 · 左右长水槽",1.8,-4.2);
    point("toilet","厕所通道",-3.6,-4.2);
    for (const stair of DORMITORY_STAIRS) point(`stair-${stair.id}`,stair.id==="left"?"左楼梯口":"右楼梯口",stair.u-1.3,2.05);
    const room=DORMITORY_ROOMS[0];point("room-101","101八人宿舍",room.u,room.side*4.2);
    point("balcony-201","201封窗阳台",room.u,room.side*(dormSpec.depthM/2-dormSpec.balconyDepthM+.75),1);
  }
  add("dorm-c-wood-exit","木廊中间平路 · 左右台阶","宿舍区",avenue.cAccessX,avenue.corridorZ,0,0);
  for(const area of DORMITORY_DRYING_AREAS)add(`dorm-drying-${area.id}`,`${area.id}侧 · 晾衣绳区`,"宿舍区",area.id==="A"?area.east-.65:area.west+.65,(area.north+area.south)/2,0,0);
  add("dorm-c-bamboo","C路侧 · 竹林边","宿舍区",avenue.cAccessX,DORMITORY_BUILDINGS[0].z-1,0,0);
  const abX=(DORMITORY_BUILDINGS[2].east+DORMITORY_BUILDINGS[3].west)/2;
  add("dorm-ab-bamboo","A/B路尽头 · 竹林边","宿舍区",abX,DORMITORY_BUILDINGS[2].z-2.5,0,0);
  add("north-path-west","最北小道 · 西端","宿舍区",northPath.west+2,northPath.z,0,90);
  add("north-path-bamboo","竹林中的南北小道","宿舍区",northPath.bambooX,(northPath.bambooSouthZ+northPath.z)/2,0,0);
  add("north-path-junction","竹林小道 · 北侧路口","宿舍区",northPath.bambooX,northPath.z,0,90);
  add("north-path-east","最北小道 · 东端","宿舍区",northPath.east-2,northPath.z,0,270);
  add("ab-path-bamboo","A/B竹林中的南北小道","宿舍区",northPath.abBambooX,(northPath.abBambooSouthZ+northPath.z)/2,0,0);
  add("ab-path-junction","A/B小道 · 北侧路口","宿舍区",northPath.abBambooX,northPath.z,0,90);
  add("wood-c-south-exit","121木廊南口 · 平路穿行","宿舍区",avenue.cAccessX,avenue.corridor.south+1.1,0,0);
  for(const e of DORMITORY_DRYING_ENTRANCES)add(`drying-entrance-${e.id}`,`${e.id}侧晾衣区 · 北端入口`,"宿舍区",e.x,e.z-1,0,180);
  add("wood-ab-south-exit","62木廊南口 · 平路穿行","宿舍区",avenue.dormAccessX,avenue.corridor.south+1.1,0,0);
  for(const p of CANTEEN_MAP_POINTS){const w=canteenWorld(p.x,p.z,p.y);add(`canteen-${p.id}`,p.label,"食堂",w.x,w.z,w.y,p.yaw);}
  for(const p of CANTEEN_EAST_MAP_POINTS)add(`canteen-east-${p.id}`,p.label,"食堂东侧",p.x,p.z,p.y,p.yaw);
  for(const p of TEACHING_A_DESTINATIONS){const [x,y,z]=teachingWorld([p.x,p.y,p.z]);add(`teaching-a-${p.id}`,p.label,"教学A楼",x,z,y,p.yaw);}
  for(const p of TEACHING_B_DESTINATIONS){const w=teachingBWorld(p);add(`teaching-b-${p.id}`,p.label,"教学B楼",w.x,w.z,w.y,p.yaw);}
  for(const p of TEACHING_C_DESTINATIONS){const w=teachingCWorld(p);add(`teaching-c-${p.id}`,p.label,"教学C楼",w.x,w.z,w.y,p.yaw);}
  for(const p of TEACHING_C_LANDSCAPE_DESTINATIONS)add(`teaching-c-landscape-${p.id}`,p.label,"C楼周边",p.x,p.z,0,p.yaw);
  for(const p of OFFICE_D_DESTINATIONS){const w=officeDWorld(p);add(`office-d-${p.id}`,p.label,"办公D楼",w.x,w.z,w.y,p.yaw);}
  const gardenPoint=officeDGardenWorld([3.6,10.5]);
  add("office-d-west-garden","D楼西侧 · 鹅卵石路小花园","D楼周边",gardenPoint.x,gardenPoint.z,0,0);
  for(const entry of STAFF_PARKING_ENTRANCES){const p=staffParkingWorld((entry.west+entry.east)/2,-1.5);
    add(`staff-parking-${entry.id}`,`教师车棚 · 北侧${entry.id==="west"?"西":"东"}入口`,"教师停车区",p.x,p.z,0,180);}
  const parkingAisle=staffParkingWorld(14,7.6);
  add("staff-parking-aisle","教师车棚 · 中央通道","教师停车区",parkingAisle.x,parkingAisle.z,0,90);
  for(const p of INDOOR_GYM_DESTINATIONS){const w=indoorGymWorld(p.x,p.y,p.z);add(`indoor-gym-${p.id}`,p.label,"室内篮球馆",w.x,w.z,w.y,p.yaw);}
  for(const p of HOT_WATER_HOUSE_DESTINATIONS){const w=hotWaterHouseWorld(p);add(`hot-water-house-${p.id}`,p.label,"热水房",w.x,w.z,w.y,p.yaw);}
  for(const p of TEACHING_BRIDGE_DESTINATIONS)add(`teaching-bridge-${p.id}`,p.label,"二层连廊",p.x,p.z,p.y,p.yaw);
  for(const p of ROCKERY_POND_DESTINATIONS){const w=rockeryPondWorld([p.x,p.z]);add(`rockery-pond-${p.id}`,p.label,"假山水潭",w.x,w.z,0,0);}
  {const p=TABLE_TENNIS_DESTINATION;add(p.id,p.label,"C楼周边",p.x,p.z,0,p.yaw);}
  return items;
}

export function mapCollisionOutline(c: {position: readonly number[]; size: readonly number[]; rotation: readonly number[]}): Array<{x: number; z: number}> {
  // Project the complete oriented box, including the pitched training ramps.
  const [rx, ry, rz] = c.rotation.map(v => v * Math.PI / 180);
  const points: Array<{x: number; z: number}> = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * c.size[0] / 2, y = sy * c.size[1] / 2, z = sz * c.size[2] / 2;
    // Cocos Euler rotations use the YXZ convention.
    const xz = x * Math.cos(rz) - y * Math.sin(rz), yz = x * Math.sin(rz) + y * Math.cos(rz);
    const zz = yz * Math.sin(rx) + z * Math.cos(rx);
    points.push({x: c.position[0] + xz * Math.cos(ry) + zz * Math.sin(ry), z: c.position[2] - xz * Math.sin(ry) + zz * Math.cos(ry)});
  }
  // Monotone hull removes inner/duplicate projected corners.
  points.sort((a, b) => a.x - b.x || a.z - b.z);
  const cross = (a: typeof points[number], b: typeof a, c: typeof a): number => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  const hull = (list: typeof points): typeof points => {
    const result: typeof points = [];
    for (const p of list) {
      while (result.length > 1 && cross(result[result.length - 2], result[result.length - 1], p) <= 0) result.pop();
      result.push(p);
    }
    return result.slice(0, -1);
  };
  return [...hull(points), ...hull([...points].reverse())];
}
