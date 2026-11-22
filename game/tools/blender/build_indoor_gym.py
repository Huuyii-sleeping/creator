"""Build the approved indoor gym GLB. Run export_indoor_gym_layout.mts first.
Blender X east, -Y south, Z up; glTF exports Cocos X east, Z south, Y up.
Materials are procedural; no third-party textures.
"""
import bpy, math, random, json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
DATA=ROOT/'tools/indoor-gym-layout.json'
data=json.loads(DATA.read_text());spec=data['spec']
OUT=ROOT/'assets/resources/models'
random.seed(9)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
M={};groups={}
for n,h in spec['colors'].items():
 h=h.lstrip('#')
 m=bpy.data.materials.new(n);m.diffuse_color=(*[int(h[i:i+2],16)/255 for i in (0,2,4)],1);m.use_nodes=True
 rgb=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in m.diffuse_color[:3]]
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Roughness'].default_value=.48 if n.startswith('wood') else .7
 if n in ['black','steel']:bs.inputs['Metallic'].default_value=.5;bs.inputs['Roughness'].default_value=.27
 M[n]=m

glass=bpy.data.materials.new('clear safety glass');glass.use_nodes=True
ns=glass.node_tree.nodes;ns.clear();out=ns.new('ShaderNodeOutputMaterial');mix=ns.new('ShaderNodeMixShader');trans=ns.new('ShaderNodeBsdfTransparent');gl=ns.new('ShaderNodeBsdfGlass')
trans.inputs['Color'].default_value=(.99,1,1,1);gl.inputs['Color'].default_value=(.88,.97,1,1);gl.inputs['Roughness'].default_value=.035;gl.inputs['IOR'].default_value=1.45;mix.inputs[0].default_value=.12
glass.node_tree.links.new(trans.outputs[0],mix.inputs[1]);glass.node_tree.links.new(gl.outputs[0],mix.inputs[2]);glass.node_tree.links.new(mix.outputs[0],out.inputs[0]);M['glass']=glass

def box(n,m,x,z,h,w,d,t,group='main'):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,h));o=bpy.context.object;o.name=n;o.dimensions=(w,d,t);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(M[m]);groups.setdefault(group,[]).append(o);return o

def tube(n,m,a,b,r=.035,group='main'):
 a=Vector((a[0],-a[1],a[2]));b=Vector((b[0],-b[1],b[2]));v=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=r,depth=v.length,location=(a+b)/2);o=bpy.context.object;o.name=n;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();o.data.materials.append(M[m]);groups.setdefault(group,[]).append(o);return o

def curve(n,pts,m,r=.035,group='main',close=False):
 c=bpy.data.curves.new(n,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=1
 s=c.splines.new('POLY');s.points.add(len(pts)-1)
 for p,(x,z,h) in zip(s.points,pts):p.co=(x,-z,h,1)
 s.use_cyclic_u=close;o=bpy.data.objects.new(n,c);bpy.context.collection.objects.link(o);o.data.materials.append(M[m]);groups.setdefault(group,[]).append(o);return o

F=spec['floorY'];W=spec['widthM']
box('building plinth','wall',9.8,37,.45,W,66,.9)
box('sports floor','wood',9.8,37,F-.12,W-.5,65.5,.14)
# Individual timber strips with staggered ends.
for k in range(65):
 x=.34+k*.292
 for j in range(23):
  z=4.2+j*3+(1.5 if k%2 else 0)
  a=max(4.2,z);b=min(69.8,z+2.985)
  if b>a:box('maple board',random.choice(['wood','wood','wood2','wood3']),x,(a+b)/2,F-.012,.285,b-a,.024)
# East-facing long windows, view deliberately unobstructed toward the playground.
box('east sill wall','wall',19.45,37,F+.62,.3,66,1.24)
box('east window header','wall',19.45,37,F+6.9,.3,66,2.2)
for z in range(4,71,6):
 box('east pier','wall',19.45,z,F+4,.4,.45,8)
for z in range(7,69,6):
 for q in [-2.7,0,2.7]:box('window mullion','frame',19.45,z+q,F+3.55,.18,.07,4.6)
 box('window transom','frame',19.45,z,F+3.7,.18,5.5,.075)
 for h in [1.3,5.8]:box('window frame','frame',19.45,z,F+h,.19,5.5,.08)
for z in range(7,69,6):box('east glazing','glass',19.44,z,F+3.55,.025,5.35,4.45)
# West wall and north facade disappear only in the explanatory cutaway.
box('west outer wall','wall',.15,37,F+4,.3,66,8,'shell')
for a,b in [(0,7.6),(12,19.6)]:box('north entrance facade','wall',(a+b)/2,4,F+4,b-a,.3,8,'shell')
box('north door lintel','wall',9.8,4,F+6.2,4.4,.3,3.6,'shell')
vs=[(0,-4,F+8),(19.6,-4,F+8),(9.8,-4,F+10.4)]
mesh=bpy.data.meshes.new('north gable');mesh.from_pydata(vs,[],[(0,1,2)]);o=bpy.data.objects.new('north gable infill',mesh);bpy.context.collection.objects.link(o);o.data.materials.append(M['wall']);groups.setdefault('shell',[]).append(o)
vs=[(0,-69.85,F+8),(19.6,-69.85,F+8),(9.8,-69.85,F+10.4)]
mesh=bpy.data.meshes.new('south gable');mesh.from_pydata(vs,[],[(0,1,2)]);o=bpy.data.objects.new('south gable infill',mesh);bpy.context.collection.objects.link(o);o.data.materials.append(M['wall'])
# South door: sealed model only.
box('south wall','wall',8.3,69.85,F+4,16.6,.3,8)
box('south far east jamb','wall',19.35,69.85,F+4,.5,.3,8)
box('south door header','wall',17.8,69.85,F+5.25,2.5,.3,5.5)
box('closed south door','steel',17.8,69.84,F+1.25,2.4,.12,2.5)
box('door center seam','black',17.8,69.75,F+1.25,.035,.02,2.4)
for x in [17.5,18.1]:box('door handle','white',x,69.73,F+1.15,.04,.08,.3)
# Three provisional west equipment rooms, each with a clear east door.
room_spans=spec['roomSpans']
for i,(a,b) in enumerate(room_spans):
 box('room floor','concrete',1.6,(a+b)/2,F-.03,2.6,b-a,.06)
 box('room ceiling','wall',1.55,(a+b)/2,F+3.06,2.9,b-a,.12,'room-roof')
 for z in [a,b]:box('room divider','wall',1.55,z,F+1.5,2.9,.15,3)
 mid=(a+b)/2
 for l,r in [(a,mid-.65),(mid+.65,b)]:box('room door wall','wall',2.95,(l+r)/2,F+1.5,.14,r-l,3)
 box('room door header','wall',2.95,mid,F+2.65,.14,1.3,.7)
 # Open doors are represented as a leaf swung into each room.
 box('open storage door','blue',2.35,mid-.65,F+1.08,1.18,.08,2.16)
 # Shelves, basketballs, folded mats and equipment rack.
 for z in [a+1.3,b-1.4]:
  for h in [.45,1.1,1.8]:box('shelf','steel',.95,z,F+h,1.15,1.9,.06)
  for zz in [z-.8,z+.8]:box('shelf post','steel',.55,zz,F+1.0,.06,.06,2)
  for zz in [z-.55,z,z+.55]:
   bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=.12,location=(1,-zz,F+1.25));bpy.context.object.data.materials.append(M['ball'])
 for k in range(4):box('stacked gym mats','mat',1.05,mid,F+.18+k*.14,1.2,1.9,.12)
# Painted full-court geometry: narrowed 26 x 12 m, explicitly a review draft.
CX=spec['courtCenterX']
for idx,a in enumerate(spec['courtNorths']):
 b=a+spec['courtLengthM']
 def ln(n,ps):
  o=curve(n,[(x,z,0) for x,z in ps],'white',.027);o.scale.z=.02;o.location.z=F+.002;return o
 l,r=CX-spec['courtWidthM']/2,CX+spec['courtWidthM']/2;c=(a+b)/2
 for z in [a,b]:ln('baseline',[(l,z),(r,z)])
 for x in [l,r]:ln('sideline',[(x,a),(x,b)])
 ln('halfway',[(l,c),(r,c)])
 ln('center circle',[(CX+1.8*math.cos(t*math.tau/96),c+1.8*math.sin(t*math.tau/96)) for t in range(97)])
 for end,sign in [(a,1),(b,-1)]:
  free=end+sign*5.4
  # Subdued paint in keys.
  box('key paint','paint',CX,end+sign*2.7,F+.0008,4.8,5.4,.002)
  ln('key',[(CX-2.4,end),(CX-2.4,free),(CX+2.4,free),(CX+2.4,end)])
  ln('free throw circle',[(CX+1.8*math.cos(t*math.tau/96),free+1.8*math.sin(t*math.tau/96)) for t in range(97)])
  center=end+sign*1.575;radius=5.45
  ln('adjusted three point arc',[(CX+radius*math.cos(t*math.pi/96),center+sign*radius*math.sin(t*math.pi/96)) for t in range(97)])
  # Premium black padded mobile backstop, glass backboard, orange rim and hanging white net.
  base=end-sign*1.45;board=end+sign*1.15;rim=board+sign*.38
  box('black padded base','black',CX,base,F+.36,1.35,1.85,.72)
  box('counterweight padding','black',CX,base-sign*.4,F+.85,1.15,.85,.28)
  tube('angled support','black',(CX,base,F+.7),(CX,base+sign*.3,F+3.4),.14)
  tube('horizontal cantilever','black',(CX,base+sign*.3,F+3.4),(CX,board,F+3.4),.12)
  box('clear glass backboard','glass',CX,board,F+3.525,1.8,.035,1.05)
  # White frame and target on the glass.
  for x in [CX-.9,CX+.9]:tube('board side','white',(x,board,F+3.0),(x,board,F+4.05),.03)
  for h in [3.,4.05]:tube('board edge','white',(CX-.9,board,F+h),(CX+.9,board,F+h),.03)
  for x in [CX-.3,CX+.3]:tube('target side','white',(x,board,F+3.05),(x,board,F+3.5),.025)
  tube('target top','white',(CX-.3,board,F+3.5),(CX+.3,board,F+3.5),.025)
  curve('orange ring',[(CX+.23*math.cos(t*math.tau/40),rim+.23*math.sin(t*math.tau/40),F+3.05) for t in range(40)],'orange',.026,close=True)
  for k in range(12):
   t=k*math.tau/12
   tube('net',( 'white'),(CX+.225*math.cos(t),rim+.225*math.sin(t),F+3.03),(CX+.13*math.cos(t+.2),rim+.13*math.sin(t+.2),F+2.65),.009)
# North-south benches parallel to the east windows; six pieces.
for z in spec['benchZs']:
 box('east longitudinal bench','wood2',spec['benchX'],z,F+.46,spec['benchWidthM'],spec['benchLengthM'],.10)
 for dz in [-.65,.65]:box('bench black leg','black',spec['benchX'],z+dz,F+.23,.4,.10,.46)
# Steel roof trusses, kept for interior views.
for z in [7,16,25,34,43,52,61,68]:
 for a,b in [((.3,z,F+8),(9.8,z,F+10.2)),((9.8,z,F+10.2),(19.3,z,F+8)),((.3,z,F+8),(19.3,z,F+8))]:tube('roof truss','steel',a,b,.08,'truss')
 for k in range(6):
  x=.3+k*19/6;x2=x+19/6;h=8+2.2*(1-abs((x+x2)/2-9.8)/9.5)
  tube('truss web','steel',(x,z,F+8),((x+x2)/2,z,F+h),.045,'truss')
for x in [.5,5,9.8,14.6,19.1]:tube('roof longitudinal tie','steel',(x,4,F+8.05),(x,70,F+8.05),.055,'truss')
for z in [16,34,52,64]:
 for x in [5.8,14.2]:
  box('linear light housing','steel',x,z,F+7.7,1.8,.25,.10,'truss')
  box('linear light diffuser','white',x,z,F+7.64,1.65,.2,.025,'truss')
# Gable roof two planes, exterior only.
for side in [-1,1]:
 verts=[(9.8,-3.6,F+10.45),(9.8,-70.4,F+10.45),(9.8+side*10.25,-70.4,F+8.1),(9.8+side*10.25,-3.6,F+8.1)]
 mesh=bpy.data.meshes.new('roof');mesh.from_pydata(verts,[],[(0,1,2,3)]);o=bpy.data.objects.new('metal roof',mesh);bpy.context.collection.objects.link(o);o.data.materials.append(M['roof']);groups.setdefault('roof',[]).append(o)
# North center roller door shown raised: horizontal slats at header + rolled barrel.
# Slats are created by CampusIndoorGymBuilder so visual and collision move together.
tube('roller shutter barrel','steel',(7.5,3.8,F+5.45),(12.1,3.8,F+5.45),.22)
# Two side approaches rise onto one central landing, entirely inside the study envelope.
box('north landing','concrete',9.8,2.75,F/2,5.6,2.5,F)
for side in [-1,1]:
 for i in range(7):
  x=9.8+side*(2.8+(6-i)*.30+.15)
  box('side access stair','concrete',x,2.75,(i+1)*.15/2,.30,2.5,(i+1)*.15)
 for z in [1.5,4.0]:
  tube('stair railing','steel',(9.8+side*2.8,z,F+.95),(9.8+side*4.9,z,.95),.035)
  for k in [0,3,6]:
   x=9.8+side*(2.8+k*.3)
   tube('railing post','steel',(x,z,F-k*.15),(x,z,F-k*.15+.95),.03)
tube('landing front railing','steel',(7,1.5,F+.95),(12.6,1.5,F+.95),.035)
for x in [7,9.8,12.6]:tube('landing railing post','steel',(x,1.5,F),(x,1.5,F+.95),.03)
# South exterior terrain reaches floor level: closed leaf has level threshold.
box('south level apron','concrete',17.8,70.8,F-.15,4.8,1.6,.3)

# Bake curves and batch static pieces by material. Keep one mesh per palette color.
from collections import defaultdict
import hashlib
batches=defaultdict(list)
for o in list(bpy.context.scene.objects):
 if o.type not in {'MESH','CURVE'}:continue
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
 if o.type=='CURVE':bpy.ops.object.convert(target='MESH');o=bpy.context.object
 batches[o.data.materials[0].name].append(o)
for key,objects in batches.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();o=bpy.context.object;o.name='IndoorGym_'+('glass' if key=='clear safety glass' else key)
 # glTF keeps only evaluated geometry; all static translations bake into vertices.
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
mat=M['glass'];ns=mat.node_tree.nodes;ns.clear();bs=ns.new('ShaderNodeBsdfPrincipled');out=ns.new('ShaderNodeOutputMaterial')
bs.inputs['Base Color'].default_value=(.65,.85,.9,.16);bs.inputs['Roughness'].default_value=.15;bs.inputs['Alpha'].default_value=.16
mat.node_tree.links.new(bs.outputs['BSDF'],out.inputs[0]);mat.diffuse_color=(.65,.85,.9,.16);mat.surface_render_method='DITHERED'
# No reference cameras, lights, or hidden study geometry in the runtime asset.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT/'CampusIndoorGymVisual.glb'),export_format='GLB',export_yup=True,export_materials='EXPORT',use_selection=True,export_cameras=False,export_lights=False)
manifest={'generator':'tools/blender/build_indoor_gym.py','layoutSha256':hashlib.sha256(DATA.read_bytes()).hexdigest(),'modelSha256':hashlib.sha256((OUT/'CampusIndoorGymVisual.glb').read_bytes()).hexdigest(),'source':'User-approved scheme B, local procedural materials; no third-party assets','meshes':len(batches),'triangles':sum(len(p.vertices)-2 for o in bpy.context.scene.objects if o.type=='MESH' for p in o.data.polygons)}
(ROOT/'tools/indoor-gym-reference-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps(manifest))
