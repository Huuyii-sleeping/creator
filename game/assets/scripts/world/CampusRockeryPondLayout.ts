import {CAMPUS_NORTH_WALL_Z} from "./CampusNorthBlockLayout";
import {type Bounds2D} from "./CourtLayout";

// User-approved small pond north of B. Dimensions remain scene estimates.
export const ROCKERY_POND_SPEC={lengthM:6.4,widthM:3.2,waterY:-.12,bottomY:-.42,rimTopM:.28,
  entranceWidthM:1.8,colors:{paving:"#bbb6a9",stone:"#9d9a8d",stoneLight:"#b7b1a0",
    rock:"#93978d",rockDark:"#747e73",rockLight:"#acafa0",water:"#629f99",basin:"#83947a",
    leaf:"#557d48",leafDark:"#3d6742",leafLight:"#7d9b5f",duckweed:"#8eaf5e",duckweedLight:"#abc977"}} as const;
export type RockeryPondMaterial=keyof typeof ROCKERY_POND_SPEC.colors;
export type PondPoint=[number,number];
export const ROCKERY_POND_ORIGIN={x:61,z:CAMPUS_NORTH_WALL_Z+4.7};
export const ROCKERY_POND_SITE:Bounds2D={west:-5.6,east:5.6,north:-3.8,south:3.8};
export const ROCKERY_POND_BOUNDS:Bounds2D={west:ROCKERY_POND_ORIGIN.x+ROCKERY_POND_SITE.west,east:ROCKERY_POND_ORIGIN.x+ROCKERY_POND_SITE.east,north:ROCKERY_POND_ORIGIN.z+ROCKERY_POND_SITE.north,south:ROCKERY_POND_ORIGIN.z+ROCKERY_POND_SITE.south};
export const rockeryPondWorld=(p:PondPoint)=>({x:ROCKERY_POND_ORIGIN.x+p[0],z:ROCKERY_POND_ORIGIN.z+p[1]});
// Shared rounded-oval contours keep the approved 2:1 basin, paving and map consistent.
export const ROCKERY_POND_WALK_RADII=[4.05,2.35] as const;
export const ROCKERY_POND_PAVING_RADII=[4.7,2.9] as const;
export function pondOutline(t:number,rx:number=ROCKERY_POND_SPEC.lengthM/2,rz:number=ROCKERY_POND_SPEC.widthM/2):PondPoint {
  const c=Math.cos(t),q=Math.sin(t),power=2/2.4;
  return [rx*Math.sign(c)*Math.abs(c)**power,rz*Math.sign(q)*Math.abs(q)**power];
}
export const pondWalkPoint=(t:number)=>pondOutline(t,...ROCKERY_POND_WALK_RADII);
export const ROCKERY_POND_WATER_POLYGON=Array.from({length:96},(_,i)=>pondOutline(i*Math.PI/48));
export const ROCKERY_POND_ENTRANCES=[
  {id:"southwest",label:"假山水潭 · 左下入口",x:-2.8,z:3.05},
  {id:"southeast",label:"假山水潭 · 右下入口",x:2.8,z:3.05},
];
export function pondEntranceContains(x:number,z:number,margin=0):boolean {
  return z>.75&&ROCKERY_POND_ENTRANCES.some(e=>Math.abs(x-e.x)<ROCKERY_POND_SPEC.entranceWidthM/2+margin);
}
export const ROCKERY_POND_SHRUBS=Array.from({length:96},(_,i)=>{
  const t=i*Math.PI/48,[x,z]=pondOutline(t,5.05,3.25),height=z<0?.7+.13*Math.sin(i*1.7):.42+.06*Math.cos(i*2.3);
  return {x,z,height,radius:.32,index:i};
}).filter(p=>!pondEntranceContains(p.x,p.z,p.radius+.08));
export interface PondCollisionBox {name:string;position:[number,number,number];size:[number,number,number];rotation:[number,number,number];}
export const ROCKERY_POND_SHRUB_COLLISIONS:PondCollisionBox[]=ROCKERY_POND_SHRUBS.map(p=>({
  name:`RockeryPond-Shrub-${p.index}`,position:[p.x,p.height/2,p.z],size:[.52,p.height,.52],rotation:[0,0,0],
}));
export const ROCKERY_POND_ROCKS=[
  {center:[-.92,.47,-.28],size:[1.44,1.06,.73]},
  {center:[-.26,.85,-.42],size:[1.2,1.73,.77]},
  {center:[.12,1.45,-.49],size:[.9,1.28,.65]},
  {center:[.44,.59,-.38],size:[1.44,1.3,.69]},
  {center:[1.06,.31,-.3],size:[1.05,.77,.62]},
  {center:[-1.36,.21,-.18],size:[.8,.6,.59]},
  {center:[.08,.23,.03],size:[.87,.57,.59]},
] as const;
export const ROCKERY_POND_DESTINATIONS=[...ROCKERY_POND_ENTRANCES,
  {id:"waterside",label:"假山水潭 · 内侧步道",x:0,z:ROCKERY_POND_WALK_RADII[1]}];
export function createRockeryPondMapElements():string {
  const path=(rx:number,rz:number)=>Array.from({length:96},(_,i)=>pondOutline(i*Math.PI/48,rx,rz).join(',')).join(' ');
  return `<g data-rockery-pond aria-label="假山水潭，南侧左右两个入口，绿植内侧可步行" transform="translate(${ROCKERY_POND_ORIGIN.x},${ROCKERY_POND_ORIGIN.z})"><polygon points="${path(...ROCKERY_POND_PAVING_RADII)}" fill="${ROCKERY_POND_SPEC.colors.paving}"/>${ROCKERY_POND_ENTRANCES.map(e=>`<path data-pond-entry="${e.id}" d="M${e.x},3.8V1.9" stroke="${ROCKERY_POND_SPEC.colors.paving}" stroke-width="${ROCKERY_POND_SPEC.entranceWidthM}"/>`).join('')}<polygon points="${path(ROCKERY_POND_SPEC.lengthM/2,ROCKERY_POND_SPEC.widthM/2)}" fill="${ROCKERY_POND_SPEC.colors.water}" stroke="${ROCKERY_POND_SPEC.colors.stoneLight}" stroke-width=".25"/>${ROCKERY_POND_ROCKS.map(r=>`<ellipse cx="${r.center[0]}" cy="${r.center[2]}" rx="${r.size[0]/2}" ry="${r.size[2]/2}" fill="${ROCKERY_POND_SPEC.colors.rock}"/>`).join('')}${ROCKERY_POND_SHRUBS.map(p=>`<circle cx="${p.x}" cy="${p.z}" r="${p.radius}" fill="${ROCKERY_POND_SPEC.colors.leaf}"/>`).join('')}</g>`;
}
