"""Geometry-derived sky transfer and local reflection fields; no fixed sun baked.
Blender --background --python game/tools/blender/bake_teaching_c_daylight.py.
Original source GLBs/physics are read-only. Coefficients follow runtime ambient.
"""
from pathlib import Path
import json,math,hashlib,time,struct,zlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np
ROOT=Path(__file__).resolve().parents[3];DEST=ROOT/'game/assets/resources/art/TeachingCEntrance';data=json.loads((ROOT/'game/assets/resources/layouts/TeachingCPhysics.json').read_text())
pts=[];faces=[];pigments=[]
colors={'inside':(.84,.82,.75),'wall':(.69,.62,.39),'floor':(.58,.62,.56),'slab':(.74,.75,.67),'frame':(.40,.46,.39),'metal':(.32,.38,.32)}
for b in data['batches']:
 if not b['name'].startswith(('Floor_','Roof_','StairRoof_','StairEnclosure_','Foundation_'))or b['material']=='glass':continue
 v=b['positions'];ids=b['indices'];base=len(pts);pts.extend(Vector(v[i:i+3])for i in range(0,len(v),3));faces.extend(tuple(k+base for k in ids[i:i+3])for i in range(0,len(ids),3));pigments.extend([colors.get(b['material'],(.6,.6,.55))]*(len(ids)//3))
bvh=BVHTree.FromPolygons(pts,faces,all_triangles=True,epsilon=.0001)
def png(path,a):
 h,w=a.shape[:2];raw=b''.join(b'\0'+row.tobytes()for row in a)
 def chunk(t,d):return struct.pack('!I',len(d))+t+d+struct.pack('!I',zlib.crc32(t+d)&0xffffffff)
 path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
# Fibonacci sphere integration. Direct sky and a short single diffuse bounce
# retain only environment transfer, not a morning light or tinted albedo image.
N=64;golden=math.pi*(3-math.sqrt(5));directions=[]
for j in range(N):
 y=1-2*(j+.5)/N;r=math.sqrt(1-y*y);a=j*golden;directions.append(Vector((r*math.cos(a),y,r*math.sin(a))))
xs=np.linspace(-57,57,77);zs=np.linspace(-24,24,33);ys=[.3+f*3.6+h for f in range(4)for h in [.5,1.6,2.7]]
atlas=np.zeros((len(zs),len(xs)*len(ys),4),dtype=np.uint8);stats=[];start=time.time()
for yi,y in enumerate(ys):
 for zi,z in enumerate(zs):
  for xi,x in enumerate(xs):
   origin=Vector((x,y,z));energy=0.;moment=Vector()
   for d in directions:
    hit,n,face,distance=bvh.ray_cast(origin,d,100)
    value=0.
    if hit is None:value=1.
    else:
     if n.dot(d)>0:n=-n
     helper=Vector((0,1,0))if abs(n.y)<.9 else Vector((1,0,0));t=n.cross(helper).normalized();bit=n.cross(t);visible=0
     for k in range(4):
      r=math.sqrt((k+.5)/4);a=(k+.5)*golden;bounce=(t*(r*math.cos(a))+bit*(r*math.sin(a))+n*math.sqrt(1-r*r)).normalized()
      if bvh.ray_cast(hit+n*.015,bounce,100)[0] is None:visible+=1
     value=visible/4*sum(pigments[face])/3*.65
    energy+=value;moment+=d*value
   energy/=N;moment/=N
   # RGB stores energy and the first directional moments; all are linear data.
   atlas[zi,yi*len(xs)+xi]=[round(max(0,min(1,energy))*255),round(max(0,min(1,moment.x+.5))*255),round(max(0,min(1,moment.y+.5))*255),round(max(0,min(1,moment.z+.5))*255)]
   stats.append(energy)
 print('DAYLIGHT slice',yi+1,'/',len(ys),round(time.time()-start,1),'s',flush=True)
png(DEST/'DaylightTransfer.png',atlas)
# Reflection pigment and normals from actual opaque architecture. A/B are also
# present for outward-facing C glazing. No lamps, sun shadows or sky pixels.
for name,origin in [('TeachingB',(82.71,0))]:
 other=json.loads((ROOT/f'game/assets/resources/layouts/{name}Physics.json').read_text())
 # B original local remains unrotated. C local x = worldZ-C.originZ.
 # Saved placement is read from the documented site constants below.
 for b in other['batches']:
  if b['name'].startswith('Classroom')or b['material']=='glass':continue
  base=len(pts);v=b['positions'];ids=b['indices']
  for i in range(0,len(v),3):pts.append(Vector((v[i+2]-32.29655121145939,v[i+1],150.41-(82.71+v[i]))))
  faces.extend(tuple(k+base for k in ids[i:i+3])for i in range(0,len(ids),3));hex=other['colors'].get(b['material'],'#a3aaa0');col=tuple(int(hex[k:k+2],16)/255 for k in (1,3,5));pigments.extend([col]*(len(ids)//3))
# Add a neutral ground plane for reflected lower directions.
base=len(pts);pts.extend([Vector((-200,0,-200)),Vector((200,0,-200)),Vector((200,0,200)),Vector((-200,0,200))]);faces.extend([(base,base+2,base+1),(base,base+3,base+2)]);pigments.extend([(.60,.63,.57)]*2)
bvh=BVHTree.FromPolygons(pts,faces,all_triangles=True,epsilon=.0001)
centers=[(-18,26),(18,26),(-18,-26),(18,-26),(-18,10),(18,10),(-18,-10),(18,-10),(-58,0),(58,0)]
W,H=256,128;reflection=np.zeros((H*4,W*10,4),dtype=np.uint8);normals=reflection.copy()
for floor in range(4):
 for ci,(x,z) in enumerate(centers):
  origin=Vector((x,.3+floor*3.6+1.8,z))
  for v in range(H):
   latitude=((v+.5)/H-.5)*math.pi;sy=math.sin(latitude);r=math.cos(latitude)
   for u in range(W):
    longitude=((u+.5)/W-.5)*2*math.pi;d=Vector((r*math.cos(longitude),sy,r*math.sin(longitude)));hit,n,face,distance=bvh.ray_cast(origin,d,150)
    if hit is not None:
     if n.dot(d)>0:n=-n
     reflection[floor*H+v,ci*W+u]=[*(round(c*255)for c in pigments[face]),255]
     normals[floor*H+v,ci*W+u]=[round((n.x*.5+.5)*255),round((n.y*.5+.5)*255),round((n.z*.5+.5)*255),255]
  print('REFLECTION',floor+1,ci+1,round(time.time()-start,1),'s',flush=True)
png(DEST/'LocalReflectionPigment.png',reflection);png(DEST/'LocalReflectionNormal.png',normals)
manifest={'reflectionSourceBuildingBSha256':hashlib.sha256((ROOT/'game/assets/resources/models/CampusTeachingBVisual.glb').read_bytes()).hexdigest(),'reflectionPlacement':{'COriginWorldXZ':[150.41,-122.89655121145939],'BOriginWorldXZ':[82.71,-155.19310242291878]},'generator':'game/tools/blender/bake_teaching_c_daylight.py','sourceSha256':data['sourceSha256'],'skySamples':N,'bounceSamples':4,'bounces':1,'directionalSunBaked':False,'skyEnergy':{'min':min(stats),'max':max(stats)},'volume':{'x':[-57,57,77],'z':[-24,24,33],'y':ys,'channels':['energy','momentX+.5','momentY+.5','momentZ+.5']},'reflection':{'centersXZ':centers,'floorRelativeY':1.8,'faceSize':[W,H],'layout':'10 equirectangular columns, 4 floor rows','limitations':'fixed capture origins, opaque architecture only; no moving doors, avatar, furniture or vegetation; ambient response follows runtime sky; no parallax correction'},'files':{n:hashlib.sha256((DEST/n).read_bytes()).hexdigest()for n in ['DaylightTransfer.png','LocalReflectionPigment.png','LocalReflectionNormal.png']}}
(DEST/'DaylightTransfer.manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print('DONE',round(time.time()-start,1),flush=True)
