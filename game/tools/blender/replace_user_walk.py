"""Replace only Walk on the accepted rig; keep source mesh and other clips.

The exported candidate is checked and its Walk is grafted into the existing
runtime GLB by tools/install_walk_clip.py. Existing mesh/skin/image bytes are
never regenerated in the installed asset.
"""
from pathlib import Path
import sys,json,math
import bpy
import numpy as np
from mathutils import Matrix
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT.parent/'output/player-second-walk-20261023'
TARGET=ROOT.parent/'output/player-animation-20261022/UserCharacter-rigged.blend'
sys.path.insert(0,str(Path(__file__).resolve().parent))
from retarget_user_fbx_walk import adapt_fbx_walk

bpy.ops.wm.open_mainfile(filepath=str(TARGET))
scene=bpy.context.scene;rig=bpy.data.objects['UserCharacterRig'];mesh=bpy.data.objects['UserCharacterMesh']
rest={bone.name:bone.matrix_local.copy() for bone in rig.data.bones}
rig.animation_data.action=None
for track in rig.animation_data.nla_tracks:track.mute=True
for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
coords=np.empty(len(mesh.data.vertices)*3,dtype=np.float32);mesh.data.vertices.foreach_get('co',coords);coords=coords.reshape(-1,3)
# Read the existing mesh to calibrate its shoe axis; do not change weights.
shoes={}
for side,sign in [('L',1),('R',-1)]:
 sole=(coords[:,0]*sign>0)&(coords[:,2]<.14)
 heel=coords[sole&(coords[:,1]>.045)].mean(axis=0);toe=coords[sole&(coords[:,1]<-.10)].mean(axis=0);axis=toe-heel
 shoes[side]={'yaw_radians':math.atan2(axis[0],-axis[1])}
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
walk,report=adapt_fbx_walk(rig,rest,heights,shoes)
old=bpy.data.actions.get('Walk')
for track in list(rig.animation_data.nla_tracks):rig.animation_data.nla_tracks.remove(track)
if old:bpy.data.actions.remove(old)
walk.name='Walk'
finals=[bpy.data.actions[name] for name in ['Idle','Walk','Run']]
rig.animation_data.action=None
for pb in rig.pose.bones:pb.matrix_basis=Matrix.Identity(4)
for action in list(bpy.data.actions):
 if action not in finals:bpy.data.actions.remove(action)
for action in finals:
 track=rig.animation_data.nla_tracks.new();track.name=action.name;track.strips.new(action.name,1,action);track.mute=True
scene.render.fps=30;scene.name='UserCharacter';scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UserCharacter-second-walk.blend'))
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);mesh.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(OUT/'UserCharacter-candidate.glb'),export_format='GLB',use_selection=True,
 export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_def_bones=True,
 export_yup=True,export_cameras=False,export_lights=False,export_force_sampling=True,
 export_nla_strips=True,export_frame_range=False,export_anim_slide_to_zero=True)
# Match stride phase by normalized ankle trajectories, keeping the existing Run.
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
(OUT/'retarget-report.json').write_text(json.dumps(report,indent=2)+'\n')
print('SECOND_WALK_RETARGETED',json.dumps({key:value for key,value in report.items() if key!='sole_clearance'}),flush=True)
