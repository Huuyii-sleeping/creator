"""Original seamless material masks, metres mapped by the C interior shaders.
R=plaster microheight, G=old paint mottling, B=terrazzo aggregate, A=paint abrasion.
No light, shadow, ambient occlusion or time-of-day tint is baked in this image.
Uses the bundled Python with numpy and Pillow, not Blender's Python.
"""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
import random,json,hashlib
ROOT=Path(__file__).resolve().parents[3];DEST=ROOT/'game/assets/resources/art/TeachingCEntrance';N=1024;g=np.random.default_rng(291126);r=random.Random(291126)
def periodic_field(cells):
 grid=g.random((cells,cells));q=np.linspace(0,cells,N,endpoint=False);i=q.astype(int);t=q-i;t=t*t*(3-2*t)
 a=grid[i[:,None]%cells,i[None,:]%cells];b=grid[i[:,None]%cells,(i[None,:]+1)%cells]
 c=grid[(i[:,None]+1)%cells,i[None,:]%cells];d=grid[(i[:,None]+1)%cells,(i[None,:]+1)%cells]
 return (a*(1-t[None,:])+b*t[None,:])*(1-t[:,None])+(c*(1-t[None,:])+d*t[None,:])*t[:,None]
fine=np.clip(127+g.normal(0,22,(N,N))+(periodic_field(96)-.5)*35,0,255).astype('uint8')
broad=np.clip(127+(periodic_field(6)-.5)*145+(periodic_field(21)-.5)*50,0,255).astype('uint8')
im=Image.new('L',(N,N),123);d=ImageDraw.Draw(im)
for _ in range(11500):
 x=r.randrange(N);y=r.randrange(N);size=r.choice([1,1,2,2,3,4,5]);value=r.choice([60,78,92,154,171,195,209,221])
 for dx in [0,-N,N]:
  for dy in [0,-N,N]:d.polygon([(x+dx,y+dy),(x+size+dx,y+dy),(x+size+1+dx,y+size+dy),(x+dx,y+size+1+dy)],fill=value)
aggregate=np.asarray(im)
scuffs=np.clip((periodic_field(18)-.55)*3,0,1)*np.clip((periodic_field(125)-.46)*3,0,1)*255
pixels=np.stack([fine,broad,aggregate,scuffs.astype('uint8')],axis=-1)
path=DEST/'InteriorSurfaceMasks.png';Image.fromarray(pixels).save(path)
(DEST/'InteriorSurfaceMasks.manifest.json').write_text(json.dumps({'generator':'game/tools/blender/generate_interior_surface.py','seed':291126,'size':[N,N],'channels':{'R':'fine plaster height','G':'paint mottling','B':'terrazzo aggregate','A':'paint abrasion'},'tileMetres':2,'lightingBaked':False,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()},indent=2)+'\n')
print(path,path.stat().st_size)
