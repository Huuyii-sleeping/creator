"""Extract reusable seat/front from approved runtime furniture; no source overwrite.
Run with Blender --background --python game/tools/blender/export_teaching_c_furniture_kit.py.
UVs, contact colour and original materials are retained; coordinates are u,y,v.
"""
from pathlib import Path
import bpy,json,hashlib
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[3];DEST=ROOT/'game/assets/resources/art/TeachingCClassroom'
source=DEST/'ClassroomFurniture.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
parts=[]
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 mesh=o.data;mesh.calc_loop_triangles();color=mesh.color_attributes.active_color
 for kind in ['seat','front']:
  vertices=[];normals=[];uvs=[];colors=[];indices=[];seen={}
  for tri in mesh.loop_triangles:
   pts=[o.matrix_world@mesh.vertices[i].co for i in tri.vertices]
   # Blender import coordinates x,-original-z,original-y.
   center=sum(pts,Vector())/3
   if kind=='seat' and not (25.8<center.x<27.1 and 22.09<-center.y<22.91):continue
   if kind=='front' and not center.x<25.5:continue
   for loopIndex in tri.loops:
    loop=mesh.loops[loopIndex];p=o.matrix_world@mesh.vertices[loop.vertex_index].co;n=(o.matrix_world.to_3x3()@loop.normal).normalized()
    uv=mesh.uv_layers.active.data[loopIndex].uv if mesh.uv_layers.active else (0,0)
    c=color.data[loopIndex if color.domain=='CORNER' else loop.vertex_index].color_srgb if color else (1,1,1,1)
    origin=(26.222413408594544,22.5)if kind=='seat'else(24.222413408594544,19.5)
    point=(p.y+origin[1],p.z-.3,p.x-origin[0]);normal=(n.y,n.z,n.x)
    values=tuple(round(float(x),6)for x in (*point,*normal,*uv,*c))
    if values not in seen:
     seen[values]=len(vertices)//3;vertices.extend(values[:3]);normals.extend(values[3:6]);uvs.extend(values[6:8]);colors.extend(values[8:12])
    indices.append(seen[values])
  if indices:
   parts.append(dict(kind=kind,material=o.material_slots[0].material.name,positions=vertices,normals=normals,uvs=uvs,colors=colors,indices=indices))
manifest=json.loads((DEST/'manifest.json').read_text());boxes=[]
for b in manifest['boxes']:
 x,y,z=b['center'];name=b['name']
 if not any(k in name for k in ['timber top','book shelf','shaped seat','curved plywood back','chalkboard timber backing','continuous chalk trough','teacher desk top','lectern front modesty panel','lectern shelf','lectern steel side']):continue
 kind='front'if x<25.5 else 'seat'
 if kind=='seat'and not (25.8<x<27.1 and 22.09<z<22.91):continue
 ox,oz=(26.222413408594544,22.5)if kind=='seat'else(24.222413408594544,19.5)
 sx,sy,sz=b['size'];boxes.append(dict(kind=kind,name=name,center=[oz-z,y-.3,x-ox],size=[sz,sy,sx]))
data=dict(version=1,sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),parts=parts,boxes=boxes,coordinates='seat desk origin / front board origin; u,y-up,v; y above floor')
(DEST/'FurnitureKit.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
print('KIT',[(p['kind'],p['material'],len(p['positions'])//3,len(p['indices'])//3)for p in parts],len(boxes),'boxes',flush=True)
