"""Crop/loop recorded locomotion, remove travel and export the Cocos character."""
from pathlib import Path
import bpy,sys,json,hashlib,math
import numpy as np
from mathutils import Matrix,Vector,Quaternion
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT.parent/'output/player-animation-20261022'
sys.path.insert(0,str(Path(__file__).resolve().parent))
from rig_user_character import strip_unsupported_specular,DEST,SOURCE_SHA
from style_user_run import stabilize_run
from style_user_walk import refine_walk
from refine_user_run_binding import prepare_shoes
from retarget_user_fbx_walk import adapt_fbx_walk,CONFIG as USER_WALK_CONFIG
# Source frames are at 120 Hz. Starts/ends share the same gait phase.
CUTS={'Walk':(205,346),'Run':(48,144),'Idle':(80,320)}
FILES={'Walk':'16_15.bvh','Run':'16_35.bvh','Idle':'111_28.bvh'}

def neutralize_idle_reference(samples,rest):
    """Rebase the captured standing offset onto the model's neutral lower body.

    CMU 111_28 stands with one knee flexed by ~33 degrees. Its small motion
    range does not make it a neutral standing pose. Keep the captured local
    rotation deltas, but use the supplied model's bind pose as the lower-body
    reference (standard reference-pose/additive animation correction).
    Walk and Run are not changed by this standing-only correction.
    """
    names=['Hips']+[bone+'.'+side for side in ['L','R']
                   for bone in ['Thigh','Shin','Foot','Toe']]
    reference={name:samples[0][name][1].copy() for name in names}
    spine_parent=(rest['Hips'].inverted()@rest['Spine']).to_quaternion()
    for sample in samples:
        old_hip=sample['Hips'][1].copy()
        for name in names:
            location,rotation=sample[name]
            sample[name]=(location,reference[name].inverted()@rotation)
        # Preserve the captured torso's world orientation when rebasing the
        # pelvis, otherwise its old counter-rotation makes the body lean back.
        location,rotation=sample['Spine']
        sample['Spine']=(location,spine_parent.inverted()@sample['Hips'][1].inverted()
                        @old_hip@spine_parent@rotation)

def main():
    bpy.ops.wm.open_mainfile(filepath=str(OUT/'UserCharacter-mocap-raw.blend'))
    scene=bpy.context.scene;rig=bpy.data.objects['UserCharacterRig'];mesh=bpy.data.objects['UserCharacterMesh']
    rest={b.name:b.matrix_local.copy() for b in rig.data.bones}
    coords=np.empty(len(mesh.data.vertices)*3,dtype=np.float32);mesh.data.vertices.foreach_get('co',coords);coords=coords.reshape(-1,3)
    shoes=prepare_shoes(mesh,coords)
    sole_ids=np.flatnonzero(coords[:,2]<.045)
    points=np.c_[coords[sole_ids],np.ones(len(sole_ids))]
    names=[g.name for g in mesh.vertex_groups]
    weights=np.zeros((len(sole_ids),len(names)))
    for row,index in enumerate(sole_ids):
        for group in mesh.data.vertices[index].groups:weights[row,group.group]=group.weight
    sides=[points[:,0]>0,points[:,0]<0]
    def heights():
        z=np.zeros(len(points))
        for index,name in enumerate(names):
            if not np.any(weights[:,index]):continue
            skin=rig.pose.bones[name].matrix@rest[name].inverted()
            z+=(points@np.array(skin)[2])*weights[:,index]
        return [float(z[side].min()) for side in sides]
    summaries={};finals=[]
    for name,(start,end) in CUTS.items():
        # Root is not keyed in the imported mocap. Clear the previous clip's
        # ground correction before sampling another action.
        rig.animation_data.action=None
        for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
        raw=bpy.data.actions[name];rig.animation_data.action=raw;rig.animation_data.action_slot=raw.slots[0]
        scene.frame_set(start);bpy.context.view_layer.update()
        hip=rig.pose.bones['Hips']
        forward=(hip.matrix.to_quaternion()@rest['Hips'].to_quaternion().inverted())@Vector((0,-1,0))
        heading=math.atan2(forward.x,-forward.y)
        align=Quaternion((0,0,1),-heading)
        frames=round((end-start)/4)
        samples=[];hip_points=[]
        for index in range(frames+1):
            at=start+(end-start)*index/frames
            scene.frame_set(int(at),subframe=at-int(at));bpy.context.view_layer.update()
            hip_points.append(rig.pose.bones['Hips'].head.copy())
            hip=rig.pose.bones['Hips'];matrix=hip.matrix.copy()
            aligned=(align@matrix.to_quaternion()).to_matrix().to_4x4();aligned.translation=matrix.translation
            hip.matrix=aligned;bpy.context.view_layer.update()
            samples.append({pb.name:(pb.location.copy(),pb.rotation_quaternion.copy()) for pb in rig.pose.bones})
        if name=='Idle':neutralize_idle_reference(samples,rest)
        first=hip_points[0];last=hip_points[-1]
        duration=frames/30
        native_speed=math.hypot(last.x-first.x,last.y-first.y)/duration if name!='Idle' else 0
        raw.name=name+'_RokokoRaw'
        final=bpy.data.actions.new(name);rig.animation_data.action=final
        endpoint_angles={bone:math.degrees(samples[0][bone][1].rotation_difference(samples[-1][bone][1]).angle)
                         for bone in samples[0]}
        # A cut through a gesture/turn cannot be repaired into a neutral loop
        # by spreading a large inverse rotation through the entire motion.
        assert max(endpoint_angles.values())<25, (name,endpoint_angles)
        floors=[]
        for index,sample in enumerate(samples):
            t=index/frames
            for pb in rig.pose.bones:
                pb.location,pb.rotation_quaternion=sample[pb.name]
                pb.rotation_mode='QUATERNION'
            # Remove only overall travel, keeping captured hip sway and vertical bounce.
            hip=rig.pose.bones['Hips']
            drift=Vector((first.x+(last.x-first.x)*t,first.y+(last.y-first.y)*t-.025,0))
            hip.location-=rest['Hips'].to_3x3().inverted()@drift
            # Small endpoint correction makes the selected recorded cycle seamless.
            # Distributed correction avoids a visible hold at the loop boundary.
            for pb in rig.pose.bones:
                first_loc,first_rot=samples[0][pb.name];last_loc,last_rot=samples[-1][pb.name]
                correction=last_rot.inverted()@first_rot
                pb.rotation_quaternion=pb.rotation_quaternion@Quaternion().slerp(correction,t)
            # Close vertical hip drift while leaving measured bounce intact.
            hip.location-=rest['Hips'].to_3x3().inverted()@Vector((0,0,(last.z-first.z)*t))
            bpy.context.view_layer.update()
            floors.append(heights())
            for pb in rig.pose.bones:
                pb.keyframe_insert('location',frame=index+1,group=pb.name)
                pb.keyframe_insert('rotation_quaternion',frame=index+1,group=pb.name)
        rig.animation_data.action_slot=final.slots[0]
        floor_values=np.min(np.array(floors),axis=1)
        baseline=float(np.percentile(floor_values,20))
        clearances=[]
        for index in range(frames+1):
            scene.frame_set(index+1);bpy.context.view_layer.update()
            # Walk/idle always have a support foot. For running preserve recorded flight.
            offset=float(floor_values[index]) if name!='Run' else min(float(floor_values[index]),baseline+.012)
            rig.pose.bones['Root'].location=rest['Root'].to_3x3().inverted()@Vector((0,0,-offset))
            rig.pose.bones['Root'].keyframe_insert('location',frame=index+1,group='Root')
            bpy.context.view_layer.update();clearances.append(heights())
        for curve in final.fcurves:
            for key in curve.keyframe_points:key.interpolation='LINEAR'
        final.use_fake_user=True;finals.append(final)
        summaries[name]={'source':FILES[name],'source_frames':[start,end],'source_fps':120,
            'heading_removed_degrees':math.degrees(heading),
            'duration_seconds':frames/30,'native_speed_mps':native_speed,'floor_baseline':baseline,
            'maximum_loop_correction_degrees':max(endpoint_angles.values()),
            'sole_clearance':clearances,'loop_method':'recorded same-phase cut with distributed quaternion endpoint correction'}
        if name=='Idle':
            summaries[name]['posture_correction']='Captured lower-body deltas rebased onto original model neutral pose; removes constant bent-knee stance'
        print('PACKAGED',name,frames,native_speed,baseline,flush=True)
    run=next(action for action in finals if action.name=='Run')
    summaries['Run']['art_direction']=stabilize_run(rig,run,rest,heights,shoes)
    summaries['Run']['sole_clearance']=[]
    for frame in range(1,int(run.frame_range[1])+1):
        scene.frame_set(frame);bpy.context.view_layer.update()
        summaries['Run']['sole_clearance'].append(heights())
    walk=next(action for action in finals if action.name=='Walk')
    if USER_WALK_CONFIG.exists():
        replacement,summaries['Walk']=adapt_fbx_walk(rig,rest,heights,shoes)
        finals[finals.index(walk)]=replacement
        bpy.data.actions.remove(walk)
        replacement.name='Walk'
    else:
        summaries['Walk']['art_direction']=refine_walk(rig,walk,rest,heights,shoes)
        summaries['Walk']['sole_clearance']=summaries['Walk']['art_direction'].pop('sole_clearance')
    rig.animation_data.action=None
    for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
    for action in list(bpy.data.actions):
        if action not in finals:bpy.data.actions.remove(action)
    for action in finals:
        track=rig.animation_data.nla_tracks.new();track.name=action.name
        strip=track.strips.new(action.name,1,action);track.mute=True
    scene.name='UserCharacter';scene.render.fps=30;scene.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);mesh.select_set(True);bpy.context.view_layer.objects.active=rig
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UserCharacter-rigged.blend'))
    bpy.ops.export_scene.gltf(filepath=str(DEST),export_format='GLB',use_selection=True,
        export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_def_bones=True,
        export_yup=True,export_cameras=False,export_lights=False,export_force_sampling=True,
        export_nla_strips=True,export_frame_range=False,export_anim_slide_to_zero=True)
    strip_unsupported_specular()
    report={'source_sha256':SOURCE_SHA,'output_sha256':hashlib.sha256(DEST.read_bytes()).hexdigest(),
        'bytes':DEST.stat().st_size,'source_vertices':len(coords),'triangles':len(mesh.data.polygons),'bones':len(rig.data.bones),
        'height_m':1.85,'motion_source':'User-supplied Mixamo Walking.fbx (Walk) and CMU recorded capture (Idle/Run)' if USER_WALK_CONFIG.exists() else 'CMU Graphics Lab, recorded human motion capture',
        'retargeter':'Rokoko Studio Live for Blender 1.4.3',
        'reference_calibration':'Source A-pose arms and thigh/shin axes matched to target bind pose; flat-sole foot reference preserved',
        'binding':{'method':'Blender bone heat with anatomical influence masks on a 12 mm voxel proxy, then surface weight transfer',
            'footwear':'Rigid sole weights on Foot with a smooth transition at the ankle cuff',
            'source_mesh_preserved':True,'proxy_vertices':21638,'maximum_influences':4,'unweighted_vertices':0},
        'retargeter_commit':'b031e5a001b3d87e62359d18159c4e4ab479c732','clips':summaries}
    (OUT/'rig-report.json').write_text(json.dumps(report,indent=2)+'\n')
    print('MOCAP_EXPORTED',report['output_sha256'],flush=True)
if __name__=='__main__':main()
