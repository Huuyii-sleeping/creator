"""Retarget recorded CMU motion with Rokoko's official Blender retargeter.

This is a local adapter around the unmodified Rokoko retarget operator.
It calibrates the source A pose, maps anatomy and packages recorded motion.
It does not synthesize a walk/run gait.
"""
from pathlib import Path
import sys, importlib, json, math
import bpy
import numpy as np
from mathutils import Vector, Matrix, Quaternion
ROOT=Path(__file__).resolve().parents[2]
CACHE=ROOT/'.asset-cache/mocap'
OUT=ROOT.parent/'output/player-animation-20261022'
MAPPING={'Hips':'Hips','Spine':'Spine','Neck':'Chest','Neck1':'Neck','Head':'Head'}
for side,suffix in [('Left','L'),('Right','R')]:
    for src,dst in [('Shoulder','Shoulder'),('Arm','UpperArm'),('ForeArm','Forearm'),('Hand','Hand'),('UpLeg','Thigh'),('Leg','Shin'),('Foot','Foot'),('ToeBase','Toe')]:
        MAPPING[side+src]=dst+'.'+suffix

def register_rokoko():
    pkg=next((CACHE/'tools').glob('rokoko-studio*'))
    sys.path.insert(0,str(pkg.parent))
    rsl=importlib.import_module(pkg.name)
    for cls in [rsl.panels.retargeting.BoneListItem,rsl.operators.retargeting.RetargetAnimation]:
        if not cls.is_registered:bpy.utils.register_class(cls)
    rsl.properties.register()
    rsl.core.detection_manager.load_detection_lists()
    return rsl

def activate(ob):
    if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True)
    bpy.context.view_layer.objects.active=ob

def reset(rig):
    rig.animation_data.action=None
    for track in rig.animation_data.nla_tracks:track.mute=True
    for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()

def calibrate_source(source,target):
    scene=bpy.context.scene;scene.frame_set(1);bpy.context.view_layer.update()
    # CMU's first frame is an added T pose, not recorded performance.
    # Match the supplied mesh's A pose only for the retargeting reference.
    for side,suffix in [('Left','L'),('Right','R')]:
        for src,dst in [('Arm','UpperArm'),('ForeArm','Forearm')]:
            pb=source.pose.bones[side+src];tb=target.data.bones[dst+'.'+suffix]
            current=(pb.tail-pb.head).normalized();desired=(tb.tail_local-tb.head_local).normalized()
            delta=current.rotation_difference(desired)
            mat=(delta@pb.matrix.to_quaternion()).to_matrix().to_4x4();mat.translation=pb.head
            pb.matrix=mat;bpy.context.view_layer.update()
        # Match the entire leg reference, just as we do for the arms. CMU's
        # T pose has nearly vertical legs, whereas this mesh's bind pose has
        # abducted thighs and slightly flexed shins. Leaving that mismatch in
        # the reference adds the bind-pose splay to every recorded stride.
        # Preserve the feet's reference orientation: their flat-sole axes
        # already agree, despite different ankle-to-toe bone inclinations.
        feet={name:source.pose.bones[side+name].matrix.to_quaternion()
              for name in ['Foot','ToeBase']}
        for src,dst in [('UpLeg','Thigh'),('Leg','Shin')]:
            pb=source.pose.bones[side+src];tb=target.data.bones[dst+'.'+suffix]
            current=(pb.tail-pb.head).normalized();desired=(tb.tail_local-tb.head_local).normalized()
            delta=current.rotation_difference(desired)
            mat=(delta@pb.matrix.to_quaternion()).to_matrix().to_4x4();mat.translation=pb.head
            pb.matrix=mat;bpy.context.view_layer.update()
        for name,rotation in feet.items():
            pb=source.pose.bones[side+name]
            mat=rotation.to_matrix().to_4x4();mat.translation=pb.head
            pb.matrix=mat;bpy.context.view_layer.update()
    source_leg=sum(source.data.bones[n].length for n in ['LeftUpLeg','LeftLeg'])
    target_leg=sum(target.data.bones[n].length for n in ['Thigh.L','Shin.L'])
    scale=target_leg/source_leg
    source.scale=(scale,)*3
    hip=source.pose.bones['Hips'].head
    source.location=(-hip.x*scale,-hip.y*scale,target.data.bones['Hips'].head_local.z-hip.z*scale)
    bpy.context.view_layer.update()
    return scale

def main():
    register_rokoko()
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from rig_user_character import load_source,build_rig,skin_mesh
    mesh,coords=load_source();target=build_rig();skin_mesh(mesh,target,coords)
    mesh.hide_viewport=True
    target.animation_data_clear();target.animation_data_create()
    for action in list(bpy.data.actions):bpy.data.actions.remove(action)
    scene=bpy.context.scene;scene.render.fps=120
    reports={}
    for name,file in [('Walk','16_15.bvh'),('Run','16_35.bvh'),('Idle','111_28.bvh')]:
        reset(target)
        bpy.ops.import_anim.bvh(filepath=str(CACHE/'cmu'/file),global_scale=.056444,
            axis_forward='-Z',axis_up='Y',use_fps_scale=False)
        source=bpy.context.object
        # Limit idle to an initial eight seconds for inspecting a natural standing segment.
        if name=='Idle':
            for curve in source.animation_data.action.fcurves:
                for index in range(len(curve.keyframe_points)-1,-1,-1):
                    if curve.keyframe_points[index].co.x>960:
                        curve.keyframe_points.remove(curve.keyframe_points[index],fast=True)
        scale=calibrate_source(source,target)
        scene.rsl_retargeting_armature_source=source
        scene.rsl_retargeting_armature_target=target
        scene.rsl_retargeting_auto_scaling=False
        scene.rsl_retargeting_use_pose='CURRENT'
        scene.rsl_retargeting_bone_list.clear()
        for src,dst in MAPPING.items():
            entry=scene.rsl_retargeting_bone_list.add();entry.bone_name_source=src;entry.bone_name_target=dst;entry.bone_name_key=''
        activate(target)
        result=bpy.ops.rsl.retarget_animation()
        assert result=={'FINISHED'},result
        action=target.animation_data.action;action.name=name;action.use_fake_user=True
        target.animation_data.action_slot=action.slots[0]
        report=[]
        for frame in range(2,int(action.frame_range[1])+1):
            scene.frame_set(frame);bpy.context.view_layer.update()
            report.append({'frame':frame,'hips':list(target.pose.bones['Hips'].head),
                'left_ankle':list(target.pose.bones['Foot.L'].head),
                'right_ankle':list(target.pose.bones['Foot.R'].head),
                'left_hand':list(target.pose.bones['Hand.L'].head),
                'right_hand':list(target.pose.bones['Hand.R'].head)})
        reports[name]={'source':file,'scale':scale,'samples':report}
        bpy.data.objects.remove(source,do_unlink=True)
        print('RETARGETED',name,len(report),flush=True)
    reset(target);mesh.hide_viewport=False
    scene.frame_set(1)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UserCharacter-mocap-raw.blend'))
    (OUT/'mocap-raw-trajectories.json').write_text(json.dumps(reports))
    print('RAW_MOCAP_READY',flush=True)
if __name__=='__main__':main()
