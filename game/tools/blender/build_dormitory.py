"""Original reusable six-storey dormitory from the user's approved drawings."""
from pathlib import Path
import hashlib
import json
import math
import subprocess
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_campus_scene as shared

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT.parent / 'output/campus-dormitory-implementation-20261101'
GLB = ROOT / 'assets/resources/models/CampusDormitoryVisual.glb'
DATA = json.loads(subprocess.run(['node', '--experimental-strip-types', str(ROOT/'tools/export_dormitory_layout.mts')],
    capture_output=True, text=True, check=True).stdout)
S = DATA['spec']

def color(value):
    rgb = [int(value[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in rgb)+(1,)

def materials():
    result = {}
    for key, value in S['colors'].items():
        texture = ROOT/'.asset-cache/original/bench/BenchWood_Color.png' if key == 'wood' else ROOT/'.asset-cache/original/surfaces/NeutralPaving_Color.png' if key == 'floor' else None
        c=color(value)
        if key=='doorGlass':c=c[:3]+(.42,)
        result[key] = shared.make_material('Dorm_'+key, c, roughness=.28 if key in ['glass','doorGlass','basin'] else .48 if key == 'metal' else .8,
            metallic=.25 if key == 'metal' else 0, color_texture=texture)
        if texture:
            result[key]['surfaceTileM'] = 2
    return result

# Six outward-facing quads per solid box, without Blender operators per tiny part.
FACES = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)]
CORNERS = [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]

def append_box(vertices, faces, position, size, rotation_x=0):
    base=len(vertices)
    for corner in CORNERS:
        p=[position[i]+corner[i]*size[i]/2 for i in range(3)]
        a=math.radians(rotation_x);dy=p[1]-position[1];dz=p[2]-position[2]
        p[1]=position[1]+dy*math.cos(a)-dz*math.sin(a);p[2]=position[2]+dy*math.sin(a)+dz*math.cos(a)
        vertices.append(tuple(shared.cocos_point(*p)))
    faces.extend(tuple(base+i for i in f) for f in FACES)

def mesh(parent, name, vertices, faces, material):
    data=bpy.data.meshes.new(name+'Mesh');data.from_pydata(vertices,[],faces);data.update();data.materials.append(material)
    uv=data.uv_layers.new(name='UVMap')
    for poly in data.polygons:
        axis=max(range(3),key=lambda i:abs(poly.normal[i]));axes=(0,1) if axis==2 else (0,2) if axis==1 else (1,2)
        for i in poly.loop_indices:
            p=data.vertices[data.loops[i].vertex_index].co
            uv.data[i].uv=(p[axes[0]]/2,p[axes[1]]/2)
    obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.parent=parent
    return obj

def empty(name, parent=None, position=(0,0,0)):
    obj=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(obj);obj.parent=parent;obj.location=shared.cocos_point(*position)
    return obj

def add_text(parent, text, u, y, v, size, material, front=True):
    curve=bpy.data.curves.new('DormLabel'+text,'FONT');curve.body=text;curve.size=size;curve.align_x='CENTER';curve.align_y='CENTER'
    curve.extrude=.001;curve.resolution_u=2
    obj=bpy.data.objects.new('Label-'+text,curve);bpy.context.collection.objects.link(obj);obj.parent=parent
    obj.location=shared.cocos_point(u,y,v);obj.rotation_euler=(math.pi/2,0,0 if front else math.pi)
    obj.data.materials.append(material)
    bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.convert(target='MESH');obj.select_set(False)
    return obj

def main():
    OUT.mkdir(parents=True,exist_ok=True);shared.reset_scene();m=materials()
    root=empty('CampusDormitoryVisual');exterior=empty('Exterior',root)
    interiors=[empty('Interior-'+str(i),root) for i in range(6)]
    batches={}
    for b in DATA['boxes']:
        if not b['visual']: continue
        group='Exterior' if b['exterior'] else 'Interior-'+str(b['floor'])
        key=(group,b['material']);vertices,faces=batches.setdefault(key,([],[]))
        append_box(vertices,faces,b['position'],b['size'],b.get('rotationXDeg',0))
    for (group,key),(vertices,faces) in batches.items():
        mesh(exterior if group=='Exterior' else interiors[int(group[-1])], 'Dorm_'+group+'_'+key, vertices, faces, m[key])
    for floor, parent in enumerate(interiors):
        for r in DATA['rooms']:
            number=str(floor+1)+str(r['number']).zfill(2)
            hinge=empty('Door-'+number,parent,(r['u']-.575,floor*3,r['side']*1.3))
            vertices,faces=[],[]
            ds=DATA['doorSpec'];pw=ds['paneWidthM'];bot=ds['paneBottomM'];top=ds['paneTopM'];w=ds['widthM']
            append_box(vertices,faces,(w/2,bot/2,0),(w,bot,.055));append_box(vertices,faces,(w/2,(top+2.2)/2,0),(w,2.2-top,.055))
            for sign in [-1,1]:append_box(vertices,faces,(w/2+sign*(pw+(w-pw)/2)/2,(bot+top)/2,0),((w-pw)/2,top-bot,.055))
            mesh(hinge,'DoorLeaf-'+number,vertices,faces,m['doorWood'])
            vertices,faces=[],[];append_box(vertices,faces,(w/2,(bot+top)/2,0),(pw,top-bot,.018))
            mesh(hinge,'DoorWindowGlass-'+number,vertices,faces,m['doorGlass'])
            transom=empty('Transom-'+number,parent,(r['u'],floor*3+ds['transomTopM'],r['side']*1.3))
            vertices,faces=[],[];height=ds['transomTopM']-ds['transomBottomM'];append_box(vertices,faces,(0,-height/2,0),(1.1,height,.018))
            mesh(transom,'DoorWindowGlass-Transom-'+number,vertices,faces,m['doorGlass'])
            vertices,faces=[],[]
            for sign in [-1,1]:
                append_box(vertices,faces,(sign*.55,-height/2,0),(.045,height,.045))
                append_box(vertices,faces,(0,-height/2+sign*height/2,0),(1.1,.04,.045))
            mesh(transom,'TransomFrame-'+number,vertices,faces,m['doorWood'])
            vertices,faces=[],[];append_box(vertices,faces,(.98,1.02,-r['side']*.05),(.03,.14,.05))
            mesh(hinge,'DoorHandle-'+number,vertices,faces,m['metal'])
            # Door plaque and its number turn with the leaf, rather than floating on a wall.
            vertices,faces=[],[];append_box(vertices,faces,(.575,2.02,-r['side']*.037),(.44,.2,.02))
            mesh(hinge,'DoorPlaque-'+number,vertices,faces,m['frame'])
            add_text(hinge,number,.575,2.02,-r['side']*.051,.135,m['metal'],r['side']<0)
    for letter in 'ABCD':
        label=add_text(exterior,letter,0,16.5,S['depthM']/2+.02,1,m['frame']);label.name='DormLetter-'+letter
    # Permanently open main door leaves, positioned beside the three-metre opening.
    for sign in [-1,1]:
        vertices,faces=[],[]
        append_box(vertices,faces,(sign*1.5,1.26,S['depthM']/2-.06-.73),(.06,2.52,1.46))
        mesh(exterior,'MainDoorOpen-'+str(sign),vertices,faces,m['metal'])
    root['source']='Original geometry, user-approved dormitory design and north-row footprint correction 2026-11-01'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusDormitory.blend'))
    shared.OUTPUT_PATH=GLB;shared.export_scene()
    batches=[{'name':o.name,'vertices':len(o.data.vertices),'triangles':len(o.data.polygons)} for o in bpy.context.scene.objects if o.type=='MESH']
    manifest={'source':'User descriptions and approved local drawings; original geometry and original existing wood/concrete maps',
        'layout':DATA,'glbSha256':hashlib.sha256(GLB.read_bytes()).hexdigest(),'glbBytes':GLB.stat().st_size,'meshBatches':batches,
        'constructionEstimates':['building dimensions and floor height','stair flights and landings','door and window dimensions','furniture sizes and colors','access path geometry'],
        'deferredDetails':['toilet fixture type, count and partitions','exact exterior wall material and yellow tone'],
        'assetStrategy':'one reusable building; exterior always visible, interior floors activated near the player; door labels are original Blender font meshes'}
    (ROOT/'tools/dormitory-reference-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'glbBytes':manifest['glbBytes'],'batches':len(batches),'triangles':sum(b['triangles'] for b in batches)}))

if __name__=='__main__':main()
