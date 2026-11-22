"""Original metre-based round planter, approved by the user on 2026-10-28."""
from pathlib import Path
import hashlib
import json
import math
import random
import subprocess
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_campus_scene as shared

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT.parent / 'output/campus-round-planter-axis-20261113'
GLB = ROOT / 'assets/resources/models/CampusRoundPlanterVisual.glb'
DATA = json.loads(subprocess.run(['node', '--experimental-strip-types', str(ROOT / 'tools/export_round_planter_layout.mts')],
    capture_output=True, text=True, check=True).stdout)
S, L = DATA['spec'], DATA['layout']
CX, CZ = L['center']['x'], L['center']['z']
INNER = S['radiusM'] - S['tileRingWidthM']


def color(value, alpha=1):
    values = [int(value[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values) + (alpha,)


def water_normal():
    path = ROOT / '.asset-cache/original/round-planter/CalmWater_NormalGL.png'
    if path.exists(): return path
    path.parent.mkdir(parents=True, exist_ok=True)
    n = 512
    x, y = np.meshgrid(np.arange(n) / n, np.arange(n) / n)
    h = .00004 * (np.sin(math.tau * (4*x + 3*y)) + .65*np.sin(math.tau * (7*x - 4*y)))
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * n / 2
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * n / 2
    normal = np.stack((-dx, -dy, np.ones_like(h)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    pixels = np.concatenate((normal*.5+.5, np.ones((n,n,1))), axis=-1).astype(np.float32)
    image = bpy.data.images.new('OriginalCalmWaterNormal', width=n, height=n, alpha=True)
    image.colorspace_settings.name = 'Non-Color'; image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = str(path); image.file_format = 'PNG'; image.save()
    bpy.data.images.remove(image)
    return path


def materials():
    maps = ROOT / '.asset-cache/original/surfaces'
    if not (maps / 'NeutralPaving_NormalGL.png').exists(): maps = shared.generate_surfaces()
    result = {}
    for key in S['colors']:
        textured = key in ['concrete', 'stone', 'soil']
        m = shared.make_material('RoundPlanter_' + key, color(S['colors'][key], .8 if key == 'water' else 1),
            roughness=.16 if key == 'water' else .36 if key == 'tile' else .88,
            metallic=.10 if key == 'water' else 0,
            color_texture=maps/'NeutralPaving_Color.png' if textured else None,
            normal_texture=water_normal() if key == 'water' else maps/'NeutralPaving_NormalGL.png' if textured else None,
            normal_strength=.35 if key == 'water' else .2)
        if textured: m['surfaceTileM'] = 4 if key == 'concrete' else 1.5
        result[key] = m
    return result


def mesh_object(root, name, positions, faces, mat, smooth=False):
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata([shared.cocos_point(*p) for p in positions], [], faces); mesh.update()
    mesh.materials.append(mat)
    for polygon in mesh.polygons: polygon.use_smooth = smooth
    if mat.name.endswith(('concrete', 'stone', 'soil', 'water')):
        uv = mesh.uv_layers.new(name='UVMap')
        tile = 2 if mat.name.endswith('water') else 4 if mat.name.endswith('concrete') else 1.5
        for p in mesh.polygons:
            normal = p.normal; axis = max(range(3), key=lambda i: abs(normal[i]))
            for i in p.loop_indices:
                v = mesh.vertices[mesh.loops[i].vertex_index].co
                u, t = (v.x, -v.y) if axis == 2 else (v.x, v.z) if axis == 1 else (-v.y, v.z)
                uv.data[i].uv = (u/tile, t/tile)
    obj = bpy.data.objects.new(name, mesh); bpy.context.collection.objects.link(obj); obj.parent = root
    return obj


def from_collision(root, source, mat, name=None, smooth=False):
    p, f = source['positions'], source['indices']
    return mesh_object(root, name or source['name'], [p[i:i+3] for i in range(0,len(p),3)],
        [f[i:i+3] for i in range(0,len(f),3)], mat, smooth)


def ellipse(x, z, rx, rz, count=128, reverse=False):
    points = [(x+rx*math.cos(i*math.tau/count), z+rz*math.sin(i*math.tau/count)) for i in range(count)]
    return list(reversed(points)) if reverse else points


def surface(root, name, loops, y, mat):
    curve = bpy.data.curves.new(name, 'CURVE'); curve.dimensions = '2D'; curve.fill_mode = 'BOTH'
    for points in loops:
        spline = curve.splines.new('POLY'); spline.points.add(len(points)-1)
        for p, (x,z) in zip(spline.points, points): p.co = (x,-z,0,1)
        spline.use_cyclic_u = True
    obj = bpy.data.objects.new(name, curve); bpy.context.collection.objects.link(obj); obj.parent = root; obj.location.z = y
    curve.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    obj = bpy.context.object
    bm = bmesh.new(); bm.from_mesh(obj.data)
    for face in bm.faces:
        if face.normal.z < 0: face.normal_flip()
    bm.to_mesh(obj.data); bm.free(); obj.data.update()
    uv = obj.data.uv_layers.new(name='UVMap')
    for loop in obj.data.loops:
        v = obj.data.vertices[loop.vertex_index].co; uv.data[loop.index].uv = (v.x/2,-v.y/2)
    return obj


def wedge(root, name, x,z, inner_x,inner_z, outer_x,outer_z, a,b, bottom,top,mat):
    positions = []
    for y in [bottom,top]:
        for rx,rz in [(outer_x,outer_z),(inner_x,inner_z)]:
            for angle in [a,b]: positions.append((x+rx*math.cos(angle),y,z+rz*math.sin(angle)))
    faces = [(0,4,5,1),(2,3,7,6),(4,6,7,5),(0,1,3,2),(0,2,6,4),(1,5,7,3)]
    return mesh_object(root,name,positions,faces,mat)


def in_bamboo(x,z,pad=0):
    dx,dz = x-CX,z-CZ
    edge = math.sqrt(INNER**2-S['arcEndOffsetZ']**2)
    boundary=lambda x: (S['arcEndOffsetZ']+S['arcControlOffsetZ'])/2 + (S['arcEndOffsetZ']-S['arcControlOffsetZ'])/2*(x/edge)**2
    return math.hypot(dx,dz)+pad<INNER and dz-pad>=max(boundary(dx-pad),boundary(dx+pad))


def foliage_allowed(x,z,pad=0):
    if not in_bamboo(x,z,pad): return False
    stone=((x-L['stone']['x'])/(S['stoneWidthM']/2+.15))**2+((z-L['stone']['z'])/(S['stoneDepthM']/2+.15))**2
    pond=((x-L['pond']['x'])/(S['pondRadiusXM']+S['pondRimWidthM']+.08))**2+((z-L['pond']['z'])/(S['pondRadiusZM']+S['pondRimWidthM']+.08))**2
    return stone>1 and pond>1


def build_planter(root,m):
    meshes = {s['name']:s for s in DATA['collisionMeshes']}
    bed=meshes['RoundPlanterBedCollision']
    visible_bed={**bed,'indices':[]}
    for i in range(0,len(bed['indices']),3):
        triangle=bed['indices'][i:i+3]
        # The grass, soil and tile ring cover the top. Keeping a second top
        # only millimetres underneath causes depth flicker in distant views.
        if not all(abs(bed['positions'][j*3+1]-S['heightM'])<1e-8 for j in triangle):
            visible_bed['indices'].extend(triangle)
    from_collision(root,visible_bed,m['mortar'],'RoundPlanterBedCore')
    from_collision(root,meshes['RoundPondFloorCollision'],m['stone'],'RoundPondBasinFloor')
    from_collision(root,meshes['RoundPondRimCollision'],m['mortar'],'RoundPondRimBase')
    from_collision(root,meshes['RoundNaturalStoneCollision'],m['stone'],'RoundNaturalStone',True)
    from_collision(root,meshes['RoundBambooStemCollision'],m['bamboo'],'RoundBambooStems',True)
    for i,b in enumerate(L['groundSections']):
        shared.add_box(root,'RoundPlanterGroundExtension'+str(i),((b['west']+b['east'])/2,-.09,(b['north']+b['south'])/2),
            (b['east']-b['west'],.18,b['south']-b['north']),m['concrete'],bevel=0)
    tile_count=math.ceil(math.tau*S['radiusM']/.4)
    for i in range(tile_count):
        a=i*math.tau/tile_count+.004/S['radiusM'];b=(i+1)*math.tau/tile_count-.004/S['radiusM']
        for row in range(2): wedge(root,'RoundWhiteWallTile',CX,CZ,S['radiusM']-.03,S['radiusM']-.03,S['radiusM']+.006,S['radiusM']+.006,a,b,row*.25+.007,(row+1)*.25-.007,m['tile'])
        wedge(root,'RoundWhiteTopTile',CX,CZ,INNER,INNER,S['radiusM']+S['tileOuterProjectionM'],S['radiusM']+S['tileOuterProjectionM'],a,b,.45,.5,m['tile'])
    pond=L['pond']; hole=ellipse(pond['x'],pond['z'],S['pondRadiusXM'],S['pondRadiusZM'],reverse=True)
    edge=math.sqrt(INNER**2-S['arcEndOffsetZ']**2)
    arc=[]
    for i in range(65):
        t=i/64;x=(2*t-1)*edge;z=(1-t)**2*S['arcEndOffsetZ']+2*(1-t)*t*S['arcControlOffsetZ']+t*t*S['arcEndOffsetZ']
        arc.append((CX+x,CZ+z))
    begin=math.asin(S['arcEndOffsetZ']/INNER)
    grass=list(arc)
    grass.extend((CX+INNER*math.cos(begin-(math.pi+2*begin)*i/96),CZ+INNER*math.sin(begin-(math.pi+2*begin)*i/96)) for i in range(1,97))
    surface(root,'RoundGrassSurface',[grass],.502,m['grass'])
    arc.extend((CX+INNER*math.cos(begin+(math.pi-2*begin)*i/64),CZ+INNER*math.sin(begin+(math.pi-2*begin)*i/64)) for i in range(1,65))
    surface(root,'RoundBambooSoil',[arc,hole],.504,m['soil'])
    surface(root,'RoundPondWater',[ellipse(pond['x'],pond['z'],S['pondRadiusXM']-.006,S['pondRadiusZM']-.006)],S['pondWaterYM'],m['water'])
    for i in range(32):
        a=i*math.tau/32+.012;b=(i+1)*math.tau/32-.012
        wedge(root,'RoundPondStoneBlock',pond['x'],pond['z'],S['pondRadiusXM'],S['pondRadiusZM'],S['pondRadiusXM']+S['pondRimWidthM'],S['pondRadiusZM']+S['pondRimWidthM'],a,b,.498,.5+S['pondRimRiseM'],m['stone'])


def build_foliage(root,m):
    rng=random.Random(20261028)
    branches=[]; node_vertices=[]; node_faces=[]; leaf_batches={'leaf':([],[]),'leafLight':([],[])}
    for index,stem in enumerate(DATA['bambooStems']):
        x,z,h=stem['x'],stem['z'],stem['height']; base=S['heightM']
        for level in range(1,4):
            y=base+h*level/4
            # Narrow bands make the jointed vertical stems identifiable.
            n=len(node_vertices); radius=stem['radius']*1.12
            for py in [y-.006,y+.006]:
                for side in range(5):
                    a=math.tau*side/5
                    node_vertices.append((x+radius*math.cos(a),py,z+radius*math.sin(a)))
            for side in range(5):
                j=(side+1)%5
                node_faces.append((n+side,n+5+side,n+5+j,n+j))
        levels=6 if index%3==1 else 3
        for j in range(levels):
            y=base+h*(.47+.475*j/(levels-1))
            for spray in range(2 if index%3==1 and j>0 else 1):
                angle=index*2.399+j*1.9+spray*2.5
                length=rng.uniform(.56,.90)
                end=(x+length*math.cos(angle),y+.035,z+length*math.sin(angle))
                if not foliage_allowed(end[0],end[2],.015): continue
                branches.append((shared.cocos_point(x,y,z),shared.cocos_point(*end)))
                for k in range(7):
                    a=angle+(-.8 if k%2 else .8); along=.16+.12*k
                    center=Vector((x+(end[0]-x)*along,y+.035*along,z+(end[2]-z)*along))
                    # Vary the drooping leaf planes so foliage also reads from ground level.
                    major=Vector((math.cos(a),-rng.uniform(.28,.62),math.sin(a))).normalized()*rng.uniform(.20,.29)
                    minor=major.cross(Vector((0,1,0))).normalized()
                    minor=(minor+Vector((0,rng.uniform(-.65,.65),0))).normalized()*rng.uniform(.027,.041)
                    corners=[center-major,center+minor,center+major,center-minor]
                    if not all(foliage_allowed(p.x,p.z) for p in corners): continue
                    verts,faces=leaf_batches['leafLight' if k==3 else 'leaf'];n=len(verts)
                    verts.extend(tuple(p) for p in corners)
                    faces.extend([(n,n+1,n+2),(n,n+2,n+3)])
    shared.add_combined_tubes(root,'RoundBambooBranches',branches,.004,m['bamboo'],sides=3)
    mesh_object(root,'RoundBambooNodeBands',node_vertices,node_faces,m['bambooNode'],True)
    for key,(vertices,faces) in leaf_batches.items(): mesh_object(root,'RoundBambooLeaves_'+key,vertices,faces,m[key])
    vertices=[];faces=[]
    # Retain the established detail budget as the lawn's footprint grows.
    grass_step=.48 * max(1, S['radiusM'] / 20)
    grass_count=math.ceil(INNER*2/grass_step)
    for ix in range(grass_count):
        x=CX-INNER+.1+ix*grass_step
        for iz in range(grass_count):
            z=CZ-INNER+.1+iz*grass_step
            if math.hypot(x-CX,z-CZ)>INNER-.08 or in_bamboo(x,z): continue
            for j in range(3):
                a=rng.uniform(0,math.tau); h=rng.uniform(.03,.07);w=rng.uniform(.007,.012)
                px,pz=x+rng.uniform(-.06,.06),z+rng.uniform(-.06,.06)
                n=len(vertices);dx,dz=math.cos(a)*w,math.sin(a)*w
                vertices.extend([(px-dx,.504,pz-dz),(px+dx,.504,pz+dz),(px+.016*math.sin(a),.504+h,pz+.016*math.cos(a))])
                faces.append((n,n+1,n+2))
    mesh_object(root,'RoundGrassBlades',vertices,faces,m['grassLight'])


def main():
    OUT.mkdir(parents=True,exist_ok=True);shared.reset_scene();m=materials()
    root=bpy.data.objects.new('CampusRoundPlanterVisual',None);bpy.context.collection.objects.link(root)
    build_planter(root,m);build_foliage(root,m)
    root['source']='User-approved original round planter, 2026-10-28; metre-based estimates'
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusRoundPlanter.blend'))
    shared.join_meshes_by_material(root)
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH' and obj.data.materials:
            key=obj.data.materials[0].name.split('_')[-1]
            obj.name='RoundPondWater' if key=='water' else 'RoundPlanterGround' if key=='concrete' else 'RoundGrass' if key in ['grass','grassLight'] else 'RoundPlanter_'+key
            bpy.context.view_layer.objects.active=obj
            modifier=obj.modifiers.new('Export triangles','TRIANGULATE')
            bpy.ops.object.modifier_apply(modifier=modifier.name)
    shared.OUTPUT_PATH=GLB;shared.export_scene()
    meshes=[{'name':o.name,'vertices':len(o.data.vertices),'triangles':len(o.data.polygons)} for o in bpy.context.scene.objects if o.type=='MESH']
    manifest={'source':'user-approved original geometry; no added inscription, fish species or other scenery','layout':DATA,
        'glbSha256':hashlib.sha256(GLB.read_bytes()).hexdigest(),'glbBytes':GLB.stat().st_size,'meshBatches':meshes,
        'heightDatum':'above planter surface; planter is 0.5m above paving','inscription':'blank at user request',
        'construction':'sizes chosen at user delegation; basin floor and calm-water level are game construction estimates'}
    (ROOT/'tools/round-planter-reference-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps({'glbBytes':GLB.stat().st_size,'batches':len(meshes),'triangles':sum(p['triangles'] for p in meshes),'bambooStems':len(DATA['bambooStems'])}))


if __name__=='__main__': main()
