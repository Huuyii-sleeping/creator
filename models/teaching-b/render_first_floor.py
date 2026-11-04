"""Refresh the complete first-floor framing without changing the exported asset."""
from pathlib import Path
import sys
import bpy

OUT=Path(__file__).resolve().parent
sys.path.insert(0,str(OUT))
import build_teaching_b as model
bpy.ops.wm.open_mainfile(filepath=str(OUT/'CampusTeachingB.blend'))
model.GROUPS.update({o.name:o for o in bpy.context.scene.objects if o.type=='EMPTY'})
model.visible_floor(1)
model.set_camera((-43,80,49),(0,0,0),40)
bpy.context.scene.render.filepath=str(OUT/'04-first-floor.png')
bpy.ops.render.render(write_still=True)
print('Refreshed first-floor framing; exported GLB unchanged.')
