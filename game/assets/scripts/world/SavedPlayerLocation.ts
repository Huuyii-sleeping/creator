import {type Bounds2D,type SpawnPlacement} from "./CourtLayout";
import {CAMERA_FOLLOW_TUNING} from "../player/CameraFollowState";

export const PLAYER_LOCATION_KEY="campus-player-location-v1";
export interface SavedPlayerLocation {
  version:1;
  position:SpawnPlacement;
  view:{yawDeg:number;pitchDeg:number};
  savedAt:number;
}
export interface LocationStorage {getItem(key:string):string|null;setItem(key:string,value:string):void;}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const yaw=(n:number):number=>((n%360)+360)%360;

export function readSavedPlayerLocation(value:unknown,bounds:Bounds2D):SavedPlayerLocation|null {
  if(!object(value)||value.version!==1||!object(value.position)||!object(value.view))return null;
  const p=value.position,v=value.view;
  const {x,y,z,yawDeg}=p,viewYaw=v.yawDeg,pitch=v.pitchDeg,time=value.savedAt;
  if(typeof x!=="number"||typeof y!=="number"||typeof z!=="number"||typeof yawDeg!=="number"||
    typeof viewYaw!=="number"||typeof pitch!=="number"||typeof time!=="number")return null;
  if(![x,y,z,yawDeg,viewYaw,pitch,time].every(Number.isFinite)||time<0||y<-3||y>100)return null;
  if(x<bounds.west||x>bounds.east||z<bounds.north||z>bounds.south||yawDeg<0||yawDeg>=360||viewYaw<0||viewYaw>=360)return null;
  if(pitch<CAMERA_FOLLOW_TUNING.minPitchDeg||pitch>CAMERA_FOLLOW_TUNING.maxPitchDeg)return null;
  return {version:1,position:{x,y,z,yawDeg},view:{yawDeg:viewYaw,pitchDeg:pitch},savedAt:time};
}
export function createSavedPlayerLocation(position:SpawnPlacement,view:SavedPlayerLocation["view"],time:number,bounds:Bounds2D):SavedPlayerLocation|null {
  return readSavedPlayerLocation({version:1,position:{...position,yawDeg:yaw(position.yawDeg)},
    view:{yawDeg:yaw(view.yawDeg),pitchDeg:view.pitchDeg},savedAt:time},bounds);
}
function parse(raw:string|null,bounds:Bounds2D):SavedPlayerLocation|null {
  if(!raw)return null;try{return readSavedPlayerLocation(JSON.parse(raw),bounds);}catch{return null;}
}
export class PlayerLocationStore {
  private readonly local:LocationStorage|null;
  private readonly session:LocationStorage|null;
  public constructor(local:LocationStorage|null,session:LocationStorage|null){this.local=local;this.session=session;}
  public load(bounds:Bounds2D):SavedPlayerLocation|null {
    // A refresh uses this tab's checkpoint; a new tab can use the last local checkpoint.
    for(const storage of [this.session,this.local])try {
      const saved=parse(storage?.getItem(PLAYER_LOCATION_KEY)??null,bounds);if(saved)return saved;
    }catch{/* Storage can be unavailable without preventing play. */}
    return null;
  }
  public save(value:SavedPlayerLocation,bounds:Bounds2D):boolean {
    const record=readSavedPlayerLocation(value,bounds);if(!record)return false;
    const encoded=JSON.stringify(record);let saved=false;
    for(const storage of [this.session,this.local])try {if(storage){storage.setItem(PLAYER_LOCATION_KEY,encoded);saved=true;}}catch{/* Try the other storage area. */}
    return saved;
  }
}
export function isPlayerLocationPersistenceEnabled(search:string):boolean {return !new URLSearchParams(search).has("qa");}

// A consumed location fragment lets an already-running old page enter the new build
// at its current location. It carries only a validated virtual campus placement.
export function savedPlayerLocationFromFragment(fragment:string,bounds:Bounds2D):SavedPlayerLocation|null {
  if(!fragment.startsWith("#resume="))return null;
  try{return parse(decodeURIComponent(fragment.slice(8)),bounds);}catch{return null;}
}
export function playerLocationCandidates(position:SpawnPlacement,bounds:Bounds2D):SpawnPlacement[] {
  const result:SpawnPlacement[]=[{...position}],diagonal=Math.SQRT1_2;
  for(const radius of [.65,1.2,2,3])for(const [x,z]of [[1,0],[-1,0],[0,1],[0,-1],[diagonal,diagonal],[-diagonal,diagonal],[diagonal,-diagonal],[-diagonal,-diagonal]]){
    const p={...position,x:position.x+x*radius,z:position.z+z*radius};
    if(p.x>=bounds.west&&p.x<=bounds.east&&p.z>=bounds.north&&p.z<=bounds.south)result.push(p);
  }
  return result;
}
