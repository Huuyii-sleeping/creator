import {type Bounds2D} from "./CourtLayout";
import {OFFICE_D_FOOTPRINT} from "./CampusOfficeDLayout";
import {ROUND_PLANTER_LAYOUT} from "./CampusRoundPlanterLayout";
import {subtractGroundRegions} from "./GroundSurfaceGeometry";
import {type IndexedGeometry} from "./MeshGeometryChunks";

// Approved narrow garden north of Office D's west entrance. All surfaces stay at grade.
export const OFFICE_D_GARDEN_SPEC={widthM:7.2,depthM:16,pathWidthM:1.1,wallFaceOffsetM:.12,groundY:0,
  stoneReliefM:.006,tableHeightM:.78,stoolHeightM:.46,
  colors:{grass:"#829f68",bedding:"#b6b2a3",pebbleGray:"#a7ada5",pebbleLight:"#d3d1c3",
    pebbleBrown:"#b6aa91",pebbleDark:"#7e8981",stone:"#bdc2b5",leaf:"#678951",
    leafLight:"#779b5f",leafDark:"#547844",flowerPink:"#bf8f94",flowerYellow:"#d6bc74"}};
const s=OFFICE_D_GARDEN_SPEC;
const gardenNorth=OFFICE_D_FOOTPRINT.north+.8;
// User's red/green annotation: plant right up to D's exterior wall face;
// keep the through road on the west, between the garden and the round planter.
// The footprint follows wall centres, so .12m accounts for its masonry thickness.
const gardenEast=OFFICE_D_FOOTPRINT.west-s.wallFaceOffsetM;
const gardenWest=gardenEast-s.widthM;
export const OFFICE_D_GARDEN_BOUNDS:Bounds2D={west:gardenWest,east:gardenWest+s.widthM,
  north:gardenNorth,south:gardenNorth+s.depthM};
export const OFFICE_D_GARDEN_ROUND_PAVING=subtractGroundRegions(ROUND_PLANTER_LAYOUT.groundSections,[OFFICE_D_GARDEN_BOUNDS]);
export type GardenPoint=[number,number];
const point=(x:number,z:number):GardenPoint=>[x*s.widthM/7.5,z];
// These line and quadratic commands match the confirmed concept drawing.
type Command=["M"|"L",number,number]|["Q",number,number,number,number];
const commands:Command[][]=[
  [["M",3.8,0],["L",3.8,1.15],["Q",3.8,1.7,3.1,2.2],["L",1.65,3.7],["Q",1.3,4.1,1.6,4.8],["L",3.75,8]],
  [["M",7.5,3.1],["L",5.85,3.1],["Q",5.4,3.1,5.1,3.6],["L",3.75,5.5],["L",1.65,6.9],["L",0,6.9]],
  [["M",3.75,5.5],["L",5.9,6.75],["Q",6.35,7.1,6.1,7.8],["L",5.75,9.15],["L",3.75,10.5],["L",1.6,9.3],["Q",1.2,9,1.45,8.4],["L",1.65,6.9]],
  [["M",3.75,8],["L",3.75,10.5],["L",2.45,12.1],["Q",2.1,12.6,2.65,13.1],["L",4.9,14.7],["L",4.9,16]],
  [["M",7.5,11.8],["L",5.6,11.8],["Q",5,11.8,4.65,12.3],["L",2.65,13.1],["L",0,14.5]],
];
export const OFFICE_D_GARDEN_PATHS:GardenPoint[][]=commands.map(route=>{
  const points:GardenPoint[]=[];
  for(const c of route){
    if(c[0]!=="Q")points.push(point(c[1],c[2]));
    else {
      const a=points[points.length-1],b=point(c[1],c[2]),end=point(c[3],c[4]);
      for(let i=1;i<=10;i++){const t=i/10,u=1-t;points.push([u*u*a[0]+2*u*t*b[0]+t*t*end[0],u*u*a[1]+2*u*t*b[1]+t*t*end[1]]);}
    }
  }return points;
});
export const OFFICE_D_GARDEN_CENTER=point(3.75,8);
export const OFFICE_D_GARDEN_STOOLS=[[3.75,6.9],[4.85,8],[3.75,9.1],[2.65,8]].map(([x,z])=>point(x,z));
export const OFFICE_D_GARDEN_SHRUBS=[[.65,1.15,.38],[6.7,1.15,.4],[.6,5.6,.33],[6.9,5.1,.32],
  [.55,10.9,.38],[6.85,14.6,.4],[1.1,15.25,.28]].map(([x,z,r],i)=>({point:point(x,z),radius:r,height:.6+(i%3)*.08}));
export const officeDGardenWorld=([x,z]:GardenPoint)=>({x:OFFICE_D_GARDEN_BOUNDS.west+x,z:OFFICE_D_GARDEN_BOUNDS.north+z});
// Positive inside the connected paving network, negative in planted islands.
export function officeDGardenPathField(x:number,z:number):number {
  let field=1.65-Math.hypot(x-OFFICE_D_GARDEN_CENTER[0],z-8);
  for(const route of OFFICE_D_GARDEN_PATHS)for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    field=Math.max(field,s.pathWidthM/2-Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
  }return field;
}
const empty=():IndexedGeometry=>({positions:[],indices:[]});
function emit(g:IndexedGeometry,p:GardenPoint[],y=0):void {
  if(p.length<3)return;
  const base=g.positions.length/3;
  for(const [x,z]of p)g.positions.push(x,y,z);
  for(let i=1;i<p.length-1;i++)g.indices.push(base,base+i+1,base+i);
}
function clipField(p:GardenPoint[],inside:boolean):GardenPoint[] {
  const out:GardenPoint[]=[];
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],fa=officeDGardenPathField(...a),fb=officeDGardenPathField(...b),
      ia=inside?fa>=0:fa<0,ib=inside?fb>=0:fb<0;
    if(ia)out.push(a);
    if(ia!==ib){const t=fa/(fa-fb);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
  }return out;
}
export function createOfficeDGardenGround():Record<"grass"|"bedding",IndexedGeometry>{
  const result={grass:empty(),bedding:empty()},span=.2;
  // Both sides of each clipped triangle share the same boundary and y=0, with no overlapping apron.
  for(let x=0;x<s.widthM-1e-8;x+=span)for(let z=0;z<s.depthM-1e-8;z+=span){
    const e=Math.min(x+span,s.widthM),south=Math.min(z+span,s.depthM);
    for(const p of [[[x,z],[e,z],[e,south]],[[x,z],[e,south],[x,south]]] as GardenPoint[][]){
      emit(result.bedding,clipField(p,true));emit(result.grass,clipField(p,false));
    }
  }return result;
}
export interface InsetPebble {x:number;z:number;rx:number;rz:number;angle:number;tone:number;}
export function createOfficeDGardenPebbles():InsetPebble[]{
  const out:InsetPebble[]=[];let state=97531;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  for(let row=0;row<Math.ceil(s.depthM/.145);row++)for(let col=0;col<Math.ceil(s.widthM/.17);col++){
    const x=.08+col*.17+(row%2)*.075+(rand()-.5)*.018,z=.07+row*.145+(rand()-.5)*.02,
      rx=.048+rand()*.022,rz=.034+rand()*.016,angle=rand()*Math.PI,tone=Math.floor(rand()*4),r=Math.max(rx,rz);
    if(x-r<0||x+r>s.widthM||z-r<0||z+r>s.depthM||officeDGardenPathField(x,z)<r+.018)continue;
    out.push({x,z,rx,rz,angle,tone});
  }return out;
}
export function createOfficeDGardenPebbleMeshes():IndexedGeometry[]{
  const batches=Array.from({length:4},empty);
  for(const p of createOfficeDGardenPebbles()){
    const g=batches[p.tone],base=g.positions.length/3,sides=10,ca=Math.cos(p.angle),sa=Math.sin(p.angle);
    // Embedded stones reveal a gently rounded top only, at most six millimetres above the bedding.
    g.positions.push(p.x,s.stoneReliefM,p.z);
    for(let ring=0;ring<2;ring++)for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides,rx=p.rx*(ring?.98:.62),rz=p.rz*(ring?.98:.62),dx=rx*Math.cos(a),dz=rz*Math.sin(a);
      g.positions.push(p.x+ca*dx-sa*dz,ring?.001:.0045,p.z+sa*dx+ca*dz);
    }
    for(let i=0;i<sides;i++){
      const a=base+1+i,b=base+1+(i+1)%sides,c=a+sides,d=b+sides;
      g.indices.push(base,b,a,a,b,c,b,d,c);
    }
  }return batches;
}
export function createOfficeDGardenMapElements():string {
  const b=OFFICE_D_GARDEN_BOUNDS,c=OFFICE_D_GARDEN_CENTER;
  return `<g aria-label="D楼西侧小花园，鹅卵石路与石桌石凳" transform="translate(${b.west} ${b.north})"><rect width="${s.widthM}" height="${s.depthM}" fill="${s.colors.grass}"/>${OFFICE_D_GARDEN_PATHS.map(route=>`<path d="${route.map(([x,z],i)=>`${i?'L':'M'}${x},${z}`).join(' ')}" fill="none" stroke="${s.colors.bedding}" stroke-width="${s.pathWidthM}" stroke-linejoin="round"/>`).join('')}<circle cx="${c[0]}" cy="${c[1]}" r="1.65" fill="${s.colors.bedding}"/>${OFFICE_D_GARDEN_STOOLS.map(([x,z])=>`<circle cx="${x}" cy="${z}" r=".27" fill="${s.colors.stone}"/>`).join('')}<circle cx="${c[0]}" cy="${c[1]}" r=".55" fill="${s.colors.stone}" stroke="#778579" stroke-width=".1"/></g>`;
}
