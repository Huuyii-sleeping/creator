"""Retarget supplied locomotion FBX with the official Rokoko operator.

Only bind-reference calibration, root travel removal and ground alignment
are applied. The imported recording supplies the limb and torso rotations.
"""
from pathlib import Path
import hashlib,json,math
import bpy
import numpy as np
from mathutils import Matrix,Quaternion,Vector
from retarget_user_mocap import activate,register_rokoko,reset

ROOT=Path(__file__).resolve().parents[2]
CONFIG=ROOT/'tools/user-walk-source.json'
MAPPING={'Hips':'Hips','Spine':'Spine','Spine2':'Chest','Neck':'Neck','Head':'Head'}
for side,suffix in [('Left','L'),('Right','R')]:
    for src,dst in [('Shoulder','Shoulder'),('Arm','UpperArm'),('ForeArm','Forearm'),
                    ('Hand','Hand'),('UpLeg','Thigh'),('Leg','Shin'),('Foot','Foot'),('ToeBase','Toe')]:
        MAPPING[side+src]=dst+'.'+suffix


def calibrate(source,target):
    action=source.animation_data.action
    source.animation_data.action=None
    for pb in source.pose.bones:pb.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()
    source_scale=source.matrix_world.to_scale().x
    source_leg=sum(source.data.bones['mixamorig:'+n].length for n in ['LeftUpLeg','LeftLeg'])*source_scale
    target_leg=sum(target.data.bones[n].length for n in ['Thigh.L','Shin.L'])
    scale=target_leg/source_leg
    source.scale*=scale
    bpy.context.view_layer.update()
    source.location+=target.data.bones['Hips'].head_local-(source.matrix_world@source.pose.bones['mixamorig:Hips'].head)
    bpy.context.view_layer.update()
    world=source.matrix_world.to_quaternion()
    reference={pb.name:pb.matrix.copy() for pb in source.pose.bones}
    for side,suffix in [('Left','L'),('Right','R')]:
        for src,dst in [('Arm','UpperArm'),('ForeArm','Forearm'),('Hand','Hand'),('UpLeg','Thigh'),('Leg','Shin')]:
            pb=source.pose.bones['mixamorig:'+side+src];tb=target.data.bones[dst+'.'+suffix]
            current=(world@(pb.tail-pb.head)).normalized()
            desired=(tb.tail_local-tb.head_local).normalized()
            delta=current.rotation_difference(desired)
            matrix=(world.inverted()@delta@world@pb.matrix.to_quaternion()).to_matrix().to_4x4()
            matrix.translation=pb.head;pb.matrix=matrix;bpy.context.view_layer.update()
        # Preserve the flat source sole reference after matching the shins.
        for part in ['Foot','ToeBase']:
            pb=source.pose.bones['mixamorig:'+side+part]
            matrix=reference[pb.name].to_quaternion().to_matrix().to_4x4()
            matrix.translation=pb.head;pb.matrix=matrix;bpy.context.view_layer.update()
    # CURRENT retargeting needs a calibration pose before the performance.
    # Frame zero is excluded from the exported recording.
    pose={pb.name:(pb.location.copy(),pb.rotation_quaternion.copy(),pb.scale.copy()) for pb in source.pose.bones}
    source.animation_data.action=action;source.animation_data.action_slot=action.slots[0]
    for pb in source.pose.bones:
        pb.rotation_mode='QUATERNION'
        pb.location,pb.rotation_quaternion,pb.scale=pose[pb.name]
        for path in ['location','rotation_quaternion','scale']:pb.keyframe_insert(path,frame=0,group=pb.name)
    bpy.context.scene.frame_set(0);bpy.context.view_layer.update()
    return scale


def adapt_fbx_walk(rig,rest,heights,shoes,*,config_path=CONFIG,reference_path=None,clip_name='Walk',ground_mode='support'):
    config=json.loads(config_path.read_text());path=ROOT/config['file']
    assert hashlib.sha256(path.read_bytes()).hexdigest()==config['sha256'],'FBX fingerprint changed'
    assert ground_mode in ['support','continuous','recorded']
    scene=bpy.context.scene;scene.render.fps=config['fps']
    reset(rig)
    original_rig=rig
    # Rokoko applies transforms to its target during baking. Use a temporary
    # copy so its rounding of edit-bone references cannot alter the accepted
    # rig, inverse binds, Idle or Run when exporting the replacement Walk.
    rig=original_rig.copy();rig.data=original_rig.data.copy()
    bpy.context.collection.objects.link(rig)
    rig.animation_data_clear();rig.animation_data_create();reset(rig)
    before=set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path),use_anim=True,automatic_bone_orientation=False)
    imported=set(bpy.data.objects)-before
    source=next(ob for ob in imported if ob.type=='ARMATURE')
    source_meshes=[ob for ob in imported if ob.type=='MESH']
    for ob in imported:
        if ob!=source and not (ground_mode=='recorded' and ob in source_meshes):bpy.data.objects.remove(ob,do_unlink=True)
    for n in MAPPING:assert 'mixamorig:'+n in source.pose.bones,n
    # Foot motion is relative to the source's bind soles and the accepted
    # model's shoe shape. Verify the actual shoe axis, not only the shin.
    source_action=source.animation_data.action
    source.animation_data.action=None
    for pb in source.pose.bones:pb.matrix_basis=Matrix.Identity(4)
    bpy.context.view_layer.update()
    foot_bind={side:(source.matrix_world@source.pose.bones['mixamorig:'+side+'Foot'].matrix).to_quaternion()
               for side in ['Left','Right']}
    source.animation_data.action=source_action;source.animation_data.action_slot=source_action.slots[0]
    reference_frames=[];source_floor=[]
    # Store a small geometric reference from the imported recording for
    # regression checks against exported joint directions. This contains
    # motion data only; the FBX reference mannequin is not shipped.
    for frame in range(config['frames'][0],config['frames'][1]+1):
        scene.frame_set(frame);bpy.context.view_layer.update()
        if ground_mode=='recorded':
            lowest=[]
            for ob in source_meshes:
                evaluated=ob.evaluated_get(bpy.context.evaluated_depsgraph_get());data=evaluated.to_mesh()
                coords=np.empty(len(data.vertices)*3,dtype=np.float32);data.vertices.foreach_get('co',coords);coords=coords.reshape(-1,3)
                matrix=np.array(ob.matrix_world)
                lowest.append(float((coords@matrix[2,:3]+matrix[2,3]).min()));evaluated.to_mesh_clear()
            source_floor.append(min(lowest))
        directions={}
        for side,suffix in [('Left','L'),('Right','R')]:
            for src,dst in [('UpLeg','Thigh'),('Leg','Shin'),('Arm','UpperArm'),('ForeArm','Forearm')]:
                pb=source.pose.bones['mixamorig:'+side+src]
                direction=(source.matrix_world.to_3x3()@(pb.tail-pb.head)).normalized()
                # Cocos/glTF uses Y-up: Blender (x,y,z) -> (x,z,-y).
                directions[dst+'.'+suffix]=[float(direction.x),float(direction.z),float(-direction.y)]
            rotation=(source.matrix_world@source.pose.bones['mixamorig:'+side+'Foot'].matrix).to_quaternion()
            axis=Vector(shoes[suffix].get('reference_axis',(0,-1,0)))
            axis=Quaternion((0,0,1),-shoes[suffix]['yaw_radians'])@axis
            direction=rotation@foot_bind[side].inverted()@axis.normalized()
            directions['Shoe.'+suffix]=[float(direction.x),float(direction.z),float(-direction.y)]
        reference_frames.append({'time':(frame-config['frames'][0])/config['fps'],'directions':directions})
    reference={'source_sha256':config['sha256'],'duration_seconds':(config['frames'][1]-config['frames'][0])/config['fps'],
        'frames':reference_frames}
    # Existing walking references keep their established limb-only format.
    if clip_name=='Walk':
        for frame in reference_frames:
            for side in ['L','R']:frame['directions'].pop('Shoe.'+side)
    scale=calibrate(source,rig)
    if ground_mode=='recorded':
        floor=min(source_floor)
        source_floor=[(value-floor)*scale for value in source_floor]
        for frame,height in zip(reference_frames,source_floor):frame['ground_clearance']=height
        for ob in source_meshes:bpy.data.objects.remove(ob,do_unlink=True)
    (reference_path or ROOT/'tools/user-walk-reference.json').write_text(json.dumps(reference,indent=2)+'\n')
    register_rokoko()
    scene.rsl_retargeting_armature_source=source
    scene.rsl_retargeting_armature_target=rig
    scene.rsl_retargeting_auto_scaling=False
    scene.rsl_retargeting_use_pose='CURRENT'
    scene.rsl_retargeting_bone_list.clear()
    for src,dst in MAPPING.items():
        entry=scene.rsl_retargeting_bone_list.add();entry.bone_name_source='mixamorig:'+src;entry.bone_name_target=dst;entry.bone_name_key=''
    activate(rig)
    result=bpy.ops.rsl.retarget_animation();assert result=={'FINISHED'},result
    raw=rig.animation_data.action;raw.name=clip_name+'_FBX_RokokoRaw'
    bpy.data.objects.remove(source,do_unlink=True)
    bpy.data.objects.remove(rig,do_unlink=True)
    rig=original_rig
    rig.animation_data.action=raw;rig.animation_data.action_slot=raw.slots[0]
    start,end=config['frames'];samples=[]
    for frame in range(start,end+1):
        scene.frame_set(frame);bpy.context.view_layer.update()
        samples.append({pb.name:(pb.location.copy(),pb.rotation_quaternion.copy()) for pb in rig.pose.bones})
    first=samples[0]['Hips'][0];last=samples[-1]['Hips'][0]
    first_world=rest['Hips'].to_3x3()@first
    travel=rest['Hips'].to_3x3()@(last-first)
    duration=(end-start)/config['fps']
    endpoint={name:math.degrees(samples[0][name][1].rotation_difference(samples[-1][name][1]).angle) for name in samples[0]}
    assert max(endpoint.values())<1.,endpoint
    action=bpy.data.actions.new(clip_name+'FBX');rig.animation_data.action=action
    for index,sample in enumerate(samples):
        t=index/(len(samples)-1)
        for pb in rig.pose.bones:
            pb.location,pb.rotation_quaternion=sample[pb.name];pb.rotation_mode='QUATERNION'
            correction=samples[-1][pb.name][1].inverted()@samples[0][pb.name][1]
            pb.rotation_quaternion=pb.rotation_quaternion@Quaternion().slerp(correction,t)
        # Animation handles pose; the capsule handles locomotion.
        hip=rig.pose.bones['Hips']
        drift=Vector((first_world.x+travel.x*t,first_world.y+travel.y*t,travel.z*t))
        # The supplied run's instantaneous forward speed is not constant.
        # Remove all forward travel so it cannot oscillate off the capsule.
        if clip_name=='Run':drift.y=(rest['Hips'].to_3x3()@hip.location).y
        hip.location-=rest['Hips'].to_3x3().inverted()@drift
        # Preserve vertical source motion, but close tiny endpoint drift.
        bpy.context.view_layer.update()
        for side in ['L','R']:
            # Compensate only the supplied model's resting shoe toe-out.
            foot=rig.pose.bones['Foot.'+side]
            dynamic=foot.matrix.to_quaternion()@rest[foot.name].to_quaternion().inverted()
            for part in ['Foot','Toe']:
                pb=rig.pose.bones[part+'.'+side];matrix=pb.matrix.copy()
                corrected=dynamic@Quaternion((0,0,1),-shoes[side]['yaw_radians'])@rest[pb.name].to_quaternion()
                matrix=corrected.to_matrix().to_4x4();matrix.translation=pb.head
                pb.matrix=matrix;bpy.context.view_layer.update()
        for pb in rig.pose.bones:
            pb.keyframe_insert('location',frame=index+1,group=pb.name)
            pb.keyframe_insert('rotation_quaternion',frame=index+1,group=pb.name)
    rig.animation_data.action_slot=action.slots[0]
    raw_clearances=[]
    for index in range(len(samples)):
        scene.frame_set(index+1);bpy.context.view_layer.update();raw_clearances.append(heights())
    # Continuous mode keeps the raw vertical motion. Recorded mode matches
    # source sole heights, retaining contact and flight through the cycle.
    ground_offset=min(min(values) for values in raw_clearances)
    clearances=[]
    for index in range(len(samples)):
        scene.frame_set(index+1);bpy.context.view_layer.update()
        offset=min(heights()) if ground_mode=='support' else ground_offset
        if ground_mode=='recorded':offset=min(heights())-source_floor[index]
        rig.pose.bones['Root'].location=rest['Root'].to_3x3().inverted()@Vector((0,0,-offset))
        rig.pose.bones['Root'].keyframe_insert('location',frame=index+1,group='Root')
        bpy.context.view_layer.update();clearances.append(heights())
    for curve in action.fcurves:
        for key in curve.keyframe_points:key.interpolation='LINEAR'
    action.use_fake_user=True
    return action,{'source':config.get('filename','Walking.fbx'),'source_sha256':config['sha256'],'source_bytes':config['bytes'],
        'source_frames':[start,end],'source_fps':config['fps'],'duration_seconds':duration,
        'native_speed_mps':math.hypot(travel.x,travel.y)/duration,'retarget_scale':scale,
        'maximum_loop_correction_degrees':max(endpoint.values()),'sole_clearance':clearances,
        'ground_mode':ground_mode,'ground_reference_offset_m':ground_offset,
        'loop_method':'Complete supplied Mixamo cycle; reference frame excluded; recorded rotation tracks retained',
        'posture_correction':'A-pose reference calibration and original mesh shoe toe-out compensation only'}
