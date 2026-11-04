"""Create a writable APFS clone; never overwrite the main game's files or build."""
from pathlib import Path
import json
import re
import sys
import shutil
import subprocess
import uuid

OUT=Path(__file__).resolve().parent
ROOT=OUT.parents[1]/'game'
TARGET=OUT/'preview-project'
TARGET.mkdir(exist_ok=True)
for name in ['assets','library','temp','settings','profiles','build-configs']:
    source=ROOT/name;dest=TARGET/name
    if source.exists() and not dest.exists():
        if sys.platform=='darwin':subprocess.run(['cp','-cR',str(source),str(dest)],check=True)
        else:shutil.copytree(source,dest)
for name in ['package.json','tsconfig.json']:
    if not (TARGET/name).exists():shutil.copyfile(ROOT/name,TARGET/name)
package=json.loads((TARGET/'package.json').read_text());package['name']='campus-teaching-a-isolated-preview';package['uuid']='5c9f8931-ce1e-4c0f-914f-7f6d154d75a9';(TARGET/'package.json').write_text(json.dumps(package,indent=2)+'\n')
for source in (OUT/'package/assets').rglob('*'):
    if source.is_file():
        dest=TARGET/'assets'/source.relative_to(OUT/'package/assets');dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source,dest)
for source in (OUT/'package/assets/scripts').rglob('*.ts'):
    meta=source.with_suffix('.ts.meta')
    if not meta.exists():meta.write_text(json.dumps({'ver':'4.0.24','importer':'typescript','imported':True,'uuid':str(uuid.uuid4()),'files':[],'subMetas':{},'userData':{}},indent=2)+'\n')
    shutil.copyfile(meta,TARGET/'assets/scripts'/meta.relative_to(OUT/'package/assets/scripts'))
boot=TARGET/'assets/scripts/core/GameBootstrap.ts'
text=boot.read_text()
if 'const eastRoot=' in text:
    # Teaching A is still a standalone placement study. Keep the later east-side
    # garden and boiler-room context out of this isolated preview rather than overlap its ground.
    text,count=re.subn(r'    const eastRoot=.*?(?=    const groundRoot=)','',text,count=1,flags=re.S)
    if count!=1:raise RuntimeError('Cannot isolate the newer east-side context')
    text=text.replace('    eastBuilder.bindPlayer(playerNode,playerController);\n','')
    boot.write_text(text)
if 'loadCampusTeachingA' not in text:
    text='import {loadCampusTeachingA} from "../world/TeachingAIntegration";\nimport {CampusTeachingADiagnostics} from "../world/CampusTeachingADiagnostics";\nimport {TEACHING_A_DESTINATIONS,teachingWorld} from "../world/CampusTeachingALayout";\n'+text
    anchor='canteenBuilder.bindPlayer(playerNode,playerController);'
    assert anchor in text
    text=text.replace(anchor,anchor+'''\n    loadCampusTeachingA(scene,playerNode,playerController).then(()=>{
      if(typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("qa")==="teaching-a")this.node.addComponent(CampusTeachingADiagnostics).begin();
      else if(typeof window!=="undefined"&&new URLSearchParams(window.location.search).has("teaching-a")){
        const id=new URLSearchParams(window.location.search).get("view")??"front-outside",p=TEACHING_A_DESTINATIONS.find(p=>p.id===id)??TEACHING_A_DESTINATIONS[0],w=teachingWorld([p.x,p.y,p.z]);
        this.scheduleOnce(()=>{playerController.teleportTo({x:w[0],y:w[1]+.98,z:w[2],yawDeg:p.yaw});cameraController.restoreViewPose(p.yaw,-16);},.3);
      }
    });''')
    boot.write_text(text)
text=boot.read_text()
text=text.replace('loadCampusTeachingA(scene,playerNode,playerController).then(()=>{','loadCampusTeachingA(scene,playerNode,playerController).then(builder=>{\n      if(!builder||!this.isValid)return;')
if 'const teachingReady=' not in text:
    text=text.replace('loadCampusTeachingA(scene,playerNode,playerController).then(builder=>{','const teachingReady=loadCampusTeachingA(scene,playerNode,playerController);\n    teachingReady.then(builder=>{',1)
    text=text.replace('this.node.addComponent(PlayerLocationPersistence).initialize(playerController,cameraController,CAMPUS_WORLD_BOUNDS);','teachingReady.then(builder=>{if(builder&&this.isValid)this.node.addComponent(PlayerLocationPersistence).initialize(playerController,cameraController,CAMPUS_WORLD_BOUNDS);});',1)
boot.write_text(text)
ground=TARGET/'assets/scripts/world/CampusGroundLayout.ts';text=ground.read_text()
text=text.replace('CANTEEN_EAST_BOILER,CANTEEN_EAST_GARDEN,CANTEEN_EAST_ROAD,','')
if 'TEACHING_A_GROUND_BOUNDS' not in text:
    text='import {TEACHING_A_GROUND_BOUNDS} from "./CampusTeachingALayout";\n'+text
    text=text.replace('const exclusions:Bounds2D[]=[','const exclusions:Bounds2D[]=[TEACHING_A_GROUND_BOUNDS,')
    ground.write_text(text)
mapfile=TARGET/'assets/scripts/world/CampusMapModel.ts';text=mapfile.read_text()
if 'TEACHING_A_DESTINATIONS' not in text:
    text='import {TEACHING_A_DESTINATIONS,teachingWorld} from "./CampusTeachingALayout";\n'+text
    text,count=re.subn(r'(export const MAP_GROUPS\s*=\s*\[[^\]]*)(\]\s*as const)',r'\1,"教学A楼"\2',text,count=1)
    if count!=1:raise RuntimeError('Cannot find the map group declaration in the current project')
    text=text.replace('  return items;','  for(const p of TEACHING_A_DESTINATIONS){const w=teachingWorld([p.x,p.y,p.z]);add(`teaching-a-${p.id}`,p.label,"教学A楼",w[0],w[2],w[1],p.yaw);}\n  return items;',1)
    text=re.sub(r'  for\(const p of CANTEEN_EAST_MAP_POINTS\)add\([^\n]*\);\n','',text)
    mapfile.write_text(text)
drawing=TARGET/'assets/scripts/world/CampusMapDrawing.ts';text=drawing.read_text()
text=re.sub(r'  rect\(CANTEEN_EAST_ROAD,[\s\S]*?label\(3,-149,"宽道路",2\.2,"#334f53"\);\n','',text,count=1)
if 'createTeachingAMapElements' not in text:
    text='import {createTeachingAMapElements} from "./CampusTeachingAMapDrawing";\n'+text
    text=text.replace('  const collisionShapes =','  shapes.push(createTeachingAMapElements());\n  const collisionShapes =',1)
    drawing.write_text(text)
ts=TARGET/'temp/tsconfig.cocos.json';text=ts.read_text().replace(str(ROOT),str(TARGET));ts.write_text(text)
print(json.dumps({'preview':str(TARGET),'mainFilesModified':False}))
