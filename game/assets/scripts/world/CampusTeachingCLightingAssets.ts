import {resources,Texture2D,warn}from'cc';
interface LightingMaps{transfer:Texture2D;reflection:Texture2D;normal:Texture2D;}
let pending:Promise<LightingMaps|null>|null=null;
/** Shared optional maps: a failed load leaves the previous PBR path usable. */
export function loadTeachingCLighting():Promise<LightingMaps|null>{
 if(!pending)pending=Promise.all(['DaylightTransfer','LocalReflectionPigment','LocalReflectionNormal'].map(name=>new Promise<Texture2D>((resolve,reject)=>resources.load(`art/TeachingCEntrance/${name}/texture`,Texture2D,(e,a)=>e?reject(e):resolve(a))))).then(([transfer,reflection,normal])=>{
  for(const t of [transfer,reflection,normal])t.setWrapMode(Texture2D.WrapMode.CLAMP_TO_EDGE,Texture2D.WrapMode.CLAMP_TO_EDGE);
  return{transfer,reflection,normal};
 }).catch(error=>{warn('C sky transfer unavailable; retaining previous room lighting.',error);return null;});
 return pending;
}
