import {type Bounds2D} from "./CourtLayout";
import {type TeachingVec} from "./CampusTeachingAGeometry";
import {EAST_BOUNDARY_INNER_X} from "./CampusEastBoundaryLayout";
import {TEACHING_C_ORIGIN,TEACHING_C_SPEC} from "./CampusTeachingCSiteLayout";

// Keep the southern three approved tables; remove the two northernmost tables.
export const TABLE_TENNIS_SPEC={count:3,lengthM:2.74,widthM:1.525,heightM:.76,topThicknessM:.045,
  netHeightM:.1525,wallOffsetM:3,playWidthM:4.5,playLengthM:7,
  colors:{top:"#307bb1",line:"#f2f1e7",metal:"#4c626a",net:"#647c83",netBand:"#deded4"}} as const;
export type TableTennisMaterial=keyof typeof TABLE_TENNIS_SPEC.colors;
const s=TABLE_TENNIS_SPEC;
// Retain the approved positions relative to C when its campus placement changes.
export const TABLE_TENNIS_SPACING_M=(TEACHING_C_SPEC.straightLengthM/2+10)/4;
export const TABLE_TENNIS_SOUTH_LIMIT_Z=TEACHING_C_ORIGIN.z+TEACHING_C_SPEC.straightLengthM/4+15.5;
export const TABLE_TENNIS_TABLES=Array.from({length:s.count},(_,i)=>({id:i+1,x:EAST_BOUNDARY_INNER_X-s.wallOffsetM,
  z:TABLE_TENNIS_SOUTH_LIMIT_Z-s.playLengthM/2-(s.count-1-i)*TABLE_TENNIS_SPACING_M}));
export function tableTennisPlayBounds(t:typeof TABLE_TENNIS_TABLES[number]):Bounds2D {
  return {west:t.x-s.playWidthM/2,east:t.x+s.playWidthM/2,north:t.z-s.playLengthM/2,south:t.z+s.playLengthM/2};
}
export interface TableTennisPart {name:string;position:TeachingVec;size:TeachingVec;material:TableTennisMaterial;collision:boolean;}
export function createTableTennisParts():TableTennisPart[] {
  const parts:TableTennisPart[]=[];
  for(const t of TABLE_TENNIS_TABLES){
    const box=(name:string,material:TableTennisMaterial,x:number,y:number,z:number,width:number,height:number,depth:number,collision=false)=>
      parts.push({name:`TableTennis-${t.id}-${name}`,material,position:[t.x+x,y,t.z+z],size:[width,height,depth],collision});
    box('Top','top',0,s.heightM-s.topThicknessM/2,0,s.widthM,s.topThicknessM,s.lengthM,true);
    for(const side of [-1,1]){
      box(`SideLine-${side}`,'line',side*(s.widthM/2-.01),s.heightM+.001,0,.02,.002,s.lengthM);
      box(`EndLine-${side}`,'line',0,s.heightM+.001,side*(s.lengthM/2-.01),s.widthM,.002,.02);
      box(`FrameSide-${side}`,'metal',side*.62,.65,0,.04,.08,2.35,true);
      box(`FrameEnd-${side}`,'metal',0,.65,side*1.15,1.28,.08,.04,true);
      box(`LowerBrace-${side}`,'metal',side*.57,.27,0,.035,.035,2.1);
      for(const end of [-1,1]){
        box(`Leg-${side}-${end}`,'metal',side*.57,.32,end*1.04,.055,.64,.055,true);
        box(`Foot-${side}-${end}`,'metal',side*.57,.0175,end*1.04,.14,.035,.13);
      }
      box(`NetPost-${side}`,'metal',side*(s.widthM/2+.07),s.heightM+s.netHeightM/2,0,.025,s.netHeightM+.025,.025);
    }
    box('CenterLine','line',0,s.heightM+.001,0,.003,.002,s.lengthM);
    // Open wire net: the openings remain visible, without a solid opaque sheet.
    const netWidth=s.widthM+.14,base=s.heightM+.005,top=s.heightM+s.netHeightM;
    for(let i=0;i<=5;i++)box(`NetHorizontal-${i}`,'net',0,base+(top-base)*i/5,0,netWidth,.0018,.002);
    const wires=Math.ceil(netWidth/.035);
    for(let i=0;i<=wires;i++)box(`NetVertical-${i}`,'net',-netWidth/2+netWidth*i/wires,(base+top)/2,0,.0018,top-base,.002);
    box('NetTopBand','netBand',0,top-.006,0,netWidth,.012,.006);
  }
  return parts;
}
export const createTableTennisCollisions=()=>createTableTennisParts().filter(p=>p.collision);
export const TABLE_TENNIS_DESTINATION={id:"table-tennis-east-c",label:"C楼东侧 · 乒乓球区",x:TABLE_TENNIS_TABLES[1].x-3.8,z:TABLE_TENNIS_TABLES[1].z,yaw:90};
export function createTableTennisMapElements():string {
  return `<g data-table-tennis aria-label="C楼东侧三张乒乓球桌，南北对打">${TABLE_TENNIS_TABLES.map(t=>`<g data-table-tennis-table="${t.id}"><rect x="${t.x-s.widthM/2}" y="${t.z-s.lengthM/2}" width="${s.widthM}" height="${s.lengthM}" fill="${s.colors.top}" stroke="${s.colors.line}" stroke-width=".04"/><path d="M${t.x},${t.z-s.lengthM/2}v${s.lengthM}M${t.x-s.widthM/2-.07},${t.z}h${s.widthM+.14}" fill="none" stroke="${s.colors.netBand}" stroke-width=".04"/></g>`).join('')}</g>`;
}
