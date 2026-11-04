"""Clean the recorded walk with anatomical arm swing and foot-goal IK.

The captured footfall timing, step reach and clearance drive the legs. Arms
follow the recorded opposite-leg phase with relaxed elbows. The supplied
shoe surface axes are corrected, and torso sway is reduced in this clip.
"""
import math
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector


def refine_walk(rig,action,rest,heights,shoes):
    scene=bpy.context.scene
    rig.animation_data.action=action;rig.animation_data.action_slot=action.slots[0]
    frames=list(range(1,int(action.frame_range[1])+1))
    captures=[]
    for frame in frames:
        scene.frame_set(frame);bpy.context.view_layer.update()
        hips=rig.pose.bones['Hips'].head.copy()
        row={'height':hips.z,'legs':{}}
        soles=heights()
        for index,side in enumerate(['L','R']):
            thigh=rig.pose.bones['Thigh.'+side];foot=rig.pose.bones['Foot.'+side]
            direction=(thigh.tail-thigh.head).normalized()
            forward=(foot.matrix.to_quaternion()@rest[foot.name].to_quaternion().inverted())@Vector((0,-1,0))
            row['legs'][side]={'y':foot.head.y-thigh.head.y,'z':foot.head.z,
                'pitch':math.atan2(-forward.z,-forward.y),'clearance':max(0.,soles[index]),
                'thigh_pitch':math.atan2(direction.y,-direction.z)}
        captures.append(row)
    mean_height=float(np.mean([row['height'] for row in captures[:-1]]))
    ranges={side:np.percentile([r['legs'][side]['thigh_pitch'] for r in captures[:-1]],[0,100]) for side in ['L','R']}
    centers={side:float(np.mean(ranges[side])) for side in ['L','R']}
    factors={side:math.radians(13)/max(.001,float(np.ptp(ranges[side]))/2) for side in ['L','R']}
    lengths={side:[rig.data.bones[n+'.'+side].length for n in ['Thigh','Shin']] for side in ['L','R']}

    def set_rotation(name,rotation):
        pb=rig.pose.bones[name];matrix=rotation.to_matrix().to_4x4();matrix.translation=pb.head
        pb.matrix=matrix;bpy.context.view_layer.update()

    def point_bone(name,direction):
        y=direction.normalized();x=Vector((1,0,0));z=x.cross(y).normalized()
        set_rotation(name,Matrix((x,y,z)).transposed().to_quaternion())

    def rest_swing(name,direction):
        original=rest[name].to_3x3()@Vector((0,1,0))
        set_rotation(name,original.rotation_difference(direction.normalized())@rest[name].to_quaternion())

    def swing_arm(side,sign,pitch):
        upper='UpperArm.'+side;fore='Forearm.'+side;hand='Hand.'+side
        rest_swing(upper,Vector((sign*.025,0,-.265)))
        rest_swing(fore,Vector((sign*.025,-.065,-.26)))
        delta=rig.pose.bones[fore].matrix.to_quaternion()@rest[fore].to_quaternion().inverted()
        set_rotation(hand,delta@rest[hand].to_quaternion())
        neutral={name:rig.pose.bones[name].matrix.to_quaternion() for name in [upper,fore,hand]}
        swing=Quaternion((1,0,0),pitch)
        for name in [upper,fore,hand]:set_rotation(name,swing@neutral[name])

    def solve_leg(side,target,pitch):
        hip=rig.pose.bones['Thigh.'+side].head.copy()
        first,second=lengths[side];delta=target-hip
        distance=min(delta.length,(first+second)*.999)
        along=delta.normalized();target=hip+along*distance
        cosine=max(-1.,min(1.,(first*first+distance*distance-second*second)/(2*first*distance)))
        forward=Vector((0,along.z,-along.y)).normalized()
        knee=hip+along*(first*cosine)+forward*(first*math.sqrt(max(0.,1-cosine*cosine)))
        point_bone('Thigh.'+side,knee-hip);point_bone('Shin.'+side,target-knee)
        for part in ['Foot','Toe']:
            name=part+'.'+side
            set_rotation(name,Quaternion((1,0,0),pitch)@Quaternion((0,0,1),-shoes[side]['yaw_radians'])@rest[name].to_quaternion())

    clearances=[]
    for frame,row in zip(frames,captures):
        scene.frame_set(frame);bpy.context.view_layer.update()
        for name in ['Root','Hips','Spine','Chest','Neck','Head','Shoulder.L','Shoulder.R']:
            rig.pose.bones[name].matrix_basis=Matrix.Identity(4)
        hip_height=mean_height+(row['height']-mean_height)*.35
        rig.pose.bones['Hips'].location=rest['Hips'].to_3x3().inverted()@Vector((0,0,hip_height-rest['Hips'].translation.z))
        bpy.context.view_layer.update()
        # A forward-moving leg is balanced by its arm moving back. Using the
        # recorded thigh angle retains the footfall phase and loop timing.
        for side,sign in [('L',1),('R',-1)]:
            pitch=-(row['legs'][side]['thigh_pitch']-centers[side])*factors[side]
            swing_arm(side,sign,pitch)
        targets={}
        for side in ['L','R']:
            motion=row['legs'][side];hip=rig.pose.bones['Thigh.'+side].head
            targets[side]=Vector((hip.x,hip.y+motion['y'],motion['z']))
            solve_leg(side,targets[side],motion['pitch'])
        for _ in range(4):
            soles=heights()
            for index,side in enumerate(['L','R']):
                motion=row['legs'][side]
                targets[side].z+=motion['clearance']-soles[index]
                solve_leg(side,targets[side],motion['pitch'])
        clearances.append(heights())
        for pb in rig.pose.bones:
            pb.rotation_mode='QUATERNION'
            pb.keyframe_insert('location',frame=frame,group=pb.name)
            pb.keyframe_insert('rotation_quaternion',frame=frame,group=pb.name)
    for curve in action.fcurves:
        for key in curve.keyframe_points:key.interpolation='LINEAR'
    return {'style':'Recorded walk footfall trajectories with sagittal IK, relaxed contralateral arm swing and neutral torso',
        'arm_swing_limit_degrees':13,'vertical_motion_factor':.35,'sole_clearance':clearances}
