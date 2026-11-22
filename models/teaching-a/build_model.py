"""Generate the independent Teaching A GLB from the same meshes used by Cocos."""
from pathlib import Path
import hashlib
import json
import math
import os
import subprocess
import sys
import bpy
from mathutils import Vector

OUT=Path(__file__).resolve().parent
PACKAGE=OUT/'package'
MODEL=PACKAGE/'assets/resources/models/CampusTeachingAVisual.glb'
FONT=Path(os.environ.get('CAMPUS_LABEL_FONT',str(OUT.parents[1]/'game/.asset-cache/third-party/noto-sans-sc/NotoSansSC-VF.ttf')))

def cp(p):return (p[0],-p[2],p[1])
def linear_color(value):
    rgb=[int(value[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb)+(1,)
def look_at(obj,target):obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def main():
    MODEL.parent.mkdir(parents=True,exist_ok=True)
    subprocess.run(['node','--experimental-strip-types',str(PACKAGE/'tools/export_teaching_a.mts'),str(OUT/'mesh-export.json')],check=True)
    data=json.loads((OUT/'mesh-export.json').read_text())
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    materials={}
    for key,value in data['spec']['colors'].items():
        mat=bpy.data.materials.new('TeachingA_'+key);mat.use_nodes=True
        shader=mat.node_tree.nodes.get('Principled BSDF');color=linear_color(value)
        shader.inputs['Base Color'].default_value=color
        shader.inputs['Roughness'].default_value=.24 if key in ('rail','metal') else .18 if key=='glass' else .7
        shader.inputs['Metallic'].default_value=.55 if key in ('rail','metal') else 0
        if key=='glass':
            shader.inputs['Alpha'].default_value=.38
            if hasattr(mat,'surface_render_method'):mat.surface_render_method='DITHERED'
        if key=='light':
            shader.inputs['Emission Color'].default_value=color;shader.inputs['Emission Strength'].default_value=1
        materials[key]=mat
    root=bpy.data.objects.new('CampusTeachingAVisual',None);bpy.context.collection.objects.link(root)
    shell=bpy.data.objects.new('Exterior',None);bpy.context.collection.objects.link(shell);shell.parent=root
    interiors=[]
    for f in range(4):
        n=bpy.data.objects.new(f'Interior-{f}',None);bpy.context.collection.objects.link(n);n.parent=root;interiors.append(n)
    model_objects=[]
    for batch in data['meshes']:
        positions=batch['positions'];vertices=[cp(positions[i:i+3]) for i in range(0,len(positions),3)]
        faces=[batch['indices'][i:i+3] for i in range(0,len(batch['indices']),3)]
        mesh=bpy.data.meshes.new(batch['name']);mesh.from_pydata(vertices,[],faces);mesh.update();mesh.materials.append(materials[batch['material']])
        obj=bpy.data.objects.new(batch['name'],mesh);bpy.context.collection.objects.link(obj)
        obj.parent=interiors[batch['floor']] if batch['role']=='interior' else shell
        obj['teaching_floor']=batch['floor'];obj['teaching_role']=batch['role'];model_objects.append(obj)
    font=bpy.data.fonts.load(str(FONT))
    def label(text,position,size,yaw=0,name=None):
        curve=bpy.data.curves.new(text,'FONT');curve.body=text;curve.font=font;curve.size=size;curve.align_x='CENTER';curve.align_y='CENTER';curve.extrude=.003;curve.resolution_u=2;curve.materials.append(materials['frame'])
        obj=bpy.data.objects.new(name or text,curve);bpy.context.collection.objects.link(obj);obj.parent=shell;obj.location=cp(position)
        # Local text faces the outward radial direction of the entrance.
        obj.rotation_euler=(math.pi/2,0,math.radians(180-yaw))
        bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.convert(target='MESH');obj.select_set(False)
        obj['teaching_floor']=-1;obj['teaching_role']='shell';model_objects.append(obj)
        return obj
    front=math.radians(135)
    label('教学 A 楼',[28.25*math.sin(front),3.55,-28.25*math.cos(front)],.66,135,'TeachingASign')
    for door in data['doors']:
        if not door['wood']:continue
        room=door['id'].split('-')[1:3]
        number=str(int(room[0])*100+int(room[1]))
        angle=-door['yaw'];a=math.radians(angle)
        pos=[door['x']-.12*math.sin(a),door['y']+2.58,door['z']+.12*math.cos(a)]
        label(number,pos,.18,angle,'RoomNumber-'+door['id'])
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusTeachingA.blend'))
    bpy.ops.export_scene.gltf(filepath=str(MODEL),export_format='GLB',export_apply=True,export_cameras=False,export_lights=False,
        export_texcoords=False,export_normals=True,export_tangents=False,export_materials='EXPORT',export_yup=True)
    manifest={'source':'User-approved Teaching A fourth design; original parametric geometry; Noto Sans SC OFL lettering',
        'sha256':hashlib.sha256(MODEL.read_bytes()).hexdigest(),'bytes':MODEL.stat().st_size,'meshBatches':len(data['meshes']),
        'triangles':sum(len(b['indices'])//3 for b in data['meshes']),'maxBatchVertices':max(len(b['positions'])//3 for b in data['meshes']),
        'classrooms':len(data['rooms']),'seats':len(data['rooms'])*36,'doors':len(data['doors']),'stairLinks':len(data['stairs']),
        'corridorEnclosure':data['spec']['corridorEnclosure'],
        'floors':4,'frontStairOrientationLocked':True,'frontStairAngle':135,'frontStairFirstFlightDirection':'inward','frontStairEntryRadius':15.6,'frontStairOpeningWidth':data['spec']['frontStairOpeningWidth'],'corridorWidth':3.5,
        'sourceHashes':{str(p.relative_to(PACKAGE)):hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted((PACKAGE/'assets/scripts/world').glob('*.ts'))},
        'estimates':['56m outer diameter','31.5m courtyard diameter','3.6m floor height','classroom count and 36 seats per room','exterior colors and planting']}
    (OUT/'model-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    if os.environ.get('TEACHING_A_SKIP_PREVIEW')=='1':
        print(json.dumps(manifest,ensure_ascii=False))
        return
    # Lighting/cameras below are preview-only and are omitted from the exported model.
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True
    scene.render.resolution_x=1600;scene.render.resolution_y=1100;scene.render.resolution_percentage=100
    scene.world.color=(.6,.6,.6);scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.68,.75,.78,1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.55
    scene.view_settings.view_transform='AgX'
    sun_data=bpy.data.lights.new('PreviewSun','SUN');sun_data.energy=2.4;sun_data.angle=.12
    sun=bpy.data.objects.new('PreviewSun',sun_data);bpy.context.collection.objects.link(sun);sun.rotation_euler=(math.radians(22),math.radians(-24),math.radians(-35))
    def area(name,point,power,size):
        data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size
        obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.location=point;return obj
    fill=area('PreviewFill',(0,0,42),18000,55)
    for room in data['rooms']:
        a=math.radians(room['center']);fy=.45+room['floor']*3.6
        obj=area('ClassLight-'+room['id'],cp([23.3*math.sin(a),fy+3.3,-23.3*math.cos(a)]),220,4)
    cam_data=bpy.data.cameras.new('PreviewCamera');cam=bpy.data.objects.new('PreviewCamera',cam_data);bpy.context.collection.objects.link(cam);scene.camera=cam;cam_data.type='PERSP';cam_data.lens=42;cam_data.clip_end=350
    cam.location=cp([63,45,76]);look_at(cam,cp([0,5,0]));scene.render.filepath=str(OUT/'teaching-a-exterior.png');bpy.ops.render.render(write_still=True)
    # The second render opens the roof and upper floors to inspect the first-floor plan.
    for obj in model_objects:
        floor=obj.get('teaching_floor',-1)
        if floor>0 or obj.name.startswith('TeachingA_-1_shell_roof') or obj.name.startswith('TeachingA_-1_shell_trim'):obj.hide_render=True
    cam.location=cp([42,59,53]);look_at(cam,cp([0,1.4,0]));cam_data.lens=48
    scene.render.filepath=str(OUT/'teaching-a-cutaway.png');bpy.ops.render.render(write_still=True)
    print(json.dumps(manifest,ensure_ascii=False))
if __name__=='__main__':main()
