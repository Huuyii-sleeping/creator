"""Cafeteria geometry from approved local drawings; shares mesh data with Cocos."""
from pathlib import Path
import hashlib,json,math,os,subprocess,sys
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
import build_campus_scene as shared
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.environ.get('CANTEEN_ARTIFACT_DIR',str(ROOT.parent/'output/campus-canteen-implementation-20261104')))
GLB=ROOT/'assets/resources/models/CampusCanteenVisual.glb'

def color(hex):
    rgb=[int(hex[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb)+(1,)

def main():
    OUT.mkdir(parents=True,exist_ok=True);shared.reset_scene()
    data=json.loads(subprocess.run(['node','--experimental-strip-types',str(ROOT/'tools/export_canteen_layout.mts')],capture_output=True,text=True,check=True).stdout)
    (OUT/'layout.json').write_text(json.dumps({k:v for k,v in data.items() if k!='meshes'},ensure_ascii=False,indent=2))
    mats={}
    for key,hex in data['spec']['colors'].items():
        c=color(hex)
        if key=='glass':c=c[:3]+(.42,)
        mats[key]=shared.make_material('Canteen_'+key,c,roughness=.24 if key=='stainless' else .18 if key=='glass' else .7,metallic=.65 if key=='stainless' else 0)
    root=bpy.data.objects.new('CampusCanteenVisual',None);bpy.context.collection.objects.link(root)
    for b in data['meshes']:
        vertices=[tuple(shared.cocos_point(*b['positions'][i:i+3])) for i in range(0,len(b['positions']),3)]
        faces=[b['indices'][i:i+3] for i in range(0,len(b['indices']),3)]
        mesh=bpy.data.meshes.new(b['name']);mesh.from_pydata(vertices,[],faces);mesh.update();mesh.materials.append(mats[b['material']])
        uv=mesh.uv_layers.new(name='UVMap')
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi=mesh.loops[li].vertex_index;uv.data[li].uv=b['uvs'][vi*2:vi*2+2]
        obj=bpy.data.objects.new(b['name'],mesh);bpy.context.collection.objects.link(obj);obj.parent=root
    subprocess.run([str(ROOT/'.asset-cache/font-tools-runtime-4.68/bin/python'),str(ROOT/'tools/prepare_canteen_font.py')],check=True)
    font=bpy.data.fonts.load(str(OUT/'CanteenLabels.ttf'))
    for word,x,y,z,size,angle in [('食堂',46,3.55,60.13,.62,0),('小食堂',16.75,2.82,60.13,.40,0),
        ('老师食堂',data['teacher']['doorX'],3.05,60.13,.43,0),('热水',-1.18,2.25,44.5,.42,-math.pi/2)]:
        curve=bpy.data.curves.new(word,'FONT');curve.body=word;curve.font=font;curve.size=size;curve.align_x='CENTER';curve.align_y='CENTER';curve.extrude=.006;curve.resolution_u=2
        obj=bpy.data.objects.new('CanteenSign-'+word,curve);bpy.context.collection.objects.link(obj);obj.parent=root
        obj.location=shared.cocos_point(x,y+(0 if word=='热水' else data['baseHeight']),z);obj.rotation_euler=(math.pi/2,0,angle);curve.materials.append(mats['frame'])
        bpy.context.view_layer.objects.active=obj;obj.select_set(True);bpy.ops.object.convert(target='MESH');obj.select_set(False)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusCanteen.blend'))
    # These materials have no textures or normal maps; omit unused UV/tangent data.
    bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',export_apply=True,
        export_cameras=False,export_lights=False,export_texcoords=False,export_normals=True,
        export_tangents=False,export_materials='EXPORT',export_yup=True)
    manifest={'source':'User-approved cafeteria plans 2026-11-04; raised ground floor and three steps at all exterior entrances, five public entrances with three-sided wraparound steps 2026-11-10; original geometry; Noto Sans SC OFL label outlines',
        'glbBytes':GLB.stat().st_size,'sha256':hashlib.sha256(GLB.read_bytes()).hexdigest(),'batches':len(data['meshes']),
        'triangles':sum(len(m['indices'])//3 for m in data['meshes']),'maxBatchVertices':max(len(m['positions'])//3 for m in data['meshes']),
        'layoutSha256':hashlib.sha256((ROOT/'assets/scripts/world/CampusCanteenLayout.ts').read_bytes()).hexdigest(),
        'baseHeight':data['baseHeight'],'entranceSpec':data['entranceSpec'],
        'estimates':['0.15m exterior risers and 0.55m treads','70x60m footprint','4.2m floor height','14 risers per half floor','table and counter counts','staff-area equipment']}
    (ROOT/'tools/canteen-reference-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(manifest))
if __name__=='__main__':main()
