import {createCourtLayout, type Bounds2D} from "./CourtLayout";
import {ROUND_PLANTER_LAYOUT} from "./CampusRoundPlanterLayout";
import {annulusMesh, type RoundMesh} from "./CampusRoundPlanterLayout";
import {CAMPUS_MAP_REFERENCE} from "./CampusMapReference";

// Approved draft, 2026-10-29. Unmeasured construction sizes remain estimates.
export const POOL_GARDEN_SPEC = {
  radiusM: 20, waterDropM: .6, basinDepthM: 1.35, copingWidthM: .4,
  pathWidthM: 3, railingHeightM: 1.1, railingPosts: 80,
  corridorWidthM: 3, canopyHeightM: 2.8, sheetHeightM: 2.2,
  corridorBayM: 4, sheetFraction: .8, postWidthM: .14,
  corridorDoorWidthM: 3, corridorDoorHeightM: 2.3,
  trellisHeightM: 2.7,
  willowLowestBranchM: 3, willowTrunkRadiusM: .58, willowTrunkCollisionHeightM: 4.4,
  willowCrownSprays: 600, willowHangingShoots: 180,
  benchLengthM: 3.6, benchWidthM: .5, benchSeatHeightM: .45, benchRingInsetM: .4,
  colors: {grass: "#638850", grassLight: "#7a9b60", paving: "#c9cbc4", stone: "#eeeede",
    basin: "#b0b9b0", water: "#75a6ac", iron: "#959d9f", ironDark: "#6e797c",
    wood: "#9b7751", leaf: "#547d45", flower: "#9664af", flowerLight: "#b581c9", entryStone: "#a1a398",
    willowBark: "#81735c", willowLeaf: "#62864b", willowLeafLight: "#7d9756", benchWood: "#a17a50"},
} as const;
const s = POOL_GARDEN_SPEC, court = createCourtLayout();
const site: Bounds2D = {west: court.outerBounds.west, east: ROUND_PLANTER_LAYOUT.extensionGround.west,
  north: -93.02, south: court.outerBounds.north};
const center = {x: (site.west + site.east) / 2, z: (site.north + site.south) / 2};
const corridor = {x: site.west + s.corridorWidthM / 2, z: site.south - s.corridorWidthM / 2,
  // Keep the paved approach around the open gate; the structure stops at its fence line.
  east: site.east - s.corridorWidthM / 2, north: -94.6,
  structureNorth: CAMPUS_MAP_REFERENCE.entrances.find(e => e.number === 4)!.z};
const pergola = {west: -24, east: 24, north: site.north + .5, south: site.north + 5.5};
const westDoorZ = (corridor.north + corridor.z - s.corridorWidthM / 2) / 2;
const ringAccessRadiusM = s.radiusM + s.copingWidthM + s.pathWidthM / 2;
const corridorDoors = [
  {id: "south", axis: "x" as const, along: (corridor.x + corridor.east) / 2,
    x: (corridor.x + corridor.east) / 2, z: corridor.z - (s.corridorWidthM / 2 - .07),
    inwardX: 0, inwardZ: -1},
  {id: "west", axis: "z" as const, along: westDoorZ,
    x: corridor.x + (s.corridorWidthM / 2 - .07), z: westDoorZ,
    inwardX: 1, inwardZ: 0},
];
const corridorAccessPaths = [
  {id: "south-corridor", points: [[center.x, corridor.z], [center.x, center.z + ringAccessRadiusM]]},
  {id: "west-corridor", points: [[corridor.x, westDoorZ],
    [center.x - Math.sqrt(ringAccessRadiusM ** 2 - (westDoorZ - center.z) ** 2), westDoorZ]]},
];
function benchOnRing(id: string, clockwiseFromNorthDeg: number): {id: string; x: number; z: number; yawDeg: number} {
  const angle = clockwiseFromNorthDeg * Math.PI / 180;
  const radius = s.radiusM + s.copingWidthM + s.pathWidthM - s.benchRingInsetM;
  return {id, x: center.x + radius * Math.sin(angle), z: center.z - radius * Math.cos(angle), yawDeg: -clockwiseFromNorthDeg};
}
export const POOL_GARDEN_LAYOUT = {
  site, center, corridor, pergola,
  corridorDoors, corridorAccessPaths,
  northCrossPath: {west: site.west, east: site.east, north: site.north, south: pergola.south},
  pathOuterRadiusM: s.radiusM + s.copingWidthM + s.pathWidthM,
  connector: {west: -45.323445, east: site.west, north: -96.85, south: -93.85},
  connectorReturn: {west: -45.323445, east: -42.323445, north: -93.85, south: -87.77},
  eastEntry: {innerX: 22.1, outerX: site.east, z: center.z - 1.5, innerWidthM: 4, outerWidthM: 14},
  entryStone: {x: 29.5, z: center.z - 1.5, widthM: 3, depthM: .6, heightM: 1.8},
  // User-marked four sectors; every seat follows the pond tangent at the path's outer edge.
  // North seat sits just east of the central access so the full entrance stays clear.
  benches: [
    benchOnRing("north", 10),
    benchOnRing("northeast", 41),
    benchOnRing("northwest", -57),
    benchOnRing("west-south", -109),
  ],
  // Three user-marked trunks, mapped from the north-up drawing. Crowns are estimates.
  willows: [
    {id: "west", x: -28.4, z: -58.5, heightM: 18.5, crownRadiusM: 17.5, seed: 31},
    {id: "southwest", x: -23.55, z: -37.3, heightM: 18, crownRadiusM: 18, seed: 67},
    {id: "southeast", x: 27.05, z: -42.65, heightM: 18.5, crownRadiusM: 18, seed: 103},
  ],
  accessPaths: [
    {id: "north-left", points: [[-24.5, pergola.south], [-24.5, -68], [-21.8, -68]]},
    {id: "north-middle", points: [[center.x, pergola.south], [center.x, center.z - 22.6]]},
    {id: "north-right", points: [[20.5, pergola.south], [20.5, -77], [17.3, -74.8]]},
  ],
};
export interface GardenBox {name: string; position: [number, number, number]; size: [number, number, number]; material: keyof typeof s.colors; rotation?: [number, number, number];}
export const POOL_GARDEN_BOXES: GardenBox[] = [];
function box(name: string, position: GardenBox["position"], size: GardenBox["size"], material: GardenBox["material"], rotation?: GardenBox["rotation"]): void {
  POOL_GARDEN_BOXES.push({name, position, size, material, ...(rotation ? {rotation} : {})});
}
const c = POOL_GARDEN_LAYOUT;
export function createGardenCollisionBoxes(): GardenBox[] {
  // A single envelope avoids treating the low timber braces as climbable steps.
  // The space beneath a 45cm seat is too low for the standing player capsule.
  return [...POOL_GARDEN_BOXES.filter(b => b.material !== "benchWood"), ...c.benches.map((bench): GardenBox => ({
    name: `PoolGardenBench-${bench.id}-Collision`,
    position: [bench.x, s.benchSeatHeightM / 2, bench.z],
    size: [s.benchLengthM, s.benchSeatHeightM, s.benchWidthM],
    material: "benchWood", rotation: [0, bench.yawDeg, 0],
  }))];
}
for (const bench of c.benches) {
  const a = bench.yawDeg * Math.PI / 180;
  const timber = (part: string, x: number, y: number, z: number, size: GardenBox["size"]): void => {
    box(`PoolGardenBench-${bench.id}-${part}`, [bench.x + x * Math.cos(a) + z * Math.sin(a), y,
      bench.z - x * Math.sin(a) + z * Math.cos(a)], size, "benchWood", [0, bench.yawDeg, 0]);
  };
  for (let i = 0; i < 4; i++) timber(`SeatSlat-${i}`, 0, s.benchSeatHeightM - .0275, (i - 1.5) * .128, [s.benchLengthM, .055, .116]);
  for (const x of [-1.35, 1.35]) {
    for (const z of [-.17, .17]) timber(`Leg-${x}-${z}`, x, .185, z, [.10, .37, .10]);
    timber(`Bearer-${x}`, x, .365, 0, [.14, .085, .44]);
    timber(`LowerStretcher-${x}`, x, .18, 0, [.10, .08, .44]);
  }
  timber("LowerBrace", 0, .18, 0, [2.8, .08, .08]);
}
box("PoolGardenConnectorGround", [(c.connector.west + c.connector.east) / 2, -.09, (c.connector.north + c.connector.south) / 2],
  [c.connector.east - c.connector.west, .18, c.connector.south - c.connector.north], "paving");
box("PoolGardenConnectorReturnGround", [(c.connectorReturn.west + c.connectorReturn.east) / 2, -.09, (c.connectorReturn.north + c.connectorReturn.south) / 2],
  [3, .18, c.connectorReturn.south - c.connectorReturn.north], "paving");
box("PoolGardenCorridorNorthExtensionGround", [corridor.x, -.09, (site.north + corridor.north - 1.5) / 2],
  [3, .18, site.north - (corridor.north - 1.5)], "paving");
box("PoolGardenEntryStone", [c.entryStone.x, .9, c.entryStone.z], [.6, 1.8, 3], "entryStone");
for (let i = 0; i < s.railingPosts; i++) {
  const angle = i * Math.PI * 2 / s.railingPosts, r = s.radiusM + s.copingWidthM / 2;
  const x = center.x + r * Math.cos(angle), z = center.z + r * Math.sin(angle);
  box(`PoolGardenRailingPost-${i}`, [x, .53, z], [.18, 1.06, .18], "stone");
  box(`PoolGardenRailingCap-${i}`, [x, 1.065, z], [.25, .07, .25], "stone");
}
// The panels are centred in each bay. Only small gaps remain beside the posts.
function corridorLeg(name: string, axis: "x" | "z", start: number, end: number, fixed: number): void {
  const length = end - start, bays = Math.ceil(length / s.corridorBayM), pitch = length / bays;
  const posts = Array.from({length: bays + 1}, (_, i) => start + i * pitch);
  if (name === "west") {
    const frontPost = corridor.structureNorth + s.postWidthM / 2;
    posts.splice(0, posts.findIndex(at => at > frontPost), frontPost);
  }
  const roofStart = posts[0], roofLength = end - roofStart;
  const innerSide = axis === "x" ? -1 : 1;
  const door = corridorDoors.find(d => d.id === name)!;
  const doorMin = door.along - s.corridorDoorWidthM / 2, doorMax = door.along + s.corridorDoorWidthM / 2;
  const size: [number, number, number] = axis === "x" ? [roofLength + .14, .1, s.corridorWidthM + .2] : [s.corridorWidthM + .2, .1, roofLength + .14];
  box(`PoolGardenCorridorRoof-${name}`, axis === "x" ? [(roofStart + end) / 2, s.canopyHeightM + .05, fixed] : [fixed, s.canopyHeightM + .05, (roofStart + end) / 2], size, "iron");
  for (let i = 0; i < posts.length; i++) for (const side of [-1, 1]) {
    // The adjoining west-leg posts support this corner; keep its mouth clear.
    if (name === "south" && i === 0 && side === -1) continue;
    const along = posts[i], across = fixed + side * (s.corridorWidthM / 2 - s.postWidthM / 2);
    if (side === innerSide && along > doorMin - s.postWidthM && along < doorMax + s.postWidthM) continue;
    box(`PoolGardenCorridorPost-${name}-${i}-${side}`, axis === "x" ? [along, s.canopyHeightM / 2, across] : [across, s.canopyHeightM / 2, along],
      [s.postWidthM, s.canopyHeightM, s.postWidthM], "ironDark");
  }
  // Both sides have centred sheets. Only the garden side has a middle doorway.
  for (const side of [-1, 1]) for (let i = 0; i < posts.length - 1; i++) {
    const bayWidth = posts[i + 1] - posts[i];
    const along = (posts[i] + posts[i + 1]) / 2, across = fixed + side * (s.corridorWidthM / 2 - .07);
    let sheetMin = along - bayWidth * s.sheetFraction / 2;
    const sheetMax = along + bayWidth * s.sheetFraction / 2;
    // Leave the inside of the southwest L-turn open to the adjoining leg.
    if (name === "south" && side === innerSide) sheetMin = Math.max(sheetMin, start + s.corridorWidthM / 2);
    const ranges = side !== innerSide ? [[sheetMin, sheetMax]]
      : [[sheetMin, Math.min(sheetMax, doorMin)], [Math.max(sheetMin, doorMax), sheetMax]];
    for (const [part, [min, max]] of ranges.entries()) {
      if (max - min < .15) continue;
      const at = (min + max) / 2;
      box(`PoolGardenCorridorSheet-${name}-${side === innerSide ? "inner" : "outer"}-${i}-${part}`,
        axis === "x" ? [at, s.sheetHeightM / 2, across] : [across, s.sheetHeightM / 2, at],
        axis === "x" ? [max - min, s.sheetHeightM, .045] : [.045, s.sheetHeightM, max - min], "iron");
    }
  }
  for (const [i, at] of [doorMin - s.postWidthM / 2, doorMax + s.postWidthM / 2].entries()) {
    box(`PoolGardenCorridorDoorJamb-${name}-${i}`,
      axis === "x" ? [at, s.corridorDoorHeightM / 2, door.z] : [door.x, s.corridorDoorHeightM / 2, at],
      [s.postWidthM, s.corridorDoorHeightM, s.postWidthM], "ironDark");
  }
  box(`PoolGardenCorridorDoorLintel-${name}`, [door.x, s.corridorDoorHeightM + .05, door.z],
    axis === "x" ? [s.corridorDoorWidthM + s.postWidthM * 2, .1, s.postWidthM]
      : [s.postWidthM, .1, s.corridorDoorWidthM + s.postWidthM * 2], "ironDark");
}
corridorLeg("south", "x", corridor.x, corridor.east, corridor.z);
corridorLeg("west", "z", corridor.north, corridor.z - s.corridorWidthM / 2, corridor.x);
for (const x of [-22.8, -16, -8, 8, 16, 24]) for (const z of [pergola.north, pergola.south]) {
  box(`PoolGardenTrellisPost-${x}-${z}`, [x, s.trellisHeightM / 2, z], [.18, s.trellisHeightM, .18], "wood");
}
for (const z of [pergola.north, (pergola.north + pergola.south) / 2, pergola.south]) {
  box(`PoolGardenTrellisBeam-${z}`, [0, s.trellisHeightM, z], [48.4, .16, .14], "wood");
}
for (let i = 0; i <= 40; i++) {
  box(`PoolGardenTrellisRafter-${i}`, [pergola.west + i * 1.2, s.trellisHeightM + .1, (pergola.north + pergola.south) / 2], [.075, .09, 5.5], "wood");
}

export function eastEntryHalfWidth(x: number): number {
  const e = c.eastEntry, length = e.outerX - e.innerX, a = length - 8;
  const t = Math.max(0, Math.min(1, (-8 + Math.sqrt(64 + 4 * a * (x - e.innerX))) / (2 * a)));
  return 2 + 1.4 * t * (1 - t) + 5 * t * t;
}
function segmentDistance(x: number, z: number, a: number[], b: number[]): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / length2));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}
export function isGardenPath(x: number, z: number, padding = 0): boolean {
  const r = Math.hypot(x - center.x, z - center.z), e = c.eastEntry;
  if (r < c.pathOuterRadiusM + padding && r > s.radiusM + s.copingWidthM - padding) return true;
  if (x >= e.innerX - padding && x <= e.outerX + padding && Math.abs(z - e.z) <= eastEntryHalfWidth(Math.max(e.innerX, x)) + padding) return true;
  if (Math.abs(z - corridor.z) <= s.pathWidthM / 2 + padding && x >= corridor.x - padding && x <= corridor.east + padding) return true;
  if (Math.abs(x - corridor.x) <= s.pathWidthM / 2 + padding && z >= corridor.north - padding && z <= corridor.z + padding) return true;
  const northPath = c.northCrossPath;
  if (z >= northPath.north - padding && z <= northPath.south + padding && x >= northPath.west - padding && x <= northPath.east + padding) return true;
  return [...c.accessPaths, ...c.corridorAccessPaths].some(p => p.points.slice(1).some((b, i) => segmentDistance(x, z, p.points[i], b) <= s.pathWidthM / 2 + padding));
}

// Rays from the circle to the rectangular footprint give a real open basin.
export function gardenGroundMesh(): RoundMesh {
  const angles = [...Array.from({length: 192}, (_, i) => i * Math.PI * 2 / 192)];
  for (const x of [site.west, site.east]) for (const z of [site.north, site.south]) angles.push((Math.atan2(z - center.z, x - center.x) + Math.PI * 2) % (Math.PI * 2));
  angles.sort((a, b) => a - b);
  const positions: number[] = [], indices: number[] = [];
  for (const a of angles) {
    const dx = Math.cos(a), dz = Math.sin(a);
    const distance = Math.min(Math.abs(dx) < 1e-10 ? Infinity : dx > 0 ? (site.east - center.x) / dx : (site.west - center.x) / dx,
      Math.abs(dz) < 1e-10 ? Infinity : dz > 0 ? (site.south - center.z) / dz : (site.north - center.z) / dz);
    positions.push(center.x + s.radiusM * dx, 0, center.z + s.radiusM * dz,
      center.x + distance * dx, 0, center.z + distance * dz);
  }
  for (let i = 0; i < angles.length; i++) {
    const j = (i + 1) % angles.length;
    indices.push(i * 2, j * 2, j * 2 + 1, i * 2, j * 2 + 1, i * 2 + 1);
  }
  return {name: "PoolGardenGroundCollision", positions, indices};
}
export function createGardenCollisionMeshes(): RoundMesh[] {
  const circle = {x: center.x, z: center.z, rx: s.radiusM, rz: s.radiusM};
  const floor: RoundMesh = {name: "PoolGardenBasinFloorCollision", positions: [center.x, -s.basinDepthM, center.z], indices: []};
  for (let i = 0; i < 192; i++) {
    const a = i * Math.PI * 2 / 192;
    floor.positions.push(center.x + s.radiusM * Math.cos(a), -s.basinDepthM, center.z + s.radiusM * Math.sin(a));
    floor.indices.push(0, 1 + (i + 1) % 192, i + 1);
  }
  const wall = annulusMesh("PoolGardenBasinWallCollision", {...circle, rx: s.radiusM + s.copingWidthM, rz: s.radiusM + s.copingWidthM}, circle, -s.basinDepthM, 0, 192);
  const railInner = {...circle, rx: s.radiusM + .12, rz: s.radiusM + .12}, railOuter = {...circle, rx: s.radiusM + .28, rz: s.radiusM + .28};
  const trunks: RoundMesh = {name: "PoolGardenWillowTrunksCollision", positions: [], indices: []};
  for (const t of c.willows) {
    const base = trunks.positions.length / 3, steps = 16;
    for (const y of [0, s.willowTrunkCollisionHeightM]) for (let i = 0; i < steps; i++) {
      const a = i * Math.PI * 2 / steps;
      trunks.positions.push(t.x + s.willowTrunkRadiusM * Math.cos(a), y, t.z + s.willowTrunkRadiusM * Math.sin(a));
    }
    trunks.positions.push(t.x, 0, t.z, t.x, s.willowTrunkCollisionHeightM, t.z);
    for (let i = 0; i < steps; i++) {
      const j = (i + 1) % steps;
      trunks.indices.push(base + i, base + i + steps, base + j + steps, base + i, base + j + steps, base + j,
        base + steps * 2, base + i, base + j, base + steps * 2 + 1, base + j + steps, base + i + steps);
    }
  }
  return [gardenGroundMesh(), floor, wall,
    annulusMesh("PoolGardenRailingLowerCollision", railOuter, railInner, .28, .40, 192),
    annulusMesh("PoolGardenRailingUpperCollision", railOuter, railInner, .87, .99, 192), trunks];
}
