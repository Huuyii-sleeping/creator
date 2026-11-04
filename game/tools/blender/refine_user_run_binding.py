"""Identify shoe axes from the supplied surface and keep soles rigid."""
import math
import bpy
import numpy as np


def prepare_shoes(mesh, coords):
    """Remove calf influence from the shoes, blending at the ankle cuff.

    Heat weights gave up to 80% calf influence to the back of a shoe. A shoe
    must rotate with its foot rather than shear between foot/calf/toe bones.
    Surface vertices and UVs are unchanged.
    """
    calibration={}
    for side,sign in [('L',1),('R',-1)]:
        ids=np.flatnonzero((coords[:,0]*sign>0)&(coords[:,2]<.20))
        sole=(coords[:,0]*sign>0)&(coords[:,2]<.14)
        heel=coords[sole&(coords[:,1]>.045)].mean(axis=0)
        toe=coords[sole&(coords[:,1]<-.10)].mean(axis=0)
        axis=toe-heel
        yaw=math.atan2(axis[0],-axis[1])
        calibration[side]={'yaw_radians':yaw,'heel':heel.tolist(),'toe':toe.tolist()}
        target=mesh.vertex_groups['Foot.'+side]
        for index in ids:
            z=coords[index,2]
            blend=max(0.,min(1.,(z-.12)/.08));blend=blend*blend*(3-2*blend)
            vertex=mesh.data.vertices[int(index)]
            weights={g.group:g.weight for g in vertex.groups}
            if blend>=1:continue
            for group,weight in weights.items():
                mesh.vertex_groups[group].add([int(index)],float(weight*blend),'REPLACE')
            target.add([int(index)],float(weights.get(target.index,0)*blend+1-blend),'REPLACE')
    bpy.context.view_layer.objects.active=mesh
    bpy.ops.object.select_all(action='DESELECT');mesh.select_set(True)
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return calibration
