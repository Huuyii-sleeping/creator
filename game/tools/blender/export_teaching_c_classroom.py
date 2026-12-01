"""Game-ready, batched furniture from approved v4; original C building untouched.
Blender 4.5: --background --python game/tools/blender/export_teaching_c_classroom.py
"""
from pathlib import Path
import bpy,math,json,hashlib
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[3]
SOURCE=ROOT/'output/campus-realism-interior/v4/C-interior-furniture-proposal-v4.blend'
DEST=ROOT/'game/assets/resources/art/TeachingCClassroom';DEST.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(SOURCE));sc=bpy.context.scene
selected=[o for o in sc.objects if o.name.startswith(('V3 ','V4 ')) and o.type in {'MESH','CURVE'} and not o.hide_render]
# Collision boxes use the same approved physical components; ignore hardware
# smaller than 10mm and actual mesh shape for curved plywood panels.
collisions=[]
def collision(o):
 name=o.name
 if any(k in name for k in ['screw','rivet','weld','hook','chalk','eraser','rubber','normals']):return
 evaluated=o.evaluated_get(bpy.context.evaluated_depsgraph_get());mesh=evaluated.to_mesh()
 if not mesh:return
 pts=[o.matrix_world@v.co for v in mesh.vertices]
 if not pts:return
 lo=[min(p[k] for p in pts) for k in range(3)];hi=[max(p[k] for p in pts) for k in range(3)]
 if any(hi[k]-lo[k]<.006 for k in range(3)):return
 # Blender (x,y,z) -> game local (x,z,-y).
 collisions.append({'name':name,'center':[(lo[0]+hi[0])/2,(lo[2]+hi[2])/2,-(lo[1]+hi[1])/2],
 'size':[hi[0]-lo[0],hi[2]-lo[2],hi[1]-lo[1]]})
 evaluated.to_mesh_clear()
for o in selected:collision(o)
# UVs reproduce each object's generated coordinates before batching changes its
# bounding box. Blackboard retains its exact image UV; no illumination baked.
new=[];mat_map={};deps=bpy.context.evaluated_depsgraph_get()
for o in selected:
 evaluated=o.evaluated_get(deps);mesh=bpy.data.meshes.new_from_object(evaluated)
 n=bpy.data.objects.new('Runtime-'+o.name,mesh);sc.collection.objects.link(n);n.matrix_world=o.matrix_world.copy()
 if not mesh.uv_layers:mesh.uv_layers.new(name='RuntimeUV')
 if 'chalkboard face' not in o.name:
  lo=[min(v.co[k] for v in mesh.vertices) for k in range(3)];hi=[max(v.co[k] for v in mesh.vertices) for k in range(3)]
  for loop in mesh.loops:
   p=mesh.vertices[loop.vertex_index].co
   # V4 wood map's X is generated Y; map's Y is generated X.
   mesh.uv_layers.active.data[loop.index].uv=((p.y-lo[1])/max(hi[1]-lo[1],1e-8),(p.x-lo[0])/max(hi[0]-lo[0],1e-8))
 # Convert source procedural material to standard PBR and supplied colour maps.
 for slot in n.material_slots:
  source=slot.material
  if source.name not in mat_map:
   m=bpy.data.materials.new(source.name.replace('V3 ','').replace('V4 ','')+' Runtime');m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF')
   base=source.node_tree.nodes.get('Principled BSDF');b.inputs['Roughness'].default_value=.78;b.inputs['Metallic'].default_value=base.inputs['Metallic'].default_value
   b.inputs['Base Color'].default_value=base.inputs['Base Color'].default_value[:]
   if 'veneer' in source.name or 'blank erased' in source.name:
    image=next(v for v in source.node_tree.nodes if v.type=='TEX_IMAGE' and v.image.colorspace_settings.name!='Non-Color').image
    image=image.copy()
    if max(image.size)>2048:image.scale(2048,round(image.size[1]*2048/image.size[0]))
    t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=image;m.node_tree.links.new(t.outputs['Color'],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.67 if 'veneer' in source.name else .86
   elif 'painted tubular' in source.name:b.inputs['Base Color'].default_value=(.13,.18,.135,1);b.inputs['Metallic'].default_value=.12
   mat_map[source.name]=m
  slot.material=mat_map[source.name]
 # Reduce round metalwork and bevel tessellation; preserve shaped plywood.
 if len(mesh.polygons)>3:
  mod=n.modifiers.new('Runtime metalwork simplification','DECIMATE');mod.ratio=.42 if any(k in o.name for k in ['curved plywood back','shaped seat']) else .24
  bpy.context.view_layer.objects.active=n;bpy.ops.object.modifier_apply(modifier=mod.name)
 new.append(n)
# Merge by material, not by individual screw/chair; every batch is < 60k verts.
groups={}
for o in new:
 groups.setdefault(o.material_slots[0].material.name,[]).append(o)
batched=[]
for name,objects in groups.items():
 chunk=[];count=0
 def flush():
  global chunk,count
  if not chunk:return
  bpy.ops.object.select_all(action='DESELECT')
  for o in chunk:o.select_set(True)
  bpy.context.view_layer.objects.active=chunk[0]
  if len(chunk)>1:bpy.ops.object.join()
  o=bpy.context.object;o.name='ClassroomV4_'+name+'_'+str(len(batched));batched.append(o);chunk=[];count=0
 for o in objects:
  if count+len(o.data.vertices)>50000:flush()
  chunk.append(o);count+=len(o.data.vertices)
 flush()
bpy.ops.object.select_all(action='DESELECT')
for o in batched:o.select_set(True)
sc.world=None
# A single glTF scene root named ClassroomFurniture is the Creator prefab path.
sc.name='ClassroomFurniture'
path=DEST/'ClassroomFurniture.glb'
bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_materials='EXPORT',export_image_format='AUTO',export_texcoords=True,export_normals=True)
room=next(r for r in json.load(open(ROOT/'game/assets/resources/layouts/TeachingCPhysics.json'))['rooms'] if r['name']=='1S08')
removed=[f'ClassroomInterior_1S08_{k}' for k in ['board','chair','frame','metal','screen','screenText','wood']]
manifest={'version':1,'approved':'v4, approved by user 2026-11-26','room':'1S08','sourceGeometrySha256':hashlib.sha256((ROOT/'game/assets/resources/models/CampusTeachingCVisual.glb').read_bytes()).hexdigest(),'sourceBlendSha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'modelSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'removedBatches':removed,'boxes':collisions,'seats':len(room['interior']['seats']),'batches':len(batched),'vertices':sum(len(o.data.vertices) for o in batched),'sourceCoordinates':'Original C GLB local metres (x, y-up, z)','lightingBaked':False,'textureSource':'Original local v4 artwork; no paid service','limitations':'PBR maps retain pigment; offline bounce lights and procedural micrograin are not exported. Collision boxes conservatively enclose physical components.'}
(DEST/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n')
print('CLASSROOM EXPORT',len(batched),'batches',manifest['vertices'],'vertices',len(collisions),'collision components',path.stat().st_size,'bytes',flush=True)
