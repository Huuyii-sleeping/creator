import {createCourtLayout,type Bounds2D} from "./CourtLayout";
import {MAIN_AVENUE_LAYOUT as avenue} from "./CampusMainAvenueLayout";
import {CAMPUS_MAP_REFERENCE} from "./CampusMapReference";
import {NORTH_BLOCK_OFFSET_Z} from "./CampusNorthBlockLayout";

// Approved floor and footprint drawings, 2026-11-01. Unmeasured dimensions are estimates.
export const DORMITORY_SPEC = {
  floors: 6, roomsPerFloor: 27, roomWidthM: 3.6, roomDepthM: 8.5, lengthM: 68.4,
  depthM: 19.6, floorHeightM: 3, slabM: .15, wallM: .12, corridorWidthM: 2.6,
  mainDoorWidthM: 3, mainDoorHeightM: 2.6, roomDoorWidthM: 1.15, roomDoorHeightM: 2.2,
  balconyDepthM: 1.4, stairWidthM: 1.55, stairRiseM: .15, stairTreadM: .3,
  colors: {wall: "#d4bd79", trim: "#eeeade", frame: "#f1f2ed", glass: "#adc8ce", doorGlass:"#b9d5da",doorWood: "#dcc270",
    floor: "#c7c8c0", inside: "#e9e8db", wood: "#9f825d", metal: "#647577",
    bedding: "#93b4aa", pillow: "#eeece1", tile: "#d8dfe0", basin: "#e2e7e3"},
} as const;
export type DormMaterial = keyof typeof DORMITORY_SPEC.colors;
export const DORMITORY_FURNITURE_SPEC = {
  cabinetWidthM: .9, cabinetDepthM: .62, tableWidthM: .9, tableDepthM: .62,
  cabinetGapM: 1.1, firstCabinetOffsetM: 2.6, frontBedOffsetM: 1.2, rearBedOffsetM: 5.8,
} as const;
export interface DormBox {
  name: string; position: [number, number, number]; size: [number, number, number];
  material: DormMaterial; collision: boolean; floor: number; exterior: boolean; visual: boolean;
  rotationXDeg?: number;
}
export interface DormBuilding extends Bounds2D {id: string; x: number; z: number; yaw: number;}
export interface DormRoom {number: number; bay: number; row: "front" | "rear"; u: number; side: number;}
export interface DormPath {id: string; points: Array<[number, number]>; width: number;}
const s = DORMITORY_SPEC;
const halfDepth=s.depthM/2, roomCenterV=(s.corridorWidthM/2+halfDepth-s.wallM)/2;
const outerWallV=halfDepth-s.wallM/2, balconyWallV=halfDepth-s.balconyDepthM;
// The buildings meet the actual covered wood corridor, not an extra paving strip.
export const DORMITORY_CROSS_PATH: Bounds2D = {...avenue.corridor};
const northRowZ=avenue.corridor.north-s.lengthM/2;
const playgroundWest=CAMPUS_MAP_REFERENCE.fences.find(f=>Math.abs(f.start.x-f.end.x)<.001&&f.start.x<-220)!.start.x;
// User's black/green rectangles put C and D in one north/south column.
// Keep the full-sized floor plan and leave a five-metre lane beside the playground.
const cdEast=playgroundWest-5,cdX=cdEast-halfDepth;
// C and D follow the same northward relocation, preserving their corridor approaches.
const cSouth=-120.62+NORTH_BLOCK_OFFSET_Z,dNorth=-110.32+NORTH_BLOCK_OFFSET_Z;
export const DORMITORY_BUILDINGS: DormBuilding[] = [
  {id: "C", x: cdX, z: cSouth-s.lengthM/2, yaw: 90},
  {id: "D", x: cdX, z: dNorth+s.lengthM/2, yaw: 90},
  {id: "B", x: -185.86132183908046, z: northRowZ, yaw: 90},
  {id: "A", x: -141.48560344827587, z: northRowZ, yaw: -90},
].map(b => ({...b, west: b.x - s.depthM / 2, east: b.x + s.depthM / 2,
  north: b.z - s.lengthM / 2, south: b.z + s.lengthM / 2}));
export function dormWorldPoint(b: DormBuilding, u: number, v: number): {x: number; z: number} {
  const a = b.yaw * Math.PI / 180;
  return {x: b.x + u * Math.cos(a) + v * Math.sin(a), z: b.z - u * Math.sin(a) + v * Math.cos(a)};
}
export function dormLocalPoint(b: DormBuilding, x: number, z: number): {u: number; v: number} {
  const a = b.yaw * Math.PI / 180, dx = x - b.x, dz = z - b.z;
  return {u: dx * Math.cos(a) - dz * Math.sin(a), v: dx * Math.sin(a) + dz * Math.cos(a)};
}
const [c, d, b, a] = DORMITORY_BUILDINGS;
const abX = (b.east + a.west) / 2, cApproach=avenue.cAccessX,dApproach=d.east+2;
// User's north strip sits beyond the dormitory walls; the C bamboo passage joins it from the existing approach.
export const DORMITORY_NORTH_PATH={west:c.west,east:createCourtLayout().outerBounds.west,z:c.north-2.2,width:2.4,
  bambooX:cApproach,bambooSouthZ:c.z,bambooWidth:2.2,abBambooX:abX,abBambooSouthZ:b.z};
export const DORMITORY_PATHS: DormPath[] = [
  // Map62's central wood-corridor opening is the direct northbound dormitory access.
  {id: "from62", width: 3.6, points: [[avenue.dormAccessX, avenue.corridor.north - .65],
    [avenue.dormAccessX,avenue.corridor.north-2.4],
    [abX, avenue.corridor.north-2.4], [abX, b.z]]},
  {id: "toB", width: 3.6, points: [[abX, b.z], [b.east, b.z]]},
  {id: "toA", width: 3.6, points: [[abX, b.z], [abX, a.z], [a.west, a.z]]},
  {id: "from58", width: 3.6, points: [[avenue.road.west + 1, avenue.roadZ],
    [dApproach, avenue.roadZ]]},
  {id: "wood-west-link", width:1.1,points:[[avenue.corridor.west-.85,avenue.corridorZ],[avenue.corridor.west-2.1,avenue.corridorZ]]},
  {id: "toC", width: 3.6, points: [[cApproach,avenue.corridor.north-.95], [cApproach,c.z], [c.east,c.z]]},
  {id: "toD", width: 3.6, points: [[dApproach,avenue.roadZ], [dApproach,d.z], [d.east,d.z]]},
  {id:"north-cross-campus",width:DORMITORY_NORTH_PATH.width,points:[
    [DORMITORY_NORTH_PATH.west,DORMITORY_NORTH_PATH.z],[DORMITORY_NORTH_PATH.east,DORMITORY_NORTH_PATH.z]]},
  {id:"c-bamboo-north-link",width:DORMITORY_NORTH_PATH.bambooWidth,points:[
    [DORMITORY_NORTH_PATH.bambooX,DORMITORY_NORTH_PATH.bambooSouthZ],[DORMITORY_NORTH_PATH.bambooX,DORMITORY_NORTH_PATH.z]]},
  {id:"ab-bamboo-north-link",width:DORMITORY_NORTH_PATH.bambooWidth,points:[
    [DORMITORY_NORTH_PATH.abBambooX,DORMITORY_NORTH_PATH.abBambooSouthZ],[DORMITORY_NORTH_PATH.abBambooX,DORMITORY_NORTH_PATH.z]]},
];
export const DORMITORY_PATH_BOXES: Array<{name:string;position:[number,number,number];size:[number,number,number]}> = [];
for (const path of DORMITORY_PATHS) path.points.slice(1).forEach(([x, z], i) => {
  const [px, pz] = path.points[i];
  DORMITORY_PATH_BOXES.push({name: `DormPath-${path.id}-${i}`, position: [(px + x) / 2, -.075, (pz + z) / 2],
    size: [Math.abs(px - x) + path.width, .15, Math.abs(pz - z) + path.width]});
});
export const DORMITORY_WORLD_BOUNDS: Bounds2D = {
  west: Math.min(...DORMITORY_BUILDINGS.map(b => b.west),...DORMITORY_PATH_BOXES.map(b=>b.position[0]-b.size[0]/2)) - .6,
  east: Math.max(...DORMITORY_PATH_BOXES.map(b => b.position[0] + b.size[0] / 2)),
  north: Math.min(...DORMITORY_BUILDINGS.map(b => b.north),...DORMITORY_PATH_BOXES.map(b=>b.position[2]-b.size[2]/2)) - .6,
  south: Math.max(...DORMITORY_PATH_BOXES.map(b => b.position[2] + b.size[2] / 2), d.south + 2),
};
export const DORMITORY_ROOMS: DormRoom[] = [];
function rooms(bays: number[], start: number, row: "front" | "rear"): void {
  bays.forEach((bay, i) => DORMITORY_ROOMS.push({number: start + i, bay, row,
    u: (bay + .5) * s.roomWidthM - s.lengthM / 2, side: row === "front" ? 1 : -1}));
}
rooms([7, 6, 5, 4, 1, 0], 1, "front"); rooms([0, 1, 2, 3, 4, 5, 6], 7, "rear");
rooms([11, 12, 13, 14, 17, 18], 14, "front"); rooms([18, 17, 16, 15, 14, 13, 12, 11], 20, "rear");
DORMITORY_ROOMS.sort((a, b) => a.number - b.number);
export const DORMITORY_STAIRS = [2, 15].map((bay, i) => ({id: i === 0 ? "left" : "right",
  u: (bay + 1) * s.roomWidthM - s.lengthM / 2, minU: bay * s.roomWidthM - s.lengthM / 2,
  maxU: (bay + 2) * s.roomWidthM - s.lengthM / 2, entryV: 1.3, startV: 4.8,
  landingV: 8.7, landingDepthM:1.8, flightLength: 3, stepsPerFlight: 10, flightOffsetU:1.3}));
export const DORMITORY_DOOR_SPEC={widthM:1.15,heightM:2.2,paneWidthM:.58,paneBottomM:1.26,paneTopM:1.84,
  transomBottomM:2.28,transomTopM:2.83,transomOpenAngleDeg:-35} as const;
export function dormDoorBoxes(): Array<{name:string;position:[number,number,number];size:[number,number,number];material:DormMaterial}> {
  const w=DORMITORY_DOOR_SPEC.widthM,pw=DORMITORY_DOOR_SPEC.paneWidthM,bot=DORMITORY_DOOR_SPEC.paneBottomM,top=DORMITORY_DOOR_SPEC.paneTopM;
  return [
    {name:"DoorBottom",position:[w/2,bot/2,0],size:[w,bot,.055],material:"doorWood"},
    {name:"DoorTop",position:[w/2,(top+2.2)/2,0],size:[w,2.2-top,.055],material:"doorWood"},
    ...[-1,1].map(sign=>({name:`DoorSide-${sign}`,position:[w/2+sign*(pw+(w-pw)/2)/2,(bot+top)/2,0] as [number,number,number],
      size:[(w-pw)/2,top-bot,.055] as [number,number,number],material:"doorWood" as DormMaterial})),
    {name:"DoorGlass",position:[w/2,(bot+top)/2,0],size:[pw,top-bot,.018],material:"doorGlass"},
  ];
}
export const DORMITORY_BOXES: DormBox[] = [];
function box(name: string, u: number, y: number, v: number, w: number, h: number, depth: number,
  material: DormMaterial, collision = true, floor = 0, exterior = false, visual = true): void {
  DORMITORY_BOXES.push({name, position: [u, y, v], size: [w, h, depth], material, collision, floor, exterior, visual});
}
function wallOpening(name: string, u: number, v: number, width: number, y: number, opening: number,
  bottom: number, top: number, material: DormMaterial, floor: number, exterior = false): void {
  const side = (width - opening) / 2;
  for (const sign of [-1, 1]) box(`${name}-side-${sign}`, u + sign * (opening + side) / 2,
    y + 1.5, v, side, 3, s.wallM, material, true, floor, exterior);
  if (bottom > 0) box(name + "-sill", u, y + bottom / 2, v, opening, bottom, s.wallM, material, true, floor, exterior);
  box(name + "-head", u, y + (3 + top) / 2, v, opening, 3 - top, s.wallM, material, true, floor, exterior);
}
function window(name: string, u: number, v: number, y: number, width: number, height: number, floor: number): void {
  box(name + "-glass", u, y + height / 2, v, width, height, .035, "glass", true, floor, true);
  for (const side of [-1, 1]) {
    box(name + `-jamb-${side}`, u + side * width / 2, y + height / 2, v, .05, height + .05, .09, "frame", false, floor, true);
    box(name + `-rail-${side}`, u, y + height / 2 + side * height / 2, v, width, .055, .09, "frame", false, floor, true);
  }
  for (const t of [-.25, 0, .25]) box(name + `-mullion-${t}`, u + width * t, y + height / 2, v, .035, height, .07, "frame", false, floor, true);
  box(name + "-midrail", u, y + height * .45, v, width, .035, .07, "frame", false, floor, true);
}
function rail(name:string,u:number,y1:number,v1:number,y2:number,v2:number,floor:number):void {
  const dy=y2-y1,dv=v2-v1;
  box(name,u,(y1+y2)/2,(v1+v2)/2,.065,.065,Math.hypot(dy,dv),"metal",false,floor);
  DORMITORY_BOXES[DORMITORY_BOXES.length-1].rotationXDeg=dy===0?0:-Math.atan2(dy,dv)*180/Math.PI;
}
for (let floor = 0; floor < s.floors; floor++) {
  const y = floor * s.floorHeightM;
  if (floor === 0) box("DormSlab-0", 0, -.075, 0, s.lengthM, .15, s.depthM, "floor", true, floor, true);
  else {
    // Slab side faces stop at the inner wall, preventing coplanar facade flicker.
    box(`DormCorridorSlab-${floor}`, 0, y - .075, (1.3-halfDepth+s.wallM)/2, 68.16, .15,
      halfDepth-s.wallM+1.3, "floor", true, floor, true);
    let last = -34.08;
    for (const stair of DORMITORY_STAIRS) {
      box(`DormFloor-${floor}-${last}`, (last + stair.minU) / 2, y - .075, roomCenterV,
        stair.minU - last, .15, s.roomDepthM-s.wallM, "floor", true, floor, true);
      last = stair.maxU;
      box(`DormStairArrival-${floor}-${stair.id}`, stair.u, y - .075, (1.3+stair.startV)/2,
        7.2, .15, stair.startV-1.3, "floor", true, floor);
    }
    box(`DormFloor-${floor}-end`, (last + 34.08) / 2, y - .075, roomCenterV,
      34.08 - last, .15, s.roomDepthM-s.wallM, "floor", true, floor, true);
  }
  for (const sign of [-1, 1]) box(`DormEndWall-${floor}-${sign}`, sign * 34.14, y + 1.5, 0,
    .12, 3, s.depthM, "wall", true, floor, true);
  for (const room of DORMITORY_ROOMS) {
    const id = String((floor+1)*100+room.number), v = room.side * 1.3;
    wallOpening(`RoomDoorWall-${id}`, room.u, v, 3.6, y, 1.15, 0, 2.2, "inside", floor);
    // Replace the solid lintel above the door with a framed operable transom.
    DORMITORY_BOXES.pop();
    box(`DoorTransomSill-${id}`,room.u,y+2.24,v,1.15,.08,.12,"inside",true,floor);
    box(`DoorTransomTop-${id}`,room.u,y+2.915,v,1.15,.17,.12,"inside",true,floor);
    for (const sign of [-1, 1]) {
      const edge=room.u+sign*1.74;
      // At the two building ends the exterior wall is also the room partition.
      if (Math.abs(edge)>34.05) continue;
      box(`RoomPartition-${id}-${sign}`, edge, y+1.5, room.side*roomCenterV, .12, 3,
        s.roomDepthM-s.wallM, "inside", true, floor);
    }
    wallOpening(`RoomOuter-${id}`, room.u, room.side * outerWallV, 3.6, y, floor === 0 ? 1.75 : 3.2, 1.05, 2.5, "wall", floor, true);
    window(`RoomWindow-${id}`, room.u, room.side * outerWallV, y + 1.05, floor === 0 ? 1.75 : 3.2, 1.45, floor);
    if (floor > 0) {
      wallOpening(`BalconyPartition-${id}`, room.u, room.side * balconyWallV, 3.48, y, 1.15, 0, 2.2, "inside", floor);
      box(`BalconyOpenDoor-${id}`, room.u - .575, y + 1.1, room.side * (balconyWallV+.575), .055, 2.2, 1.15, "wood", true, floor);
      box(`BalconyRail-${id}`, room.u, y + 2.6, room.side * (balconyWallV+.75), 3.3, .04, .04, "metal", false, floor);
    }
    const inward = (t: number): number => room.side * (1.3 + t), left = room.side;
    for (const t of [DORMITORY_FURNITURE_SPEC.frontBedOffsetM, DORMITORY_FURNITURE_SPEC.rearBedOffsetM]) for (const side of [-1, 1]) {
      const bu = room.u + side * 1.22, bv = inward(t), prefix = `Bunk-${id}-${side}-${t}`;
      box(prefix + "-body", bu, y + .95, bv, .96, 1.9, 2, "metal", true, floor, false, false);
      for (const h of [.42, 1.45]) {
        box(prefix + `-mattress-${h}`, bu, y + h + .07, bv, .9, .14, 1.96, "bedding", false, floor);
        box(prefix + `-pillow-${h}`, bu, y + h + .17, inward(t + .68), .55, .1, .32, "pillow", false, floor);
        box(prefix + `-support-${h}`, bu, y + h - .035, bv, .95, .07, 2, "metal", false, floor);
      }
      for (const xx of [-.46, .46]) for (const zz of [-.96, .96]) box(prefix + `-post-${xx}-${zz}`,
        bu + xx, y + .95, bv + zz, .045, 1.9, .045, "metal", false, floor);
      box(prefix + "-upperRail", bu + side * .45, y + 1.8, bv, .04, .04, 1.6, "metal", false, floor);
      for (let i = 0; i < 5; i++) box(prefix + `-ladder-${i}`, bu - side * .48, y + .25 + i * .28,
        bv - room.side * .67, .06, .03, .38, "metal", false, floor);
    }
    const cabinetStart=DORMITORY_FURNITURE_SPEC.firstCabinetOffsetM;
    const cabinetPitch=DORMITORY_FURNITURE_SPEC.cabinetDepthM+DORMITORY_FURNITURE_SPEC.cabinetGapM;
    const tableOffset=cabinetStart+cabinetPitch/2;
    box(`RoomTable-${id}`, room.u + left * 1.19, y + .72, inward(tableOffset), DORMITORY_FURNITURE_SPEC.tableWidthM, .07,
      DORMITORY_FURNITURE_SPEC.tableDepthM, "wood", true, floor);
    for (const du of [-.36, .36]) for (const dv of [-.23, .23]) box(`TableLeg-${id}-${du}-${dv}`,
      room.u + left * 1.19 + du, y + .35, inward(tableOffset) + dv, .05, .7, .05, "metal", false, floor);
    for (const t of [cabinetStart, cabinetStart+cabinetPitch]) {
      box(`RoomCabinet-${id}-${t}`, room.u - left * 1.24, y + .88, inward(t),
        DORMITORY_FURNITURE_SPEC.cabinetWidthM, 1.76, DORMITORY_FURNITURE_SPEC.cabinetDepthM, "wood", true, floor);
      box(`CabinetHandle-${id}-${t}`, room.u - left * .78, y + .92, inward(t), .02, .16, .025, "metal", false, floor);
    }
  }
  if (floor === 0) wallOpening("DormMainEntrance", 0, outerWallV, 10.8, 0, 3, 0, 2.6, "wall", floor, true);
  else box(`DormPlainEntranceColumn-${floor}`, 0, y + 1.5, outerWallV, 10.8, 3, .12, "wall", true, floor, true);
  const wetMin = -9, wetMax = 5.4, split = -1.8, washU = 1.8, toiletU = -5.4;
  wallOpening(`WashEntry-${floor}`, washU, -1.3, 7.2, y, 1.8, 0, 2.3, "inside", floor);
  box(`ToiletCorridorWall-${floor}`, toiletU, y + 1.5, -1.3, 7.2, 3, .12, "inside", true, floor);
  for (const edge of [wetMin, wetMax]) box(`WetEdge-${floor}-${edge}`, edge, y + 1.5, -roomCenterV, .12, 3,
    s.roomDepthM-s.wallM, "inside", true, floor);
  box(`WetSplitFront-${floor}`, split, y + 1.5, -1.69, .12, 3, .78, "tile", true, floor);
  box(`WetSplitBack-${floor}`, split, y + 1.5, -(3.08+halfDepth)/2, .12, 3, halfDepth-3.08, "tile", true, floor);
  box(`WetSplitLintel-${floor}`, split, y + 2.65, -2.58, .12, .7, 1, "tile", true, floor);
  for (const [areaCenter, u, width] of [[washU, washU, 3.6], [toiletU, toiletU + 1.4, 3]]) {
    for (const [lo, hi] of [[areaCenter - 3.6, u - width / 2], [u + width / 2, areaCenter + 3.6]]) box(`WetBackSide-${floor}-${lo}`,
      (lo + hi) / 2, y + 1.5, -outerWallV, hi - lo, 3, .12, "wall", true, floor, true);
    box(`WetBackBottom-${floor}-${u}`, u, y + .7, -outerWallV, width, 1.4, .12, "wall", true, floor, true);
    box(`WetBackTop-${floor}-${u}`, u, y + 2.78, -outerWallV, width, .44, .12, "wall", true, floor, true);
    window(`WetWindow-${floor}-${u}`, u, -outerWallV, y + 1.4, width, 1.16, floor);
  }
  for (const [u, start, end] of [[split + .38, -halfDepth+.3, -3.3], [wetMax - .38, -halfDepth+.3, -1.7]]) {
    const v = (start + end) / 2, len = end - start;
    box(`WashTroughBase-${floor}-${u}`, u, y + .34, v, .65, .68, len, "tile", true, floor);
    box(`WashTroughBottom-${floor}-${u}`, u, y + .72, v, .6, .08, len, "basin", false, floor);
    for (const side of [-1, 1]) box(`WashTroughLip-${floor}-${u}-${side}`, u + side * .29, y + .82,
      v, .055, .19, len, "basin", false, floor);
    for (const edge of [start, end]) box(`WashTroughEnd-${floor}-${u}-${edge}`, u, y + .82, edge, .6, .19, .055, "basin", false, floor);
    for (let t = start + .45; t < end - .2; t += .85) {
      box(`TapStem-${floor}-${u}-${t}`, u, y + 1.08, t, .035, .2, .035, "metal", false, floor);
      box(`TapSpout-${floor}-${u}-${t}`, u, y + 1.16, t + .06, .035, .035, .14, "metal", false, floor);
    }
  }
  // Left toilet fixture zone remains unfilled pending the user's fixture count and type.
  for (const stair of DORMITORY_STAIRS) {
    for (const side of [-1, 1]) box(`StairSide-${floor}-${stair.id}-${side}`, stair.u + side * 3.54,
      y + 1.5, roomCenterV, .12, 3, s.roomDepthM-s.wallM, "inside", true, floor);
    wallOpening(`StairEntry-${floor}-${stair.id}`, stair.u, 1.3, 7.2, y, 5, 0, 2.7, "inside", floor);
    if (floor === 5) continue;
    // Continuous underside slabs make both stair flights structural, rather than floating treads.
    for(const flight of [-1,1]) {
      const angle=flight<0?-Math.atan2(1.5,3)*180/Math.PI:Math.atan2(1.5,3)*180/Math.PI;
      box(`StairSoffit-${floor}-${stair.id}-${flight}`,stair.u+flight*1.3,
        y+(flight<0?.75:2.25)-.15,stair.startV+1.5,1.55,.18,Math.hypot(3,1.5),"floor",true,floor);
      DORMITORY_BOXES[DORMITORY_BOXES.length-1].rotationXDeg=angle;
    }
    for (let step = 0; step < 10; step++) {
      const h = (step + 1) * .15;
      box(`StairUp-${floor}-${stair.id}-${step}`, stair.u - 1.3, y + h - .075,
        stair.startV + (step + .5) * .3, 1.55, .15, .3, "floor", true, floor);
      box(`StairReturn-${floor}-${stair.id}-${step}`, stair.u + 1.3, y + 1.5 + h - .075,
        stair.startV+3 - (step + .5) * .3, 1.55, .15, .3, "floor", true, floor);
      for(const flight of [-1,1])for(const side of [-1,1]){
        const u=stair.u+flight*1.3+side*.80;
        const v=flight<0?stair.startV+(step+.5)*.3:stair.startV+3-(step+.5)*.3;
        const top=y+(flight<0?h:1.5+h);
        box(`StairBaluster-${floor}-${stair.id}-${flight}-${side}-${step}`,u,top+.45,v,.045,.9,.045,"metal",false,floor);
      }
    }
    box(`StairLanding-${floor}-${stair.id}`, stair.u, y + 1.425, stair.landingV, 6.9, .15, stair.landingDepthM, "floor", true, floor);
    // Join the inner handrails around the open stairwell at each 180-degree turn.
    const crossV=stair.startV+stair.flightLength;
    box(`StairWellCrossRail-${floor}-${stair.id}-half`,stair.u,y+2.45,crossV,1,.065,.065,"metal",false,floor);
    box(`StairWellCrossGuard-${floor}-${stair.id}-half`,stair.u,y+1.95,crossV,1,.9,.065,"metal",true,floor,false,false);
    for(let i=0;i<=5;i++)box(`StairWellCrossBaluster-${floor}-${stair.id}-half-${i}`,stair.u-.5+i*.2,
      y+1.95,crossV,.045,.9,.045,"metal",false,floor);
    box(`StairWellCrossRail-${floor}-${stair.id}-full`,stair.u,y+3.95,stair.startV,1,.065,.065,"metal",false,floor);
    box(`StairWellCrossGuard-${floor}-${stair.id}-full`,stair.u,y+3.45,stair.startV,1,.9,.065,"metal",true,floor,false,false);
    for(let i=0;i<=5;i++)box(`StairWellCrossBaluster-${floor}-${stair.id}-full-${i}`,stair.u-.5+i*.2,
      y+3.45,stair.startV,.045,.9,.045,"metal",false,floor);
    for(const side of [-1,1]) {
      rail(`StairHandrailUp-${floor}-${stair.id}-${side}`,stair.u-1.3+side*.8,y+.95,stair.startV,y+2.45,stair.startV+3,floor);
      rail(`StairHandrailReturn-${floor}-${stair.id}-${side}`,stair.u+1.3+side*.8,y+3.95,stair.startV,y+2.45,stair.startV+3,floor);
      // Invisible guards match the sloped railing below hand height and preserve the flight lanes.
      for(let step=0;step<10;step++)for(const flight of [-1,1]) {
        const v=stair.startV+(step+.5)*.3,top=y+(flight<0?(step+1)*.15:3-step*.15);
        box(`StairRailCollision-${floor}-${stair.id}-${side}-${flight}-${step}`,stair.u+flight*1.3+side*.8,
          top+.4,v,.06,.8,.3,"metal",true,floor,false,false);
      }
    }
    for(const side of [-1,1])for(const v of [stair.startV+3+.2,stair.landingV+.65]) {
      box(`LandingPost-${floor}-${stair.id}-${side}-${v}`,stair.u+side*3.32,y+1.95,v,.05,.9,.05,"metal",false,floor);
    }
    for(const side of [-1,1])rail(`LandingHandrail-${floor}-${stair.id}-${side}`,stair.u+side*3.32,
      y+2.45,stair.startV+3,y+2.45,stair.landingV+.8,floor);
  }
}
// One continuous stair wall: half-landing windows cross storey lines without being cut by a slab.
for(const stair of DORMITORY_STAIRS){
  const width=2.6;
  for(const side of [-1,1])box(`StairRearPier-${stair.id}-${side}`,stair.u+side*(width+(7.2-width)/2)/2,
    9,outerWallV,(7.2-width)/2,18,.12,"wall",true,0,true);
  let last=0;
  for(let f=0;f<5;f++){
    const bottom=f*3+2.4,top=bottom+1.7;
    box(`StairRearSpandrel-${stair.id}-${f}`,stair.u,(last+bottom)/2,outerWallV,width,bottom-last,.12,"wall",true,0,true);
    window(`StairLandingWindow-${f}-${stair.id}`,stair.u,outerWallV,bottom,width,1.7,f);
    last=top;
  }
  box(`StairRearSpandrel-${stair.id}-top`,stair.u,(last+18)/2,outerWallV,width,18-last,.12,"wall",true,0,true);
}
box("DormFlatRoof", 0, 18.08, 0, 68.7, .16, s.depthM+.3, "trim", true, 6, true);
for (const side of [-1, 1]) {
  box(`DormRoofParapet-${side}`, 0, 18.32, side * (halfDepth-.08), 68.5, .48, .14, "wall", true, 6, true);
  box(`DormRoofParapetEnd-${side}`, side * 34.18, 18.32, 0, .14, .48, s.depthM-.2, "wall", true, 6, true);
}
