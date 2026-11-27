import {appendTeachingMesh,emptyTeachingMesh,teachingBox,type TeachingMesh} from "./CampusTeachingAGeometry";
import {createTableTennisParts,type TableTennisMaterial} from "./CampusTableTennisLayout";
export function createTableTennisGeometry():Map<TableTennisMaterial,TeachingMesh> {
  const batches=new Map<TableTennisMaterial,TeachingMesh>();
  for(const p of createTableTennisParts()){
    let mesh=batches.get(p.material);
    if(!mesh){mesh=emptyTeachingMesh();batches.set(p.material,mesh);}
    appendTeachingMesh(mesh,teachingBox(p.position,p.size));
  }
  return batches;
}
