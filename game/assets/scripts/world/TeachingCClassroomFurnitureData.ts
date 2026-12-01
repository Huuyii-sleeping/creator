/** Only the approved 1S08 sample is replaced. Names match the GLB exporter. */
export const CLASSROOM_V4_REMOVED_BATCHES=["board","chair","frame","metal","screen","screenText","wood"].map(key=>`ClassroomInterior_1S08_${key}`);
export interface FurnitureBox {name:string;center:[number,number,number];size:[number,number,number];}
export interface FurnitureManifest {version:number;room:string;removedBatches:string[];boxes:FurnitureBox[];batches:number;vertices:number;modelSha256:string;}
export function validateFurnitureManifest(value:unknown):FurnitureManifest {
  const data=value as FurnitureManifest;
  if(!data||data.version!==1||data.room!=="1S08"||!Array.isArray(data.removedBatches)||
    data.removedBatches.length!==CLASSROOM_V4_REMOVED_BATCHES.length||
    !CLASSROOM_V4_REMOVED_BATCHES.every(name=>data.removedBatches.indexOf(name)>=0)||
    !Array.isArray(data.boxes)||data.boxes.length<100||data.boxes.length>1000)
    throw new Error("Invalid 1S08 furniture manifest");
  for(const box of data.boxes){
    if(!box||typeof box.name!=="string"||!Array.isArray(box.center)||box.center.length!==3||!Array.isArray(box.size)||box.size.length!==3||
      !box.center.every(Number.isFinite)||!box.size.every(v=>Number.isFinite(v)&&v>0&&v<6)||
      box.center[0]<24||box.center[0]>32.5||box.center[1]<.3||box.center[1]>3||box.center[2]<14.9||box.center[2]>24.1)
      throw new Error("Invalid 1S08 furniture collision box");
  }
  return data;
}
/** Leg hardware is below the capsule contact region. Top, shelf, seat and back
 * boxes block walking through furniture without creating hundreds of bodies. */
export function furnitureGameplayBoxes(data:FurnitureManifest):FurnitureBox[] {
  return data.boxes.filter(box=>/desk \d+ timber top|desk book shelf|chair \d+ shaped seat|chair \d+ curved plywood back|chalkboard timber backing|continuous chalk trough|teacher desk top|lectern (front modesty panel|shelf|steel side)/.test(box.name));
}
