"""Original main avenue and raised wooden promenade from the approved 2026-10-30 draft."""
from pathlib import Path
import hashlib
import json
import math
import os
import random
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_campus_scene as shared

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get('AVENUE_ARTIFACT_DIR',str(ROOT.parent / 'output/campus-ab-flat-crossing-20261103')))
GLB = ROOT / 'assets/resources/models/CampusMainAvenueVisual.glb'
DATA = json.loads(subprocess.run(['node', '--experimental-strip-types', str(ROOT/'tools/export_main_avenue_layout.mts')],
    capture_output=True, text=True, check=True).stdout)
S, L = DATA['spec'], DATA['layout']

def color(value):
    v=[int(value[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)+(1,)

def marble_map():
    path=ROOT/'.asset-cache/original/avenue/MarbleVeins_Color.png';path.parent.mkdir(parents=True,exist_ok=True)
    n=512;yy,xx=np.mgrid[0:n,0:n]/n;rng=np.random.default_rng(20261030)
    phase=xx*15+yy*9+.32*np.sin(xx*24+yy*7)+.17*np.sin(yy*34)
    veins=np.exp(-((np.sin(phase)/.032)**2))*.095
    tone=np.clip(.93-veins+rng.normal(0,.006,(n,n)),0,1)
    pixels=np.ones((n,n,4),dtype=np.float32)
    for i,f in enumerate([1,.997,.974]):pixels[:,:,i]=tone*f
    img=bpy.data.images.new('OriginalMarbleVeins',width=n,height=n,alpha=True)
    img.pixels.foreach_set(pixels.ravel());img.filepath_raw=str(path);img.file_format='PNG';img.save();bpy.data.images.remove(img)
    return path

def materials():
    maps=ROOT/'.asset-cache/original/surfaces';marble=marble_map();wood=ROOT/'.asset-cache/original/bench/BenchWood_Color.png'
    result={}
    for key,hex_value in S['colors'].items():
        texture=marble if key=='marble' else wood if key=='wood' else maps/'NeutralPaving_Color.png' if key in ['concrete','curb'] else None
        normal=maps/'NeutralPaving_NormalGL.png' if key in ['concrete','curb','marble'] else ROOT/'.asset-cache/original/bench/BenchWood_NormalGL.png' if key=='wood' else None
        result[key]=shared.make_material('MainAvenue_'+key,color(hex_value),roughness=.27 if key=='marble' else .91 if key in ['concrete','soil'] else .79,
            color_texture=texture,normal_texture=normal,normal_strength=.08 if key=='marble' else .2)
    return result

def mesh(root,name,vertices,faces,material):
    data=bpy.data.meshes.new(name+'Mesh');data.from_pydata([shared.cocos_point(*p) for p in vertices],[],faces);data.update();data.materials.append(material)
    uv=data.uv_layers.new(name='UVMap')
    for poly in data.polygons:
        for i in poly.loop_indices:
            p=data.vertices[data.loops[i].vertex_index].co;uv.data[i].uv=(p.x/2,p.y/2)
    obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.parent=root
    return obj

def buildings(root,m):
    for b in DATA['boxes']:
        obj=shared.add_box(root,b['name'],b['position'],b['size'],m[b['material']],bevel=0 if 'Ground' in b['name'] or 'Platform' in b['name'] or 'Stair' in b['name'] else .012)
        if b['material'] in ['wood','marble']:
            # Grain and stone veining run along each beam/slab, not global coordinates.
            for poly in obj.data.polygons:
                axis=max(range(3),key=lambda i:abs(poly.normal[i]))
                for i in poly.loop_indices:
                    v=obj.data.vertices[obj.data.loops[i].vertex_index].co
                    obj.data.uv_layers.active.data[i].uv=(v.x/2,v.y/.45) if axis==2 else (v.x/2,v.z/2) if axis==1 else (v.y/.45,v.z/2)
    # Roof is a solid closed slab. Shallow transverse timber trim keeps its underside legible.
    c=L['corridor'];length=c['east']-c['west']
    for i in range(1,math.ceil(length/3.5)):
        x=c['west']+length*i/math.ceil(length/3.5)
        shared.add_box(root,'RoofUnderBeam',(x,S['platformHeightM']+S['roofClearanceM']-.1,L['corridorZ']),(.12,.2,S['corridorWidthM']),m['wood'],bevel=.01)
    # Concrete expansion seams and eased edges; no invented road markings.
    z=(L['ground']['north']+L['ground']['south'])/2
    for i in range(1,math.ceil((L['road']['east']-L['road']['west'])/4)):
        x=L['road']['west']+i*4
        shared.add_box(root,'ConcreteJoint',(x,.001,z),(.006,.002,L['ground']['south']-L['ground']['north']),m['curb'],bevel=0)

def bumps(root,m):
    for source in DATA['bumpMeshes']:
        p=source['positions'];n=len(p)//6
        for stripe in range(12):
            vertices=[]
            z0=L['road']['north']+.1+(S['roadWidthM']-.2)*stripe/12
            z1=L['road']['north']+.1+(S['roadWidthM']-.2)*(stripe+1)/12
            for i in range(n):vertices.extend([(p[i*6],p[i*6+1],z0),(p[i*6],p[i*6+1],z1)])
            faces=[(i*2,i*2+1,i*2+3,i*2+2) for i in range(n-1)]
            faces+=[tuple(i*2 for i in reversed(range(n))),tuple(i*2+1 for i in range(n))]
            mesh(root,'SpeedBumpStripe',vertices,faces,m['bumpYellow' if stripe%2 else 'bumpBlack'])
            for x in [p[4*6],p[10*6]]:
                mesh(root,'BumpFastener',[(x+.018*math.cos(i*math.tau/8),.034,(z0+z1)/2+.018*math.sin(i*math.tau/8)) for i in range(8)],[tuple(reversed(range(8)))],m['bumpBlack'])

def planting(root,m):
    rng=random.Random(2026103001);batches=[([],[]),([],[])]
    for p in L['planters']:
        x=p['west']+.32
        while x<p['east']-.28:
            for z in [p['north']+.4,(p['north']+p['south'])/2,p['south']-.4]:
                center=(x+rng.uniform(-.06,.06),.055,z+rng.uniform(-.035,.035))
                for j in range(8):
                    vertices,faces=batches[j%2];a=j*math.tau/8+rng.random()*.4
                    length=rng.uniform(.22,.36);end=(center[0]+length*math.cos(a),rng.uniform(.20,.38),center[2]+length*math.sin(a));mid=tuple((center[k]+end[k])/2 for k in range(3));w=.065
                    n=len(vertices);vertices.extend([center,(mid[0]-w*math.sin(a),mid[1]+.04,mid[2]+w*math.cos(a)),end,(mid[0]+w*math.sin(a),mid[1]+.04,mid[2]-w*math.cos(a)),(mid[0],mid[1]+.075,mid[2])]);faces.extend([(n,n+1,n+4),(n+1,n+2,n+4),(n+2,n+3,n+4),(n+3,n,n+4)])
            x+=.4
    for i,(v,f) in enumerate(batches):mesh(root,'GreenLeafPlants',v,f,m['leafLight' if i else 'leaf'])

def pine_tuft(v,f,center,scale,rng):
    # Each pointed blade represents a small needle spray. Individual thin
    # needles disappeared at gameplay distance and made healthy pines look bare.
    for j in range(6):
        a=j*math.tau/6+rng.random()*.5;length=rng.uniform(.38,.62)*scale
        direction=Vector((math.cos(a),rng.uniform(-.2,.7),math.sin(a))).normalized()
        side=direction.cross(Vector((0,1,0))).normalized()*.047*scale
        p=Vector(center);base=len(v)
        v.extend([tuple(p-side),tuple(p+side),tuple(p+direction*length)]);f.append((base,base+1,base+2))

def pines(root,m):
    batches=[([],[]),([],[])];records=[]
    for tree in L['pines']:
        rng=random.Random(tree['seed']);branches=[];h=tree['heightM'];r=tree['radiusM']
        bpy.ops.mesh.primitive_cone_add(vertices=18,radius1=.36,radius2=.035,depth=h-.12,
            location=shared.cocos_point(tree['x'],(h-.12)/2,tree['z']))
        trunk=bpy.context.object;trunk.name='PineMainTrunk';trunk.data.materials.append(m['bark']);trunk.parent=root
        for tier in range(17):
            y=3.6+(h-3.9)*tier/16;radius=r*(1-tier/16.7)**.85*rng.uniform(.85,1.05)
            for j in range(9):
                a=j*math.tau/9+tier*.67+rng.uniform(-.18,.18)
                start=(tree['x'],y,tree['z']);end=(tree['x']+radius*math.cos(a),y+rng.uniform(-.25,.3),tree['z']+radius*math.sin(a))
                branches.append((shared.cocos_point(*start),shared.cocos_point(*end)))
                for k in range(3,12,2):
                    t=k/12;pos=Vector(start).lerp(Vector(end),t)
                    for side in [-1,1]:
                        extension=radius*.25*(1-t*.5);angle=a+side*.8
                        tip=pos+Vector((extension*math.cos(angle),.12,extension*math.sin(angle)))
                        for tuft in range(2):
                            q=pos.lerp(tip,.35+.6*tuft);q.y+=rng.uniform(-.1,.1)
                            v,f=batches[(tier+j+k)%2];pine_tuft(v,f,q,1.2,rng)
        for y in [h-.3,h-.1]:
            v,f=batches[int(y*10)%2];pine_tuft(v,f,(tree['x'],y,tree['z']),.5,rng)
        shared.add_combined_tubes(root,'PineBranches',branches,.035,m['bark'],sides=6)
        records.append({**tree,'needleTechnique':'original grouped geometric needle sprays with tapered crown; no third-party model','branchCount':len(branches)})
    for i,(v,f) in enumerate(batches):mesh(root,'PineNeedles',v,f,m['pineLight' if i else 'pine'])
    return records

def main():
    OUT.mkdir(parents=True,exist_ok=True);shared.reset_scene();m=materials()
    root=bpy.data.objects.new('CampusMainAvenueVisual',None);bpy.context.collection.objects.link(root)
    buildings(root,m);bumps(root,m);planting(root,m);records=pines(root,m)
    root['source']='User-approved main avenue draft 2026-10-30; original geometry; dimensions are estimates'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusMainAvenue.blend'))
    shared.join_meshes_by_material(root)
    names={'concrete':'MainAvenueGround','curb':'MainAvenueCurbs','wood':'MainAvenueWood','marble':'MainAvenueMarble',
        'leaf':'MainAvenueLeaves','leafLight':'MainAvenueLeavesLight','pine':'MainAvenueNeedles','pineLight':'MainAvenueNeedlesLight'}
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH' and obj.data.materials:
            key=obj.data.materials[0].name.split('_')[-1];obj.name=names.get(key,obj.data.materials[0].name)
            if key in ['leaf','leafLight','pine','pineLight','bark','soil','bumpYellow','bumpBlack']:
                while obj.data.uv_layers:obj.data.uv_layers.remove(obj.data.uv_layers[0])
    shared.OUTPUT_PATH=GLB;shared.export_scene()
    batches=[{'name':o.name,'vertices':len(o.data.vertices),'triangles':len(o.data.polygons)} for o in bpy.context.scene.objects if o.type=='MESH']
    manifest={'source':'Original geometry from user-approved main avenue sketch; no added north pines or facilities beyond endpoints',
        'layout':DATA,'glbSha256':hashlib.sha256(GLB.read_bytes()).hexdigest(),'glbBytes':GLB.stat().st_size,'meshBatches':batches,
        'pines':records,'textures':'Existing original concrete/wood maps and locally generated original marble veins',
        'constructionEstimates':['road width','north-south spacing','planter depth and exact foliage variety','pine height and canopy','corridor width, roof height and posts','step sizes','marble slab depth and color','speed bump dimensions and locations'],
        'inscriptions':'none','roadMarkings':'none; arrows and median in diagram were explanatory only',
        'referenceImages':['codex-clipboard-bbce6114-4b20-4e12-8afc-8d654a6270fc.png','codex-clipboard-de8c8a1f-620b-4f11-8d30-0d037f4e0548.png']}
    (ROOT/'tools/main-avenue-reference-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps({'glbBytes':manifest['glbBytes'],'batches':len(batches),'triangles':sum(b['triangles'] for b in batches)}))

if __name__=='__main__':main()
