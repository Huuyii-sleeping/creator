import {type Bounds2D} from "./CourtLayout";
import {TEACHING_C_WEST,TEACHING_C_ORIGIN,TEACHING_C_SPEC,TEACHING_C_NORTH} from "./CampusTeachingCSiteLayout";

export type LandscapePoint = [number, number];
export type LandscapePolygon = LandscapePoint[];
export interface LandscapeMesh {positions:number[];normals:number[];indices:number[];}

// Follow C east, retaining the northern road and the gap to its curved planting bed.
// Only the southern edge retracts when C moves north; every surface stays at grade.
export const TEACHING_C_PLAZA:Bounds2D={west:TEACHING_C_ORIGIN.x-22.7,east:TEACHING_C_ORIGIN.x+22.7,
  north:-199.5,south:TEACHING_C_NORTH-4.3};
export const TEACHING_C_LANDSCAPE_SPEC={
  groundY:0,grassWidthM:2.4,entranceWidthM:3.6,tileSizeM:1.2,jointWidthM:.018,
  planterWidthM:1.5,wallFaceOffsetM:.09,entranceClearanceM:4.4,planterHeightM:.3,planterWallM:.18,plantTopM:1.35,
  colors:{grass:"#78995e",tile:"#d5c9b5",tileLight:"#d9cebb",tileDark:"#cfc3af",joint:"#afa795",
    planter:"#aab79c",soil:"#64553f",leaf:"#577d42",leafLight:"#678a49",leafDark:"#4d733b",bark:"#796045"},
};
// Two-person-wide beds meet the outer face of the 18cm building wall.
const planterEast=TEACHING_C_WEST-TEACHING_C_LANDSCAPE_SPEC.wallFaceOffsetM;
const halfStraight=TEACHING_C_SPEC.straightLengthM/2;
export const TEACHING_C_PLANTERS:Bounds2D[]=[
  ...[
    {north:TEACHING_C_ORIGIN.z-halfStraight,south:TEACHING_C_ORIGIN.z-TEACHING_C_LANDSCAPE_SPEC.entranceClearanceM},
    {north:TEACHING_C_ORIGIN.z+TEACHING_C_LANDSCAPE_SPEC.entranceClearanceM,south:TEACHING_C_ORIGIN.z+halfStraight},
  ].map(p=>({...p,west:planterEast-TEACHING_C_LANDSCAPE_SPEC.planterWidthM,east:planterEast})),
  {west:TEACHING_C_ORIGIN.x+TEACHING_C_SPEC.outerRadiusM+TEACHING_C_LANDSCAPE_SPEC.wallFaceOffsetM,
    east:TEACHING_C_ORIGIN.x+TEACHING_C_SPEC.outerRadiusM+TEACHING_C_LANDSCAPE_SPEC.wallFaceOffsetM+TEACHING_C_LANDSCAPE_SPEC.planterWidthM,
    north:TEACHING_C_ORIGIN.z-halfStraight,south:TEACHING_C_ORIGIN.z+halfStraight},
];
// Preserve the 2.9m rear entrance steps plus .6m clearance on both sides.
export const TEACHING_C_PLANTER_INNER_RADIUS=TEACHING_C_SPEC.outerRadiusM+TEACHING_C_LANDSCAPE_SPEC.wallFaceOffsetM;
const rearGapAngle=Math.asin((2.9/2+.6)/TEACHING_C_PLANTER_INNER_RADIUS);
interface PlanterArc {id:string;centerZ:number;start:number;end:number;doorAngle:number; }
export const TEACHING_C_PLANTER_ARCS=[
  {id:"north",centerZ:TEACHING_C_ORIGIN.z-halfStraight,start:Math.PI/2,end:Math.PI*1.5,doorAngle:Math.PI/2+6.5*Math.PI/8},
  {id:"south",centerZ:TEACHING_C_ORIGIN.z+halfStraight,start:-Math.PI/2,end:Math.PI/2,doorAngle:-Math.PI/2+1.5*Math.PI/8},
].reduce<PlanterArc[]>((runs,a)=>runs.concat([
  {...a,id:a.id+"-before-door",end:a.doorAngle-rearGapAngle},
  {...a,id:a.id+"-after-door",start:a.doorAngle+rearGapAngle},
]),[]);
export function teachingCPlanterArcPoint(centerZ:number,angle:number,radius:number):LandscapePoint {
  return [TEACHING_C_ORIGIN.x-radius*Math.sin(angle),centerZ+radius*Math.cos(angle)];
}
interface CurvedPlanter {id:string;centerZ:number;start:number;end:number;capStart:boolean;capEnd:boolean;polygon:LandscapePolygon; }
export const TEACHING_C_CURVED_PLANTERS=TEACHING_C_PLANTER_ARCS.reduce<CurvedPlanter[]>((segments,a)=>{
  const count=Math.ceil((a.end-a.start)*TEACHING_C_PLANTER_INNER_RADIUS/.8);
  return segments.concat(Array.from({length:count},(_,i)=>{
    const start=a.start+(a.end-a.start)*i/count,end=a.start+(a.end-a.start)*(i+1)/count,
      inner=TEACHING_C_PLANTER_INNER_RADIUS,outer=inner+TEACHING_C_LANDSCAPE_SPEC.planterWidthM;
    return {id:`${a.id}-${i}`,centerZ:a.centerZ,start,end,capStart:i===0,capEnd:i===count-1,
      polygon:[teachingCPlanterArcPoint(a.centerZ,start,inner),teachingCPlanterArcPoint(a.centerZ,start,outer),
        teachingCPlanterArcPoint(a.centerZ,end,outer),teachingCPlanterArcPoint(a.centerZ,end,inner)]};
  }));
},[]);
export const TEACHING_C_CURVED_PLANTER_SHRUBS=TEACHING_C_PLANTER_ARCS.reduce<Array<{point:LandscapePoint;seed:number}>>((shrubs,a)=>{
  const r=TEACHING_C_PLANTER_INNER_RADIUS,w=TEACHING_C_LANDSCAPE_SPEC.planterWidthM,margin=.6,
    inset=margin/r,count=Math.max(1,Math.ceil(((a.end-a.start)*r-2*margin)/.58));
  for(let i=0;i<=count;i++)for(const d of [.6,w-.6]){
    const point=teachingCPlanterArcPoint(a.centerZ,a.start+inset+(a.end-a.start-2*inset)*i/count,r+d);
    shrubs.push({point,seed:(i*71+Math.round(d*100))%101});
  }
  return shrubs;
},[]);
const s=TEACHING_C_LANDSCAPE_SPEC,b=TEACHING_C_PLAZA,t=s.grassWidthM,g=s.entranceWidthM,k=g/Math.SQRT2;
// Human-height saplings grow in the western and southern lawn strips, clear of both entrances.
export const TEACHING_C_PLAZA_TREES=[
  ...Array.from({length:4},(_,i)=>({id:`west-${i+1}`,x:b.west+t/2,
    z:b.north+7.5+i*(b.south-b.north-10.5)/3,heightM:1.78+i*.035,crownRadiusM:.68})),
  ...[5.9,10.7,15.5,20.3,25.1,29.9,34.7].map((dx,i)=>({id:`south-${i+1}`,x:b.west+dx,z:b.south-t/2,heightM:1.77+(i%4)*.04,crownRadiusM:.68})),
];
export const landscapeRectangle=(r:Bounds2D):LandscapePolygon=>[
  [r.west,r.north],[r.east,r.north],[r.east,r.south],[r.west,r.south],
];
export const TEACHING_C_PLAZA_INNER:Bounds2D={west:b.west+t,east:b.east-t,north:b.north+t,south:b.south-t};
export const TEACHING_C_PLAZA_ENTRANCES:LandscapePolygon[]=[
  [[b.west,b.north],[b.west+k,b.north],[b.west+t+k,b.north+t],[b.west+t,b.north+t+k],[b.west,b.north+k]],
  landscapeRectangle({west:b.east-t-g,east:b.east-t,north:b.south-t,south:b.south}),
];
export const TEACHING_C_LANDSCAPE_DESTINATIONS=[
  {id:"plaza",label:"C楼北侧 · 方砖小空地",x:(b.west+b.east)/2,z:(b.north+b.south)/2,yaw:180},
  {id:"planters",label:"C楼西侧 · 绿叶花池与正门",x:TEACHING_C_WEST-5.4,z:TEACHING_C_ORIGIN.z,yaw:90},
];

export function landscapePolygonArea(p:LandscapePolygon):number {
  return Math.abs(p.reduce((a,v,i)=>{const q=p[(i+1)%p.length];return a+v[0]*q[1]-q[0]*v[1];},0))/2;
}
function clipEdge(p:LandscapePolygon,a:LandscapePoint,b:LandscapePoint,inside:boolean):LandscapePolygon {
  if(Math.hypot(b[0]-a[0],b[1]-a[1])<1e-9)return inside?p:[];
  const out:LandscapePolygon=[],cross=(v:LandscapePoint)=>(b[0]-a[0])*(v[1]-a[1])-(b[1]-a[1])*(v[0]-a[0]);
  for(let i=0;i<p.length;i++){
    const v=p[i],q=p[(i+1)%p.length],dv=cross(v),dq=cross(q),iv=inside?dv>=0:dv<=0,iq=inside?dq>=0:dq<=0;
    if(iv)out.push(v);
    if(iv!==iq){const r=dv/(dv-dq);out.push([v[0]+(q[0]-v[0])*r,v[1]+(q[1]-v[1])*r]);}
  }
  return out.filter((v,i)=>Math.hypot(v[0]-out[(i+out.length-1)%out.length][0],v[1]-out[(i+out.length-1)%out.length][1])>1e-9);
}
export function clipLandscapePolygon(p:LandscapePolygon,cut:LandscapePolygon):LandscapePolygon {
  let result=p;
  for(let i=0;i<cut.length&&result.length;i++)result=clipEdge(result,cut[i],cut[(i+1)%cut.length],true);
  return result;
}
function subtract(p:LandscapePolygon,cut:LandscapePolygon):LandscapePolygon[] {
  const out:LandscapePolygon[]=[];let pending=p;
  for(let i=0;i<cut.length&&pending.length;i++){
    const a=cut[i],b=cut[(i+1)%cut.length],piece=clipEdge(pending,a,b,false);
    if(landscapePolygonArea(piece)>1e-8)out.push(piece);
    pending=clipEdge(pending,a,b,true);
  }
  return out;
}
export const TEACHING_C_PAVING_POLYGONS=[landscapeRectangle(TEACHING_C_PLAZA_INNER),...TEACHING_C_PLAZA_ENTRANCES]
  .reduce<LandscapePolygon[]>((regions,p)=>{
    let pieces=[p];
    for(const existing of regions)pieces=pieces.reduce<LandscapePolygon[]>((out,q)=>out.concat(subtract(q,existing)),[]);
    return regions.concat(pieces);
  },[]);
export const TEACHING_C_GRASS_POLYGONS=TEACHING_C_PAVING_POLYGONS.reduce<LandscapePolygon[]>(
  (regions,cut)=>regions.reduce<LandscapePolygon[]>((out,p)=>out.concat(subtract(p,cut)),[]),[landscapeRectangle(b)]);
const mesh=():LandscapeMesh=>({positions:[],normals:[],indices:[]});
function emit(m:LandscapeMesh,p:LandscapePolygon):void {
  if(landscapePolygonArea(p)<1e-8)return;
  const n=m.positions.length/3;
  for(const [x,z]of p){m.positions.push(x,s.groundY,z);m.normals.push(0,1,0);}
  for(let i=1;i<p.length-1;i++)m.indices.push(n,n+i+1,n+i);
}
// Grout occupies the gaps between tiles instead of overlapping their top faces.
// Grass, tiles and joints partition the plaza at exactly y=0, with no platform or curb.
export function createTeachingCLandscapeSurfaces():Record<"grass"|"tile"|"tileLight"|"tileDark"|"joint",LandscapeMesh> {
  const result={grass:mesh(),tile:mesh(),tileLight:mesh(),tileDark:mesh(),joint:mesh()};
  for(const p of TEACHING_C_GRASS_POLYGONS)emit(result.grass,p);
  for(let ix=0;b.west+ix*s.tileSizeM<b.east;ix++)for(let iz=0;b.north+iz*s.tileSizeM<b.south;iz++){
    const x=b.west+ix*s.tileSizeM,z=b.north+iz*s.tileSizeM,h=s.jointWidthM/2;
    const cell=landscapeRectangle({west:x,east:Math.min(x+s.tileSizeM,b.east),north:z,south:Math.min(z+s.tileSizeM,b.south)});
    const tile=landscapeRectangle({west:x+h,east:x+s.tileSizeM-h,north:z+h,south:z+s.tileSizeM-h});
    for(const region of TEACHING_C_PAVING_POLYGONS){
      const p=clipLandscapePolygon(cell,region);if(landscapePolygonArea(p)<1e-8)continue;
      const tone=(ix*17+iz*7)%11;
      emit(tone<2?result.tileLight:tone===2?result.tileDark:result.tile,clipLandscapePolygon(p,tile));
      for(const joint of subtract(p,tile))emit(result.joint,joint);
    }
  }
  return result;
}

export function createTeachingCLandscapeMapElements():string {
  const polygon=(p:LandscapePolygon,fill:string)=>`<polygon points="${p.map(p=>p.join(',')).join(' ')}" fill="${fill}"/>`;
  const r=b,size=s.tileSizeM;
  return `<g data-teaching-c-landscape><defs><pattern id="c-plaza-tiles" x="${r.west}" y="${r.north}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="${s.colors.tile}"/><path d="M0,${size}V0H${size}" fill="none" stroke="${s.colors.joint}" stroke-width=".035"/></pattern></defs>${TEACHING_C_GRASS_POLYGONS.map(p=>polygon(p,s.colors.grass)).join('')}${TEACHING_C_PAVING_POLYGONS.map(p=>polygon(p,'url(#c-plaza-tiles)')).join('')}${TEACHING_C_PLANTERS.map(p=>`<rect x="${p.west}" y="${p.north}" width="${p.east-p.west}" height="${p.south-p.north}" fill="${s.colors.leaf}" stroke="${s.colors.planter}" stroke-width=".25"/>`).join('')}${TEACHING_C_CURVED_PLANTERS.map(p=>polygon(p.polygon,s.colors.leaf)).join('')}${TEACHING_C_PLAZA_TREES.map(p=>`<circle cx="${p.x}" cy="${p.z}" r="${p.crownRadiusM}" fill="${s.colors.leaf}" stroke="${s.colors.bark}" stroke-width=".08"/>`).join('')}</g>`;
}
