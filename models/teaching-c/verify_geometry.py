"""Independent ray checks against the exported source geometry, no game integration."""
from pathlib import Path
import json,math,hashlib
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT=Path(__file__).resolve().parent
M=json.loads((OUT/'manifest.json').read_text());S=M['spec'];H=S['floorHeightM']
bpy.ops.wm.open_mainfile(filepath=str(OUT/'CampusTeachingC.blend'))
bpy.context.view_layer.update()

def coordinates(p): return Vector((p[0],-p[2],p[1]))

vertices=[];polygons=[]
for obj in bpy.context.scene.objects:
    if obj.type!='MESH' or obj.name=='PreviewGround': continue
    parent=obj;moving=False
    while parent:
        moving=moving or parent.get('kind')=='door';parent=parent.parent
    if moving: continue
    offset=len(vertices)
    vertices.extend(obj.matrix_world@v.co for v in obj.data.vertices)
    polygons.extend(tuple(offset+i for i in p.vertices) for p in obj.data.polygons)
tree=BVHTree.FromPolygons(vertices,polygons)
checks=[]

def record(name,passed,detail=None):
    checks.append({'name':name,'passed':bool(passed),'detail':detail})

def down(point,distance=.6): return tree.ray_cast(coordinates(point),Vector((0,0,-1)),distance)

def free_segment(a,b):
    start=coordinates(a);end=coordinates(b);d=end-start
    hit=tree.ray_cast(start,d.normalized(),d.length)
    return hit[0] is None

# Treads must exist at their declared height, with actual headroom to the next storey.
for flight in M['stairs']:
    for i,step in enumerate(flight['steps']):
        x,y,z=step['centerM'];hit=down((x,y+.3,z))
        actual=hit[0].z if hit[0] else None
        record(f'{flight["id"]}: tread {i+1}',actual is not None and abs(actual-y)<.025,{'expected':y,'actual':actual})
        record(f'{flight["id"]}: headroom {i+1}',free_segment((x,y+.06,z),(x,y+2.16,z)))

# Full corridor circuit at every level, including arc/straight joins and stair arrivals.
L=S['straightLengthM']/2;C=S['courtyardRadiusM'];radius=C+S['corridorWidthM']/2
circuit=[]
for sign in (-1,1):
    circuit.extend(((-L+2*L*i/40),sign*radius) for i in range(41))
for cx,start in [(-L,math.pi/2),(L,-math.pi/2)]:
    circuit.extend((cx+radius*math.cos(start+math.pi*i/48),radius*math.sin(start+math.pi*i/48)) for i in range(49))
for floor in range(S['floors']):
    y=floor*H
    for i,(x,z) in enumerate(circuit):
        hit=down((x,y+.3,z));actual=hit[0].z if hit[0] else None
        record(f'floor {floor+1}: corridor floor {i}',actual is not None and abs(actual-y)<.025,{'expected':y,'actual':actual})
        record(f'floor {floor+1}: corridor headroom {i}',free_segment((x,y+.06,z),(x,y+2.16,z)))

# Each door has a real wall opening, independently of its movable panel.
for portal in M['portals']:
    if portal['name']=='MainLobbyRoute': continue
    f=portal['frame'];nx,nz=f[4],f[5];tx,tz=f[2],f[3]
    x,cy,z=portal['centerM'];bottom=portal['floor']*H
    for offset in (-portal['widthM']*.30,portal['widthM']*.30):
        for height in (.65,1.4,2.1):
            yy=bottom+height;px=x+tx*offset;pz=z+tz*offset
            a=(px-nx*.27,yy,pz-nz*.27);b=(px+nx*.27,yy,pz+nz*.27)
            record(f'{portal["name"]}: opening {offset:.2f}/{height}',free_segment(a,b))

# Main entrance is level and branches into the courtyard beside the central staircase.
main_paths=[[(0,26),(0,17),(6.65,17),(6.65,10)],[(0,26),(0,17),(-6.65,17),(-6.65,10)]]
for j,path in enumerate(main_paths):
    for k,(a,b) in enumerate(zip(path,path[1:])):
        length=math.hypot(b[0]-a[0],b[1]-a[1]);n=max(1,math.ceil(length/.5))
        for i in range(n+1):
            t=i/n;x=a[0]+(b[0]-a[0])*t;z=a[1]+(b[1]-a[1])*t
            hit=down((x,.3,z));actual=hit[0].z if hit[0] else None
            # Points beyond the independent asset footprint are on the viewer's presentation ground.
            if abs(z)<S['outerRadiusM']-.025:
                record(f'main route {j}/{k}/{i}: level floor',actual is not None and abs(actual)<.025)
        record(f'main route {j}/{k}: walk clearance',free_segment((a[0],1.2,a[1]),(b[0],1.2,b[1])))

for wing,cx,a in [('left',-L,math.pi/2+6.5*math.pi/8),('right',L,-math.pi/2+1.5*math.pi/8)]:
    points=[(cx+r*math.cos(a),r*math.sin(a)) for r in (25,23,20,17,14,11)]
    for i,(p,q) in enumerate(zip(points,points[1:])):
        record(f'{wing} rear entrance vestibule {i}',free_segment((p[0],1.2,p[1]),(q[0],1.2,q[1])))

hit=down((0,.3,S['outerRadiusM']-.05))
record('main threshold 5cm inside footprint',hit[0] is not None and abs(hit[0].z)<.025)

# The one courtyard remains open to the sky; no residual circles or roof spans cross it.
for x,z in [(-50,0),(-40,0),(-20,0),(0,0),(20,0),(40,0),(50,0),(0,-6),(25,6)]:
    record(f'courtyard sky {x}/{z}',free_segment((x,.3,z),(x,30,z)))

root=OUT.parent.parent
baseline=json.loads((OUT/'preservation-baseline.json').read_text())
preserved={p:hashlib.sha256((root/p).read_bytes()).hexdigest()==sha for p,sha in baseline.items()}
record('existing A/B protected files unchanged',all(preserved.values()),preserved)
record('four floors and all three staircase systems',len(M['stairs'])==21 and len({r['floor'] for r in M['rooms']})==4)
report={'passed':all(c['passed'] for c in checks),'checks':len(checks),'failures':[c for c in checks if not c['passed']],'scope':'Blender geometry ray checks; movable doors excluded for static apertures; no game physics/controller verification','results':checks}
(OUT/'geometry-check.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:report[k] for k in ['passed','checks','failures']}))
if not report['passed']: raise RuntimeError('Geometry verification failed')
