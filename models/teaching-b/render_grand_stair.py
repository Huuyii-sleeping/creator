"""Frame the complete flared stairs without altering model geometry."""
from pathlib import Path
import sys
import bpy

OUT=Path(__file__).resolve().parent
sys.path.insert(0,str(OUT))
import build_teaching_b as model
bpy.ops.wm.open_mainfile(filepath=str(OUT/'CampusTeachingB.blend'))
model.GROUPS.update({o.name:o for o in bpy.context.scene.objects if o.type=='EMPTY'})
model.visible_floor()
for name,position,target,lens in [
    ('06-grand-stair-front.png',(0,15,82),(0,3.0,37),39),
    ('07-grand-stair-detail.png',(-24,18,68),(0,2.3,40),40),
]:
    model.set_camera(position,target,lens)
    bpy.context.scene.render.filepath=str(OUT/name)
    bpy.ops.render.render(write_still=True)
print('Grand stair views refreshed; GLB unchanged.')
