import {appendTeachingMesh,emptyTeachingMesh,teachingBeam,teachingBox,teachingFace,type TeachingMesh,type TeachingVec} from "./CampusTeachingAGeometry";
import {HOT_WATER_HOUSE_SPEC as s,HOT_WATER_HOUSE_BOXES,HOT_WATER_HOUSE_TAPS,type HotWaterHouseMaterial} from "./CampusHotWaterHouseLayout";
export function createHotWaterHouseGeometry():Map<HotWaterHouseMaterial,TeachingMesh> {
  const batches=new Map<HotWaterHouseMaterial,TeachingMesh>();
  const add=(key:HotWaterHouseMaterial,mesh:TeachingMesh)=>{let target=batches.get(key);if(!target){target=emptyTeachingMesh();batches.set(key,target);}appendTeachingMesh(target,mesh);};
  const beam=(key:HotWaterHouseMaterial,a:TeachingVec,b:TeachingVec,r:number)=>add(key,teachingBeam(a,b,r));
  for(const b of HOT_WATER_HOUSE_BOXES.filter(b=>b.visual!==false))add(b.material,teachingBox(b.position,b.size));
  const roof=emptyTeachingMesh(),w=s.widthM,d=s.depthM,o=s.roofOverhangM,h=s.wallHeightM,r=h+s.roofRiseM;
  const front:TeachingVec[]=[[-o,h,-o],[w/2,r,-o],[w+o,h,-o]];
  const back:TeachingVec[]=front.map(([x,y])=>[x,y,d+o]);
  teachingFace(roof,front);teachingFace(roof,[...back].reverse());
  for(let i=0;i<3;i++)teachingFace(roof,[front[i],back[i],back[(i+1)%3],front[(i+1)%3]]);
  add('roof',roof);
  // Slim metal roof seams and light eaves match the campus utility buildings.
  for(let z=-o;z<=d+o;z+=.6){
    beam('roof',[-o,h+.015,z],[w/2,r+.015,z],.014);beam('roof',[w/2,r+.015,z],[w+o,h+.015,z],.014);
  }
  for(const x of [-o,w+o])beam('trim',[x,h,-o],[x,h,d+o],.045);
  for(const p of HOT_WATER_HOUSE_TAPS){
    beam('metal',[s.widthM+.06,p.y,p.z],[p.x+.2,p.y,p.z],.032);
    beam('metal',[p.x+.2,p.y,p.z],[p.x+.2,p.y-.15,p.z],.035);
    beam('metal',[p.x,p.y,p.z],[p.x,p.y+.15,p.z],.025);
    beam('dark',[p.x,p.y+.15,p.z-.1],[p.x,p.y+.15,p.z+.1],.024);
  }
  // Simple indoor service tank, visible through the south doorway.
  beam('metal',[1.2,.12,2],[1.2,2.1,2],.55);
  beam('metal',[1.2,1.8,2],[s.widthM-.2,1.8,2],.045);
  beam('metal',[s.widthM-.2,1.8,2],[s.widthM-.2,1.17,8],.045);
  return batches;
}
