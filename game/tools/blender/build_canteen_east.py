"""Original east-side boiler room and garden from the approved local plan."""
from pathlib import Path
import hashlib,json,os,subprocess,sys
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
import build_campus_scene as shared
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.environ.get('CANTEEN_EAST_ARTIFACT_DIR',str(ROOT.parent/'output/campus-canteen-east-ready-20261104')))
GLB=ROOT/'assets/resources/models/CampusCanteenEastVisual.glb'

def linear_color(hex_color):
    rgb=[int(hex_color[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb)+(1,)

def main():
    OUT.mkdir(parents=True,exist_ok=True);shared.reset_scene()
    data=json.loads(subprocess.run(['node','--experimental-strip-types',str(ROOT/'tools/export_canteen_east_layout.mts')],capture_output=True,text=True,check=True).stdout)
    (OUT/'layout.json').write_text(json.dumps({k:v for k,v in data.items() if k!='meshes'},ensure_ascii=False,indent=2))
    materials={}
    for key,value in data['colors'].items():
        color=linear_color(value)
        if key=='glass':color=color[:3]+(.42,)
        materials[key]=shared.make_material('CanteenEast_'+key,color,roughness=.24 if key=='stainless' else .18 if key=='glass' else .85,metallic=.65 if key=='stainless' else 0)
    root=bpy.data.objects.new('CampusCanteenEastVisual',None);bpy.context.collection.objects.link(root)
    for batch in data['meshes']:
        vertices=[tuple(shared.cocos_point(*batch['positions'][i:i+3])) for i in range(0,len(batch['positions']),3)]
        faces=[batch['indices'][i:i+3] for i in range(0,len(batch['indices']),3)]
        mesh=bpy.data.meshes.new(batch['name']);mesh.from_pydata(vertices,[],faces);mesh.update();mesh.materials.append(materials[batch['material']])
        obj=bpy.data.objects.new(batch['name'],mesh);bpy.context.collection.objects.link(obj);obj.parent=root
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusCanteenEast.blend'))
    bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',export_apply=True,export_cameras=False,export_lights=False,
        export_texcoords=False,export_normals=True,export_tangents=False,export_materials='EXPORT',export_yup=True)
    manifest={'source':'User-approved east-side plan 2026-11-04; east-wall green planters with person-height planting and open door approach; road curbs removed per user correction 2026-11-10',
        'glbBytes':GLB.stat().st_size,'sha256':hashlib.sha256(GLB.read_bytes()).hexdigest(),'batches':len(data['meshes']),
        'triangles':sum(len(b['indices'])//3 for b in data['meshes']),'maxBatchVertices':max(len(b['positions'])//3 for b in data['meshes']),
        'layoutSha256':hashlib.sha256((ROOT/'assets/scripts/world/CampusCanteenEastLayout.ts').read_bytes()).hexdigest(),
        'stripPlanters':data['stripPlanters'],'stripPlanterSpec':data['stripPlanterSpec'],
        'estimates':['12x19m boiler-room footprint','single flat-roof storey','12m road width','12x21m garden','3.2m east-wall planter width and 0.3m curb height','plant species and exterior materials']}
    (ROOT/'tools/canteen-east-reference-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(manifest))
if __name__=='__main__':main()
