"""Render and measure the supplied character without modifying its GLB."""
from pathlib import Path
import json
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / ".asset-cache/user-character/UserCharacter-original.glb"
OUTPUT = ROOT.parent / "output/imported-player-20261022"
OUTPUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
meshes = [ob for ob in bpy.data.objects if ob.type == 'MESH']
corners = [ob.matrix_world @ Vector(corner) for ob in meshes for corner in ob.bound_box]
lower = Vector([min(v[i] for v in corners) for i in range(3)])
upper = Vector([max(v[i] for v in corners) for i in range(3)])
height = upper.z - lower.z
center = (upper + lower) * .5
report = {'source': SOURCE.name, 'dimensions_m': list(upper-lower),
          'bounds_min': list(lower), 'bounds_max': list(upper),
          'scale_for_185cm': 1.85/height,
          'mesh_count': len(meshes), 'has_armature': any(ob.type=='ARMATURE' for ob in bpy.data.objects)}
(OUTPUT/'inspection.json').write_text(json.dumps(report, indent=2)+'\n')
print(json.dumps(report))
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.render.resolution_x = 720
scene.render.resolution_y = 900
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new('InspectionWorld')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.45,.47,.5,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .65
def aim(ob, target):
    ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
for delta,energy,size in [((-2,-3,4),200,3),((2,-1,2),90,3),((1,3,3),180,2)]:
    bpy.ops.object.light_add(type='AREA', location=center+Vector(delta)*height)
    light=bpy.context.object
    light.data.energy=energy*height*height
    light.data.shape='DISK'
    light.data.size=size*height
    aim(light,center)
bpy.ops.mesh.primitive_plane_add(size=height*100, location=(center.x,center.y,lower.z-.002))
floor=bpy.context.object
mat=bpy.data.materials.new('Floor');mat.use_nodes=True
mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.11,.14,.18,1)
floor.data.materials.append(mat)
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.type='ORTHO'
camera.data.ortho_scale=height*1.13
scene.camera=camera
scene.view_settings.view_transform='AgX'
for name,delta in [('negative-y',(0,-4,.04)),('positive-y',(0,4,.04)),('three-quarter',(2,-4,.2))]:
    camera.location=center+Vector(delta)*height
    aim(camera,center)
    scene.render.filepath=str(OUTPUT/(name+'.png'))
    bpy.ops.render.render(write_still=True)
