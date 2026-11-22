import {type Bounds2D} from "./CourtLayout";
import {CAMPUS_ENTRANCE_LAYOUT,type EntranceCollision} from "./CampusEntranceLayout";
import {STAFF_PARKING_SPEC as parking,STAFF_PARKING_BOUNDS as b,STAFF_PARKING_BOUNDARY_POINTS} from "./CampusStaffParkingLayout";
export const STAFF_PARKING_PLANTING_SPEC={
  seed:20261119,grassSurfaceM:.008,grassHeightMinM:.055,grassHeightMaxM:.19,grassTuftsPerM2:65,
  vineSpacingM:.55,vineTopM:2.12,pineTrunkRadiusM:.065,
  colors:{grass:"#73965b",grassLight:"#91ad6e",grassDark:"#577d49",ivy:"#3d7744",ivyLight:"#659553",ivyDark:"#2d5b36",
    pine:"#426d48",pineLight:"#5a8151",pineDark:"#31553e",bark:"#796c55"},
} as const;
// Coordinates are local to the carport. North of these two beds stays paved.
export const STAFF_PARKING_PLANTING_BEDS:Bounds2D[]=[
  {west:CAMPUS_ENTRANCE_LAYOUT.guard.east+.15-b.west,east:-.92,north:-.05,south:CAMPUS_ENTRANCE_LAYOUT.guard.south-b.north-.12},
  {west:parking.widthM+.92,east:STAFF_PARKING_BOUNDARY_POINTS[5][0]-.12,north:-.05,south:CAMPUS_ENTRANCE_LAYOUT.guard.south-b.north-.12},
];
export const STAFF_PARKING_PLANTING_WORLD_BEDS=STAFF_PARKING_PLANTING_BEDS.map(q=>({
  west:q.west+b.west,east:q.east+b.west,north:q.north+b.north,south:q.south+b.north}));
export const STAFF_PARKING_PINES=[
  ...[-12.4,-9.05,-5.65,-2.6].map((x,i)=>({id:`west-${i+1}`,x,z:[2.75,2.6,2.9,2.45][i],height:[2.8,3.35,3.05,2.9][i]})),
  ...Array.from({length:Math.floor((STAFF_PARKING_PLANTING_BEDS[1].east-1.1-31.1)/3.35)+1},(_,i)=>({id:`east-${i+1}`,x:31.1+i*3.35,z:2.7+Math.sin(i*1.9)*.22,height:[2.9,3.25,3.05,2.8][i%4]})),
];
// Ivy continues over every bend to the eastern end, including the rail behind the shelter.
export const STAFF_PARKING_VINE_POINTS:Array<[number,number]>=[
  [CAMPUS_ENTRANCE_LAYOUT.guard.east-b.west,STAFF_PARKING_BOUNDARY_POINTS[0][1]],...STAFF_PARKING_BOUNDARY_POINTS.slice(1),
];
export const STAFF_PARKING_VINE_SEGMENTS=STAFF_PARKING_VINE_POINTS.slice(1).map((end,i)=>({start:STAFF_PARKING_VINE_POINTS[i],end}));
export function createStaffParkingPlantingCollisions():EntranceCollision[] {
  return STAFF_PARKING_PINES.map(p=>({name:`StaffParking-PineTrunk-${p.id}`,position:[p.x,p.height/2,p.z],
    size:[.13,p.height,.13],rotation:[0,0,0]}));
}
export function createStaffParkingPlantingMapElements():string {
  const s=STAFF_PARKING_PLANTING_SPEC;
  return `<g data-staff-parking-planting transform="translate(${b.west},${b.north})">`+
    STAFF_PARKING_PLANTING_BEDS.map(q=>`<rect x="${q.west}" y="${q.north}" width="${q.east-q.west}" height="${q.south-q.north}" fill="${s.colors.grass}"/>`).join("")+
    `<path data-staff-parking-ivy d="${STAFF_PARKING_VINE_POINTS.map(([x,z],i)=>`${i?"L":"M"}${x},${z}`).join(" ")}" fill="none" stroke="${s.colors.ivy}" stroke-width=".45"/>`+
    STAFF_PARKING_PINES.map(p=>`<circle cx="${p.x}" cy="${p.z}" r=".95" fill="${s.colors.pine}"/><circle cx="${p.x}" cy="${p.z}" r=".16" fill="${s.colors.bark}"/>`).join("")+`</g>`;
}
