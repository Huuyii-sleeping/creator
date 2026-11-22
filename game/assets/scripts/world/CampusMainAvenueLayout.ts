import {type Bounds2D} from "./CourtLayout";
import {CAMPUS_MAP_REFERENCE} from "./CampusMapReference";
import {NORTH_BLOCK_OFFSET_Z} from "./CampusNorthBlockLayout";

// Approved schematic, 2026-10-30. Unmeasured dimensions are implementation estimates.
export const MAIN_AVENUE_SPEC = {
  roadWidthM: 11.2-NORTH_BLOCK_OFFSET_Z, planterWidthM: 1.6, planterWallHeightM: .15, planterWallThicknessM: .14,
  corridorWidthM: 3, platformHeightM: .3, stepRiseM: .15, stepTreadM: .32, crossingFlatWidthM: 3.6,
  roofClearanceM: 2.8, roofThicknessM: .14, postWidthM: .18,
  marbleSeatHeightM: .45, marbleSeatDepthM: .5,
  speedBumpHeightM: .06, speedBumpDepthM: .42,
  colors: {concrete: "#babdb7", curb: "#a5aaa4", wood: "#947044", marble: "#d5d8ce",
    soil: "#615841", leaf: "#527d43", leafLight: "#709653", bark: "#796448",
    pine: "#4e703d", pineLight: "#668750", bumpBlack: "#474a43", bumpYellow: "#d9b851"},
} as const;
const s = MAIN_AVENUE_SPEC;
const west = CAMPUS_MAP_REFERENCE.stands[0].west - .75;
const east = (CAMPUS_MAP_REFERENCE.stands[1].west + CAMPUS_MAP_REFERENCE.stands[1].east) / 2;
const length = east - west;
// Existing rear-stand paving ends at -95.02. Retain a clear strip behind its doors.
const standRearZ = -95.02, southPlanterZ = standRearZ - 2;
// Keep the approved promenade anchor independent of road width.
const originalCorridorSouth = (southPlanterZ - 4.9 - 4.9) - s.planterWidthM / 2 - 1.2;
export const DORM_CORRIDOR_NORTH_SHIFT_M = 4;
// Extend the covered promenade through the gap between the C/D buildings.
const cdEast = CAMPUS_MAP_REFERENCE.fences.find(f=>Math.abs(f.start.x-f.end.x)<.001&&f.start.x<-220)!.start.x-5;
const corridorSouth = originalCorridorSouth-DORM_CORRIDOR_NORTH_SHIFT_M+NORTH_BLOCK_OFFSET_Z;
// The eastern roof/planting edge now finishes at A's accepted east facade.
// Keep the road's 18-to-23 endpoints independent of this shorter promenade.
const aEastFacade=-141.48560344827587+19.6/2;
const corridor: Bounds2D = {west:cdEast-19.6, east:aEastFacade, south:corridorSouth, north:corridorSouth-s.corridorWidthM};
const northPlanterZ = corridor.south + s.planterWidthM / 2;
const roadZ = (northPlanterZ + southPlanterZ) / 2;
const dormAccessX=(west+east)/2, cAccessX=cdEast+12;
const corridorNorthExits=[{id:"ab",x:dormAccessX},{id:"c",x:cAccessX}];
const corridorSouthExits=[{id:"ab",x:dormAccessX},{id:"c",x:cAccessX}];
// The north/south passage stays at grade. Steps rise sideways into the two promenade sections.
const corridorCrossings=[{id:"c",x:cAccessX},{id:"ab",x:dormAccessX}].map(e=>({...e,
  west:e.x-s.crossingFlatWidthM/2,east:e.x+s.crossingFlatWidthM/2,north:corridor.north,south:corridor.south,
  platformWestEdge:e.x-s.crossingFlatWidthM/2-2*s.stepTreadM,
  platformEastEdge:e.x+s.crossingFlatWidthM/2+2*s.stepTreadM}));
const corridorCrossing=corridorCrossings[0];
const crossingOpeningHalfWidth=s.crossingFlatWidthM/2+2*s.stepTreadM;
const beds = [[.02, .265], [.385, .65], [.77, .98]];
const planters: Array<Bounds2D & {id: string; side: string}> = [];
for (const side of ["north", "south"]) beds.forEach(([a, b], i) => {
  const z = side === "north" ? northPlanterZ : southPlanterZ;
  let intervals=[[side==="north"&&i===0?corridorCrossing.east:west+a*length,west+b*length]];
  if(side==="north")for(const crossing of corridorCrossings){const next:number[][]=[];for(const [lo,hi] of intervals){
    if(hi<=crossing.west||lo>=crossing.east)next.push([lo,hi]);
    else {if(lo<crossing.west)next.push([lo,crossing.west]);if(hi>crossing.east)next.push([crossing.east,hi]);}
  }intervals=next;}
  intervals.forEach(([lo,hi],part)=>planters.push({id:`${side}-${i}${intervals.length>1?part===0?"-west":"-east":""}`,side,
    west:lo,east:side==="north"?Math.min(hi,corridor.east):hi,north:z-s.planterWidthM/2,south:z+s.planterWidthM/2}));
});
export const MAIN_AVENUE_LAYOUT = {
  reference: {westMapNumber: 18, eastMapNumber: 23},
  ground: {west: west - 1.1, east: east + 1.1, north: corridor.north - .9, south: standRearZ + .1},
  road: {west, east, north: roadZ - s.roadWidthM / 2, south: roadZ + s.roadWidthM / 2},
  corridor, dormAccessX, cAccessX, corridorNorthExits,corridorSouthExits,corridorCrossing,corridorCrossings,
  corridorExtensionGround:{west:corridor.west-1.1,east:west-1.1,north:corridor.north-.9,south:corridor.south+1.1},
  roadZ, corridorZ: (corridor.north + corridor.south) / 2,
  planters,
  pines: [{id: "west", x: west + .325 * length, z: southPlanterZ, heightM: 14.5, radiusM: 3.1, seed: 307},
    {id: "east", x: west + .71 * length, z: southPlanterZ, heightM: 14, radiusM: 3, seed: 613}],
  bumps: [.18, .5, .82].map((t, i) => ({id: `${i}`, x: west + t * length, z: roadZ})),
};
export type AvenueMaterial = keyof typeof s.colors;
export interface AvenueBox {name: string; position: [number, number, number]; size: [number, number, number]; material: AvenueMaterial;}
export interface AvenueMesh {name: string; positions: number[]; indices: number[]; material: AvenueMaterial;}
export const MAIN_AVENUE_BOXES: AvenueBox[] = [];
function box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: AvenueMaterial): void {
  MAIN_AVENUE_BOXES.push({name, position: [x, y, z], size: [w, h, d], material});
}
const l = MAIN_AVENUE_LAYOUT, c = l.corridor, cx = (c.west+c.east)/2, corridorLength=c.east-c.west;
box("AvenueGround", (l.ground.west + l.ground.east) / 2, -.09, (l.ground.north + l.ground.south) / 2,
  l.ground.east - l.ground.west, .18, l.ground.south - l.ground.north, "concrete");
const extension=l.corridorExtensionGround;
box("AvenueCorridorWestGround",(extension.west+extension.east)/2,-.09,(extension.north+extension.south)/2,
  extension.east-extension.west,.18,extension.south-extension.north,"concrete");
let platformStart=c.west;
for(const [i,crossing] of corridorCrossings.entries()){
  const hi=crossing.platformWestEdge;
  box(`AvenueCorridorPlatform-${i}`,(platformStart+hi)/2,s.platformHeightM/2,l.corridorZ,hi-platformStart,s.platformHeightM,s.corridorWidthM,"concrete");
  platformStart=crossing.platformEastEdge;
}
const eastPlatformEnd=c.east-2*s.stepTreadM;
box(`AvenueCorridorPlatform-${corridorCrossings.length}`,(platformStart+eastPlatformEnd)/2,s.platformHeightM/2,l.corridorZ,eastPlatformEnd-platformStart,s.platformHeightM,s.corridorWidthM,"concrete");
for (const side of [-1, 1]) {
  const edge = side < 0 ? c.west : c.east;
  const base=side<0?edge:edge-2*s.stepTreadM;
  box(`AvenueStair-${side}-outer`, base + side * s.stepTreadM * 1.5, s.stepRiseM / 2, l.corridorZ,
    s.stepTreadM, s.stepRiseM, s.corridorWidthM, "concrete");
  box(`AvenueStair-${side}-inner`, base + side * s.stepTreadM / 2, s.platformHeightM / 2, l.corridorZ,
    s.stepTreadM, s.platformHeightM, s.corridorWidthM, "concrete");
}
const roofBottom = s.platformHeightM + s.roofClearanceM;
box("AvenueCorridorSealedRoof", cx-.0875, roofBottom + s.roofThicknessM / 2, l.corridorZ,
  corridorLength + .175, s.roofThicknessM, s.corridorWidthM + .4, "wood");
const bays = Math.ceil(corridorLength / 3.5), pitch = corridorLength / bays;
for (const side of [-1, 1]) {
  const z = side < 0 ? c.north + .12 : c.south - .12;
  box(`AvenueCorridorBeam-${side}`, cx, roofBottom - .10, z, corridorLength, .2, .18, "wood");
  for (let i = 0; i <= bays; i++) {
    // Approved dormitory access from map62 goes straight north through the middle bay.
    if ((side<0?corridorNorthExits:corridorSouthExits).some(e=>Math.abs(c.west+pitch*i-e.x)<crossingOpeningHalfWidth+s.postWidthM/2)) continue;
    const terminal=i===bays,base=terminal?0:s.platformHeightM;
    box(`AvenueCorridorPost-${side}-${i}`, terminal?c.east-s.postWidthM/2:c.west + pitch * i, (base + roofBottom) / 2,
      z, s.postWidthM, roofBottom-base, s.postWidthM, "wood");
  }
  const seatZ = side < 0 ? c.north + s.marbleSeatDepthM / 2 : c.south - s.marbleSeatDepthM / 2;
  for (let i = 0; i < bays; i++) {
    const x = c.west + pitch * (i + .5), w = pitch - s.postWidthM;
    let intervals=[[x-w/2,Math.min(x+w/2,eastPlatformEnd)]];
    for(const e of side<0?corridorNorthExits:corridorSouthExits){const next:number[][]=[],half=crossingOpeningHalfWidth;for(const [lo,hi] of intervals){
      if(hi<=e.x-half||lo>=e.x+half)next.push([lo,hi]);
      else {if(lo<e.x-half)next.push([lo,e.x-half]);if(hi>e.x+half)next.push([e.x+half,hi]);}
    }intervals=next;}
    intervals.forEach(([lo, hi], segment) => {
      if (hi - lo < .15) return;
      box(`AvenueMarbleSeat-${side}-${i}-${segment}`, (lo + hi) / 2, s.platformHeightM + s.marbleSeatHeightM - .035, seatZ,
        hi - lo, .07, s.marbleSeatDepthM, "marble");
      box(`AvenueSeatBase-${side}-${i}-${segment}`, (lo + hi) / 2, s.platformHeightM + .19, seatZ,
        hi - lo - .12, .38, s.marbleSeatDepthM - .12, "curb");
    });
  }
}
for(const crossing of corridorCrossings)for(const side of [-1,1]){
  const prefix=crossing.id==="c"?"AvenueCCrossStep":"AvenueABCrossStep";
  const name=side<0?"west":"east",edge=side<0?crossing.platformWestEdge:crossing.platformEastEdge;
  box(`${prefix}-${name}-inner`,edge-side*s.stepTreadM/2,s.platformHeightM/2,l.corridorZ,s.stepTreadM,s.platformHeightM,s.corridorWidthM,"concrete");
  box(`${prefix}-${name}-outer`,edge-side*s.stepTreadM*1.5,s.stepRiseM/2,l.corridorZ,s.stepTreadM,s.stepRiseM,s.corridorWidthM,"concrete");
}
for (const p of l.planters) {
  const w = p.east - p.west, d = p.south - p.north, x = (p.west + p.east) / 2, z = (p.north + p.south) / 2;
  for (const side of [-1, 1]) {
    box(`AvenuePlanter-${p.id}-long-${side}`, x, .075, z + side * (d - s.planterWallThicknessM) / 2,
      w, s.planterWallHeightM, s.planterWallThicknessM, "curb");
    box(`AvenuePlanter-${p.id}-end-${side}`, x + side * (w - s.planterWallThicknessM) / 2, .075, z,
      s.planterWallThicknessM, s.planterWallHeightM, d - 2 * s.planterWallThicknessM, "curb");
  }
  box(`AvenuePlanter-${p.id}-soil`, x, .018, z, w - .28, .036, d - .28, "soil");
}
export function createAvenueBumpMeshes(): AvenueMesh[] {
  return l.bumps.map(b => {
    const positions: number[] = [], indices: number[] = [], segments = 14, halfWidth = (s.roadWidthM - .2) / 2;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, x = b.x + (t - .5) * s.speedBumpDepthM;
      const y = s.speedBumpHeightM * Math.sin(Math.PI * t);
      positions.push(x, y, b.z - halfWidth, x, y, b.z + halfWidth);
    }
    for (let i = 0; i < segments; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    return {name: `AvenueSpeedBump-${b.id}`, positions, indices, material: "bumpBlack"};
  });
}
export function createAvenueTrunkMeshes(): AvenueMesh[] {
  return l.pines.map(p => {
    const positions: number[] = [], indices: number[] = [], n = 16;
    for (const y of [0, 4.8]) for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n;
      positions.push(p.x + .36 * Math.cos(a), y, p.z + .36 * Math.sin(a));
    }
    for (let i = 0; i < n; i++) {const j = (i + 1) % n; indices.push(i, j, j + n, i, j + n, i + n);}
    return {name: `AvenuePineTrunk-${p.id}`, positions, indices, material: "bark"};
  });
}
