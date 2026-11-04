"""Build the user-approved pond courtyard; shared metre-based visual/collision layout."""
from pathlib import Path
import hashlib
import json
import math
import random
import subprocess
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_campus_scene as shared

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT.parent / 'output/campus-pool-corridor-two-sides-20261029'
GLB = ROOT / 'assets/resources/models/CampusPoolGardenVisual.glb'
DATA = json.loads(subprocess.run(['node', '--experimental-strip-types', str(ROOT/'tools/export_pool_garden_layout.mts')], capture_output=True, text=True, check=True).stdout)
S, L = DATA['spec'], DATA['layout']
CX, CZ = L['center']['x'], L['center']['z']

def linear_color(value, alpha=1):
    values = [int(value[i:i+2], 16)/255 for i in (1, 3, 5)]
    return tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in values)+(alpha,)

def willow_spray_texture():
    """Original reproducible leaf-spray atlas; alpha contains individual leaves."""
    path=ROOT/'.asset-cache/original/willow/WillowSpray_ColorAlpha.png'
    path.parent.mkdir(parents=True,exist_ok=True)
    w,h=512,1024;rng=random.Random(2026102902)
    pixels=np.ones((h,w,4),dtype=np.float32);pixels[:,:,:3]=.88;pixels[:,:,3]=0
    def leaf(cx,cy,length,half_width,angle):
        extent=int(length+half_width+3);x0=max(0,int(cx)-extent);x1=min(w,int(cx)+extent)
        y0=max(0,int(cy)-extent);y1=min(h,int(cy)+extent)
        if x0>=x1 or y0>=y1:return
        yy,xx=np.mgrid[y0:y1,x0:x1];dx,dy=xx-cx,yy-cy
        u=dx*math.cos(angle)+dy*math.sin(angle);v=-dx*math.sin(angle)+dy*math.cos(angle)
        t=u/length+.5;profile=half_width*np.maximum(0,np.sin(np.pi*np.clip(t,0,1)))**.85
        mask=(t>0)&(t<1)&(np.abs(v)<profile)
        shade=.73+.23*rng.random();rgb=(shade+.035*np.cos(t*np.pi)-.06*np.abs(v)/(half_width+.001))
        block=pixels[y0:y1,x0:x1];block[mask,:3]=rgb[mask,None];block[mask,3]=1
    for column in range(9):
        root_x=30+column*56+rng.uniform(-7,7);phase=rng.random()*math.tau
        begin=rng.randint(22,90);end=rng.randint(895,1005)
        for yy in range(begin,end):
            px=int(root_x+12*math.sin(yy/180+phase))
            if 1<px<w-2:pixels[yy,px-1:px+2,:]=(.55,.55,.55,1)
        for y in range(begin+8,end-20,24):
            stem_x=root_x+12*math.sin(y/180+phase)
            for side in [-1,1]:
                a=math.pi/2-side*rng.uniform(.45,.95);length=rng.uniform(47,68)
                leaf(stem_x+side*14,y+15,length,rng.uniform(4.5,7),a)
    image=bpy.data.images.new('OriginalWillowLeafSpray',width=w,height=h,alpha=True)
    image.pixels.foreach_set(pixels.ravel());image.filepath_raw=str(path);image.file_format='PNG';image.save()
    bpy.data.images.remove(image)
    return path

def bench_wood_maps():
    folder=ROOT/'.asset-cache/original/bench';folder.mkdir(parents=True,exist_ok=True)
    w,h=512,128;u,v=np.meshgrid(np.arange(w)/w,np.arange(h)/h)
    phase=v*math.tau*32+.35*np.sin(u*math.tau*2)+.12*np.sin(u*math.tau*7+v*9)
    knot=np.sqrt(((u-.47)*2.8)**2+((v-.57)*.8)**2)
    grain=.89+.042*np.sin(phase)+.022*np.sin(phase*2.3)+.025*np.sin(knot*math.tau*31)*np.exp(-knot*7)
    rgb=np.concatenate((np.repeat(grain[:,:,None],3,axis=2),np.ones((h,w,1))),axis=2).astype(np.float32)
    dx=(np.roll(grain,-1,axis=1)-np.roll(grain,1,axis=1))*.14
    dy=(np.roll(grain,-1,axis=0)-np.roll(grain,1,axis=0))*.14
    normals=np.stack((-dx,-dy,np.ones_like(grain)),axis=-1);normals/=np.linalg.norm(normals,axis=-1,keepdims=True)
    normal_pixels=np.concatenate((normals*.5+.5,np.ones((h,w,1))),axis=-1).astype(np.float32)
    paths=[]
    for name,pixels,non_color in [('BenchWood_Color',rgb,False),('BenchWood_NormalGL',normal_pixels,True)]:
        path=folder/(name+'.png');image=bpy.data.images.new(name,width=w,height=h,alpha=True)
        if non_color:image.colorspace_settings.name='Non-Color'
        image.pixels.foreach_set(pixels.ravel());image.filepath_raw=str(path);image.file_format='PNG';image.save();bpy.data.images.remove(image)
        paths.append(path)
    return paths

def materials():
    maps = ROOT/'.asset-cache/original/surfaces'
    if not (maps/'NeutralPaving_NormalGL.png').exists(): maps = shared.generate_surfaces()
    water_map = ROOT/'.asset-cache/original/round-planter/CalmWater_NormalGL.png'
    result = {};willow_map=willow_spray_texture();bench_color,bench_normal=bench_wood_maps()
    for key, value in S['colors'].items():
        normal = water_map if key == 'water' and water_map.exists() else maps/'NeutralPaving_NormalGL.png' if key in ['stone', 'basin', 'paving', 'entryStone'] else None
        result[key] = shared.make_material('PoolGarden_'+key, linear_color(value, .8 if key == 'water' else 1),
            roughness=.18 if key == 'water' else .54 if key in ['stone', 'iron'] else .88,
            metallic=.55 if key in ['iron', 'ironDark'] else .08 if key == 'water' else 0,
            color_texture=bench_color if key=='benchWood' else None,
            normal_texture=bench_normal if key=='benchWood' else normal, normal_strength=.18 if key != 'water' else .3)
        if normal: result[key]['surfaceTileM'] = 2
        if key in ['willowLeaf','willowLeafLight']:
            node=shared.add_image_node(result[key].node_tree.nodes,willow_map,non_color=False)
            shader=result[key].node_tree.nodes.get('Principled BSDF')
            result[key].node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
            result[key].node_tree.links.new(node.outputs['Alpha'],shader.inputs['Alpha'])
            shared.TEXTURED_MATERIAL_TINTS[result[key].name]=linear_color(value)
            result[key].surface_render_method='DITHERED';result[key].use_backface_culling=False
    return result

def mesh_object(root, name, vertices, faces, material):
    mesh = bpy.data.meshes.new(name+'Mesh')
    mesh.from_pydata([shared.cocos_point(*p) for p in vertices], [], faces); mesh.update()
    mesh.materials.append(material)
    uv = mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        axis = max(range(3), key=lambda i: abs(poly.normal[i]))
        for i in poly.loop_indices:
            p = mesh.vertices[mesh.loops[i].vertex_index].co
            uv.data[i].uv = (p.x/2, -p.y/2) if axis == 2 else (p.x/2, p.z/2) if axis == 1 else (-p.y/2, p.z/2)
    obj = bpy.data.objects.new(name, mesh); bpy.context.collection.objects.link(obj); obj.parent = root
    return obj

def from_source(root, source, material, rise=0):
    p, f = source['positions'], source['indices']
    return mesh_object(root, source['name'], [(p[i],p[i+1]+rise,p[i+2]) for i in range(0,len(p),3)], [f[i:i+3] for i in range(0,len(f),3)], material)

def circle(radius, count=192):
    return [(CX+radius*math.cos(i*math.tau/count),CZ+radius*math.sin(i*math.tau/count)) for i in range(count)]

def polygon(root, name, points, y, material):
    area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(points,points[1:]+points[:1]))
    face=tuple(reversed(range(len(points)))) if area>0 else tuple(range(len(points)))
    return mesh_object(root,name,[(x,y,z) for x,z in points],[face],material)

def ring(root, name, inner, outer, y, material):
    vertices = [(x,y,z) for r in [inner,outer] for x,z in circle(r)]
    faces=[]
    for i in range(192):
        j=(i+1)%192; faces.append((i,j,j+192,i+192))
    return mesh_object(root,name,vertices,faces,material)

def point_distance(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1]
    t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    return math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)

def on_path(x,z,pad=.12):
    if math.hypot(x-CX,z-CZ)<L['pathOuterRadiusM']+pad: return True
    e=L['eastEntry']; a=e['outerX']-e['innerX']-8
    if e['innerX']-pad <= x <= e['outerX']+pad:
        t=max(0,min(1,(-8+math.sqrt(64+4*a*max(0,x-e['innerX'])))/(2*a)))
        if abs(z-e['z'])<2+1.4*t*(1-t)+5*t*t+pad: return True
    c=L['corridor']; p=L['northCrossPath']
    if abs(z-c['z'])<1.5+pad or abs(x-c['x'])<1.5+pad: return True
    if p['west']-pad<=x<=p['east']+pad and p['north']-pad<=z<=p['south']+pad: return True
    return any(point_distance(x,z,a,b)<1.5+pad for path in L['accessPaths']+L['corridorAccessPaths'] for a,b in zip(path['points'],path['points'][1:]))

def build_ground(root,m):
    for source in DATA['collisionMeshes']:
        if 'Willow' in source['name']: continue  # Detailed trunks are built with their branches below.
        key='grass' if 'Ground' in source['name'] else 'stone' if 'Railing' in source['name'] else 'basin'
        from_source(root,source,m[key],.006 if key=='grass' else 0)
    ring(root,'PoolGardenRingPath',20.4,L['pathOuterRadiusM'],.02,m['paving'])
    ring(root,'PoolGardenWhiteCoping',20,20.4,.009,m['stone'])
    polygon(root,'PoolGardenWater',circle(19.995),-S['waterDropM'],m['water'])
    for path in L['accessPaths']+L['corridorAccessPaths']:
        for a,b in zip(path['points'],path['points'][1:]):
            d=Vector((b[0]-a[0],b[1]-a[1])); d.normalize(); n=Vector((-d.y,d.x))*1.5
            polygon(root,'PoolGardenAccess-'+path['id'],[(a[0]+n.x,a[1]+n.y),(b[0]+n.x,b[1]+n.y),(b[0]-n.x,b[1]-n.y),(a[0]-n.x,a[1]-n.y)],.024,m['paving'])
    e=L['eastEntry']; edge=[]
    for i in range(33):
        t=i/32; x=(1-t)**2*e['innerX']+2*(1-t)*t*(e['innerX']+4)+t*t*e['outerX']
        half=2+1.4*t*(1-t)+5*t*t; edge.append((x,half))
    polygon(root,'PoolGardenFlaredEntry',[(x,e['z']-w) for x,w in edge]+[(x,e['z']+w) for x,w in reversed(edge)],.027,m['paving'])
    c=L['corridor']; p=L['pergola']
    polygon(root,'PoolGardenCorridorSouthFloor',[(c['x']-1.5,c['z']-1.5),(c['east']+1.5,c['z']-1.5),(c['east']+1.5,c['z']+1.5),(c['x']-1.5,c['z']+1.5)],.03,m['paving'])
    polygon(root,'PoolGardenCorridorWestFloor',[(c['x']-1.5,c['north']-1.5),(c['x']+1.5,c['north']-1.5),(c['x']+1.5,c['z']-1.5),(c['x']-1.5,c['z']-1.5)],.03,m['paving'])
    p=L['northCrossPath']
    polygon(root,'PoolGardenNorthCrossPath',[(p['west'],p['north']),(p['east'],p['north']),(p['east'],p['south']),(p['west'],p['south'])],.024,m['paving'])

def append_box(vertices,faces,position,size):
    base=len(vertices); x,y,z=position; w,h,d=[v/2 for v in size]
    vertices.extend([(x-w,y-h,z-d),(x+w,y-h,z-d),(x+w,y-h,z+d),(x-w,y-h,z+d),(x-w,y+h,z-d),(x+w,y+h,z-d),(x+w,y+h,z+d),(x-w,y+h,z+d)])
    faces.extend(tuple(base+i for i in f) for f in [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(0,3,2,1)])

def structures(root,m):
    ribs_v=[]; ribs_f=[]
    for box in DATA['boxes']:
        obj=shared.add_box(root,box['name'],box['position'],box['size'],m[box['material']],
            bevel=.035 if box['material'] in ['stone','entryStone'] else .012 if box['material']=='benchWood' else .009,
            yaw_degrees=box.get('rotation',[0,0,0])[1])
        if box['material']=='benchWood':
            major=max(range(3),key=lambda i:abs(obj.data.vertices[0].co[i]));minor=(major+1)%3
            for poly in obj.data.polygons:
                for i in poly.loop_indices:
                    v=obj.data.vertices[obj.data.loops[i].vertex_index].co
                    obj.data.uv_layers.active.data[i].uv=(v[major]/1.8,v[minor]/.24)
        if 'CorridorSheet' not in box['name']: continue
        x,y,z=box['position']; w,h,d=box['size']; along_x=w>d; length=w if along_x else d
        for i in range(1,int(length/.16)):
            offset=-length/2+i*.16
            append_box(ribs_v,ribs_f,(x+offset,y,z-.028) if along_x else (x+.028,y,z+offset),(.018,h,.012) if along_x else (.012,h,.018))
    mesh_object(root,'PoolGardenCorrugatedIronRibs',ribs_v,ribs_f,m['iron'])

def plants(root,m):
    rng=random.Random(20261029); grass_v=[]; grass_f=[]; leaf_v=[]; leaf_f=[]; flower_v=[]; flower_f=[]; vines=[]
    b=L['site']; p=L['pergola']; height=S['trellisHeightM']+.18
    for _ in range(5200):
        x=rng.uniform(b['west']+.2,b['east']-.2); z=rng.uniform(b['north']+.2,b['south']-.2)
        if on_path(x,z): continue
        for angle in [rng.random()*math.tau,rng.random()*math.tau]:
            n=len(grass_v); dx=.008*math.cos(angle); dz=.008*math.sin(angle); h=rng.uniform(.035,.075)
            grass_v.extend([(x-dx,.009,z-dz),(x+dx,.009,z+dz),(x+.014,.009+h,z+.009)])
            grass_f.append((n,n+1,n+2))
    mesh_object(root,'PoolGardenGrassBlades',grass_v,grass_f,m['grassLight'])
    for row in range(9):
        z=p['north']+.12+row*.6
        points=[(p['west']+.25+i*.7,height+.04*math.sin(i*.7+row),z+.18*math.sin(i*.4+row)) for i in range(69)]
        vines.extend((shared.cocos_point(*a),shared.cocos_point(*b)) for a,b in zip(points,points[1:]))
        for i,(x,y,z) in enumerate(points):
            for side in [-1,1]:
                n=len(leaf_v); a=(i+row)*1.3; dx=.18*math.cos(a); dz=.18*math.sin(a)
                leaf_v.extend([(x-dx,y,z-dz),(x+.11*side,y+.045,z-.1*side),(x+dx,y,z+dz),(x-.11*side,y-.025,z+.1*side)])
                leaf_f.extend([(n,n+1,n+2),(n,n+2,n+3)])
            if (i+row)%2: continue
            # Shallow five-lobed trumpet blossoms; the variety is a visual estimate.
            n=len(flower_v); flower_v.append((x,y+.015,z))
            for j in range(10):
                a=j*math.tau/10; r=.105 if j%2==0 else .07
                flower_v.append((x+r*math.cos(a),y+.08,z+r*math.sin(a)))
            for j in range(10): flower_f.append((n,n+1+j,n+1+(j+1)%10))
    shared.add_combined_tubes(root,'PoolGardenClimbingVines',vines,.008,m['leaf'],sides=4)
    mesh_object(root,'PoolGardenTrellisLeaves',leaf_v,leaf_f,m['leaf'])
    mesh_object(root,'PoolGardenPurpleFlowers',flower_v,flower_f,m['flower'])

def tube(vertices,faces,points,radii,sides=6):
    base=len(vertices)
    for i,point in enumerate(points):
        p=Vector(point)
        tangent=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])
        tangent.normalize()
        normal=tangent.cross(Vector((0,1,0)) if abs(tangent.y)<.9 else Vector((1,0,0))).normalized()
        other=tangent.cross(normal).normalized()
        for j in range(sides):
            a=j*math.tau/sides
            vertices.append(tuple(p+(normal*math.cos(a)+other*math.sin(a))*radii[i]))
    for i in range(len(points)-1):
        for j in range(sides):
            a=base+i*sides+j;b=base+i*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces.append(tuple(base+j for j in reversed(range(sides))))
    faces.append(tuple(base+(len(points)-1)*sides+j for j in range(sides)))

def spray_card(batch,center,width,height,angle,tilt=0):
    vertices,faces=batch;n=len(vertices);center=Vector(center)
    right=Vector((math.cos(angle),0,math.sin(angle)))*width/2
    up=Vector((-math.sin(angle)*math.sin(tilt),math.cos(tilt),math.cos(angle)*math.sin(tilt)))*height/2
    vertices.extend(tuple(p) for p in [center-right-up,center+right-up,center+right+up,center-right+up])
    faces.append((n,n+1,n+2,n+3))

def spray_mesh(root,name,batch,material):
    obj=mesh_object(root,name,*batch,material);uv=obj.data.uv_layers.active
    coords=[(0,0),(1,0),(1,1),(0,1)]
    for p in obj.data.polygons:
        for i,loop in enumerate(p.loop_indices):uv.data[loop].uv=coords[i]
    return obj

def patch_willow_cutouts():
    data=GLB.read_bytes();chunks=[];offset=12
    while offset<len(data):
        length,kind=struct.unpack_from('<II',data,offset);payload=data[offset+8:offset+8+length];offset+=8+length
        if kind==0x4e4f534a:
            doc=json.loads(payload)
            for material in doc['materials']:
                if material['name'] in ['PoolGarden_willowLeaf','PoolGarden_willowLeafLight']:
                    material['alphaMode']='MASK';material['alphaCutoff']=.42;material['doubleSided']=True
            payload=json.dumps(doc,separators=(',',':')).encode();payload+=b' '*((-len(payload))%4)
        chunks.append(struct.pack('<II',len(payload),kind)+payload)
    body=b''.join(chunks);GLB.write_bytes(struct.pack('<4sII',b'glTF',2,12+len(body))+body)

def willows(root,m):
    bark_v=[];bark_f=[];leaf_batches={key:([],[]) for key in ['willowLeaf','willowLeafLight']}
    records=[]
    for tree in L['willows']:
        rng=random.Random(tree['seed']);tx,tz,h,r=tree['x'],tree['z'],tree['heightM'],tree['crownRadiusM']
        first=len(bark_v);leaf_counts={k:len(v[0]) for k,v in leaf_batches.items()}
        # Wide, buttressed trunk with a gently irregular taper and spreading limbs.
        points=[(tx,0,tz),(tx,.35,tz),(tx,1.6,tz),(tx,3.3,tz),(tx,4.8,tz),
                (tx+.25,6.4,tz+.16),(tx+.5,8.0,tz+.35),(tx+.8,10,tz+.3)]
        points=[(x,(y*1.28 if y>1.6 else y),z) for x,y,z in points]
        tube(bark_v,bark_f,points,[.79,.65,.60,.59,.49,.37,.25,.08],12)
        for j in range(7):
            a=j*math.tau/7+.17
            tube(bark_v,bark_f,[(tx,.6,tz),(tx+.75*math.cos(a),.16,tz+.75*math.sin(a)),
                               (tx+1.18*math.cos(a),.025,tz+1.18*math.sin(a))],[.21,.13,.025],6)
        for j in range(11):
            a=j*math.tau/11+.3
            reach=r*(.64+.18*rng.random());peak=h*(.83+.1*rng.random())
            limb=[(tx,5.8+(j%3)*.6,tz),(tx+reach*.24*math.cos(a),10.3,tz+reach*.24*math.sin(a)),
                  (tx+reach*.57*math.cos(a),peak,tz+reach*.57*math.sin(a)),
                  (tx+reach*math.cos(a),peak-.5,tz+reach*math.sin(a))]
            tube(bark_v,bark_f,limb,[.32,.23,.12,.035],8)
            for side in [-1,1]:
                branch_a=a+side*.27;rr=min(r,reach+r*.12)
                tube(bark_v,bark_f,[limb[2],(tx+rr*.86*math.cos(branch_a),peak-.15,tz+rr*.86*math.sin(branch_a)),
                     (tx+rr*math.cos(branch_a),peak-1.3,tz+rr*math.sin(branch_a))],[.09,.05,.01],6)
        # Overlapping sprays fill the upper crown and soften exposed limb ends.
        # Each spray consists of separate narrow leaves rather than a solid shell.
        for i in range(S['willowCrownSprays']):
            a=i*2.399963+.13*tree['seed'];rr=r*.96*math.sqrt((i+.5)/S['willowCrownSprays'])
            height=rng.uniform(1.3,2.0);width=rng.uniform(.75,1.2)
            y=min(h-height/2-.15,h-.55-4.4*(rr/r)**2-rng.uniform(.4,3.8))
            center=Vector((tx+rr*math.cos(a),y,tz+rr*math.sin(a)))
            spray_angle=a+rng.uniform(-1,1)
            batch=leaf_batches['willowLeafLight' if i%5==0 else 'willowLeaf']
            spray_card(batch,center,width,height,spray_angle,rng.uniform(-.5,.5))
            if i%3==0:spray_card(batch,center,width,height,spray_angle+math.pi/2,rng.uniform(-.5,.5))
        # Individual flexible hanging shoots form a rounded, irregular curtain.
        # Narrow leaves are real geometry, without opaque billboard crown blobs.
        shoots=S['willowHangingShoots']
        for i in range(shoots):
            angle=i*2.399963+tree['seed']*.07
            radial=r*(.32+.66*math.sqrt((i+.5)/shoots))
            radial*=.98+.02*math.sin(angle*3)
            top=h-.4-4.4*(radial/r)**2+rng.uniform(-.25,.15)
            # Irregular shoot lengths break up the former continuous green wall.
            bottom=max(S['willowLowestBranchM']+.2,(3.2+2.3*rng.random()) if i%7==0 else (4.0+4.3*rng.random()+1.4*(1-radial/r)))
            drop=top-bottom
            bend=rng.uniform(.1,.36);sway=rng.uniform(.08,.24)
            def shoot(t):
                radius=min(r-.1,radial+bend*math.sin(t*math.pi/2))
                a=angle+sway/r*math.sin(t*5+i)
                return Vector((tx+radius*math.cos(a),top-drop*t,tz+radius*math.sin(a)))
            stem=[tuple(shoot(j/3)) for j in range(4)]
            tube(bark_v,bark_f,stem,[.016,.012,.008,.003],3)
            # Radial secondary twigs visually tie shoots to their supporting limbs.
            tube(bark_v,bark_f,[(tx+radial*.58*math.cos(angle),top+.6,tz+radial*.58*math.sin(angle)),stem[0]], [.025,.012],4)
            segments=math.ceil(drop/2.5)
            for j in range(segments):
                center=shoot((j+.5)/segments);height=drop/segments;width=rng.uniform(.32,.62)
                batch=leaf_batches['willowLeafLight' if (i+j)%6==0 else 'willowLeaf']
                spray_card(batch,center,width,height,angle)
                if i%5==0:spray_card(batch,center,width,height,angle+math.pi/2)
        records.append({'id':tree['id'],'trunk':{'x':tx,'z':tz},'heightEstimateM':h,'crownRadiusEstimateM':r,
                        'hangingShoots':shoots,'crownSprays':S['willowCrownSprays'],
                        'leafSprayCards':sum((len(leaf_batches[k][0])-leaf_counts[k])//4 for k in leaf_counts),
                        'barkVertexCount':len(bark_v)-first})
    obj=mesh_object(root,'PoolGardenWillowBark',bark_v,bark_f,m['willowBark'])
    for poly in obj.data.polygons:poly.use_smooth=True
    for key,batch in leaf_batches.items():spray_mesh(root,'PoolGarden_'+key,batch,m[key])
    return records

def main():
    OUT.mkdir(parents=True,exist_ok=True); shared.reset_scene(); m=materials()
    root=bpy.data.objects.new('CampusPoolGardenVisual',None); bpy.context.collection.objects.link(root)
    build_ground(root,m); structures(root,m); plants(root,m);tree_records=willows(root,m)
    root['source']='User-approved pond courtyard, 2026-10-29; remaining metre-based construction values are estimates'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusPoolGarden.blend'))
    shared.join_meshes_by_material(root)
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH' or not obj.data.materials: continue
        key=obj.data.materials[0].name.split('_')[-1]
        obj.name='PoolGardenWater' if key=='water' else 'PoolGardenGroundGrass' if key=='grass' else 'PoolGardenPaving' if key=='paving' else 'PoolGarden_'+key
        if key=='willowBark':
            # These geometry-coloured materials have no maps. Omit unused UV and
            # tangent streams so detailed foliage fits the existing Web budget.
            while obj.data.uv_layers:obj.data.uv_layers.remove(obj.data.uv_layers[0])
    shared.OUTPUT_PATH=GLB; shared.export_scene();patch_willow_cutouts()
    batches=[{'name':o.name,'vertices':len(o.data.vertices),'triangles':len(o.data.polygons)} for o in bpy.context.scene.objects if o.type=='MESH']
    manifest={'source':'Original geometry from approved courtyard draft and user corrections; no new inscription or facilities',
        'layout':DATA,'glbSha256':hashlib.sha256(GLB.read_bytes()).hexdigest(),'glbBytes':GLB.stat().st_size,'meshBatches':batches,
        'inscription':'blank','groundDatumM':0,'waterElevationM':-.6,'basinFloorElevationM':-1.35,
        'constructionEstimates':['basin floor depth','canopy and trellis heights','metal sheet thickness and bay widths','stone railing infill','flower species'],
        'sides':'iron panels centered, 80% of each bay; small gaps on either side',
        'sheetFace':'both sides of each corridor leg; one always-open doorway on each garden-facing middle side',
        'corridorDoors':L['corridorDoors'],
        'corridorDoorReference':'User correction 2026-10-29: both path sides have sheet panels; middle doorways face the pond, always open without leaves',
        'textures':'Original neutral paving and calm-water normals; reproducible original WillowSpray_ColorAlpha.png generated from narrow leaf silhouettes',
        'willowFoliageTextureSha256':hashlib.sha256((ROOT/'.asset-cache/original/willow/WillowSpray_ColorAlpha.png').read_bytes()).hexdigest(),
        'willowFoliageTechnique':'Crossed leaf-spray planes with alpha-cutout silhouettes, opaque alpha-test depth and double-sided leaves',
        'willows':tree_records,
        'willowReference':'User image codex-clipboard-21480e15-4fbe-4bbb-9c01-56ee53c0dec1.png; three trees only',
        'willowConstruction':'Large drooping willows. Heights and crown radii are game estimates. Trunks collide; hanging foliage is kept above 3m and does not block walking.',
        'benches':L['benches'],
        'benchReference':'User image codex-clipboard-71dcbcec-5c21-4428-9fc3-5828b36ddc08.png; four benches only',
        'benchConstruction':'Backless timber benches with four spaced seat slats, wooden legs, bearers, brace and bevelled edges. Length 3.6m, depth 0.5m and seat height 0.45m are construction estimates.',
        'benchTextures':'Original wood grain and normal maps generated locally; no external media'}
    (ROOT/'tools/pool-garden-reference-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps({'glbBytes':GLB.stat().st_size,'batches':len(batches),'triangles':sum(b['triangles'] for b in batches)}))

if __name__=='__main__': main()
