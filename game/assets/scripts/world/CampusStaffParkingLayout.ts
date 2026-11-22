import {CAMPUS_ENTRANCE_LAYOUT, type EntranceCollision} from "./CampusEntranceLayout";
import {type Bounds2D} from "./CourtLayout";
import {EAST_BOUNDARY_INNER_X} from "./CampusEastBoundaryLayout";
const widthM=28,guardGapM=14;
export const STAFF_PARKING_SPEC = {
  widthM,depthM:12,guardGapM,wallHeightM:.65,wallThicknessM:.2,
  entranceWidthM:3,entranceCornerInsetM:.5,northRoofHeightM:3.15,southRoofHeightM:2.75,
  roofOverhangM:.35,postPitchM:4,postWidthM:.1,
  boundaryClearanceM:.8,
  // Join the new concrete school wall at the southern end of its clear strip.
  boundaryEastExtensionM:EAST_BOUNDARY_INNER_X-(CAMPUS_ENTRANCE_LAYOUT.guard.east+guardGapM+widthM),
  colors:{fence:"#41454a",wall:"#b2b6b2",cap:"#c9cdca",roof:"#2879b6",roofRib:"#368ac6",metal:"#7b8c91",
    tire:"#242c30",seat:"#343e44",rim:"#bec7c9",blue:"#457fba",red:"#a94c46",cream:"#d3c5a3"},
} as const;
const s=STAFF_PARKING_SPEC,g=CAMPUS_ENTRANCE_LAYOUT.guard;
export const STAFF_PARKING_BOUNDS:Bounds2D={west:g.east+s.guardGapM,east:g.east+s.guardGapM+s.widthM,north:g.north,south:g.north+s.depthM};
export const staffParkingWorld=(x:number,z:number)=>({x:STAFF_PARKING_BOUNDS.west+x,z:STAFF_PARKING_BOUNDS.north+z});
// Follow the school boundary drawn by the user: keep the entire north approach open.
// Coordinates are local to the shelter, including the connection to the existing gate fence.
const existingFence=CAMPUS_ENTRANCE_LAYOUT.boundary.rightFence;
const fenceZ=existingFence.z-STAFF_PARKING_BOUNDS.north,clearance=s.boundaryClearanceM;
export const STAFF_PARKING_BOUNDARY_POINTS:Array<[number,number]>=[
  [existingFence.east-STAFF_PARKING_BOUNDS.west,fenceZ],[-clearance,fenceZ],
  [-clearance,s.depthM+clearance],[s.widthM+clearance,s.depthM+clearance],
  [s.widthM+clearance,fenceZ],[s.widthM+s.boundaryEastExtensionM,fenceZ],
];
export const STAFF_PARKING_BOUNDARY_SEGMENTS=STAFF_PARKING_BOUNDARY_POINTS.slice(1).map((end,i)=>({
  name:`StaffParking-BoundaryFence-${i}`,start:STAFF_PARKING_BOUNDARY_POINTS[i],end,height:existingFence.heightM,
}));
export const STAFF_PARKING_ENTRANCES=[
  {id:"west",west:s.entranceCornerInsetM,east:s.entranceCornerInsetM+s.entranceWidthM},
  {id:"east",west:s.widthM-s.entranceCornerInsetM-s.entranceWidthM,east:s.widthM-s.entranceCornerInsetM},
];
// All geometry and physics below use shelter-local coordinates; the builder applies the world origin once.
const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number):EntranceCollision=>({name,position:[x,y,z],size:[w,h,d],rotation:[0,0,0]});
export const STAFF_PARKING_WALLS:EntranceCollision[]=[
  box("StaffParking-WallWest",s.wallThicknessM/2,s.wallHeightM/2,s.depthM/2,s.wallThicknessM,s.wallHeightM,s.depthM),
  box("StaffParking-WallEast",s.widthM-s.wallThicknessM/2,s.wallHeightM/2,s.depthM/2,s.wallThicknessM,s.wallHeightM,s.depthM),
  box("StaffParking-WallSouth",s.widthM/2,s.wallHeightM/2,s.depthM-s.wallThicknessM/2,s.widthM,s.wallHeightM,s.wallThicknessM),
  ...[[0,STAFF_PARKING_ENTRANCES[0].west],[STAFF_PARKING_ENTRANCES[0].east,STAFF_PARKING_ENTRANCES[1].west],[STAFF_PARKING_ENTRANCES[1].east,s.widthM]]
    .map(([a,b],i)=>box(`StaffParking-WallNorth-${i}`,(a+b)/2,s.wallHeightM/2,s.wallThicknessM/2,b-a,s.wallHeightM,s.wallThicknessM)),
];
export const STAFF_PARKING_POSTS:Array<{x:number;z:number;height:number}>=[];
for(let x=0;x<=s.widthM;x+=s.postPitchM)for(const z of [0,s.depthM])STAFF_PARKING_POSTS.push({x,z,height:s.northRoofHeightM+(s.southRoofHeightM-s.northRoofHeightM)*z/s.depthM});
export const STAFF_PARKING_VEHICLES=Array.from({length:20},(_,i)=>({id:`two-wheeler-${i+1}`,x:5.1+i%10*1.95,z:i<10?5:10.1,
  kind:(i%5===0?"motorcycle":i%3===0?"electric":"bicycle") as "motorcycle"|"electric"|"bicycle",facing:i<10?1:-1,
  color:(["blue","red","cream"] as const)[i%3]}));
export function createStaffParkingCollisions():EntranceCollision[] {
  return [...STAFF_PARKING_BOUNDARY_SEGMENTS.map(f=>box(f.name,(f.start[0]+f.end[0])/2,f.height/2,(f.start[1]+f.end[1])/2,
    Math.abs(f.end[0]-f.start[0])+.08,f.height,Math.abs(f.end[1]-f.start[1])+.08)),...STAFF_PARKING_WALLS,...STAFF_PARKING_WALLS.map(w=>({...w,name:w.name+"-Cap",position:[w.position[0],s.wallHeightM+.03,w.position[2]] as [number,number,number],size:[w.size[0],.06,w.size[2]] as [number,number,number]})),
    ...STAFF_PARKING_POSTS.map((p,i)=>box(`StaffParking-Post-${i}`,p.x,p.height/2,p.z,s.postWidthM,p.height,s.postWidthM)),
    ...STAFF_PARKING_VEHICLES.map(v=>box(`StaffParking-${v.id}`,v.x,.63,v.z,v.kind==="bicycle"?.56:.76,1.26,1.85))];
}
export function createStaffParkingMapElements():string {
  const b=STAFF_PARKING_BOUNDS;
  return `<g data-staff-parking transform="translate(${b.west},${b.north})"><rect x="-.35" y="-.35" width="28.7" height="12.7" fill="${s.colors.roof}" fill-opacity=".55"/>`+
    `<path data-staff-parking-boundary d="${STAFF_PARKING_BOUNDARY_POINTS.map(([x,z],i)=>`${i?"L":"M"}${x},${z}`).join(" ")}" fill="none" stroke="${s.colors.fence}" stroke-width=".65" stroke-linejoin="miter"/>`+
    STAFF_PARKING_WALLS.map(w=>`<rect x="${w.position[0]-w.size[0]/2}" y="${w.position[2]-w.size[2]/2}" width="${w.size[0]}" height="${w.size[2]}" fill="${s.colors.wall}" stroke="#6a7b80" stroke-width=".15"/>`).join("")+
    STAFF_PARKING_ENTRANCES.map(e=>`<path d="M${e.west},0H${e.east}" stroke="#fff6d5" stroke-width=".65"/>`).join("")+
    STAFF_PARKING_VEHICLES.map(v=>`<rect x="${v.x-.25}" y="${v.z-.9}" width=".5" height="1.8" fill="#42575f"/>`).join("")+
    `<text x="14" y="8.1" text-anchor="middle" font-size="1.9" fill="#203c4a">教师两轮车棚</text></g>`;
}
