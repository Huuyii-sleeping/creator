import { CAMPUS_SOUTH_GROUND_M, createCourtLayout, type Bounds2D, type CourtLayoutModel } from "./CourtLayout";

// User-approved objects and relationships. All unmeasured sizes are initial
// metre-based construction choices; sketch gate/screen symbols are not sizes.
export const ENTRANCE_SPEC = {
  unit: "metre",
  confirmedOn: "2026-10-27",
  wallHeightM: 0.45,
  wallThicknessM: 0.2,
  planterTrimWestM: 12.5,
  planterExtensionEastM: 16,
  courtSideGapM: 0.2,
  stepHeightM: 0.15,
  stepWidthM: 0.9,
  signPanelHeightM: 1.8,
  signPanelBottomM: 0.6,
  signFrameTopM: 2.55,
  signBayLengthM: 1.4,
  vehicleClearWidthM: 10,
  vehiclePackedWidthM: 0.9,
  vehicleHeightM: 1.5,
  vehicleDepthM: 0.35,
  vehicleSegments: 20,
  gateBodyWidthM: 0.4,
  gateBodyHeightM: 1.05,
  gateBodyDepthM: 1.6,
  pedestrianClearWidthM: 1.1,
  terminalHeightM: 1.55,
  barrierBottomM: 0.3,
  barrierHeightM: 0.7,
  guardRoomWidthM: 6,
  guardRoomDepthM: 4.5,
  guardRoomHeightM: 3.2,
  guardWallThicknessM: 0.15,
  guardDoorWidthM: 1.2,
  guardDoorHeightM: 2.3,
  screenWidthM: 5,
  screenHeightM: 3,
  screenBottomM: 4,
  screenYawDeg: 15,
  schoolName: "第二中学",
  nameWallHeightM: 1.8,
  nameWallThicknessM: .24,
  nameLetterHeightM: .85,
  rightFenceHeightM: 2,
  rightFencePointed: true,
  studentGateDirection: "bidirectional",
  recognitionSeconds: 0.6,
  gateOpeningSeconds: 0.7,
  gateClosingSeconds: 0.85,
  gateHoldSeconds: 2,
  colors: {
    concrete: "#aeb2b1",
    greenWall: "#438b59",
    shrub: "#387348",
    shrubLight: "#4b8552",
    soil: "#625e47",
    guardWall: "#b08525",
    roof: "#bec1ba",
    metal: "#a8b1b4",
    blackMetal: "#41454a",
    terminal: "#30383c",
    screen: "#253036",
    brownTile: "#8a5d45",
    schoolLetter: "#ffffff",
  },
} as const;

export interface EntranceCollision {
  name: string;
  position: [number, number, number];
  size: [number, number, number];
  rotation: [number, number, number];
}

export function boundsCollision(name: string, bounds: Bounds2D, top: number, height: number): EntranceCollision {
  return {name, position: [(bounds.west + bounds.east) / 2, top - height / 2, (bounds.north + bounds.south) / 2],
    size: [bounds.east - bounds.west, height, bounds.south - bounds.north], rotation: [0, 0, 0]};
}

export function createCampusEntranceLayout(court: CourtLayoutModel = createCourtLayout()) {
  const gate = court.entrances.find(e => e.id === "northeast-wheeled-gate");
  if (!gate) throw new Error("Campus entrance requires the northeast court gate");
  const x = gate.boundaryCoordinate;
  // The bed begins south of the opened northeast gate leaves.
  const originalCurve = [
    {x: x + 3.5, z: gate.max + 0.35},
    {x: x + 13.5, z: gate.max + 0.35},
    {x: x + 21.7, z: gate.max + 0.5},
    {x: x + 35.3, z: gate.max + 6.9},
  ];
  const trimmedCurve = trimEntranceCurveWest(originalCurve, originalCurve[0].x + ENTRANCE_SPEC.planterTrimWestM);
  // Anchor the bed at the court and widen it eastward to shift the gate axis.
  const shiftWestM = trimmedCurve[0].x + 0.05 - x - ENTRANCE_SPEC.courtSideGapM;
  const curveWest = trimmedCurve[0].x - shiftWestM;
  const curveWidth = trimmedCurve[3].x - trimmedCurve[0].x;
  const curve = trimmedCurve.map(p => ({
    x: curveWest + (p.x - trimmedCurve[0].x) * (curveWidth + ENTRANCE_SPEC.planterExtensionEastM) / curveWidth,
    z: p.z,
  }));
  const end = curve[3];
  const gateZ = gate.center + 28.55;
  const vehicleWest = end.x + 1;
  const vehicleEast = vehicleWest + ENTRANCE_SPEC.vehicleClearWidthM;
  const studentWest = vehicleEast + 0.5;
  const pitch = ENTRANCE_SPEC.gateBodyWidthM + ENTRANCE_SPEC.pedestrianClearWidthM;
  const bodyXs = [0, 1, 2].map(i => studentWest + ENTRANCE_SPEC.gateBodyWidthM / 2 + i * pitch);
  const lanes = [0, 1].map(i => ({id: `student-gate-${i + 1}`, x: (bodyXs[i] + bodyXs[i + 1]) / 2,
    z: gateZ, west: bodyXs[i] + ENTRANCE_SPEC.gateBodyWidthM / 2,
    east: bodyXs[i + 1] - ENTRANCE_SPEC.gateBodyWidthM / 2}));
  const rightSignWest = bodyXs[2] + ENTRANCE_SPEC.gateBodyWidthM / 2 + 0.1;
  // The guard's west wall meets the east face of the final gate body.
  // The east display row terminates on the room's north facade.
  const guardWest = bodyXs[2] + ENTRANCE_SPEC.gateBodyWidthM / 2;
  const guard: Bounds2D = {west: guardWest, east: guardWest + ENTRANCE_SPEC.guardRoomWidthM,
    north: gateZ - 1.9, south: gateZ - 1.9 + ENTRANCE_SPEC.guardRoomDepthM};
  const signs = [
    {id: "west", west: end.x, east: end.x + ENTRANCE_SPEC.stepWidthM, north: end.z, south: end.z + 16.4, facingX: 1},
    {id: "east", west: rightSignWest, east: rightSignWest + ENTRANCE_SPEC.stepWidthM, north: end.z, south: guard.north, facingX: -1},
  ];
  const ground: Bounds2D = {west: x, east: guard.east + 1.8, north: gate.min - 0.5, south: CAMPUS_SOUTH_GROUND_M};
  const planter = {curve, west: curve[0].x + 0.05, east: end.x, south: gate.center + 30};
  // Keep the angled 5m screen outside the existing basketball fence.
  const screen = {x: Math.max(x + 17.85 - shiftWestM, x + 3.5), z: gate.center + 36.7, yawDeg: ENTRANCE_SPEC.screenYawDeg};
  // The south-facing tiled wall screens the low planting from outside. Its
  // short return joins the existing west gate anchor without taking lane space.
  const nameWallMain: Bounds2D = {west: x, east: vehicleWest - ENTRANCE_SPEC.vehiclePackedWidthM,
    north: planter.south, south: planter.south + ENTRANCE_SPEC.nameWallThicknessM};
  const nameWallReturn: Bounds2D = {west: nameWallMain.east - ENTRANCE_SPEC.nameWallThicknessM,
    east: nameWallMain.east, north: gateZ - .11, south: nameWallMain.south};
  const rightFence = {west: guard.east, east: ground.east, z: guard.south,
    heightM: ENTRANCE_SPEC.rightFenceHeightM, pointed: ENTRANCE_SPEC.rightFencePointed};
  const boundary = {nameWall: {main: nameWallMain, return: nameWallReturn, heightM: ENTRANCE_SPEC.nameWallHeightM,
    text: ENTRANCE_SPEC.schoolName, faceSouth: true}, rightFence};
  const collisions: EntranceCollision[] = [boundsCollision("EntranceConcreteGround", ground, 0, 0.18)];
  collisions.push(boundsCollision("SchoolNameTileWallMain", nameWallMain, ENTRANCE_SPEC.nameWallHeightM, ENTRANCE_SPEC.nameWallHeightM));
  collisions.push(boundsCollision("SchoolNameTileWallReturn", nameWallReturn, ENTRANCE_SPEC.nameWallHeightM, ENTRANCE_SPEC.nameWallHeightM));
  collisions.push({name: "RightBoundaryIronFence", position: [(rightFence.west + rightFence.east) / 2, rightFence.heightM / 2, rightFence.z],
    size: [rightFence.east - rightFence.west, rightFence.heightM, .08], rotation: [0, 0, 0]});
  for (let i = 0; i < 32; i++) {
    const a = entranceCurvePoint(curve, i / 32), b = entranceCurvePoint(curve, (i + 1) / 32);
    const dx = b.x - a.x, dz = b.z - a.z;
    collisions.push({name: `PlanterArcWall-${i}`, position: [(a.x + b.x) / 2, ENTRANCE_SPEC.wallHeightM / 2, (a.z + b.z) / 2],
      size: [Math.hypot(dx, dz) + 0.02, ENTRANCE_SPEC.wallHeightM, ENTRANCE_SPEC.wallThicknessM],
      rotation: [0, Math.atan2(-dz, dx) * 180 / Math.PI, 0]});
  }
  for (const sign of signs) {
    collisions.push(boundsCollision(`HonorStep-${sign.id}`, sign, ENTRANCE_SPEC.stepHeightM, ENTRANCE_SPEC.stepHeightM));
    collisions.push({name: `HonorFrame-${sign.id}`, position: [(sign.west + sign.east) / 2, 1.5, (sign.north + sign.south) / 2],
      size: [0.1, 2.1, sign.south - sign.north], rotation: [0, 0, 0]});
  }
  for (const [i, bx] of bodyXs.entries()) collisions.push({name: `GateBody-${i}`, position: [bx, ENTRANCE_SPEC.gateBodyHeightM / 2, gateZ],
    size: [ENTRANCE_SPEC.gateBodyWidthM, ENTRANCE_SPEC.gateBodyHeightM, ENTRANCE_SPEC.gateBodyDepthM], rotation: [0, 0, 0]});
  const t = ENTRANCE_SPEC.guardWallThicknessM, h = ENTRANCE_SPEC.guardRoomHeightM;
  const gx = (guard.west + guard.east) / 2, gz = (guard.north + guard.south) / 2;
  const addBox = (name: string, position: EntranceCollision["position"], size: EntranceCollision["size"]): void => {
    collisions.push({name, position, size, rotation: [0, 0, 0]});
  };
  addBox("VehicleGateReceivingPost", [vehicleEast + 0.09, 0.75, gateZ], [0.14, 1.5, 0.22]);
  addBox("GuardWallWest", [guard.west + t / 2, h / 2, gz], [t, h, guard.south - guard.north]);
  addBox("GuardWallEast", [guard.east - t / 2, h / 2, gz], [t, h, guard.south - guard.north]);
  addBox("GuardWallSouth", [gx, h / 2, guard.south - t / 2], [guard.east - guard.west, h, t]);
  const jamb = (ENTRANCE_SPEC.guardRoomWidthM - ENTRANCE_SPEC.guardDoorWidthM) / 2;
  for (const side of [-1, 1]) addBox(`GuardNorthJamb-${side}`, [gx + side * (ENTRANCE_SPEC.guardDoorWidthM / 2 + jamb / 2), h / 2, guard.north + t / 2], [jamb, h, t]);
  addBox("GuardNorthLintel", [gx, (h + ENTRANCE_SPEC.guardDoorHeightM) / 2, guard.north + t / 2], [ENTRANCE_SPEC.guardDoorWidthM, h - ENTRANCE_SPEC.guardDoorHeightM, t]);
  addBox("GuardFlatRoof", [gx, h - 0.075, gz], [ENTRANCE_SPEC.guardRoomWidthM + 0.12, 0.15, ENTRANCE_SPEC.guardRoomDepthM + 0.12]);
  addBox("GuardOpenNorthDoor", [gx - ENTRANCE_SPEC.guardDoorWidthM / 2 - 0.03, ENTRANCE_SPEC.guardDoorHeightM / 2, guard.north + 0.6], [0.06, ENTRANCE_SPEC.guardDoorHeightM, ENTRANCE_SPEC.guardDoorWidthM]);
  const yaw = screen.yawDeg * Math.PI / 180;
  const surfaceNormal = {x: Math.sin(yaw), z: Math.cos(yaw)};
  const tangent = {x: Math.cos(yaw), z: -Math.sin(yaw)};
  collisions.push({name: "PublicityScreen", position: [screen.x, ENTRANCE_SPEC.screenBottomM + ENTRANCE_SPEC.screenHeightM / 2, screen.z],
    size: [ENTRANCE_SPEC.screenWidthM + 0.18, ENTRANCE_SPEC.screenHeightM + 0.18, 0.25], rotation: [0, screen.yawDeg, 0]});
  const postBottomM = .16, postTopM = ENTRANCE_SPEC.screenBottomM + ENTRANCE_SPEC.screenHeightM * .75;
  for (const side of [-1, 1]) {
    const px = screen.x + side * tangent.x * 1.6, pz = screen.z + side * tangent.z * 1.6;
    collisions.push({name: `PublicityScreenFoot-${side}`, position: [px, .08, pz],
      size: [.8, .16, .9], rotation: [0, screen.yawDeg, 0]});
    collisions.push({name: `PublicityScreenPost-${side}`, position: [px - surfaceNormal.x * .15,
      (postBottomM + postTopM) / 2, pz - surfaceNormal.z * .15],
      size: [.22, postTopM - postBottomM, .22], rotation: [0, screen.yawDeg, 0]});
  }
  return {spec: ENTRANCE_SPEC, attachment: {courtEast: x, shiftWestM}, ground, planter, boundary, screen: {...screen, surfaceNormal, tangent}, signs, guard, bodyXs, lanes,
    vehicle: {west: vehicleWest, east: vehicleEast, z: gateZ, packedWest: vehicleWest - ENTRANCE_SPEC.vehiclePackedWidthM}, collisions};
}

export function entranceCurvePoint(curve: readonly {x: number; z: number}[], t: number): {x: number; z: number} {
  const s = 1 - t;
  return {x: s ** 3 * curve[0].x + 3 * s * s * t * curve[1].x + 3 * s * t * t * curve[2].x + t ** 3 * curve[3].x,
    z: s ** 3 * curve[0].z + 3 * s * s * t * curve[1].z + 3 * s * t * t * curve[2].z + t ** 3 * curve[3].z};
}

function trimEntranceCurveWest(curve: readonly {x: number; z: number}[], west: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 32; i++) {
    const t = (lo + hi) / 2;
    if (entranceCurvePoint(curve, t).x < west) lo = t; else hi = t;
  }
  const t = (lo + hi) / 2;
  const mix = (a: {x: number; z: number}, b: {x: number; z: number}) => ({x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t});
  const a = mix(curve[0], curve[1]), b = mix(curve[1], curve[2]), c = mix(curve[2], curve[3]);
  const d = mix(a, b), e = mix(b, c);
  return [mix(d, e), e, c, curve[3]];
}

export const CAMPUS_ENTRANCE_LAYOUT = createCampusEntranceLayout();
// Centre of the complete school entrance approach, including vehicle and student lanes.
export const CAMPUS_ENTRANCE_AXIS_X = (CAMPUS_ENTRANCE_LAYOUT.signs[0].east + CAMPUS_ENTRANCE_LAYOUT.signs[1].west) / 2;

export function isInsideEntrancePlanter(x: number, z: number, margin = 0): boolean {
  const p = CAMPUS_ENTRANCE_LAYOUT.planter;
  if (x < p.west + margin || x > p.east - margin || z > p.south - margin) return false;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (entranceCurvePoint(p.curve, mid).x < x) lo = mid;
    else hi = mid;
  }
  return z >= entranceCurvePoint(p.curve, (lo + hi) / 2).z + margin;
}
