"""Extract lighting-free albedo from the approved, local Blender art study.

The source .blend stays local, like the other editable model sources. This
renders a flat proxy and the approved paint repairs, never sunlight/shadows.
Run from any directory with Blender --background --python this_file.py.
"""
from pathlib import Path
import bpy
from mathutils import Vector
import hashlib
import json

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / 'output/campus-realism-c-entrance/C-entrance-art-study-v8.blend'
DEST = ROOT / 'game/assets/resources/art/TeachingCEntrance'
DEST.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
scene = bpy.context.scene

wall = bpy.data.materials['Aged clean ochre painted plaster']
# Keep just the surface-wear geometry in front of the original wall plane.
prefixes = ('Old paint ', 'Localized old plaster', 'Fine historic plaster',
            'Fine historic plaster shrinkage', 'Short plaster seam',
            'Slight old repaint', 'Old repaint', 'Historic repaint')
repairs = []
for obj in list(scene.objects):
    if obj.type in {'MESH', 'CURVE'} and (
        obj.name.startswith(prefixes) or any(
            s.material and s.material.name == 'Slightly mismatched older repaint'
            for s in obj.material_slots)):
        repairs.append(obj)
    else:
        bpy.data.objects.remove(obj, do_unlink=True)

# UV range: source-model X [-16,16], height [0,16]. Source front +Z
# becomes Blender -Y on import. Runtime mapping uses that same metre range.
mesh = bpy.data.meshes.new('Albedo projection plane')
mesh.from_pydata([(-16,-24.09,0),(16,-24.09,0),(16,-24.09,16),(-16,-24.09,16)], [], [(0,1,2,3)])
mesh.materials.append(wall)
proxy = bpy.data.objects.new('Lighting-free facade', mesh)
scene.collection.objects.link(proxy)

# Route the existing base-color graphs directly to emission. The image
# contains pigment and wear only; no AO, sun, sky or artificial bounce.
for material in {s.material for o in [proxy, *repairs] for s in o.material_slots if s.material}:
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    color = bsdf.inputs['Base Color']
    emission = tree.nodes.new('ShaderNodeEmission')
    if color.is_linked:
        tree.links.new(color.links[0].from_socket, emission.inputs['Color'])
    else:
        emission.inputs['Color'].default_value = color.default_value[:]
    output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    tree.links.new(emission.outputs[0], output.inputs['Surface'])

bpy.ops.object.camera_add(location=(0,-100,8))
camera = bpy.context.object
camera.rotation_euler = (Vector((0,-24,8))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 32
scene.camera = camera
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.use_denoising = False
scene.render.resolution_x = 2048
scene.render.resolution_y = 1024
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_settings.exposure = 0
scene.view_settings.gamma = 1
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.filepath = str(DEST / 'FacadeAlbedo.png')
bpy.ops.render.render(write_still=True)

# A repeatable, lighting-free mineral grain texture. Periodic value noise
# avoids seams and keeps the generator independent of extra Python packages.
import math
import random
import struct
import zlib
random.seed(241124)
size = 512
grid = [[random.random() for _ in range(64)] for _ in range(64)]
rows = bytearray()
for y in range(size):
    rows.append(0)
    for x in range(size):
        gx, gy = x/8, y/8
        ix, iy = int(gx), int(gy)
        tx, ty = gx-ix, gy-iy
        tx, ty = tx*tx*(3-2*tx), ty*ty*(3-2*ty)
        a = grid[iy%64][ix%64]*(1-tx)+grid[iy%64][(ix+1)%64]*tx
        b = grid[(iy+1)%64][ix%64]*(1-tx)+grid[(iy+1)%64][(ix+1)%64]*tx
        value = round(255*(.5+(random.random()-.5)*.48+(a*(1-ty)+b*ty-.5)*.35))
        rows.extend([value]*3)
def chunk(kind, data):
    return struct.pack('!I',len(data))+kind+data+struct.pack('!I',zlib.crc32(kind+data)&0xffffffff)
(DEST/'MineralDetail.png').write_bytes(b'\x89PNG\r\n\x1a\n'+
    chunk(b'IHDR',struct.pack('!2I5B',size,size,8,2,0,0,0))+
    chunk(b'IDAT',zlib.compress(bytes(rows),9))+chunk(b'IEND',b''))
manifest = {
    'approvedReference': 'C entrance v8, approved 2026-11-24',
    'sourceBlendSha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
    'sourceGeometrySha256': hashlib.sha256((ROOT/'game/assets/resources/models/CampusTeachingCVisual.glb').read_bytes()).hexdigest(),
    'albedo': {'file': 'FacadeAlbedo.png', 'size': [2048,1024], 'colorSpace': 'sRGB',
               'localX': [-16,16], 'height': [0,16], 'lightingBaked': False},
    'detail': {'file': 'MineralDetail.png', 'size': [512,512], 'lightingBaked': False},
    'repairs': len(repairs),
    'generator': 'game/tools/blender/bake_teaching_c_entrance.py',
    'license': 'Original project art, generated locally; no external image service.'
}
(DEST/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('TEACHING C ALBEDO COMPLETE', flush=True)
