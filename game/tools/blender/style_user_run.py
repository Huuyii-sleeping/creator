"""Art-direct the recorded run: stable torso and sagittal leg recovery.

Keep the recorded footfall timing, ankle travel and recovery height. Solve
the legs with two-bone IK after removing lateral travel. The user requested
a quiet upper body rather than the source performance's pelvis/torso sway.
"""
import math
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector


def stabilize_run(rig, action, rest, heights,shoes):
    scene=bpy.context.scene
    rig.animation_data.action=action;rig.animation_data.action_slot=action.slots[0]
    frames=list(range(1,int(action.frame_range[1])+1))
    torso=['Hips','Spine','Chest','Neck','Head','Shoulder.L','Shoulder.R']
    captures=[]
    for frame in frames:
        scene.frame_set(frame);bpy.context.view_layer.update()
        hips=rig.pose.bones['Hips'].head.copy()
        row={'height':hips.z,'legs':{},'arm_pitch':{}}
        clearances=heights()
        for index,side in enumerate(['L','R']):
            upper=rig.pose.bones['UpperArm.'+side]
            direction=(upper.tail-upper.head).normalized()
            row['arm_pitch'][side]=math.atan2(direction.y,-direction.z)
            thigh=rig.pose.bones['Thigh.'+side];foot=rig.pose.bones['Foot.'+side]
            delta=foot.matrix.to_quaternion()@rest[foot.name].to_quaternion().inverted()
            # A foot's lateral axis remains well-conditioned when its toe
            # points down. Extract pitch with atan2, never clamped Euler yaw.
            forward=delta@Vector((0,-1,0))
            pitch=math.atan2(-forward.z,-forward.y)
            row['legs'][side]={'y':foot.head.y-thigh.head.y,'z':foot.head.z,
                'pitch':pitch,'clearance':max(0.,clearances[index])}
        captures.append(row)
    arm_ranges={side:np.percentile([row['arm_pitch'][side] for row in captures[:-1]],[0,100])
                for side in ['L','R']}
    arm_centers={side:float(np.mean(arm_ranges[side])) for side in ['L','R']}
    # Keep the recorded opposing arm rhythm but reduce its large amplitude.
    arm_factors={side:math.radians(22)/max(.001,float(np.ptp(arm_ranges[side]))/2)
                 for side in ['L','R']}
    body_height=float(np.median([row['height'] for row in captures[:-1]]))
    lengths={side:[rig.data.bones[n+'.'+side].length for n in ['Thigh','Shin']] for side in ['L','R']}
    # The torso is fixed in character space; the game controller still owns
    # whole-character translation and turning.
    def set_rotation(name,rotation):
        pb=rig.pose.bones[name];matrix=rotation.to_matrix().to_4x4();matrix.translation=pb.head
        pb.matrix=matrix;bpy.context.view_layer.update()
    def point_bone(name,direction):
        y=direction.normalized();x=Vector((1,0,0));z=x.cross(y).normalized()
        set_rotation(name,Matrix((x,y,z)).transposed().to_quaternion())
    def rest_swing(name,direction):
        original=rest[name].to_3x3()@Vector((0,1,0))
        swing=original.rotation_difference(direction.normalized())
        set_rotation(name,swing@rest[name].to_quaternion())
    def swing_arm(side,sign,pitch):
        # Use anatomical directions from the A pose with minimal swing.
        # Averaging each bone's captured world quaternion independently
        # retained shoulder/forearm twist. These directions define a quiet
        # runner stance with elbows below shoulders and hands in front.
        upper='UpperArm.'+side;forearm='Forearm.'+side;hand='Hand.'+side
        rest_swing(upper,Vector((sign*.035,.035,-.26)))
        rest_swing(forearm,Vector((sign*.025,-.215,-.055)))
        delta=rig.pose.bones[forearm].matrix.to_quaternion()@rest[forearm].to_quaternion().inverted()
        set_rotation(hand,delta@rest[hand].to_quaternion())
        neutral={name:rig.pose.bones[name].matrix.to_quaternion() for name in [upper,forearm,hand]}
        # Rotate the connected arm as a unit in the forward/backward plane.
        # This preserves elbow bend and wrist alignment through the swing.
        swing=Quaternion((1,0,0),pitch)
        for name in [upper,forearm,hand]:set_rotation(name,swing@neutral[name])
    def solve_leg(side,target,pitch):
        hip=rig.pose.bones['Thigh.'+side].head.copy()
        first,second=lengths[side]
        delta=target-hip;distance=delta.length
        # Keep a small knee bend at full extension and never stretch bones.
        distance=min(distance,(first+second)*.999)
        along=delta.normalized()
        target=hip+along*distance
        cosine=max(-1.,min(1.,(first*first+distance*distance-second*second)/(2*first*distance)))
        forward=Vector((0,along.z,-along.y)).normalized()
        knee=hip+along*(first*cosine)+forward*(first*math.sqrt(max(0.,1-cosine*cosine)))
        point_bone('Thigh.'+side,knee-hip)
        point_bone('Shin.'+side,target-knee)
        for part in ['Foot','Toe']:
            name=part+'.'+side
            # Neutralizing bone yaw alone leaves the actual mesh's 15-degree
            # toe-out untouched. Rebase the supplied shoe's measured long
            # axis, then apply recorded sagittal pitch in character space.
            set_rotation(name,Quaternion((1,0,0),pitch)
                         @Quaternion((0,0,1),-shoes[side]['yaw_radians'])@rest[name].to_quaternion())
    for frame,row in zip(frames,captures):
        scene.frame_set(frame);bpy.context.view_layer.update()
        rig.pose.bones['Root'].matrix_basis=Matrix.Identity(4)
        for name in torso:rig.pose.bones[name].matrix_basis=Matrix.Identity(4)
        hip=rig.pose.bones['Hips']
        hip.location=rest['Hips'].to_3x3().inverted()@Vector((0,0,body_height-rest['Hips'].translation.z))
        bpy.context.view_layer.update()
        for side,sign in [('L',1),('R',-1)]:
            pitch=(row['arm_pitch'][side]-arm_centers[side])*arm_factors[side]
            swing_arm(side,sign,pitch)
        targets={}
        for side in ['L','R']:
            motion=row['legs'][side];hip=rig.pose.bones['Thigh.'+side].head
            targets[side]=Vector((hip.x,hip.y+motion['y'],motion['z']))
            solve_leg(side,targets[side],motion['pitch'])
        # Match the captured sole clearance with the actual weighted mesh.
        # Move the ankle goal, never the pelvis; this keeps the upper body
        # still without relying on per-frame root bobbing to touch the floor.
        for _ in range(3):
            soles=heights()
            for index,side in enumerate(['L','R']):
                motion=row['legs'][side]
                targets[side].z+=motion['clearance']-soles[index]
                solve_leg(side,targets[side],motion['pitch'])
        for pb in rig.pose.bones:
            pb.rotation_mode='QUATERNION'
            pb.keyframe_insert('location',frame=frame,group=pb.name)
            pb.keyframe_insert('rotation_quaternion',frame=frame,group=pb.name)
    for curve in action.fcurves:
        for key in curve.keyframe_points:key.interpolation='LINEAR'
    scene.frame_set(1);bpy.context.view_layer.update()
    return {'style':'Sagittal two-bone IK; actual shoe long axes corrected; fixed torso with captured sagittal arm swing and natural elbow/wrist alignment',
        'body_height_m':body_height,'arm_swing_limit_degrees':22,
        'arm_motion_factors':arm_factors,'shoe_surface_calibration':shoes}
