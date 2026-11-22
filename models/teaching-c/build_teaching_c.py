"""Standalone Teaching C. All output stays beside this file.
Common original mesh primitives reused from this repository's Teaching B generator.
"""
from pathlib import Path
import hashlib,json,math,sys
import bpy,bmesh
from mathutils import Vector
OUT=Path(__file__).resolve().parent
S=json.loads((OUT/'spec.json').read_text())
BASE=S['firstFloorM']
H=S['floorHeightM']; WALL=S['wallM']; SLAB=S['slabM']
R=S['outerRadiusM']; C=S['courtyardRadiusM']; L=S['straightLengthM']/2
BATCHES={}; GROUPS={}; DOORS=[]; ROOMS=[]; STAIRS=[]; PORTALS=[]; ENTRANCE_STEPS=[]
FACES=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)]
CORNERS=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]


def p3(p):
    return (p[0], -p[2], p[1])

def empty(name, parent=None, location=(0,0,0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = p3(location)
    return o

def add_geometry(group, mat, vertices, faces):
    vs, fs = BATCHES.setdefault((group, mat), ([], []))
    offset = len(vs)
    vs.extend(p3(v) for v in vertices)
    fs.extend(tuple(offset+i for i in f) for f in faces)

def prism(group, mat, points, bottom, top):
    n = len(points)
    vs = [(x, bottom, z) for x,z in points] + [(x, top, z) for x,z in points]
    fs = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    add_geometry(group, mat, vs, fs)

def tube(group, mat, p, q, radius=.04, segments=8):
    p, q = Vector(p), Vector(q)
    axis = (q-p).normalized()
    cross = axis.cross(Vector((0,1,0)))
    if cross.length < .001:
        cross = axis.cross(Vector((1,0,0)))
    cross.normalize()
    other = axis.cross(cross).normalized()
    vs = []
    for end in (p,q):
        for i in range(segments):
            a = i*2*math.pi/segments
            vs.append(tuple(end+radius*(cross*math.cos(a)+other*math.sin(a))))
    fs = [tuple(reversed(range(segments))), tuple(range(segments,segments*2))]
    fs.extend((i,(i+1)%segments,(i+1)%segments+segments,i+segments) for i in range(segments))
    add_geometry(group,mat,vs,fs)

def railing(group, p, q):
    height = S['railingHeightM']
    p, q = Vector(p), Vector(q)
    length = (q-p).length
    for level, r in [(height,.045),(.22,.025)]:
        offset = Vector((0,level,0))
        tube(group,'metal',p+offset,q+offset,r)
    n = max(1,math.ceil(length/.19))
    for i in range(n+1):
        f=i/n
        s=p.lerp(q,f)
        tube(group,'metal',s,s+Vector((0,height,0)),.017,6)

def materials():
    result={}
    for key,value in S['colors'].items():
        rgb=[int(value[i:i+2],16)/255 for i in (1,3,5)]
        linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
        m=bpy.data.materials.new('TeachingC_'+key)
        m.diffuse_color=tuple(linear)+(1,)
        m.use_nodes=True
        bsdf=m.node_tree.nodes.get('Principled BSDF')
        alpha=.32 if key=='glass' else 1
        bsdf.inputs['Base Color'].default_value=tuple(linear)+(alpha,)
        bsdf.inputs['Alpha'].default_value=alpha
        bsdf.inputs['Roughness'].default_value=.22 if key=='glass' else .34 if key in ('frame','metal') else .78
        bsdf.inputs['Metallic'].default_value=.55 if key=='metal' else .35 if key=='frame' else 0
        if key=='glass':
            m.surface_render_method='DITHERED'
            m.use_transparency_overlap=False
        result[key]=m
    return result

def link_batches(mats):
    meshes=[]
    for (group,mat),(vertices,faces) in BATCHES.items():
        name=f'{group}_{mat}'
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(vertices,[],faces)
        mesh.update()
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(mats[mat])
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent=GROUPS[group]
        mesh.calc_loop_triangles()
        meshes.append({'name':name,'vertices':len(vertices),'triangles':len(mesh.loop_triangles)})
    return meshes


def frame(x=0, z=0, angle=0):
    # Local u is tangent, v is outward from the courtyard.
    return (x, z, math.cos(angle), math.sin(angle), -math.sin(angle), math.cos(angle))


def point(f, u, y, v):
    x,z,tx,tz,nx,nz=f
    return (x+tx*u+nx*v,y,z+tz*u+nz*v)


def local(f, p):
    x,z,tx,tz,nx,nz=f
    return ((p[0]-x)*tx+(p[1]-z)*tz,(p[0]-x)*nx+(p[1]-z)*nz)


def box(group, mat, center, size, f=None):
    vertices=[]
    for x,y,z in CORNERS:
        p=(center[0]+x*size[0]/2,center[1]+y*size[1]/2,center[2]+z*size[2]/2)
        vertices.append(point(f,*p) if f else p)
    add_geometry(group,mat,vertices,FACES)


def line_wall(group, mat, f, normal, start, end, base, height, holes=()):
    cuts=sorted(set([start,end]+[max(start,min(end,u+s*w/2)) for u,w,_,_ in holes for s in (-1,1)]))
    for a,b in zip(cuts,cuts[1:]):
        if b-a<1e-6: continue
        m=(a+b)/2
        hole=next((h for h in holes if abs(m-h[0])<h[1]/2-1e-6),None)
        ranges=[(0,height)] if hole is None else [(0,hole[2]),(hole[2]+hole[3],height)]
        for low,high in ranges:
            if high>low+1e-6: box(group,mat,(m,base+(low+high)/2,normal),(b-a,high-low,WALL),f)


def glass_window(group,f,u,v,y,w,h=1.8,sill=.85):
    box(group,'glass',(u,y+sill+h/2,v),(w-.08,h-.08,.035),f)
    for s in (-1,1):
        box(group,'frame',(u+s*(w-.06)/2,y+sill+h/2,v),(.06,h,.09),f)
        box(group,'frame',(u,y+sill+(h if s>0 else 0),v),(w,.06,.09),f)
    divisions=max(2,math.ceil(w/1.45))
    for i in range(1,divisions): box(group,'frame',(u-w/2+i*w/divisions,y+sill+h/2,v),(.045,h,.075),f)
    box(group,'frame',(u,y+sill+h*.7,v),(w,.045,.075),f)
    box(group,'slab',(u,y+sill-.035,v+.03),(w+.10,.07,.28),f)


def door(group,floor,f,u,v,y,w,name,glass=False,double=False,h=None,right_hinge=False):
    h=h or S['doorHeightM']
    count=2 if double else 1
    for i in range(count):
        sign=1 if i==0 and not right_hinge else -1
        hinge=u-w/2 if sign==1 else u+w/2
        name_node=f'Door_{name}_{i+1}'
        pivot=empty(name_node,GROUPS[group],point(f,hinge,y,v))
        pivot['kind']='door';pivot['floor']=floor;pivot['label']=name
        pivot['openAngleDeg']=-sign*95; pivot['closedAngleDeg']=0
        GROUPS[name_node]=pivot
        # Geometry is expressed in a rotated local basis, hinge translation handled by parent.
        leaf_f=frame(0,0,math.atan2(f[3],f[2]))
        c=sign*w/count/2;lw=w/count
        if glass:
            box(name_node,'glass',(c,h/2,0),(lw-.10,h-.10,.03),leaf_f)
            for s in (-1,1):
                box(name_node,'frame',(c+s*(lw-.06)/2,h/2,0),(.06,h,.08),leaf_f)
                box(name_node,'frame',(c,h/2+s*(h-.06)/2,0),(lw,.06,.08),leaf_f)
        else:
            box(name_node,'door',(c,.72,0),(lw,1.44,.065),leaf_f)
            box(name_node,'glass',(c,1.9,0),(lw-.16,.78,.025),leaf_f)
            for s in (-1,1): box(name_node,'door',(c+s*(lw-.07)/2,1.9,0),(.07,.9,.07),leaf_f)
            box(name_node,'door',(c,h-.05,0),(lw,.1,.07),leaf_f)
        box(name_node,'metal',(sign*(lw-.16),1.12,-.08),(.035,.28,.06),leaf_f)
        DOORS.append({'node':name_node,'floor':floor,'label':name,'hingeM':point(f,hinge,y,v),'frame':f,'widthM':lw,'heightM':h,'openAngleDeg':pivot['openAngleDeg']})
    for s in (-1,1): box(group,'frame',(u+s*(w+.06)/2,y+h/2,v),(.07,h,.12),f)
    box(group,'frame',(u,y+h+.035,v),(w+.14,.07,.12),f)
    PORTALS.append({'name':name,'floor':floor,'centerM':point(f,u,y+h/2,v),'widthM':w,'heightM':h,'frame':f})


def arc_point(cx,r,a): return (cx+r*math.cos(a),r*math.sin(a))


def clip(poly, coordinate, value, less):
    if not poly: return []
    out=[]
    for p,q in zip(poly,poly[1:]+poly[:1]):
        dp=p[coordinate]-value;dq=q[coordinate]-value
        inside_p=dp<=1e-8 if less else dp>=-1e-8
        inside_q=dq<=1e-8 if less else dq>=-1e-8
        if inside_p: out.append(p)
        if inside_p!=inside_q:
            t=dp/(dp-dq)
            out.append((p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])))
    return out


def subtract_hole(poly,f,bounds):
    pending=[local(f,p) for p in poly];out=[]
    for axis,value,inside_less in [(0,bounds[0],False),(0,bounds[1],True),(1,bounds[2],False),(1,bounds[3],True)]:
        outside=clip(pending,axis,value,not inside_less)
        if len(outside)>=3: out.append(outside)
        pending=clip(pending,axis,value,inside_less)
        if not pending: break
    return [[(point(f,u,0,v)[0],point(f,u,0,v)[2]) for u,v in p] for p in out]


ARC_STEP=math.pi/S['curveRoomsPerEnd']
REAR=[]
for label,cx,a in [('RearLeft',-L,3*math.pi/2-ARC_STEP/2),('RearRight',L,-math.pi/2+ARC_STEP/2)]:
    f=frame(cx,0,a-math.pi/2)
    REAR.append({'id':label,'frame':f,'angle':a,'cx':cx,'halfWidth':2.45,'near':15.15,'far':20.55,'landingEnd':22.35})


def stadium_points(radius):
    # CCW outline in X/Z; continuous straight top/bottom and only two semicircles.
    n=S['curveRoomsPerEnd']*S['arcSubdivisionsPerRoom']
    return [arc_point(L,radius,-math.pi/2+i*math.pi/n) for i in range(n+1)]+[arc_point(-L,radius,math.pi/2+i*math.pi/n) for i in range(n+1)]


def slab(group,y,holes=False,mat='floor',depth=SLAB):
    poly=[]
    poly.append([(-L,-R),(L,-R),(L,-C),(-L,-C)])
    poly.append([(-L,C),(L,C),(L,R),(-L,R)])
    n=S['curveRoomsPerEnd']*S['arcSubdivisionsPerRoom']
    for cx,start in [(-L,math.pi/2),(L,-math.pi/2)]:
        for i in range(n):
            a=start+i*math.pi/n;b=start+(i+1)*math.pi/n
            poly.append([arc_point(cx,R,a),arc_point(cx,R,b),arc_point(cx,C,b),arc_point(cx,C,a)])
    for polygon in poly:
        pieces=[polygon]
        if holes:
            for stair in REAR:
                next_pieces=[]
                for piece in pieces: next_pieces.extend(subtract_hole(piece,stair['frame'],[-stair['halfWidth'],stair['halfWidth'],stair['near'],stair['landingEnd']]))
                pieces=next_pieces
        for piece in pieces:
            area=abs(sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(piece,piece[1:]+piece[:1])))/2
            if area>1e-7: prism(group,mat,piece,y-depth,y)


def curved_wall(group,mat,cx,r,start,end,y,height,holes=()):
    cuts=[start,end]
    for a,w,_,_ in holes: cuts.extend([max(start,a-w/(2*r)),min(end,a+w/(2*r))])
    n=max(1,math.ceil((end-start)/(ARC_STEP/S['arcSubdivisionsPerRoom'])))
    cuts=sorted(set(cuts+[start+(end-start)*i/n for i in range(n+1)]))
    for a,b in zip(cuts,cuts[1:]):
        if b-a<1e-8: continue
        m=(a+b)/2;hole=next((h for h in holes if abs(m-h[0])<h[1]/(2*r)-1e-7),None)
        levels=[(0,height)] if hole is None else [(0,hole[2]),(hole[2]+hole[3],height)]
        poly=[arc_point(cx,r-WALL/2,a),arc_point(cx,r-WALL/2,b),arc_point(cx,r+WALL/2,b),arc_point(cx,r+WALL/2,a)]
        for low,high in levels:
            if high>low+1e-6: prism(group,mat,poly,y+low,y+high)


def curved_windows(group,cx,r,start,end,y,sill=.85,h=1.8):
    # Window panels follow individual arc chords; no flat plane extends through a curved wall.
    n=5; margin=.025
    a=start+margin;b=end-margin
    for i in range(n):
        aa=a+(b-a)*i/n;bb=a+(b-a)*(i+1)/n;mid=(aa+bb)/2
        f=frame(cx,0,mid-math.pi/2)
        normal=r*math.cos((bb-aa)/2)
        width=2*r*math.sin((bb-aa)/2)
        glass_window(group,f,0,normal,y,width,h,sill)


def classroom_group(room):
    name='ClassroomInterior_'+room['name']
    GROUPS[name]=empty(name,GROUPS[f"Floor_{room['floor']+1:02d}"])
    GROUPS[name]['kind']='classroomInterior'
    return name


def teaching_front(group,f,y,scale=1):
    # Same palette, heights and board/lectern details as Teaching A.
    box(group,'frame',(0,y+1.55,.14),(2.75*scale,1.52,.085),f)
    box(group,'screen',(0,y+1.55,.19),(2.55*scale,1.32,.035),f)
    for side in [-1,1]:box(group,'board',(side*2*scale,y+1.55,.14),(scale,1.45,.07),f)
    for height in [1.34,1.56,1.78]:box(group,'screenText',(0,y+height,.213),(1.55*scale,.024,.008),f)
    box(group,'slab',(0,y+.05,.66),(5.1*scale,.1,1.08),f)
    box(group,'wood',(0,y+.88,.85),(1.4,.065,.6),f)
    for u in [-.55,.55]:box(group,'metal',(u,y+.46,.85),(.055,.72,.48),f)


def student_seat(group,f,u,v,y):
    box(group,'wood',(u,y+.75,v),(.65,.055,.45),f)
    for x in [-.25,.25]:
        for z in [-.15,.15]:box(group,'metal',(u+x,y+.35,v+z),(.035,.70,.035),f)
    box(group,'metal',(u,y+.27,v),(.55,.025,.025),f)
    chair=v+.51
    box(group,'chair',(u,y+.44,chair),(.39,.06,.40),f)
    box(group,'chair',(u,y+.74,chair+.18),(.39,.42,.04),f)
    for x in [-.155,.155]:
        for z in [-.155,.155]:box(group,'metal',(u+x,y+.2,chair+z),(.027,.4,.027),f)
    return {'deskM':point(f,u,y+.75,v),'chairM':point(f,u,y+.44,chair),'frame':f}


def rectangular_classroom(room,f,u,width,y):
    g=classroom_group(room)
    # Corridor-side doors are at the front and back of the normal teaching axis.
    origin=point(f,u-width/2,0,(C+S['corridorWidthM']+R)/2)
    axis=frame(origin[0],origin[2],math.atan2(f[3],f[2])-math.pi/2)
    teaching_front(g,axis,y)
    seats=[student_seat(g,axis,x,2.0+row*.96,y) for row in range(5) for x in [-3.0,-2.08,-1.16,1.16,2.08,3.0]]
    for distance in [2.4,5.7]:box(g,'light',(0,y+3.2,distance),(1.25,.035,.38),axis)
    room['interior']={'seats':seats,'rows':5,'columns':6,'boardFrame':axis,'boardScale':1,
        'frontAisleM':2.0,'rearAisleM':width-(2.0+4*.96+.71),'centralAisleM':1.67}


def curved_classroom(room,cx,a,b,y):
    g=classroom_group(room);mid=(a+b)/2
    f=frame(cx,0,mid-math.pi/2)
    board=point(f,0,0,room['innerRadiusM'])
    teaching_front(g,frame(board[0],board[2],mid-math.pi/2),y,.58)
    seats=[]
    for row in range(6):
        for u in [-2.35,-1.35,1.35,2.35]:
            radius=17.5+row*.96
            at=mid+math.atan2(u,radius)
            # Radial rows and chairs face the central board, like Teaching A.
            seats.append(student_seat(g,frame(cx,0,at-math.pi/2),0,math.hypot(u,radius),y))
    box(g,'light',point(f,0,y+3.2,19.5),(1.25,.035,.38))
    room['interior']={'seats':seats,'rows':6,'columns':4,'boardFrame':frame(board[0],board[2],mid-math.pi/2),'boardScale':.58,
        'frontAisleM':2.5,'rearAisleM':R-math.hypot(2.35,22.3)-.71,'centralAisleM':2.05}


def straight_floor(floor,group):
    y=BASE+floor*H;height=H-SLAB;front=C+S['corridorWidthM']
    n=round(2*L/S['straightRoomWidthM']);w=2*L/n
    for sign in (-1,1):
        f=frame(0,0,0 if sign==1 else math.pi)
        outer_holes=[];inner_holes=[];front_holes=[]
        for i in range(n):
            u=-L+(i+.5)*w
            lobby=sign==1 and abs(u)<8
            if lobby:
                if floor==0:
                    if u<0: outer_holes.append((0,S['mainDoorWidthM'],0,2.85))
                else:
                    outer_holes.append((u,w-1,.85,1.8));glass_window(group,f,u,R,y,w-1)
                continue
            outer_holes.append((u,w-1.15,.85,1.8));glass_window(group,f,u,R,y,w-1.15)
            label=f'Classroom_{floor+1}_{"S" if sign==1 else "N"}{i+1:02d}'
            for end,at in [('Front',u-w/2+1.1),('Rear',u+w/2-.8)]:
                front_holes.append((at,1.15,0,S['doorHeightM']))
                door(group,floor,f,at,front,y,1.15,label+'_'+end,right_hinge=end=='Rear')
            room={'name':f'{floor+1}{"S" if sign==1 else "N"}{i+1:02d}','floor':floor,'shape':'rectangle','centerM':point(f,u,y,(front+R)/2),'widthM':w,'depthM':R-front,'doorLabels':[label+'_Front',label+'_Rear']}
            ROOMS.append(room)
            rectangular_classroom(room,f,u,w,y)
        # Adjacent bays share a single partition. The central two south bays form the lobby.
        for j in range(1,n):
            u=-L+j*w
            if sign==1 and abs(u)<7.9: continue
            box(group,'inside',(u,y+height/2,(front+R)/2),(WALL,height,R-front),f)
        for i in range(n):
            u=-L+(i+.5)*w
            if sign==1 and abs(u)<8: continue
            inner_holes.append((u,w-1.0,.9,1.8));glass_window(group,f,u,C,y,w-1,.0+1.8,.9)
        if sign==1:
            front_holes.append((0,2*8,0,height))
            inner_holes.append((0,2*4.85,0,height))
            for s in (-1,1):
                u=s*6.65
                if floor==0:
                    inner_holes.append((u,2.35,0,2.6))
                    door(group,floor,f,u,C,y,2.35,f'CourtyardFront_{s}',True,True,2.6)
                else:
                    inner_holes.append((u,2.35,.9,1.8))
                    glass_window(group,f,u,C,y,2.35,1.8,.9)
            if floor==0:
                door(group,floor,f,0,R,y,S['mainDoorWidthM'],'MainEntrance',True,True,2.85)
                # Ground-floor entrance steps are generated from the matching door portals.
                PORTALS.append({'name':'MainLobbyRoute','floor':0,'centerM':[0,y+1.3,(R+front)/2],'widthM':16,'heightM':height,'frame':f})
        line_wall(group,'wall',f,R,-L,L,y,height,outer_holes)
        line_wall(group,'inside',f,C,-L,L,y,height,inner_holes)
        line_wall(group,'inside',f,front,-L,L,y,height,front_holes)
        box(group,'slab',(0,y+.09,R+.10),(2*L,.18,.24),f)


def arc_floor(floor,group):
    y=BASE+floor*H;height=H-SLAB;front=C+S['corridorWidthM']
    for wing,cx,start in [('L',-L,math.pi/2),('R',L,-math.pi/2)]:
        for i in range(S['curveRoomsPerEnd']):
            a=start+i*ARC_STEP;b=a+ARC_STEP;mid=(a+b)/2
            f=frame(cx,0,mid-math.pi/2)
            rear=next((s for s in REAR if s['cx']==cx),None)
            rear_bays=(6,7) if wing=='L' else (0,1)
            rear=rear if i in rear_bays else None
            if rear:
                # Rear door is offset beside the stair run, leaving a direct route to the corridor.
                half=2.45
                entrance_bay=6 if wing=='L' else 1
                if floor==0 and i==entrance_bay:
                    # A full adjacent bay forms the level vestibule, separate from the stair well.
                    curved_wall(group,'wall',cx,R,a,b,y,height,[(mid,2.2,0,2.6)])
                    door(group,floor,f,0,R,y,2.2,f'{rear["id"]}Entrance',True,True,2.6)
                else:
                    curved_wall(group,'wall',cx,R,a,b,y,height,[(mid,6.7,.85,1.8)])
                    curved_windows(group,cx,R,a+.03,b-.03,y)
                if floor==0 and i==entrance_bay:
                    curved_wall(group,'inside',cx,C,a,b,y,height,[(mid,2.2,0,2.6)])
                    door(group,floor,f,0,C,y,2.2,f'{rear["id"]}Courtyard',True,True,2.6)
                else:
                    curved_wall(group,'inside',cx,C,a,b,y,height,[(mid,C*(ARC_STEP-.05),.9,1.8)])
                    curved_windows(group,cx,C,a,b,y,.9)
                # Leave the corridor's room-side boundary fully open into the rear stair lobby.
            else:
                curved_wall(group,'wall',cx,R,a,b,y,height,[(mid,R*(ARC_STEP-.05),.85,1.8)])
                curved_windows(group,cx,R,a,b,y)
                curved_wall(group,'inside',cx,C,a,b,y,height,[(mid,C*(ARC_STEP-.05),.9,1.8)])
                curved_windows(group,cx,C,a,b,y,.9)
                dw=1.15
                label=f'Classroom_{floor+1}_{wing}{i+1:02d}'
                angles=[a+.055,b-.055]
                curved_wall(group,'inside',cx,front,a,b,y,height,[(at,dw,0,S['doorHeightM']) for at in angles])
                for end,at in zip(['Front','Rear'],angles):
                    door(group,floor,frame(cx,0,at-math.pi/2),0,front,y,dw,label+'_'+end,right_hinge=end=='Rear')
                room={'name':f'{floor+1}{wing}{i+1:02d}','floor':floor,'shape':'annular-sector','centerM':point(f,0,y,(front+R)/2),'angleRange':[a,b],'centerX':cx,'innerRadiusM':front,'outerRadiusM':R,'doorLabels':[label+'_Front',label+'_Rear']}
                ROOMS.append(room)
                curved_classroom(room,cx,a,b,y)
            # Partition at each arc boundary; one shared radial wall per boundary.
            if i==0:
                ff=frame(cx,0,a-math.pi/2)
                box(group,'inside',(0,y+height/2,(front+R)/2),(WALL,height,R-front),ff)
            if not (i in rear_bays and i+1 in rear_bays):
                ff=frame(cx,0,b-math.pi/2)
                box(group,'inside',(0,y+height/2,(front+R)/2),(WALL,height,R-front),ff)
        curved_wall(group,'slab',cx,R+.08,start,start+math.pi,y,.18)


def flight(group,f,u,width,v0,direction,y,rise,count,run,identifier):
    # Underside follows the flight slope, preserving headroom for lower flights.
    tread=run/count;profile=[(v0,y-.20),(v0,y)]
    steps=[]
    for i in range(count):
        v=v0+direction*i*tread;top=y+(i+1)*rise/count
        profile.extend([(v,top),(v+direction*tread,top)])
        steps.append({'centerM':point(f,u,top,v+direction*tread*.55),'heightM':top})
    profile.append((v0+direction*run,y+rise-.20))
    n=len(profile)
    vertices=[point(f,u-width/2,yy,v) for v,yy in profile]+[point(f,u+width/2,yy,v) for v,yy in profile]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    add_geometry(group,'floor',vertices,faces)
    for i in range(count):
        v=v0+direction*(i+.02)*tread;top=y+(i+1)*rise/count
        box(group,'slab',(u,top+.006,v),(width,.012,.035),f)
    for s in (-1,1): railing(group,point(f,u+s*width/2,y+.02,v0),point(f,u+s*width/2,y+rise+.02,v0+direction*run))
    STAIRS.append({'id':identifier,'group':group,'floor':int(group.split('_')[1])-1,'steps':steps,'widthM':width,'riseM':rise,'runM':run,'fromM':point(f,u,y,v0),'toM':point(f,u,y+rise,v0+direction*run)})


def stairs(floor):
    group=f'Floor_{floor+1:02d}';next_group=f'Floor_{floor+2:02d}';y=BASE+floor*H
    run=S['stairRisersPerHalf']*S['stairTreadM'];depth=S['stairLandingM'];count=S['stairRisersPerHalf']
    f=frame();near=C-1.4;far=near-run;half=4.55
    flight(group,f,0,S['centralFlightWidthM'],near,-1,y,H/2,count,run,f'Central_{floor+1}_middle')
    box(group,'slab',(0,y+H/2-SLAB/2,far-depth/2),(2*half,SLAB,depth))
    railing(group,(-half,y+H/2,far-depth),(half,y+H/2,far-depth))
    for s in (-1,1):
        flight(group,f,s*S['centralReturnCenterXM'],S['centralReturnWidthM'],far,1,y+H/2,H/2,count,run,f'Central_{floor+1}_return_{s}')
        railing(group,(s*half,y+H/2,far-depth),(s*half,y+H/2,far))
        railing(next_group,(s*half,y+H,near),(s*half,y+H,C))
    box(next_group,'slab',(0,y+H-SLAB/2,(near+C)/2),(2*half,SLAB,C-near))
    # Back of the upper landing opens directly into the south circulation corridor.
    for rear in REAR:
        f=rear['frame'];w=S['rearFlightWidthM'];d=(w+S['rearFlightGapM'])/2
        v0=rear['near'];vf=v0+run;end=rear['landingEnd']
        flight(group,f,-d,w,v0,1,y,H/2,count,run,f'{rear["id"]}_{floor+1}_out')
        box(group,'slab',(0,y+H/2-SLAB/2,(vf+end)/2),(2*rear['halfWidth'],SLAB,end-vf),f)
        railing(group,point(f,-rear['halfWidth'],y+H/2,end),point(f,rear['halfWidth'],y+H/2,end))
        flight(group,f,d,w,vf,-1,y+H/2,H/2,count,run,f'{rear["id"]}_{floor+1}_return')
        # The remaining ring slab already supplies the full arrival landing up to v0.
        # Guards along floor apertures, leaving the flight arrival edge open.
        for s in (-1,1):
            railing(next_group,point(f,s*rear['halfWidth'],y+H,v0),point(f,s*rear['halfWidth'],y+H,end))
        railing(next_group,point(f,-rear['halfWidth'],y+H,end),point(f,rear['halfWidth'],y+H,end))


def entrance_steps():
    # Seven doors connect outdoor ground/courtyard at y=0 to the raised first floor.
    # A short landing and two shallow risers replace the former level approaches.
    for portal in PORTALS:
        name=portal['name']
        if portal['floor']!=0 or name.startswith('Classroom_') or name=='MainLobbyRoute': continue
        f=portal['frame'];u,v=local(f,(portal['centerM'][0],portal['centerM'][2]))
        direction=-1 if 'Courtyard' in name else 1
        width=portal['widthM']+.7;count=S['entranceStepCount'];tread=S['entranceStepTreadM'];landing=S['entranceLandingM']
        extent=landing+count*tread
        for i in range(count):
            near=-.18;far=extent-i*tread;top=BASE*(i+1)/count
            # 2mm separation at the overlapping threshold avoids coplanar slab faces.
            if i==count-1: top-=.002
            box('EntranceSteps','slab',(u,top/2,v+direction*(near+far)/2),(width,top,far-near),f)
            edge=v+direction*far
            box('EntranceSteps','frame',(u,top+.002,edge-direction*.035),(width-.08,.004,.045),f)
        ENTRANCE_STEPS.append({'id':name,'frame':f,'widthM':width,'count':count,'heightM':BASE,
            'treadM':tread,'landingM':landing,'extentM':extent,'direction':direction,
            'outsideM':point(f,u,0,v+direction*(extent+.8)),
            'insideM':point(f,u,BASE,v-direction*.9)})


def front_radius(): return C+S['corridorWidthM']


def enclosures():
    near=C;front=C-1.4-S['stairRisersPerHalf']*S['stairTreadM']-S['stairLandingM']-.2
    half=4.85;th=.2;roof_y=BASE+S['floors']*H
    for floor in range(S['floors']):
        g=f'StairEnclosure_{floor+1:02d}';y=BASE+floor*H;height=H if floor<S['floors']-1 else H-SLAB
        box(g,'inside',(0,y+height/2,front),(2*half+th,height,th))
        for s in (-1,1): box(g,'inside',(s*half,y+height/2,(front+near)/2),(th,height,near-front))
    # Courtyard pavement already forms the ground of this enclosure; avoid duplicate surfaces.
    box('StairRoof','slab',(0,roof_y-SLAB/2,(front+near)/2),(2*half+th,SLAB,near-front+th))


def roof():
    y=BASE+S['floors']*H;slab('Roof',y,False,'slab')
    for sign in (-1,1):
        f=frame(0,0,0 if sign==1 else math.pi)
        box('Roof','wall',(0,y+.38,R),(2*L,.76,WALL),f)
        box('Roof','slab',(0,y+.79,R),(2*L,.08,.35),f)
        spans=[(-L,-4.95),(4.95,L)] if sign==1 else [(-L,L)]
        for a,b in spans:
            box('Roof','inside',((a+b)/2,y+.38,C),(b-a,.76,WALL),f)
            box('Roof','slab',((a+b)/2,y+.79,C),(b-a,.08,.35),f)
    for cx,start in [(-L,math.pi/2),(L,-math.pi/2)]:
        for radius,mat in [(R,'wall'),(C,'inside')]:
            curved_wall('Roof',mat,cx,radius,start,start+math.pi,y,.76)
            curved_wall('Roof','slab',cx,radius,start,start+math.pi,y+.76,.08)


def visibility(max_floor=None,cut=False):
    for name,o in GROUPS.items():
        if name.startswith('Floor_'): o.hide_render=max_floor is not None and int(name.split('_')[1])>max_floor
        if name=='Roof': o.hide_render=max_floor is not None
        if name.startswith('StairEnclosure_') or name=='StairRoof': o.hide_render=cut
    for o in bpy.context.scene.objects:
        p=o.parent;hidden=False
        while p: hidden=hidden or p.hide_render;p=p.parent
        if o.type=='MESH' and o.name!='PreviewGround': o.hide_render=hidden


def camera(position,target,orthographic=None):
    cam=bpy.context.scene.camera;cam.location=p3(position)
    cam.rotation_euler=(Vector(p3(target))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO' if orthographic else 'PERSP'
    if orthographic: cam.data.ortho_scale=orthographic
    else: cam.data.lens=42


def render_previews():
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=16;scene.cycles.use_denoising=True
    scene.render.resolution_x=1600;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
    scene.view_settings.view_transform='AgX';scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.70,.77,.84,1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.7
    sun=bpy.data.lights.new('PreviewSun','SUN');sun.energy=2.5;sun.angle=math.radians(18)
    light=bpy.data.objects.new('PreviewSun',sun);bpy.context.collection.objects.link(light)
    light.rotation_euler=(.45,-.45,-.52)
    mesh=bpy.data.meshes.new('PreviewGround');mesh.from_pydata([(-250,-200,-.19),(250,-200,-.19),(250,200,-.19),(-250,200,-.19)],[],[(0,1,2,3)])
    obj=bpy.data.objects.new('PreviewGround',mesh);bpy.context.collection.objects.link(obj)
    mat=bpy.data.materials.new('PreviewGround');mat.diffuse_color=(.58,.61,.58,1);mesh.materials.append(mat)
    cam=bpy.data.objects.new('PreviewCamera',bpy.data.cameras.new('PreviewCamera'));bpy.context.collection.objects.link(cam);scene.camera=cam
    views=[('01-exterior.png',(117,99,142),(0,4,0),None,False,None),
           ('02-courtyard.png',(47,68,-86),(0,3,0),None,False,None),
           ('03-first-floor.png',(0,160,.001),(0,0,0),1,False,160),
           ('04-central-stairs.png',(-13,12,-7),(0,5.4,8),None,True,None),
           ('05-rear-stairs.png',(-59,30,-32),(-52,4,-18),2,False,None)]
    for filename,pos,target,floors,cut,ortho in views:
        visibility(floors,cut);camera(pos,target,ortho)
        scene.render.filepath=str(OUT/filename);bpy.ops.render.render(write_still=True)
        print('PREVIEW',filename,flush=True)
    visibility();camera((117,99,142),(0,4,0))


def main():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    bpy.context.scene.unit_settings.system='METRIC'
    root=empty(S['assetName']);root['source']='Original Teaching C from user sketch and clarification, 2026-11-04'
    root['status']='campus-adapted source; placement applied by main game';root['units']='metres';root['shape']='stadium perimeter; one open courtyard'
    for floor in range(S['floors']):
        g=f'Floor_{floor+1:02d}';GROUPS[g]=empty(g,root);GROUPS[g]['kind']='floor';GROUPS[g]['floor']=floor
        e=f'StairEnclosure_{floor+1:02d}';GROUPS[e]=empty(e,GROUPS[g]);GROUPS[e]['kind']='stairEnclosure'
    for g in ['Roof','Courtyard','Foundation','EntranceSteps']: GROUPS[g]=empty(g,root);GROUPS[g]['kind']=g
    GROUPS['StairRoof']=empty('StairRoof',GROUPS['Roof']);GROUPS['StairRoof']['kind']='stairEnclosure'
    prism('Courtyard','yard',stadium_points(C),-.18,0)
    slab('Foundation',BASE-SLAB,False,'slab',BASE-SLAB+.05)
    front=C-1.4-S['stairRisersPerHalf']*S['stairTreadM']-S['stairLandingM']-.2
    box('Foundation','floor',(0,(BASE-.05)/2,(front+C)/2),(9.9,BASE+.05,C-front))
    for floor in range(S['floors']):
        g=f'Floor_{floor+1:02d}';slab(g,BASE+floor*H,floor>0);straight_floor(floor,g);arc_floor(floor,g)
    for floor in range(S['floors']-1): stairs(floor)
    enclosures();roof();entrance_steps();mats=materials();meshes=link_batches(mats)
    curve=bpy.data.curves.new('TeachingCLabel','FONT');curve.body='C';curve.size=1.6;curve.align_x='CENTER';curve.extrude=.02
    label=bpy.data.objects.new('TeachingCLabel',curve);bpy.context.collection.objects.link(label)
    label.parent=GROUPS['Floor_01'];label.location=p3((0,BASE+3.05,R+.13));label.rotation_euler=(math.pi/2,0,0);curve.materials.append(mats['frame'])
    bpy.context.view_layer.objects.active=label;label.select_set(True);bpy.ops.object.convert(target='MESH');label.select_set(False)
    for obj in bpy.context.scene.objects: obj.select_set(True)
    glb=OUT/'CampusTeachingCVisual.glb'
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_texcoords=False,export_cameras=False,export_lights=False,export_tangents=False)
    manifest={'asset':S['assetName'],'spec':S,'glbBytes':glb.stat().st_size,'sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),'meshTriangles':sum(m['triangles'] for m in meshes),'meshBatches':meshes,'rooms':ROOMS,'doors':DOORS,'stairs':STAIRS,'portals':PORTALS,'rearStairs':REAR,'entranceSteps':ENTRANCE_STEPS,'coordinateConvention':'metres; Y up; source front is positive Z; main game rotates -90 degrees to face west','integration':'source model; main-game exporter supplies physics and campus placement','sources':'Original geometry with common primitives from original Teaching B; no image textures; Blender built-in C lettering; pinned MIT three.js for preview'}
    (OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('MODEL',json.dumps({'bytes':manifest['glbBytes'],'triangles':manifest['meshTriangles'],'rooms':len(ROOMS),'doorLeaves':len(DOORS),'flights':len(STAIRS)}),flush=True)

    if '--skip-previews' not in sys.argv: render_previews()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusTeachingC.blend'));print('DONE',flush=True)


if __name__=='__main__': main()
