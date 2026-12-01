"""Bake direction-independent vertex contact occlusion into the runtime GLB.
No re-export: positions, UVs, normals, materials and indices remain byte-exact.
Rerunnable after export_teaching_c_classroom.py; Blender's BVH performs rays.
"""
from pathlib import Path
import json,struct,math,hashlib,time
import numpy as np
from mathutils import Vector,Matrix,Quaternion
from mathutils.bvhtree import BVHTree
ROOT=Path(__file__).resolve().parents[3];DEST=ROOT/'game/assets/resources/art/TeachingCClassroom';path=DEST/'ClassroomFurniture.glb'
raw=path.read_bytes();length=struct.unpack_from('<I',raw,12)[0];g=json.loads(raw[20:20+length]);binary=bytearray(raw[28+length:])
# Remove only this tool's previously appended colour streams on repeated runs.
colour_accessors=sorted({p['attributes']['COLOR_0'] for m in g['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']})
if colour_accessors:
 colour_views=sorted({g['accessors'][i]['bufferView'] for i in colour_accessors})
 assert colour_accessors==list(range(colour_accessors[0],len(g['accessors'])))
 assert colour_views==list(range(colour_views[0],len(g['bufferViews'])))
 binary=binary[:min(g['bufferViews'][i]['byteOffset'] for i in colour_views)]
 g['accessors']=g['accessors'][:colour_accessors[0]];g['bufferViews']=g['bufferViews'][:colour_views[0]]
 for m in g['meshes']:
  for p in m['primitives']:p['attributes'].pop('COLOR_0',None)
widths={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4};types={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}
def accessor(index):
 a=g['accessors'][index];v=g['bufferViews'][a['bufferView']];dtype=np.dtype(types[a['componentType']]);offset=v.get('byteOffset',0)+a.get('byteOffset',0);cols=widths[a['type']]
 return np.ndarray((a['count'],cols),dtype=dtype,buffer=binary,offset=offset,strides=(v.get('byteStride',cols*dtype.itemsize),dtype.itemsize)).copy()
world={}
def walk(i,parent):
 n=g['nodes'][i]
 if 'matrix' in n:m=Matrix(np.array(n['matrix']).reshape(4,4).T)
 else:
  q=n.get('rotation',[0,0,0,1]);m=Matrix.Translation(n.get('translation',[0,0,0]))@Quaternion((q[3],q[0],q[1],q[2])).to_matrix().to_4x4()@Matrix.Diagonal(tuple(n.get('scale',[1,1,1]))+(1,))
 world[i]=parent@m
 for child in n.get('children',[]):walk(child,world[i])
for i in g['scenes'][g.get('scene',0)]['nodes']:walk(i,Matrix.Identity(4))
points=[];faces=[];primitives=[];geometry_digest=hashlib.sha256()
for ni,n in enumerate(g['nodes']):
 if 'mesh' not in n:continue
 m=world[ni];normal=m.to_3x3().inverted().transposed()
 for p in g['meshes'][n['mesh']]['primitives']:
  pos=accessor(p['attributes']['POSITION']);norm=accessor(p['attributes']['NORMAL']);indices=accessor(p['indices']).ravel()
  for idx in [p['attributes']['POSITION'],p['attributes']['NORMAL'],p['attributes']['TEXCOORD_0'],p['indices']]:geometry_digest.update(accessor(idx).tobytes())
  verts=[m@Vector(tuple(v)) for v in pos];normals=[(normal@Vector(tuple(v))).normalized() for v in norm];base=len(points);points+=verts;faces += [tuple(int(i)+base for i in indices[j:j+3]) for j in range(0,len(indices),3)]
  primitives.append((p,verts,normals))
# Include the physical floor and nearby walls; no directional sunlight is baked.
data=json.loads((ROOT/'game/assets/resources/layouts/TeachingCPhysics.json').read_text())
for batch in data['batches']:
 if not batch['name'].startswith('Floor_01_'):continue
 pos=batch['positions'];idx=batch['indices']
 for j in range(0,len(idx),3):
  tri=[tuple(pos[i*3:i*3+3]) for i in idx[j:j+3]]
  if any(max(v[k] for v in tri)<lo or min(v[k] for v in tri)>hi for k,lo,hi in [(0,23.8,32.7),(1,.2,4),(2,14.7,24.3)]):continue
  base=len(points);points += [Vector(v) for v in tri];faces.append((base,base+1,base+2))
bvh=BVHTree.FromPolygons(points,faces,all_triangles=True,epsilon=.00001)
samples=12;golden=math.pi*(3-math.sqrt(5));total=0;minimum=1;maximum=0;start=time.time()
for p,verts,normals in primitives:
 colors=np.ones((len(verts),4),dtype='<f4')
 for i,(pos,n) in enumerate(zip(verts,normals)):
  helper=Vector((0,1,0)) if abs(n.y)<.85 else Vector((1,0,0));t=n.cross(helper).normalized();b=n.cross(t);blocked=0.
  origin=pos+n*.003
  for j in range(samples):
   r=math.sqrt((j+.5)/samples);phi=j*golden;d=t*(r*math.cos(phi))+b*(r*math.sin(phi))+n*math.sqrt(1-r*r)
   hit,_,_,distance=bvh.ray_cast(origin,d,.55)
   if hit is not None:blocked += .45+.55*(1-distance/.55)
  ao=max(.28,1-blocked/samples*.78);colors[i,:3]=ao;minimum=min(minimum,ao);maximum=max(maximum,ao)
 while len(binary)%4:binary.append(0)
 offset=len(binary);payload=colors.tobytes();binary.extend(payload);vi=len(g['bufferViews']);g['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':len(payload),'target':34962})
 ai=len(g['accessors']);g['accessors'].append({'bufferView':vi,'componentType':5126,'count':len(verts),'type':'VEC4'});p['attributes']['COLOR_0']=ai;total+=len(verts)
 print('CONTACT',total,'vertices',round(time.time()-start,1),'s',flush=True)
g['buffers'][0]['byteLength']=len(binary)
jsonbytes=json.dumps(g,separators=(',',':')).encode();jsonbytes+=b' '*((-len(jsonbytes))%4);binary+=b'\x00'*((-len(binary))%4)
out=struct.pack('<III',0x46546c67,2,28+len(jsonbytes)+len(binary))+struct.pack('<II',len(jsonbytes),0x4e4f534a)+jsonbytes+struct.pack('<II',len(binary),0x004e4942)+binary
path.write_bytes(out)
manifest=json.loads((DEST/'manifest.json').read_text());manifest['modelSha256']=hashlib.sha256(out).hexdigest();manifest['contactOcclusion']={'storage':'COLOR_0 RGB linear','samples':samples,'radiusM':.55,'minimum':minimum,'maximum':maximum,'directionalLightingBaked':False,'vertices':total,'geometrySha256':geometry_digest.hexdigest()};(DEST/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n')
print('CONTACT COMPLETE',total,minimum,maximum,len(out),flush=True)
