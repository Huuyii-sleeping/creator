"""Original, standalone teaching B building. All output stays beside this file."""
from pathlib import Path
import hashlib
import json
import math
import random

import bpy
import bmesh
from mathutils import Vector

OUT = Path(__file__).resolve().parent
S = json.loads((OUT / 'spec.json').read_text())
A = S['outerApothemM']
C = S['courtyardApothemM']
H = S['floorHeightM']
BASE = S['groundStepM']
WALL = S['wallM']
SLAB = S['slabM']
TAN = math.tan(math.pi / 8)
PASSAGE_SIDE = S['courtyardPassageSide']
FACES = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)]
CORNERS = [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
BATCHES = {}
GROUPS = {}
DOORS = []
ROOMS = []
GRAND_STAIR_LAYOUT = {}


def p3(p):
    return (p[0], -p[2], p[1])


def side_basis(side):
    a = -math.pi / 2 + side * math.pi / 4
    n = (math.cos(a), math.sin(a))
    return (-n[1], n[0]), n


def uv_point(side, u, y, v):
    t, n = side_basis(side)
    return (t[0]*u+n[0]*v, y, t[1]*u+n[1]*v)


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


def box(group, mat, center, size, side=None):
    vs = []
    for x, y, z in CORNERS:
        q = (center[0]+x*size[0]/2, center[1]+y*size[1]/2, center[2]+z*size[2]/2)
        vs.append(uv_point(side, *q) if side is not None else q)
    add_geometry(group, mat, vs, FACES)


def prism(group, mat, points, bottom, top):
    if group == 'SouthGrandStair':
        grand_stair_prism(group, mat, points, [bottom]*len(points), [top]*len(points))
        return
    n = len(points)
    vs = [(x, bottom, z) for x,z in points] + [(x, top, z) for x,z in points]
    fs = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    add_geometry(group, mat, vs, fs)


def oct_points(apothem):
    return [(x*apothem,z*apothem) for x,z in [(-TAN,-1),(TAN,-1),(1,-TAN),(1,TAN),(TAN,1),(-TAN,1),(-1,TAN),(-1,-TAN)]]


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


def wall_openings(group, mat, side, normal, length, base, height, holes):
    """Holes: (tangent center, width, sill relative to base, clear height)."""
    cuts=[-length/2,length/2]
    for u,w,low,h in holes:
        cuts.extend([max(-length/2,u-w/2),min(length/2,u+w/2)])
    cuts=sorted(set(cuts))
    for left,right in zip(cuts,cuts[1:]):
        if right-left<.001:
            continue
        middle=(left+right)/2
        opening=next((hole for hole in holes if abs(middle-hole[0])<hole[1]/2-.0001),None)
        if opening is None:
            box(group,mat,(middle,base+height/2,normal),(right-left,height,WALL),side)
        else:
            _,_,sill,clear=opening
            if sill>0:
                box(group,mat,(middle,base+sill/2,normal),(right-left,sill,WALL),side)
            remaining=height-sill-clear
            if remaining>0:
                box(group,mat,(middle,base+sill+clear+remaining/2,normal),(right-left,remaining,WALL),side)


def window(group, side, u, normal, base, width, height, sill):
    center=base+sill+height/2
    box(group,'glass',(u,center,normal),(width-.07,height-.07,.035),side)
    for sign in (-1,1):
        box(group,'frame',(u+sign*(width-.055)/2,center,normal),(.055,height,.075),side)
        box(group,'frame',(u,base+sill+(height if sign>0 else 0),normal),(width,.055,.075),side)
    for offset in (-width/6,width/6):
        box(group,'frame',(u+offset,center,normal),(.045,height,.065),side)
    box(group,'frame',(u,base+sill+height*.68,normal),(width,.045,.065),side)
    box(group,'slab',(u,base+sill-.025,normal+.045),(width+.16,.055,.30),side)


def door(group, floor, side, u, normal, base, width, height, name, glass=True, double=True):
    leaves=2 if double else 1
    leaf_width=width/leaves
    for index in range(leaves):
        direction=1 if index==0 else -1
        hinge_u=u-width/2 if index==0 else u+width/2
        hinge_p=uv_point(side,hinge_u,base,normal)
        pivot_name=f'Door_{name}_{index+1}'
        pivot=empty(pivot_name,GROUPS[group],hinge_p)
        pivot['kind']='door'
        pivot['floor']=floor
        # GLTF Y-up rotation sign: opening into the positive normal side.
        pivot['openAngleDeg']=-direction*95
        pivot['closedAngleDeg']=0
        pivot['label']=name
        local_group=pivot_name
        GROUPS[local_group]=pivot
        def leaf_box(mat,cu,cy,cv,sz):
            center=uv_point(side,cu,cy,cv)
            vs=[]
            for xx,yy,zz in CORNERS:
                v=uv_point(side,cu+xx*sz[0]/2,cy+yy*sz[1]/2,cv+zz*sz[2]/2)
                vs.append(v)
            add_geometry(local_group,mat,vs,FACES)
        c=direction*leaf_width/2
        if glass:
            leaf_box('glass',c,height/2,0,(leaf_width-.105,height-.115,.025))
            for sign in (-1,1):
                leaf_box('frame',c+sign*(leaf_width-.055)/2,height/2,0,(.055,height,.075))
                leaf_box('frame',c,height/2+sign*(height-.055)/2,0,(leaf_width,.055,.075))
            leaf_box('frame',c,.30,0,(leaf_width,.045,.065))
        else:
            leaf_box('door',c,.70,0,(leaf_width,1.40,.07))
            leaf_box('glass',c,1.90,0,(leaf_width-.18,.85,.022))
            for sign in (-1,1):
                leaf_box('door',c+sign*(leaf_width-.085)/2,1.90,0,(.085,.96,.07))
            leaf_box('door',c,height-.04,0,(leaf_width,.08,.07))
        leaf_box('metal',direction*(leaf_width-.17),1.17,-.07,(.035,.30,.055))
        DOORS.append({'node':pivot_name,'floor':floor,'name':name,'positionM':hinge_p,'openAngleDeg':pivot['openAngleDeg']})
    # Door frame belongs to the stationary floor, not to its moving leaves.
    for sign in (-1,1):
        box(group,'frame',(u+sign*(width+.07)/2,base+height/2,normal),(.075,height,.12),side)
    box(group,'frame',(u,base+height+.04,normal),(width+.15,.08,.12),side)


def ring_slab(group, y, passage_gap=False, mat='slab'):
    for side in range(8):
        t,n=side_basis(side)
        def point(u,v):
            return (t[0]*u+n[0]*v,t[1]*u+n[1]*v)
        if side==PASSAGE_SIDE and passage_gap:
            gap=S['passageWidthM']/2
            sections=[[-A*TAN,-C*TAN,-gap,-gap],[gap,gap,A*TAN,C*TAN]]
            for outer_left,inner_left,outer_right,inner_right in sections:
                poly=[point(outer_left,A),point(outer_right,A),point(inner_right,C),point(inner_left,C)]
                prism(group,mat,poly,y-SLAB,y)
        else:
            poly=[point(-A*TAN,A),point(A*TAN,A),point(C*TAN,C),point(-C*TAN,C)]
            prism(group,mat,poly,y-SLAB,y)


def flight(group, x_center, width, start_z, direction, base, rise, count, run):
    tread=run/count
    profile=[(start_z,base-.20),(start_z,base)]
    for i in range(count):
        z=start_z+direction*i*tread
        top=base+(i+1)*rise/count
        profile.extend([(z,top),(z+direction*tread,top)])
    profile.append((start_z+direction*run,base+rise-.20))
    n=len(profile)
    vs=[(x_center-width/2,y,z) for z,y in profile]+[(x_center+width/2,y,z) for z,y in profile]
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    fs.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    add_geometry(group,'floor',vs,fs)
    # Separate short nosings show individual treads without coplanar overlaps.
    for i in range(count):
        z=start_z+direction*(i+.02)*tread
        y=base+(i+1)*rise/count+.006
        box(group,'slab',(x_center,y,z),(width,.012,.045))
    for sign in (-1,1):
        railing(group,(x_center+sign*width/2,base+.03,start_z),
                (x_center+sign*width/2,base+rise+.03,start_z+direction*run))


def internal_stairs(floor, group):
    base=BASE+floor*H
    run=S['innerStairRisersPerHalf']*S['innerStairTreadM']
    # Reserve a real 1.4m-deep cross-landing between return flights and the door.
    near=C-1.40
    far=near-run
    width=2*(S['innerStairSideCenterXM']+S['innerStairSideWidthM']/2)
    mid=base+H/2
    flight(group,0,S['innerStairCentralWidthM'],near,-1,base,H/2,S['innerStairRisersPerHalf'],run)
    box(group,'slab',(0,mid-SLAB/2,far-S['innerStairLandingM']/2),(width,SLAB,S['innerStairLandingM']))
    railing(group,(-width/2,mid,far-S['innerStairLandingM']),(width/2,mid,far-S['innerStairLandingM']))
    for sign in (-1,1):
        flight(group,sign*S['innerStairSideCenterXM'],S['innerStairSideWidthM'],far,1,mid,H/2,S['innerStairRisersPerHalf'],run)
        railing(group,(sign*width/2,mid,far-S['innerStairLandingM']),(sign*width/2,mid,far))
    next_group=f'Floor_{floor+2:02d}'
    # The return flights meet a full-width landing at the actual next floor.
    box(next_group,'slab',(0,base+H-SLAB/2,(near+C)/2),(width,SLAB,C-near))
    for sign in (-1,1):
        railing(next_group,(sign*width/2,base+H,near),(sign*width/2,base+H,C))


def grand_stair_prism(group, mat, polygon, bottoms, tops):
    # The whole stair is a raised shell: slope, level landing, then slope.
    # The side planters share this underside; no ground-supported wall or portal cuts.
    profile=S['grandStairUnderpass']['undersideProfile']
    def underside(z):
        for (z0,y0),(z1,y1) in zip(profile,profile[1:]):
            if z<=z1+1e-7:
                t=max(0,min(1,(z-z0)/(z1-z0)))
                return y0+(y1-y0)*t
        return profile[-1][1]
    n=len(polygon)
    base=[max(bottoms[i],underside(z)) for i,(_,z) in enumerate(polygon)]
    assert all(base[i]<tops[i] for i in range(n)), 'stair shell must retain thickness'
    vs=[(x,base[i],z) for i,(x,z) in enumerate(polygon)]
    vs.extend((x,tops[i],z) for i,(x,z) in enumerate(polygon))
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    fs.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    add_geometry(group,mat,vs,fs)


def sloped_prism(group, mat, polygon, bottoms, tops):
    if group == 'SouthGrandStair':
        grand_stair_prism(group,mat,polygon,bottoms,tops)
        return
    vertices=[(x,bottoms[i],z) for i,(x,z) in enumerate(polygon)]
    vertices.extend((x,tops[i],z) for i,(x,z) in enumerate(polygon))
    add_geometry(group,mat,vertices,FACES)


def flared_flight(start_z, end_z, bottom_y, top_y, bottom_width, top_width, count):
    group='SouthGrandStair'
    for i in range(count):
        f=i/count;g=(i+1)/count
        z0=start_z+(end_z-start_z)*f;z1=start_z+(end_z-start_z)*g
        w0=bottom_width+(top_width-bottom_width)*f
        w1=bottom_width+(top_width-bottom_width)*g
        y=bottom_y+(top_y-bottom_y)*g
        polygon=[(-w0/2,z0),(w0/2,z0),(w1/2,z1),(-w1/2,z1)]
        prism(group,'stairStone',polygon,-.15,y)
        nose_z=z0+(z1-z0)*.025
        nose_w=w0+(w1-w0)*.025
        nosing=[(-w0/2,z0),(w0/2,z0),(nose_w/2,nose_z),(-nose_w/2,nose_z)]
        prism(group,'slab',nosing,y+.002,y+.014)


def shrub_lobe(group, mat, center, radius, height):
    x,y,z=center
    segments=8
    vertices=[(x,y+height,z)]
    for ring in range(1,4):
        phi=ring*math.pi/4
        for i in range(segments):
            a=i*2*math.pi/segments
            vertices.append((x+radius*math.sin(phi)*math.cos(a),y+height*math.cos(phi),z+radius*math.sin(phi)*math.sin(a)))
    vertices.append((x,y-height,z))
    faces=[(0,1+i,1+(i+1)%segments) for i in range(segments)]
    for ring in range(2):
        a=1+ring*segments;b=a+segments
        faces.extend((a+i,b+i,b+(i+1)%segments,a+(i+1)%segments) for i in range(segments))
    faces.extend((1+2*segments+i,len(vertices)-1,1+2*segments+(i+1)%segments) for i in range(segments))
    add_geometry(group,mat,vertices,faces)


def planted_stair_sides(z0,z1,w0,w1,y0,y1,rng):
    group='SouthGrandStair'
    bed_width=S['grandStairSideBedWidthM'];height=S['grandStairSideBedHeightM'];rim=.18
    for sign in (-1,1):
        def polygon(inner,outer):
            return [(sign*(w0/2+inner),z0),(sign*(w0/2+outer),z0),
                    (sign*(w1/2+outer),z1),(sign*(w1/2+inner),z1)]
        # Ground-supported masonry wings, with a continuous stone rim and recessed soil.
        base=[-.15]*4
        tops=[y0+height-.12,y0+height-.12,y1+height-.12,y1+height-.12]
        sloped_prism(group,'stairStone',polygon(0,bed_width),base,tops)
        cap_tops=[y0+height,y0+height,y1+height,y1+height]
        for inner,outer in [(0,rim),(bed_width-rim,bed_width)]:
            sloped_prism(group,'slab',polygon(inner,outer),tops,cap_tops)
        soil_poly=polygon(rim,bed_width-rim)
        soil_tops=[t-.055 for t in cap_tops]
        sloped_prism(group,'soil',soil_poly,tops,soil_tops)
        rows=max(2,math.ceil(abs(z1-z0)/.58))
        for row in range(rows):
            f=(row+.5)/rows
            z=z0+(z1-z0)*f;w=w0+(w1-w0)*f;walk_y=y0+(y1-y0)*f
            center_x=sign*(w/2+bed_width/2)
            for offset in [-.21,0,.21]:
                radius=rng.uniform(.24,.33);leaf_height=rng.uniform(.21,.29)
                x=center_x+offset;zz=z+rng.uniform(-.10,.10)
                soil_y=walk_y+height-.055
                shrub_lobe(group,'leafLight' if rng.random()<.28 else 'leaf',
                    (x,soil_y+leaf_height*.55,zz),radius,leaf_height)
        # Stone end caps close the soil bed at each phase transition.
        for end in (0,1):
            z=z0 if end==0 else z1;w=w0 if end==0 else w1;walk_y=y0 if end==0 else y1
            dz=(1 if end==0 else -1)*min(.12,abs(z1-z0)/4)*(-1 if z1<z0 else 1)
            cap=[(sign*(w/2+rim),z),(sign*(w/2+bed_width-rim),z),
                 (sign*(w/2+bed_width-rim),z+dz),(sign*(w/2+rim),z+dz)]
            prism(group,'slab',cap,walk_y+height-.12,walk_y+height)


def build_grand_stair():
    group='SouthGrandStair'
    rise=BASE+H;middle=rise/2
    count=S['grandStairRisers']//2;run=S['grandStairRunM']/2
    top_z=A+S['grandStairLandingM']
    middle_north=top_z+run
    middle_south=middle_north+S['grandStairMiddleLandingM']
    foot_z=middle_south+run
    low=S['grandStairBottomWidthM'];mid=S['grandStairMiddleWidthM'];high=S['grandStairWidthM']
    flared_flight(foot_z,middle_south,0,middle,low,mid,count)
    prism(group,'stairStone',[(-mid/2,middle_south),(mid/2,middle_south),(mid/2,middle_north),(-mid/2,middle_north)],-.15,middle)
    flared_flight(middle_north,top_z,middle,rise,mid,high,count)
    prism(group,'stairStone',[(-high/2,top_z),(high/2,top_z),(high/2,A),(-high/2,A)],-.15,rise)
    rng=random.Random(418)
    for phase in [(foot_z,middle_south,low,mid,0,middle),
                  (middle_south,middle_north,mid,mid,middle,middle),
                  (middle_north,top_z,mid,high,middle,rise),
                  (top_z,A,high,high,rise,rise)]:
        planted_stair_sides(*phase,rng)
    GRAND_STAIR_LAYOUT.update({'footZ':foot_z,'middleSouthZ':middle_south,'middleNorthZ':middle_north,
        'topLandingSouthZ':top_z,'buildingFaceZ':A,'lowerHeightM':middle,'topHeightM':rise,
        'bottomWidthM':low,'middleWidthM':mid,'topWidthM':high,'stepsPerFlight':count,
        'runPerFlightM':run,'middleLandingDepthM':S['grandStairMiddleLandingM'],
        'sideBedWidthM':S['grandStairSideBedWidthM'],'sideBedHeightM':S['grandStairSideBedHeightM'],
        'underpass':S['grandStairUnderpass']})


def stair_enclosure_dimensions():
    flight_half=S['innerStairSideCenterXM']+S['innerStairSideWidthM']/2
    clear_half=flight_half+S['stairEnclosureSideClearanceM']
    run=S['innerStairRisersPerHalf']*S['innerStairTreadM']
    front=C-1.40-run-S['innerStairLandingM']-S['stairEnclosureFrontClearanceM']
    return clear_half, front, S['stairEnclosureWallM']


def build_stair_enclosure(roof_y):
    clear_half,front,thickness=stair_enclosure_dimensions()
    side_x=clear_half+thickness/2
    width=2*(clear_half+thickness)
    for floor in range(S['floors']):
        group=f'StairEnclosure_{floor+1:02d}'
        bottom=0 if floor==0 else BASE+floor*H
        top=roof_y-SLAB if floor==S['floors']-1 else BASE+(floor+1)*H
        # Opaque facade on three sides, continuously from the ground to the roof.
        box(group,'inside',(0,(bottom+top)/2,front),(width,top-bottom,thickness))
        for sign in (-1,1):
            box(group,'inside',(sign*side_x,(bottom+top)/2,(front+C+WALL/2)/2),
                (thickness,top-bottom,C+WALL/2-front))
    # The fourth side joins the south hall through an entirely open floor-height aperture.
    box('Floor_01','floor',(0,BASE/2,(front+thickness/2+C)/2),
        (2*clear_half,BASE,C-front-thickness/2))
    box('StairRoof','slab',(0,roof_y-SLAB/2,(front-thickness/2+C)/2),
        (width,SLAB,C-front+thickness/2))
    box('StairRoof','inside',(0,roof_y+.38,front),(width,.76,thickness))
    box('StairRoof','slab',(0,roof_y+.79,front),(width+.08,.08,.34))
    for sign in (-1,1):
        box('StairRoof','inside',(sign*side_x,roof_y+.38,(front+C)/2),(thickness,.76,C-front))
        box('StairRoof','slab',(sign*side_x,roof_y+.79,(front+C)/2),(.34,.08,C-front))


def make_floor(floor):
    group=f'Floor_{floor+1:02d}'
    y=BASE+floor*H
    height=H-SLAB
    # One slab per level prevents overlapping vertical faces at the courtyard edge.
    ring_slab(group,y,floor==0,'floor')
    for side in range(8):
        outer_holes=[]
        if side==4:
            if floor==1:
                outer_holes=[(0,8,0,2.95),(-10,3.6,.95,1.70),(10,3.6,.95,1.70)]
                for index,u in enumerate((-3,-1,1,3)):
                    door(group,floor,side,u,A+.015,y,2,2.95,f'SouthUpperGlass_{index+1}')
            else:
                outer_holes=[(u,4.2,.95,1.70) for u in (-8,-2.7,2.7,8)]
        elif side==PASSAGE_SIDE and floor==0:
            outer_holes=[(0,S['passageWidthM'],0,3.08),(-6,4.5,.95,1.70),(6,4.5,.95,1.70)]
        else:
            outer_holes=[(-4.5,6.2,.95,1.70),(4.5,6.2,.95,1.70)]
        wall_openings(group,'wall',side,A,2*A*TAN,y,height,outer_holes)
        for u,w,sill,clear in outer_holes:
            if sill>0:
                window(group,side,u,A+.012,y,w,clear,sill)
        # The stair hall connects to every floor with no wall, frame, or door in its opening.
        if side==4:
            clear_half,_,_=stair_enclosure_dimensions()
            inner_holes=[(0,2*clear_half,0,height),(-6.65,2.4,.9,1.65),(6.65,2.4,.9,1.65)]
        elif side==PASSAGE_SIDE and floor==0:
            inner_holes=[(0,S['passageWidthM'],0,3.08),(-5.8,3.5,.90,1.65),(5.8,3.5,.90,1.65)]
        elif floor==0:
            door_width=S['courtyardDoorWidthM']
            inner_holes=[(0,door_width,0,S['courtyardDoorHeightM']),(-5.7,3.8,.9,1.65),(5.7,3.8,.9,1.65)]
            door(group,floor,side,0,C-.015,y,door_width,S['courtyardDoorHeightM'],f'Courtyard_{side}_{floor+1}')
        else:
            inner_holes=[(u,4.2,.90,1.65) for u in (-5.1,0,5.1)]
        wall_openings(group,'inside',side,C,2*C*TAN,y,height,inner_holes)
        for u,w,sill,clear in inner_holes:
            if sill>0:
                window(group,side,u,C-.012,y,w,clear,sill)
        # Floor bands and columns expose four distinct storeys.
        if side==PASSAGE_SIDE and floor==0:
            # Keep the opening at campus grade, without a continuous raised facade band.
            gap=S['passageWidthM']/2
            span=A*TAN+.06-gap
            for sign in (-1,1):
                box(group,'slab',(sign*(gap+span/2),y+.10,A+.11),(span,.20,.25),side)
        else:
            box(group,'slab',(0,y+.10,A+.11),(2*A*TAN+.12,.20,.25),side)
        for sign in (-1,1):
            box(group,'inside',(sign*(2*A*TAN/2-.22),y+height/2,A+.12),(.22,height,.24),side)
        if side==4:
            continue
        front=A-WALL-S['roomDepthM']
        room_width=S['roomWidthM']
        for index,sign in enumerate((-1,1)):
            u=sign*4.5
            rw=room_width
            if side==PASSAGE_SIDE and floor==0:
                rw=7.0
                u=sign*(S['passageWidthM']/2+rw/2+.10)
            number=f'{floor+1}{side*2+index+1:02d}'
            # Front wall is segmented around its own door, preserving rectangular rooms.
            dw=S['roomDoorWidthM']
            for side_sign in (-1,1):
                span=(rw-dw)/2
                box(group,'inside',(u+side_sign*(dw/2+span/2),y+height/2,front),(span,height,WALL),side)
            box(group,'inside',(u,y+S['roomDoorHeightM']+(height-S['roomDoorHeightM'])/2,front),(dw,height-S['roomDoorHeightM'],WALL),side)
            for edge_sign in (-1,1):
                box(group,'inside',(u+edge_sign*rw/2,y+height/2,front+S['roomDepthM']/2),(WALL,height,S['roomDepthM']),side)
            door(group,floor,side,u,front-.012,y,dw,S['roomDoorHeightM'],f'Classroom_{number}',glass=False,double=False)
            ROOMS.append({'name':number,'floor':floor,'side':side,'centerM':uv_point(side,u,y,front+S['roomDepthM']/2),
                          'nominalWidthM':rw,'nominalDepthM':S['roomDepthM'],'shape':'rectangle'})
        if side==PASSAGE_SIDE and floor==0:
            # The sole west passage crosses the entire ring at courtyard level.
            gap=S['passageWidthM']/2
            depth=A-C
            gate_center=C+1.65
            gate_width=2.6
            for sign in (-1,1):
                for start,end in [(C,gate_center-gate_width/2),(gate_center+gate_width/2,A)]:
                    box(group,'inside',(sign*gap,y+height/2,(start+end)/2),(WALL,height,end-start),side)
                box(group,'inside',(sign*gap,y+2.7+(height-2.7)/2,gate_center),(WALL,height-2.7,gate_width),side)
                wall_side=(side+2*sign)%8
                gate_u=-sign*gate_center
                door(group,floor,wall_side,gate_u,gap-.015,y,gate_width,2.7,f'WestCorridor_{sign}')
                box('Courtyard','floor',(sign*(gap-.25),BASE/2,gate_center),(.50,BASE,gate_width),side)
            poly=[uv_point(side,u,0,v) for u,v in [(-gap,C),(gap,C),(gap,A),(-gap,A)]]
            prism('Courtyard','yard',[(p[0],p[2]) for p in poly],-.15,0)


def planter():
    group='Courtyard'
    r=S['planterOuterRadiusM']
    inner=r-S['planterSeatWidthM']
    seat=S['planterSeatHeightM']
    count=96
    for i in range(count):
        a=i*2*math.pi/count
        b=(i+1)*2*math.pi/count
        poly=[(r*math.cos(a),r*math.sin(a)),(r*math.cos(b),r*math.sin(b)),(inner*math.cos(b),inner*math.sin(b)),(inner*math.cos(a),inner*math.sin(a))]
        prism(group,'seat',poly,0,seat)
    poly=[(inner*math.cos(i*2*math.pi/count),inner*math.sin(i*2*math.pi/count)) for i in range(count)]
    prism(group,'soil',poly,.04,.30)
    rng=random.Random(214)
    for _ in range(160):
        a=rng.random()*2*math.pi
        rad=(inner-.15)*math.sqrt(rng.random())
        x,z=rad*math.cos(a),rad*math.sin(a)
        radius=rng.uniform(.16,.38)
        height=rng.uniform(.10,.29)
        poly=[(x+radius*math.cos(i*2*math.pi/7),z+radius*math.sin(i*2*math.pi/7)) for i in range(7)]
        prism(group,'leafLight' if rng.random()<.3 else 'leaf',poly,.30,.30+height)


def materials():
    result={}
    for key,value in S['colors'].items():
        rgb=[int(value[i:i+2],16)/255 for i in (1,3,5)]
        linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
        m=bpy.data.materials.new('TeachingB_'+key)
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


def set_camera(position,target,lens=45):
    scene=bpy.context.scene
    camera=scene.camera
    camera.location=p3(position)
    direction=Vector(p3(target))-camera.location
    camera.rotation_euler=direction.to_track_quat('-Z','Y').to_euler()
    camera.data.type='PERSP'
    camera.data.lens=lens


def visible_floor(max_floor=None, open_stair=False):
    for name,obj in GROUPS.items():
        if name.startswith('Floor_'):
            floor=int(name.split('_')[1])
            obj.hide_render=max_floor is not None and floor>max_floor
        if name=='Roof':
            obj.hide_render=max_floor is not None
        if name=='SouthGrandStair':
            obj.hide_render=max_floor==1
        if name.startswith('StairEnclosure_') or name=='StairRoof':
            obj.hide_render=open_stair
    # Render visibility must propagate to mesh children and door children.
    for o in bpy.context.scene.objects:
        p=o.parent
        hidden=False
        while p:
            hidden=hidden or p.hide_render
            p=p.parent
        if o.type=='MESH' and o.name!='PreviewGround':
            o.hide_render=hidden


def render_previews():
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    scene.render.resolution_x=1400
    scene.render.resolution_y=1050
    scene.render.resolution_percentage=100
    scene.view_settings.view_transform='AgX'
    scene.world.color=(.55,.55,.55)
    world=scene.world
    world.use_nodes=True
    world.node_tree.nodes['Background'].inputs['Color'].default_value=(.70,.77,.84,1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value=.65
    data=bpy.data.lights.new('PreviewSun','SUN')
    data.energy=2.5
    data.angle=math.radians(18)
    light=bpy.data.objects.new('PreviewSun',data)
    bpy.context.collection.objects.link(light)
    light.rotation_euler=(math.radians(28),math.radians(-25),math.radians(-30))
    ground_mesh=bpy.data.meshes.new('PreviewGround')
    ground_mesh.from_pydata([(-180,-180,-.18),(180,-180,-.18),(180,180,-.18),(-180,180,-.18)],[],[(0,1,2,3)])
    ground=bpy.data.objects.new('PreviewGround',ground_mesh)
    bpy.context.collection.objects.link(ground)
    mat=bpy.data.materials.new('PreviewGround')
    mat.diffuse_color=(.58,.61,.58,1)
    ground.data.materials.append(mat)
    data=bpy.data.cameras.new('PreviewCamera')
    camera=bpy.data.objects.new('PreviewCamera',data)
    bpy.context.collection.objects.link(camera)
    scene.camera=camera
    previews=[
      ('01-exterior-south.png',(73,59,87),(0,5,3),46,None),
      ('02-courtyard.png',(-20,45,-39),(0,4,9),36,None),
      ('03-inner-staircase.png',(-9,8,-4),(0,5.1,17),31,None),
      ('04-first-floor.png',(-43,80,49),(0,0,0),40,1),
      ('05-south-glass-doors.png',(18,15,56),(0,3.0,39),38,None),
      ('06-grand-stair-front.png',(0,15,82),(0,3.0,37),39,None),
      ('07-grand-stair-detail.png',(-24,18,68),(0,2.3,40),40,None),
    ]
    for filename,position,target,lens,max_floor in previews:
        visible_floor(max_floor,filename=='03-inner-staircase.png')
        set_camera(position,target,lens)
        scene.render.filepath=str(OUT/filename)
        bpy.ops.render.render(write_still=True)
        print('PREVIEW',filename,flush=True)
    visible_floor()
    set_camera((73,59,87),(0,5,3),46)


def main():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    root=empty(S['assetName'])
    root['source']='Original local geometry from user-described teaching B, 2026-11-04'
    root['status']='standalone draft; no campus integration'
    root['units']='metres'
    root['courtyardEntrance']='west only'
    for f in range(S['floors']):
        name=f'Floor_{f+1:02d}'
        GROUPS[name]=empty(name,root)
        GROUPS[name]['floor']=f
        GROUPS[name]['kind']='floor'
        enclosure=f'StairEnclosure_{f+1:02d}'
        GROUPS[enclosure]=empty(enclosure,GROUPS[name])
        GROUPS[enclosure]['kind']='stairEnclosure'
        GROUPS[enclosure]['floor']=f
    for name in ('Roof','Courtyard','SouthGrandStair'):
        GROUPS[name]=empty(name,root)
        GROUPS[name]['kind']=name
    GROUPS['StairRoof']=empty('StairRoof',GROUPS['Roof'])
    GROUPS['StairRoof']['kind']='stairEnclosure'
    prism('Courtyard','yard',oct_points(C),-.15,0)
    for f in range(S['floors']):
        make_floor(f)
    for f in range(S['floors']-1):
        internal_stairs(f,f'Floor_{f+1:02d}')
    planter()
    roof_y=BASE+S['floors']*H
    build_stair_enclosure(roof_y)
    ring_slab('Roof',roof_y)
    for side in range(8):
        box('Roof','wall',(0,roof_y+.38,A),(2*A*TAN,.76,WALL),side)
        box('Roof','slab',(0,roof_y+.79,A),(2*A*TAN+.08,.08,.34),side)
        if side==4:
            clear_half,_,thickness=stair_enclosure_dimensions()
            opening=clear_half+thickness
            span=C*TAN-opening
            for sign in (-1,1):
                u=sign*(opening+span/2)
                box('Roof','inside',(u,roof_y+.38,C),(span,.76,WALL),side)
                box('Roof','slab',(u,roof_y+.79,C),(span+.08,.08,.34),side)
        else:
            box('Roof','inside',(0,roof_y+.38,C),(2*C*TAN,.76,WALL),side)
            box('Roof','slab',(0,roof_y+.79,C),(2*C*TAN+.08,.08,.34),side)
    build_grand_stair()
    # One-step thresholds from the level courtyard into its seven ground-floor doors.
    for side in range(8):
        if side in (4,PASSAGE_SIDE):
            continue
        width=4.0 if side==4 else S['courtyardDoorWidthM']
        box('Courtyard','floor',(0,BASE/2,C-.28),(width+.16,BASE,.55),side)
    mats=materials()
    meshes=link_batches(mats)
    # A simple original Blender B letter identifies the exterior without a font dependency.
    curve=bpy.data.curves.new('TeachingBLabel','FONT')
    curve.body='B'
    curve.size=1.10
    curve.align_x='CENTER'
    curve.align_y='CENTER'
    curve.extrude=.015
    label=bpy.data.objects.new('TeachingBLabel',curve)
    bpy.context.collection.objects.link(label)
    label.parent=GROUPS['Floor_02']
    label.location=p3((0,BASE+H+3.16,A+.115))
    label.rotation_euler=(math.pi/2,0,0)
    curve.materials.append(mats['frame'])
    bpy.context.view_layer.objects.active=label
    label.select_set(True)
    bpy.ops.object.convert(target='MESH')
    label.select_set(False)
    # Select only the asset hierarchy; all presentation cameras/lights stay out of GLB.
    for obj in bpy.context.scene.objects:
        obj.select_set(True)
    glb=OUT/'CampusTeachingBVisual.glb'
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,
        export_cameras=False,export_lights=False,export_extras=True,export_texcoords=False,
        export_normals=True,export_tangents=False,export_materials='EXPORT')
    manifest={'asset':S['assetName'],'status':'standalone draft','spec':S,
        'glbBytes':glb.stat().st_size,'sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),
        'meshBatches':meshes,'meshTriangles':sum(m['triangles'] for m in meshes),
        'rooms':ROOMS,'doors':DOORS,'grandStair':GRAND_STAIR_LAYOUT,
        'coordinateConvention':'metres; GLTF Y up, X east, Z south; origin courtyard ground centre',
        'integration':'no writes to game/, no map references or runtime physics',
        'materials':'original solid PBR materials; original procedural geometry; no external images'}
    (OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('MODEL',json.dumps({'bytes':manifest['glbBytes'],'triangles':manifest['meshTriangles'],'rooms':len(ROOMS),'doorLeaves':len(DOORS)}),flush=True)
    render_previews()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusTeachingB.blend'))
    print('DONE',flush=True)


if __name__=='__main__':
    main()
