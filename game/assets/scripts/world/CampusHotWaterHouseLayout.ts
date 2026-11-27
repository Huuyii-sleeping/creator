import {type Bounds2D} from "./CourtLayout";

// User-marked site north of Teaching A; dimensions are scene estimates.
export const HOT_WATER_HOUSE_SPEC={widthM:6.5,depthM:12,wallM:.18,wallHeightM:3.2,
  doorWidthM:1.5,doorHeightM:2.3,roofRiseM:.7,roofOverhangM:.3,
  tapHeightM:1.17,troughHeightM:.8,
  colors:{wall:"#d6c184",trim:"#ebe6d5",roof:"#89918c",frame:"#eeeae0",glass:"#b9d0d5",
    door:"#b99b62",metal:"#a6b5b6",dark:"#4f6568",tile:"#dce2dc",basin:"#879f9e",red:"#a75b48"}} as const;
export const HOT_WATER_HOUSE_BOUNDS:Bounds2D={west:19,east:25.5,north:-200.5,south:-188.5};
export const HOT_WATER_HOUSE_ORIGIN={x:HOT_WATER_HOUSE_BOUNDS.west,z:HOT_WATER_HOUSE_BOUNDS.north};
export const hotWaterHouseWorld=(p:{x:number;y:number;z:number})=>({x:p.x+HOT_WATER_HOUSE_ORIGIN.x,y:p.y,z:p.z+HOT_WATER_HOUSE_ORIGIN.z});
export type HotWaterHouseMaterial=keyof typeof HOT_WATER_HOUSE_SPEC.colors;
export interface HotWaterHouseBox {name:string;position:[number,number,number];size:[number,number,number];material:HotWaterHouseMaterial;collision:boolean;visual?:boolean;}
export const HOT_WATER_HOUSE_BOXES:HotWaterHouseBox[]=[];
const s=HOT_WATER_HOUSE_SPEC;
const box=(name:string,position:HotWaterHouseBox['position'],size:HotWaterHouseBox['size'],material:HotWaterHouseMaterial,collision=true)=>HOT_WATER_HOUSE_BOXES.push({name:`HotWaterHouse-${name}`,position,size,material,collision});
// Walls have actual door/window openings. Floor uses the existing continuous campus ground.
function wall(name:string,axis:'x'|'z',at:number,length:number,openings:Array<{center:number;width:number;bottom:number;top:number}>):void {
  const emit=(id:string,lo:number,hi:number,bottom:number,top:number,material:HotWaterHouseMaterial='wall',thickness:number=s.wallM)=>{
    if(hi-lo<1e-6||top-bottom<1e-6)return;
    box(`${name}-${id}`,axis==='x'?[(lo+hi)/2,(bottom+top)/2,at]:[at,(bottom+top)/2,(lo+hi)/2],axis==='x'?[hi-lo,top-bottom,thickness]:[thickness,top-bottom,hi-lo],material);
  };
  let from=0;
  for(const [i,o]of openings.sort((a,b)=>a.center-b.center).entries()){
    const lo=o.center-o.width/2,hi=o.center+o.width/2;
    emit(`solid-${i}`,from,lo,0,s.wallHeightM);emit(`sill-${i}`,lo,hi,0,o.bottom);emit(`head-${i}`,lo,hi,o.top,s.wallHeightM);
    if(o.bottom>0){
      emit(`glass-${i}`,lo,hi,o.bottom,o.top,'glass',.025);
      for(const u of [lo,hi,o.center])emit(`frame-${i}-${u}`,u-.035,u+.035,o.bottom-.04,o.top+.04,'frame',.1);
      for(const y of [o.bottom,o.top])emit(`rail-${i}-${y}`,lo-.04,hi+.04,y-.035,y+.035,'frame',.1);
    }
    from=hi;
  }
  emit('last',from,length,0,s.wallHeightM);
}
const window=(center:number,width=1.6)=>({center,width,bottom:1.35,top:2.55});
wall('North','x',s.wallM/2,s.widthM,[window(s.widthM/2,2)]);
wall('South','x',s.depthM-s.wallM/2,s.widthM,[window(1.05,1.2),{center:s.widthM/2,width:s.doorWidthM,bottom:0,top:s.doorHeightM},window(s.widthM-1.05,1.2)]);
wall('West','z',s.wallM/2,s.depthM,[window(3.1,2.2),window(8.8,2.2)]);
wall('East','z',s.widthM-s.wallM/2,s.depthM,[window(2,1.5),window(10,1.5)]);
for(const x of [.14,s.widthM-.14])for(const z of [.14,s.depthM-.14])box(`Corner-${x}-${z}`,[x,1.6,z],[.28,3.2,.28],'trim',false);
box('BaseNorth',[s.widthM/2,.14,.04],[s.widthM,.28,.12],'trim',false);
for(const x of [1.25,s.widthM-1.25])box(`BaseSouth-${x}`,[x,.14,s.depthM-.04],[2.5,.28,.12],'trim',false);
for(const x of [.04,s.widthM-.04])box(`BaseSide-${x}`,[x,.14,s.depthM/2],[.12,.28,s.depthM],'trim',false);
for(const x of [s.widthM/2-s.doorWidthM/2-.035,s.widthM/2+s.doorWidthM/2+.035])box(`DoorJamb-${x}`,[x,1.16,s.depthM-.12],[.09,2.32,.25],'frame');
box('DoorHeader',[s.widthM/2,2.34,s.depthM-.12],[s.doorWidthM+.18,.1,.25],'frame');
// Door leaf stands fully open inside the room and clears the entrance capsule.
box('OpenDoor',[s.widthM/2-s.doorWidthM/2-.06,1.12,s.depthM-.18-s.doorWidthM/2],[.075,2.24,s.doorWidthM],'door');
box('DoorHandle',[s.widthM/2-s.doorWidthM/2-.12,1.05,s.depthM-1.42],[.08,.045,.2],'dark',false);
box('RoofCeiling',[s.widthM/2,3.18,s.depthM/2],[s.widthM,.12,s.depthM],'trim');
// East facade: shared splashback, a long open trough and five outward-facing hot-water taps.
export const HOT_WATER_HOUSE_TAPS=Array.from({length:5},(_,i)=>({x:s.widthM+.28,y:s.tapHeightM,z:4+i}));
box('Splashback',[s.widthM+.025,.95,6],[.09,1.65,6.4],'tile');
box('TroughBottom',[s.widthM+.56,.58,6],[.94,.12,6.4],'basin');
box('TroughFront',[s.widthM+1,.72,6],[.12,.28,6.4],'tile');
for(const z of [2.85,9.15])box(`TroughEnd-${z}`,[s.widthM+.56,.72,z],[.94,.28,.12],'tile');
for(const z of [3.2,6,8.8])box(`TroughLeg-${z}`,[s.widthM+.52,.28,z],[.18,.56,.18],'metal');
box('Drain',[s.widthM+.5,.645,6],[.12,.015,.2],'dark',false);
box('TapCanopy',[s.widthM+.65,2.7,6],[1.5,.12,7],'roof');
box('TapSign',[s.widthM+.09,2.03,6],[.12,.35,2.8],'dark',false);
for(let i=0;i<HOT_WATER_HOUSE_TAPS.length;i++)box(`TapHotMark-${i}`,[s.widthM+.11,1.4,HOT_WATER_HOUSE_TAPS[i].z],[.045,.09,.09],'red',false);
HOT_WATER_HOUSE_BOXES.push({name:'HotWaterHouse-ServiceTank',position:[1.2,1.1,2],size:[1.1,2.1,1.1],material:'metal',collision:true,visual:false});
export const HOT_WATER_HOUSE_DESTINATIONS=[
  {id:'east-taps',label:'热水房 · 东墙接水处',x:s.widthM+1.8,y:0,z:6,yaw:270},
  {id:'south-door',label:'热水房 · 南门',x:s.widthM/2,y:0,z:s.depthM+1.2,yaw:0},
];
export function createHotWaterHouseMapElements():string {
  const b=HOT_WATER_HOUSE_BOUNDS;
  return `<g aria-label="一层热水房，南门，东墙热水龙头"><rect x="${b.west}" y="${b.north}" width="${s.widthM}" height="${s.depthM}" fill="${s.colors.wall}" stroke="#8e774a" stroke-width=".22"/><path d="M${b.west+s.widthM/2},${b.north}V${b.south}" stroke="${s.colors.roof}" stroke-width=".35"/><path d="M${b.west+s.widthM/2-.75},${b.south}h1.5" stroke="#fff" stroke-width=".55"/><rect x="${b.east+.1}" y="${b.north+2.8}" width="1" height="6.4" fill="${s.colors.basin}"/>${HOT_WATER_HOUSE_TAPS.map(p=>`<path d="M${b.east},${b.north+p.z}h.6" stroke="${s.colors.dark}" stroke-width=".22"/>`).join('')}</g>`;
}
