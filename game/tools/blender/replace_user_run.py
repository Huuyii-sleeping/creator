"""Retarget supplied Running.fbx without rebuilding the accepted character.

Export a candidate only. Install its Run with install_walk_clip.py --clip Run
so the runtime mesh, skin, textures, Idle and Walk retain their original bytes.
"""
from pathlib import Path
import sys,json,math
import bpy
import numpy as np
from mathutils import Matrix
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT.parent/'output/player-fbx-run-20261023'
TARGET=ROOT.parent/'output/player-second-walk-20261023/UserCharacter-second-walk.blend'
sys.path.insert(0,str(Path(__file__).resolve().parent))
from retarget_user_fbx_walk import adapt_fbx_walk

bpy.ops.wm.open_mainfile(filepath=str(TARGET))
scene=bpy.context.scene;rig=bpy.data.objects['UserCharacterRig'];mesh=bpy.data.objects['UserCharacterMesh']
rest={bone.name:bone.matrix_local.copy() for bone in rig.data.bones}
rig.animation_data.action=None
for track in rig.animation_data.nla_tracks:track.mute=True
for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
coords=np.empty(len(mesh.data.vertices)*3,dtype=np.float32);mesh.data.vertices.foreach_get('co',coords);coords=coords.reshape(-1,3)
shoes={}
for side,sign in [('L',1),('R',-1)]:
 sole=(coords[:,0]*sign>0)&(coords[:,2]<.14)
 heel=coords[sole&(coords[:,1]>.045)].mean(axis=0);toe=coords[sole&(coords[:,1]<-.10)].mean(axis=0);axis=toe-heel
 shoes[side]={'yaw_radians':math.atan2(axis[0],-axis[1])}
 surface=(coords[:,0]*sign>0)&(coords[:,2]<.105)
 heel=coords[surface&(coords[:,1]>.045)].mean(axis=0);toe=coords[surface&(coords[:,1]<-.10)].mean(axis=0)
 shoes[side]['reference_axis']=list(toe-heel)
sole_ids=np.flatnonzero(coords[:,2]<.045);points=np.c_[coords[sole_ids],np.ones(len(sole_ids))]
names=[group.name for group in mesh.vertex_groups];weights=np.zeros((len(sole_ids),len(names)))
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
run,report=adapt_fbx_walk(rig,rest,heights,shoes,config_path=ROOT/'tools/user-run-source.json',
 reference_path=ROOT/'tools/user-run-reference.json',clip_name='Run',ground_mode='recorded')
old=bpy.data.actions.get('Run')
for track in list(rig.animation_data.nla_tracks):rig.animation_data.nla_tracks.remove(track)
if old:bpy.data.actions.remove(old)
run.name='Run'
finals=[bpy.data.actions[name] for name in ['Idle','Walk','Run']]
rig.animation_data.action=None
for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
for action in list(bpy.data.actions):
 if action not in finals:bpy.data.actions.remove(action)
for action in finals:
 track=rig.animation_data.nla_tracks.new();track.name=action.name;track.strips.new(action.name,1,action);track.mute=True
scene.render.fps=30;scene.name='UserCharacter';scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UserCharacter-running.blend'))
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);mesh.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(OUT/'UserCharacter-candidate.glb'),export_format='GLB',use_selection=True,
 export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_def_bones=True,
 export_yup=True,export_cameras=False,export_lights=False,export_force_sampling=True,
 export_nla_strips=True,export_frame_range=False,export_anim_slide_to_zero=True)
clips={}
for name in ['Walk','Run']:
 rig.animation_data.action=None
 for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
 action=bpy.data.actions[name];rig.animation_data.action=action;rig.animation_data.action_slot=action.slots[0]
 values=[]
 for index in range(100):
  frame=1+(action.frame_range[1]-1)*index/100;scene.frame_set(int(frame),subframe=frame-int(frame));bpy.context.view_layer.update()
  values.append([rig.pose.bones['Foot.'+side].head.y-rig.pose.bones['Thigh.'+side].head.y for side in ['L','R']])
 values=np.array(values);clips[name]=(values-values.mean(axis=0))/values.std(axis=0)
errors=[float(np.square(np.roll(clips['Walk'],-offset,axis=0)-clips['Run']).mean()) for offset in range(100)]
report['phase_at_run_start']=int(np.argmin(errors))/100
report['phase_match_error']=min(errors)
report['runtime_height_m']=1.8
report['runtime_reference_speed_mps']=report['native_speed_mps']*1.8/1.85
(OUT/'retarget-report.json').write_text(json.dumps(report,indent=2)+'\n')
print('RUNNING_RETARGETED',json.dumps({key:value for key,value in report.items() if key!='sole_clearance'}),flush=True)
