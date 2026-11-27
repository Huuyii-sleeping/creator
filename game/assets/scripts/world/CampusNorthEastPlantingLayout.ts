import {type Bounds2D} from "./CourtLayout";
import {CAMPUS_NORTH_WALL_Z} from "./CampusNorthBlockLayout";
import {EAST_BOUNDARY_INNER_X,EAST_BOUNDARY_SPEC} from "./CampusEastBoundaryLayout";
import {ROCKERY_POND_ORIGIN} from "./CampusRockeryPondLayout";
import {TEACHING_C_PLAZA} from "./CampusTeachingCLandscapeLayout";

// Approved v3: fill the entire strip, with three tall pines and a foot-high curb.
export const NORTH_EAST_PLANTING_SPEC={curbHeightM:.12,curbWidthM:.18,soilTopM:.045,
  shrubTopM:.54,pineHeightM:17,pineRadiusM:3,trunkRadiusM:.29,
  colors:{curb:"#bab7aa",soil:"#566747",leaf:"#557d48",leafDark:"#3d6742",leafLight:"#7d9b5f",bark:"#77634a"}} as const;
export type NorthEastPlantingMaterial=keyof typeof NORTH_EAST_PLANTING_SPEC.colors;
export const NORTH_EAST_PLANTING_BOUNDS:Bounds2D={west:ROCKERY_POND_ORIGIN.x+4.5,east:EAST_BOUNDARY_INNER_X,
  north:CAMPUS_NORTH_WALL_Z+EAST_BOUNDARY_SPEC.thicknessM,south:TEACHING_C_PLAZA.north};
const b=NORTH_EAST_PLANTING_BOUNDS,s=NORTH_EAST_PLANTING_SPEC;
export const NORTH_EAST_PINES=[1,2,3].map(i=>({id:`pine-${i}`,x:b.west+(b.east-b.west)*i/4,
  z:(b.north+b.south)/2,heightM:s.pineHeightM,radiusM:s.pineRadiusM}));
export interface NorthEastPlantingBox {name:string;position:[number,number,number];size:[number,number,number];}
// East return fills the space beside the plaza, stopping at its southern edge.
export const NORTH_EAST_PLANTING_EAST_RETURN:Bounds2D={west:TEACHING_C_PLAZA.east,east:b.east,
  north:b.south,south:TEACHING_C_PLAZA.south};
export const NORTH_EAST_PLANTING_REGIONS=[b,NORTH_EAST_PLANTING_EAST_RETURN];
const e=NORTH_EAST_PLANTING_EAST_RETURN;
const curb=(name:string,x:number,z:number,width:number,depth:number):NorthEastPlantingBox=>({
  name:`NorthEastPlanting-${name}`,position:[x,s.curbHeightM/2,z],size:[width,s.curbHeightM,depth]});
// Only the outer perimeter gets a curb; the shared join stays continuously planted.
export const NORTH_EAST_PLANTING_CURBS:NorthEastPlantingBox[]=[
  curb('NorthCurb',(b.west+b.east)/2,b.north+s.curbWidthM/2,b.east-b.west,s.curbWidthM),
  curb('SouthCurb',(b.west+e.west)/2,b.south-s.curbWidthM/2,e.west-b.west,s.curbWidthM),
  curb('WestCurb',b.west+s.curbWidthM/2,(b.north+b.south)/2,s.curbWidthM,b.south-b.north-2*s.curbWidthM),
  curb('EastCurb',b.east-s.curbWidthM/2,(b.north+e.south)/2,s.curbWidthM,e.south-b.north-2*s.curbWidthM),
  curb('ReturnWestCurb',e.west+s.curbWidthM/2,(e.north+e.south)/2,s.curbWidthM,e.south-e.north),
  curb('ReturnSouthCurb',(e.west+e.east)/2,e.south-s.curbWidthM/2,e.east-e.west,s.curbWidthM),
];
// Foliage and its collision stop inside the outer curb. Pond and plaza paving stay clear.
export const NORTH_EAST_PLANTING_SHRUBS=NORTH_EAST_PLANTING_REGIONS.reduce<Array<{x:number;z:number;topM:number;seed:number}>>((all,r)=>{
  const inset=.38,nx=Math.ceil((r.east-r.west-2*inset)/.53),nz=Math.ceil((r.south-r.north-2*inset)/.58);
  // At the join, bring the first row up to the main bed rather than leaving a bare seam.
  const north=r===e?r.north+.18:r.north+inset;
  for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++)all.push({
    x:r.west+inset+(r.east-r.west-2*inset)*ix/nx,z:north+(r.south-inset-north)*iz/nz,
    topM:.44+.045*Math.sin(ix*2.1+iz),seed:ix*71+iz*43,
  });
  return all;
},[]);
export function createNorthEastPlantingCollisions():NorthEastPlantingBox[] {
  return [
    ...NORTH_EAST_PLANTING_CURBS.reduce<NorthEastPlantingBox[]>((all,c)=>{
      const axis=c.size[0]>c.size[2]?0:2,n=Math.ceil(c.size[axis]/8),length=c.size[axis]/n;
      return all.concat(Array.from({length:n},(_,i)=>{const position=[...c.position] as [number,number,number],size=[...c.size] as [number,number,number];
        position[axis]=c.position[axis]-c.size[axis]/2+length*(i+.5);size[axis]=length;return {...c,name:`${c.name}-${i}`,position,size};}));
    },[]),
    ...NORTH_EAST_PLANTING_REGIONS.reduce<NorthEastPlantingBox[]>((all,r,region)=>{
      const nx=Math.ceil((r.east-r.west)/8),nz=Math.ceil((r.south-r.north)/8),
        width=(r.east-r.west-.3)/nx,depth=(r.south-r.north-.3)/nz;
      for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++)all.push({name:`NorthEastPlanting-ShrubCollision-${region}-${ix}-${iz}`,
        position:[r.west+.15+width*(ix+.5),s.shrubTopM/2,r.north+.15+depth*(iz+.5)],size:[width,s.shrubTopM,depth]});
      return all;
    },[]),
    ...NORTH_EAST_PINES.map(p=>({name:`NorthEastPlanting-${p.id}-TrunkCollision`,position:[p.x,p.heightM/2,p.z] as [number,number,number],
      size:[s.trunkRadiusM*2,p.heightM,s.trunkRadiusM*2] as [number,number,number]})),
  ];
}
export function createNorthEastPlantingMapElements():string {
  return `<g data-north-east-planting aria-label="北侧连续绿植池与三棵高松树"><path data-planting-east-return d="M${b.west},${b.north}H${b.east}V${e.south}H${e.west}V${b.south}H${b.west}Z" fill="${s.colors.leaf}" stroke="${s.colors.curb}" stroke-width="${s.curbWidthM}"/>${NORTH_EAST_PINES.map(p=>`<g data-tall-pine="${p.id}"><circle cx="${p.x}" cy="${p.z}" r="${p.radiusM}" fill="${s.colors.leafDark}"/><circle cx="${p.x}" cy="${p.z}" r="${s.trunkRadiusM}" fill="${s.colors.bark}"/></g>`).join('')}</g>`;
}
