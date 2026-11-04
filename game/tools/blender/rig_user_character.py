"""Bind the supplied character and retarget recorded human locomotion.

The source GLB is preserved in .asset-cache/user-character. Mesh topology and
three PBR textures are retained; only transforms, weights, a skeleton and clips
are added. Motion is in-place: the Cocos capsule owns world translation.
"""
from __future__ import annotations

import hashlib
import json
import struct
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / '.asset-cache/user-character/UserCharacter-original.glb'
OUTPUT = ROOT.parent / 'output/player-animation-20261022'
DEST = ROOT / 'assets/resources/models/UserCharacter.glb'
OUTPUT.mkdir(parents=True, exist_ok=True)
SOURCE_SHA = 'aa04c5226e939038a977ad7f625a8fddcd5ea79da8a76aae93eb200f55e375ec'


def load_source():
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SOURCE_SHA
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(SOURCE))
    meshes = [ob for ob in bpy.data.objects if ob.type == 'MESH']
    assert len(meshes) == 1
    ob = meshes[0]
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    height = max(v.co.z for v in ob.data.vertices) - min(v.co.z for v in ob.data.vertices)
    ob.scale = (1.85/height,)*3
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.name = 'UserCharacterMesh'
    ob.data.name = 'UserCharacterGeometry'
    # Read-only input fingerprint of the normalized rest shape.
    coords = np.empty(len(ob.data.vertices)*3, dtype=np.float32)
    ob.data.vertices.foreach_get('co', coords)
    return ob, coords.reshape(-1,3)


def build_rig():
    data = bpy.data.armatures.new('UserCharacterSkeleton')
    rig = bpy.data.objects.new('UserCharacterRig', data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(name, head, tail, parent=None):
        b = data.edit_bones.new(name)
        b.head = head; b.tail = tail
        if parent: b.parent = data.edit_bones[parent]
    bone('Root', (0,0,0), (0,0,.16))
    bone('Hips', (0,.025,.90), (0,.02,1.045), 'Root')
    bone('Spine', (0,.02,1.045), (0,.026,1.275), 'Hips')
    bone('Chest', (0,.026,1.275), (0,.03,1.46), 'Spine')
    bone('Neck', (0,.03,1.46), (0,.026,1.585), 'Chest')
    bone('Head', (0,.026,1.585), (0,.025,1.79), 'Neck')
    for side, s in [('L',1), ('R',-1)]:
        bone('Shoulder.'+side, (s*.035,.03,1.446), (s*.181,.03,1.447), 'Chest')
        bone('UpperArm.'+side, (s*.181,.03,1.447), (s*.253,.003,1.184), 'Shoulder.'+side)
        bone('Forearm.'+side, (s*.253,.003,1.184), (s*.348,-.048,.944), 'UpperArm.'+side)
        bone('Hand.'+side, (s*.348,-.048,.944), (s*.38,-.075,.841), 'Forearm.'+side)
        bone('Thigh.'+side, (s*.105,.025,.90), (s*.117,.022,.515), 'Hips')
        bone('Shin.'+side, (s*.117,.022,.515), (s*.134,.055,.12), 'Thigh.'+side)
        bone('Foot.'+side, (s*.134,.055,.12), (s*.137,-.104,.045), 'Shin.'+side)
        bone('Toe.'+side, (s*.137,-.104,.045), (s*.137,-.171,.03), 'Foot.'+side)
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def skin_mesh(ob, rig, coords):
    """Blender bone-heat binding on a watertight proxy, transferred to the full mesh."""
    rig.data.bones['Root'].use_deform=False
    proxy=ob.copy();proxy.data=ob.data.copy()
    bpy.context.collection.objects.link(proxy);proxy.name='BindingProxy'
    bpy.ops.object.select_all(action='DESELECT')
    proxy.select_set(True);bpy.context.view_layer.objects.active=proxy
    remesh=proxy.modifiers.new('WatertightBindingProxy','REMESH')
    remesh.mode='VOXEL';remesh.voxel_size=.012;remesh.use_smooth_shade=True
    bpy.ops.object.modifier_apply(modifier=remesh.name)
    proxy_vertices=len(proxy.data.vertices)
    rig.select_set(True);bpy.context.view_layer.objects.active=rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    assert all(v.groups for v in proxy.data.vertices), 'Bone heat binding failed'
    bpy.context.view_layer.objects.active=proxy
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=.6,repeat=4)
    bpy.ops.object.mode_set(mode='OBJECT')
    refine_anatomical_weights(proxy)
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    for group in proxy.vertex_groups:ob.vertex_groups.new(name=group.name)
    transfer=ob.modifiers.new('SurfaceWeightTransfer','DATA_TRANSFER')
    transfer.object=proxy;transfer.use_vert_data=True
    transfer.data_types_verts={'VGROUP_WEIGHTS'};transfer.vert_mapping='POLYINTERP_NEAREST'
    transfer.layers_vgroup_select_src='ALL';transfer.layers_vgroup_select_dst='NAME'
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True);bpy.context.view_layer.objects.active=ob
    bpy.ops.object.modifier_apply(modifier=transfer.name)
    ob.parent=rig
    modifier=ob.modifiers.new('UserCharacterSkin','ARMATURE');modifier.object=rig
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.data.bones['Root'].use_deform=True
    assert all(v.groups for v in ob.data.vertices), 'Weight transfer left unbound vertices'
    bpy.data.objects.remove(proxy,do_unlink=True)
    return {'method':'Blender bone heat + nearest-surface weight transfer',
            'proxy_voxel_size_m':.012,'proxy_vertices':proxy_vertices,
            'max_influences':4,'unweighted_vertices':0}


def refine_anatomical_weights(proxy):
    """Constrain heat diffusion across the close-fitting arms and shirt hem.

    The source has nearly closed armpits. Voxel heat alone sends upper-arm
    weights into the central chest, and thigh weights up into the T-shirt.
    Smooth anatomical masks keep the heat solution at the joints, while
    returning these nonlocal influences to the torso. This changes binding,
    not the source surface or the recorded motion.
    """
    coords=np.array([v.co[:] for v in proxy.data.vertices])
    names=[g.name for g in proxy.vertex_groups]
    indices={name:i for i,name in enumerate(names)}
    weights=np.zeros((len(coords),len(names)))
    for v in proxy.data.vertices:
        for g in v.groups:weights[v.index,g.group]=g.weight
    def smoothstep(a,b,x):
        t=np.clip((x-a)/(b-a),0,1)
        return t*t*(3-2*t)
    x,z=coords[:,0],coords[:,2]
    chest=smoothstep(1.18,1.40,z)
    shoulder_height=smoothstep(1.34,1.48,z)
    for suffix,sign in [('L',1),('R',-1)]:
        lateral=sign*x
        # Preserve the sleeve/shoulder attachment; clear arm influence from
        # the rib cage and abdomen, with a continuous transition at the axilla.
        low=.155-.05*shoulder_height
        high=.235-.055*shoulder_height
        arm_mask=smoothstep(low,high,lateral)
        shoulder_mask=smoothstep(.045,.145,lateral)
        for bone in ['Shoulder','UpperArm','Forearm','Hand']:
            col=indices[bone+'.'+suffix]
            mask=shoulder_mask if bone=='Shoulder' else arm_mask
            removed=weights[:,col]*(1-mask)
            weights[:,col]*=mask
            weights[:,indices['Spine']]+=removed*(1-chest)
            weights[:,indices['Chest']]+=removed*chest
        for bone in ['Thigh','Shin','Foot','Toe']:
            col=indices[bone+'.'+suffix]
            # Clothing above the pelvis follows the pelvis, not a moving leg.
            removed=weights[:,col]*smoothstep(.90,1.01,z)
            weights[:,col]-=removed
            weights[:,indices['Hips']]+=removed
            # Keep the opposite leg from tugging vertices below the crotch.
            weights[:,col]*=1-(1-smoothstep(-.015,.035,lateral))*(1-smoothstep(.70,.94,z))
    weights/=weights.sum(axis=1,keepdims=True)
    all_ids=list(range(len(coords)))
    for col,group in enumerate(proxy.vertex_groups):
        group.remove(all_ids)
        for i in np.flatnonzero(weights[:,col]>1e-8):
            group.add([int(i)],float(weights[i,col]),'REPLACE')


def strip_unsupported_specular():
    data=DEST.read_bytes();length=struct.unpack_from('<I',data,12)[0]
    document=json.loads(data[20:20+length])
    for material in document.get('materials',[]):
        extensions=material.get('extensions',{})
        extensions.pop('KHR_materials_specular',None)
        if not extensions:material.pop('extensions',None)
    for key in ['extensionsUsed','extensionsRequired']:
        if key in document:
            document[key]=[name for name in document[key] if name!='KHR_materials_specular']
            if not document[key]:document.pop(key)
    payload=json.dumps(document,separators=(',',':')).encode()
    payload+=b' '*((-len(payload))%4)
    tail=data[20+length:]
    DEST.write_bytes(struct.pack('<III',0x46546c67,2,20+len(payload)+len(tail))+
                     struct.pack('<II',len(payload),0x4e4f534a)+payload+tail)


def main():
    # Recorded performances are retargeted by Rokoko, then cropped for game loops.
    import sys
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from retarget_user_mocap import main as retarget
    from package_user_mocap import main as package
    retarget()
    package()


if __name__=='__main__':main()
