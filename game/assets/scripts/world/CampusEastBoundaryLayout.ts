import {type Bounds2D} from "./CourtLayout";
import {CAMPUS_ENTRANCE_LAYOUT,type EntranceCollision} from "./CampusEntranceLayout";
import {OFFICE_D_GROUND_BOUNDS} from "./CampusOfficeDLayout";
import {TEACHING_C_GROUND_BOUNDS} from "./CampusTeachingCLayout";
import {CAMPUS_MAP_REFERENCE} from "./CampusMapReference";

// Reserve an empty, level strip outside the existing eastern building aprons.
export const EAST_BOUNDARY_SPEC={clearWidthM:7.5,heightM:2.4,thicknessM:.35,color:"#a7aaa5"} as const;
export const EAST_BOUNDARY_STRIP_WEST=Math.max(OFFICE_D_GROUND_BOUNDS.east,TEACHING_C_GROUND_BOUNDS.east);
export const EAST_BOUNDARY_INNER_X=EAST_BOUNDARY_STRIP_WEST+EAST_BOUNDARY_SPEC.clearWidthM;
export const EAST_BOUNDARY_OUTER_X=EAST_BOUNDARY_INNER_X+EAST_BOUNDARY_SPEC.thicknessM;
export const EAST_BOUNDARY_SOUTH=CAMPUS_ENTRANCE_LAYOUT.boundary.rightFence.z;

export function createEastBoundaryWall(bounds:Bounds2D):EntranceCollision {
  const south=Math.min(bounds.south,EAST_BOUNDARY_SOUTH);
  return {name:"CampusEastConcreteWall",position:[(EAST_BOUNDARY_INNER_X+EAST_BOUNDARY_OUTER_X)/2,
    EAST_BOUNDARY_SPEC.heightM/2,(bounds.north+south)/2],
    size:[EAST_BOUNDARY_SPEC.thicknessM,EAST_BOUNDARY_SPEC.heightM,south-bounds.north],rotation:[0,0,0]};
}
export function createEastBoundaryMapElements(bounds:Bounds2D):string {
  return `<rect data-campus-east-wall aria-label="东侧水泥围墙" x="${EAST_BOUNDARY_INNER_X}" y="${bounds.north}" width="${EAST_BOUNDARY_SPEC.thicknessM}" height="${createEastBoundaryWall(bounds).size[2]}" fill="${EAST_BOUNDARY_SPEC.color}" stroke="#626762" stroke-width=".22"/>`;
}
export function createEastBoundaryCollisions(bounds:Bounds2D):EntranceCollision[] {
  const wall=createEastBoundaryWall(bounds),count=Math.ceil(wall.size[2]/8),length=wall.size[2]/count;
  return Array.from({length:count},(_,i)=>{
    const north=bounds.north+i*length-(i? .001:0),south=bounds.north+(i+1)*length+(i<count-1? .001:0);
    return {...wall,name:`${wall.name}-${i}`,position:[wall.position[0],wall.position[1],(north+south)/2] as [number,number,number],
      size:[wall.size[0],wall.size[1],south-north] as [number,number,number]};
  });
}

// North wall follows the outer campus edge, beyond the existing northern road.
// Its thickness lies inside the ground bounds; no road or building moves.
export function createNorthBoundaryWall(bounds:Bounds2D):EntranceCollision {
  return {name:"CampusNorthConcreteWall",position:[(bounds.west+bounds.east)/2,
    EAST_BOUNDARY_SPEC.heightM/2,bounds.north+EAST_BOUNDARY_SPEC.thicknessM/2],
    size:[bounds.east-bounds.west,EAST_BOUNDARY_SPEC.heightM,EAST_BOUNDARY_SPEC.thicknessM],rotation:[0,0,0]};
}
export function createNorthBoundaryMapElements(bounds:Bounds2D):string {
  return `<rect data-campus-north-wall aria-label="北侧水泥围墙" x="${bounds.west}" y="${bounds.north}" width="${bounds.east-bounds.west}" height="${EAST_BOUNDARY_SPEC.thicknessM}" fill="${EAST_BOUNDARY_SPEC.color}" stroke="#626762" stroke-width=".22"/>`;
}
export function createNorthBoundaryCollisions(bounds:Bounds2D):EntranceCollision[] {
  const wall=createNorthBoundaryWall(bounds),count=Math.ceil(wall.size[0]/8),length=wall.size[0]/count;
  return Array.from({length:count},(_,i)=>{
    const west=bounds.west+i*length-(i?.001:0),east=bounds.west+(i+1)*length+(i<count-1?.001:0);
    return {...wall,name:`${wall.name}-${i}`,position:[(west+east)/2,wall.position[1],wall.position[2]] as [number,number,number],
      size:[east-west,wall.size[1],wall.size[2]] as [number,number,number]};
  });
}

// The southwestern return ends exactly at the playground's existing south fence.
const southFence=CAMPUS_MAP_REFERENCE.fences.find(f=>f.type==="pointed-vertical-pickets")!;
export const WEST_BOUNDARY_FENCE_JOIN={x:Math.min(southFence.start.x,southFence.end.x),z:southFence.start.z};
export function createWestBoundaryWalls(bounds:Bounds2D):EntranceCollision[] {
  const {thicknessM:t,heightM:h}=EAST_BOUNDARY_SPEC,join=WEST_BOUNDARY_FENCE_JOIN;
  const south=join.z+t;
  return [
    {name:"CampusWestConcreteWall",position:[bounds.west+t/2,h/2,(bounds.north+south)/2],size:[t,h,south-bounds.north],rotation:[0,0,0]},
    {name:"CampusSouthwestConcreteWall",position:[(bounds.west+join.x)/2,h/2,join.z+t/2],size:[join.x-bounds.west,h,t],rotation:[0,0,0]},
  ];
}
export function createWestBoundaryMapElements(bounds:Bounds2D):string {
  return `<g data-campus-west-wall aria-label="西侧水泥围墙与西南操场栅栏衔接">${createWestBoundaryWalls(bounds).map(w=>`<rect x="${w.position[0]-w.size[0]/2}" y="${w.position[2]-w.size[2]/2}" width="${w.size[0]}" height="${w.size[2]}" fill="${EAST_BOUNDARY_SPEC.color}" stroke="#626762" stroke-width=".22"/>`).join("")}</g>`;
}
export function createWestBoundaryCollisions(bounds:Bounds2D):EntranceCollision[] {
  const result:EntranceCollision[]=[];
  for(const [i,wall]of createWestBoundaryWalls(bounds).entries()){
    const axis=i===0?2:0,length=wall.size[axis],count=Math.ceil(length/8),step=length/count,start=wall.position[axis]-length/2;
    for(let j=0;j<count;j++){
      const lo=start+j*step-(j?.001:0),hi=start+(j+1)*step+(j<count-1?.001:0);
      const position=[...wall.position] as [number,number,number],size=[...wall.size] as [number,number,number];
      position[axis]=(lo+hi)/2;size[axis]=hi-lo;
      result.push({...wall,name:`${wall.name}-${j}`,position,size});
    }
  }
  return result;
}
