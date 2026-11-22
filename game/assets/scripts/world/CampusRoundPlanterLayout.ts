import {CAMPUS_ENTRANCE_LAYOUT as entrance, CAMPUS_ENTRANCE_AXIS_X, ENTRANCE_SPEC} from "./CampusEntranceLayout";
import {createCourtLayout, type Bounds2D} from "./CourtLayout";

// Keep the approved campus axis, north/south anchor and existing apron fixed
// independently of lawn radius so neighbouring buildings do not move.
const radiusM = 30;
const siteAnchorRadiusM = 34;
const plantingScale = radiusM / 6.5;
export const ROUND_PLANTER_SPEC = {
  radiusM, heightM: .5, tileRingWidthM: .3, tileOuterProjectionM: .022,
  siteAnchorRadiusM,
  sidePassageWidthM: ENTRANCE_SPEC.vehicleClearWidthM,
  // Move north enough for gate-width clearance beside the existing flowerbed.
  northAdjustmentM: 6.6, southEdgeOffsetZ: 6.5 - 6.6,
  bambooHeightM: 2.8, bambooSpacingM: 1.75, bambooCrownRadiusM: .45,
  bambooStartOffsetZ: 1.25 * plantingScale,
  arcEndOffsetZ: 2.4 * plantingScale, arcControlOffsetZ: -.6 * plantingScale,
  stoneWidthM: 2.6, stoneDepthM: 1.1, stoneHeightM: 1.2, stoneOffsetZ: radiusM - 3.6,
  pondRadiusXM: 1.95, pondRadiusZM: .75, pondOffsetZ: radiusM - 1.65,
  pondRimWidthM: .18, pondRimRiseM: .12,
  // Basin and water levels are construction estimates for the game.
  pondFloorYM: .12, pondWaterYM: .42,
  colors: {concrete: ENTRANCE_SPEC.colors.concrete, tile: "#ffffff", mortar: "#c8ccc3",
    grass: "#5c874e", grassLight: "#77a660", soil: "#62634b", bamboo: "#557e3f",
    bambooNode: "#7f9d60", leaf: "#467d40", leafLight: "#67944c", stone: "#909188", water: "#75a7ac"},
} as const;

const s = ROUND_PLANTER_SPEC;
const gate = createCourtLayout().entrances.find(e => e.id === "northeast-wheeled-gate")!;
const center = {x: CAMPUS_ENTRANCE_AXIS_X,
  z: gate.center + s.southEdgeOffsetZ - s.siteAnchorRadiusM};
const pavedRadius = s.siteAnchorRadiusM + s.tileOuterProjectionM + s.sidePassageWidthM;
const extensionGround: Bounds2D = {west: Math.min(entrance.ground.west, center.x - pavedRadius),
  east: Math.max(entrance.ground.east, center.x + pavedRadius),
  north: center.z - pavedRadius, south: center.z + pavedRadius};
// Tile the added paving without drawing a second coplanar face over old ground.
const groundSections: Bounds2D[] = [
  {...extensionGround, south: entrance.ground.north},
  {west: entrance.ground.east, east: extensionGround.east,
    north: entrance.ground.north, south: extensionGround.south},
];
export const ROUND_PLANTER_LAYOUT = {
  center,
  stone: {x: center.x, z: center.z + s.stoneOffsetZ},
  pond: {x: center.x, z: center.z + s.pondOffsetZ},
  extensionGround, groundSections,
};

export function bambooBoundaryOffsetZ(x: number): number {
  const r = s.radiusM - s.tileRingWidthM;
  const edge = Math.sqrt(r * r - s.arcEndOffsetZ * s.arcEndOffsetZ);
  return (s.arcEndOffsetZ + s.arcControlOffsetZ) / 2 +
    (s.arcEndOffsetZ - s.arcControlOffsetZ) / 2 * (x / edge) ** 2;
}

export function isInBambooRegion(x: number, z: number, pad = 0): boolean {
  const dx = x - center.x, dz = z - center.z;
  return Math.hypot(dx, dz) + pad < s.radiusM - s.tileRingWidthM &&
    dz - pad >= Math.max(bambooBoundaryOffsetZ(dx - pad), bambooBoundaryOffsetZ(dx + pad));
}

export interface BambooCluster {x: number; z: number; angle: number;}
export function createBambooClusters(): BambooCluster[] {
  const r = s.radiusM - s.tileRingWidthM, crown = s.bambooCrownRadiusM, step = s.bambooSpacingM;
  const points: BambooCluster[] = [];
  let row = 0;
  for (let z = s.bambooStartOffsetZ; z < r - crown; z += step, row++) {
    let col = 0;
    for (let x = -r + crown + (row % 2) * step / 2; x < r - crown; x += step, col++) {
      const dx = x + Math.sin(row * 11 + col * 7) * .025, dz = z + Math.cos(row * 5 + col * 13) * .025;
      if (!isInBambooRegion(center.x + dx, center.z + dz, crown)) continue;
      const stoneClear = (dx / (s.stoneWidthM / 2 + crown + .13)) ** 2 +
        ((dz - s.stoneOffsetZ) / (s.stoneDepthM / 2 + crown + .13)) ** 2;
      const pondClear = (dx / (s.pondRadiusXM + s.pondRimWidthM + crown + .13)) ** 2 +
        ((dz - s.pondOffsetZ) / (s.pondRadiusZM + s.pondRimWidthM + crown + .13)) ** 2;
      if (stoneClear < 1 || pondClear < 1) continue;
      points.push({x: center.x + dx, z: center.z + dz, angle: (row * 37 + col * 71) % 180});
    }
  }
  return points;
}

export const BAMBOO_CLUSTERS = createBambooClusters();
export interface BambooStem {x: number; z: number; height: number; radius: number;}
export const BAMBOO_STEMS: BambooStem[] = [];
BAMBOO_CLUSTERS.forEach((p, index) => {
  for (const side of [-1, 0, 1]) {
    const a = (p.angle + side * 70) * Math.PI / 180;
    BAMBOO_STEMS.push({x: p.x + Math.cos(a) * side * .075, z: p.z + Math.sin(a) * side * .075,
      height: s.bambooHeightM * (.94 + .06 * ((index * 13 + side + 2) % 17) / 16), radius: .022 + .003 * (side + 1)});
  }
});

export interface RoundMesh {name: string; positions: number[]; indices: number[]; convex?: boolean;}
interface Ellipse {x: number; z: number; rx: number; rz: number;}
function quad(indices: number[], a: number, b: number, c: number, d: number): void {indices.push(a, b, c, a, c, d);}

// Match rings along rays from the inner centre so an off-centre hole cannot
// fold the top triangles when the outer bed grows.
export function annulusMesh(name: string, outer: Ellipse, inner: Ellipse, bottom: number, top: number, steps = 96): RoundMesh {
  const positions: number[] = [], indices: number[] = [];
  for (const [ring, y] of [[outer, bottom], [outer, top], [inner, bottom], [inner, top]] as const) {
    for (let i = 0; i < steps; i++) {
      const a = i * Math.PI * 2 / steps;
      const dx = inner.rx * Math.cos(a), dz = inner.rz * Math.sin(a);
      let scale = 1;
      if (ring === outer) {
        const ox = inner.x - outer.x, oz = inner.z - outer.z;
        const aa = (dx / outer.rx) ** 2 + (dz / outer.rz) ** 2;
        const bb = 2 * (ox * dx / outer.rx ** 2 + oz * dz / outer.rz ** 2);
        const cc = (ox / outer.rx) ** 2 + (oz / outer.rz) ** 2 - 1;
        scale = (-bb + Math.sqrt(bb * bb - 4 * aa * cc)) / (2 * aa);
      }
      positions.push(inner.x + dx * scale, y, inner.z + dz * scale);
    }
  }
  for (let i = 0; i < steps; i++) {
    const j = (i + 1) % steps, ob = i, ot = i + steps, ib = i + 2 * steps, it = i + 3 * steps;
    quad(indices, ob, ot, j + steps, j);
    quad(indices, ib, j + 2 * steps, j + 3 * steps, it);
    quad(indices, ot, it, j + 3 * steps, j + steps);
    quad(indices, ob, j, j + 2 * steps, ib);
  }
  return {name, positions, indices};
}

function appendCylinder(mesh: RoundMesh, x: number, z: number, rx: number, rz: number, bottom: number, top: number, steps: number): void {
  const base = mesh.positions.length / 3;
  for (const y of [bottom, top]) for (let i = 0; i < steps; i++) {
    const a = i * Math.PI * 2 / steps;
    mesh.positions.push(x + rx * Math.cos(a), y, z + rz * Math.sin(a));
  }
  mesh.positions.push(x, bottom, z, x, top, z);
  for (let i = 0; i < steps; i++) {
    const j = (i + 1) % steps;
    quad(mesh.indices, base + i, base + i + steps, base + j + steps, base + j);
    mesh.indices.push(base + 2 * steps, base + i, base + j,
      base + 2 * steps + 1, base + j + steps, base + i + steps);
  }
}

export function naturalStoneMesh(): RoundMesh {
  const positions = [0, 1, 0], indices: number[] = [], rings = 12, steps = 20;
  for (let j = 1; j < rings; j++) for (let i = 0; i < steps; i++) {
    const phi = Math.PI * j / rings, a = Math.PI * 2 * i / steps;
    const variation = 1 + .20 * Math.sin(a * 3 + phi * 2) * Math.sin(phi) + .11 * Math.cos(a * 5 - phi) * Math.sin(phi) ** 2;
    positions.push(Math.sin(phi) * Math.cos(a) * variation + .08 * Math.sin(phi) ** 2,
      Math.cos(phi), Math.sin(phi) * Math.sin(a) * variation);
  }
  positions.push(0, -1, 0);
  for (let i = 0; i < steps; i++) indices.push(0, 1 + (i + 1) % steps, 1 + i);
  for (let j = 0; j < rings - 2; j++) for (let i = 0; i < steps; i++) {
    const a = 1 + j * steps + i, b = 1 + j * steps + (i + 1) % steps;
    quad(indices, a, b, b + steps, a + steps);
  }
  const bottom = positions.length / 3 - 1, last = 1 + (rings - 2) * steps;
  for (let i = 0; i < steps; i++) indices.push(last + i, last + (i + 1) % steps, bottom);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  positions.forEach((v, i) => {lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v);});
  const origin = [center.x - s.stoneWidthM / 2, s.heightM - .1, center.z + s.stoneOffsetZ - s.stoneDepthM / 2];
  const size = [s.stoneWidthM, s.stoneHeightM + .1, s.stoneDepthM];
  positions.forEach((v, i) => {const a = i % 3; positions[i] = origin[a] + (v - lo[a]) / (hi[a] - lo[a]) * size[a];});
  return {name: "RoundNaturalStoneCollision", positions, indices, convex: true};
}

export function createRoundCollisionMeshes(): RoundMesh[] {
  const p = ROUND_PLANTER_LAYOUT.pond;
  const hole = {x: p.x, z: p.z, rx: s.pondRadiusXM, rz: s.pondRadiusZM};
  const bed = annulusMesh("RoundPlanterBedCollision", {x: center.x, z: center.z, rx: s.radiusM, rz: s.radiusM}, hole, 0, s.heightM, 192);
  const rim = annulusMesh("RoundPondRimCollision", {...hole, rx: hole.rx + s.pondRimWidthM, rz: hole.rz + s.pondRimWidthM}, hole, s.heightM, s.heightM + s.pondRimRiseM);
  const floor: RoundMesh = {name: "RoundPondFloorCollision", positions: [], indices: []};
  appendCylinder(floor, p.x, p.z, hole.rx, hole.rz, 0, s.pondFloorYM, 64);
  const bamboo: RoundMesh = {name: "RoundBambooStemCollision", positions: [], indices: []};
  BAMBOO_STEMS.forEach(p => appendCylinder(bamboo, p.x, p.z, p.radius, p.radius, s.heightM, s.heightM + p.height, 6));
  return [bed, rim, floor, naturalStoneMesh(), bamboo];
}

export function meshNormals(mesh: RoundMesh): number[] {
  const normals = Array<number>(mesh.positions.length).fill(0), p = mesh.positions;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = mesh.indices.slice(i, i + 3).map(v => v * 3);
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [a, b, c]) for (let j = 0; j < 3; j++) normals[v + j] += n[j];
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    for (let j = 0; j < 3; j++) normals[i + j] /= length;
  }
  return normals;
}
