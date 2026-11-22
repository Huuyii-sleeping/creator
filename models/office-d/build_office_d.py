"""Office D from the user-approved concept, with interactive doors and same-source physics.
Compass: Blender +X east, +Y north, +Z up. All dimensions provisional.
"""
from pathlib import Path
import math, json, hashlib, sys
import bmesh
import bpy
from mathutils import Vector

OUT=Path(__file__).resolve().parent
OUT.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
B={}
DOORS={}
ROOMS=[]
COLORS={'wall':'e9dfc4','slab':'f2ecdb','trim':'b3aaa0','base':'a76e5c',
 'floor':'d4d0c3','tileline':'b9b4a5','frame':'596e70','glass':'92bdc8',
 'rail':'5d6d6e','wood':'a56b3d','woodlight':'c48f58','dark':'444e50',
 'desk':'cfb17d','chair':'718a83','paper':'f2f0e9','ground':'e4e8e2',
 'paving':'cbd1ca','green':'748b66','skin':'d4ab86','shirt':'587d8d',
 'door':'a56b3d','stair':'e2d7bf','roofglass':'c9e1e4','poolstone':'d4c4a7','water':'73b5bb',
 'soil':'554938','leaf':'3e7848','leaflight':'73a856','stem':'3c683b',
 'flowerpink':'dc6594','flowerred':'d9544d','floweryellow':'edbd49',
 'flowerpurple':'9c76c1','fishorange':'ef8c36','fishwhite':'f1e7d5',
 'fishred':'d8543b','ripple':'b4dbd7'}
M={}
for name,h in COLORS.items():
    srgb=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    rgb=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in srgb]
    m=bpy.data.materials.new(name);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Roughness'].default_value=.58
    if name=='glass':
        bs.inputs['Roughness'].default_value=.2
        bs.inputs['Metallic'].default_value=.24
    if name=='rail': bs.inputs['Metallic'].default_value=.35
    if name=='roofglass':
        ns=m.node_tree.nodes;ns.clear()
        out=ns.new('ShaderNodeOutputMaterial');mix=ns.new('ShaderNodeMixShader')
        trans=ns.new('ShaderNodeBsdfTransparent');gl=ns.new('ShaderNodeBsdfGlass')
        gl.inputs['Color'].default_value=(*rgb,1);gl.inputs['Roughness'].default_value=.08
        trans.inputs['Color'].default_value=(.90,.97,.99,1)
        gl.inputs['IOR'].default_value=1.45;mix.inputs[0].default_value=.24
        m.node_tree.links.new(trans.outputs[0],mix.inputs[1]);m.node_tree.links.new(gl.outputs[0],mix.inputs[2])
        m.node_tree.links.new(mix.outputs[0],out.inputs[0])
    M[name]=m

def geom(group,mat,vs,fs):
    vv,ff=B.setdefault((group,mat),([],[]));n=len(vv);vv.extend(vs)
    ff.extend(tuple(i+n for i in f) for f in fs)

def box(g,m,c,s):
    vs=[(c[0]+a*s[0]/2,c[1]+b*s[1]/2,c[2]+d*s[2]/2)
        for a,b,d in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    geom(g,m,vs,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

def tube(g,m,p,q,r=.035,n=8):
    a,b=Vector(p),Vector(q);v=(b-a).normalized();u=v.cross(Vector((0,0,1)))
    if u.length<.01:u=v.cross(Vector((0,1,0)))
    u.normalize();w=v.cross(u)
    vs=[tuple(end+r*(u*math.cos(i*math.tau/n)+w*math.sin(i*math.tau/n))) for end in (a,b) for i in range(n)]
    geom(g,m,vs,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])

def ellipsoid(g,m,c,s,angle=0):
    vs=[];n=16;rings=8
    for j in range(rings+1):
        lat=-math.pi/2+j*math.pi/rings
        for i in range(n):
            a=i*math.tau/n;u=s[0]*math.cos(lat)*math.cos(a);v=s[1]*math.cos(lat)*math.sin(a)
            vs.append((c[0]+u*math.cos(angle)-v*math.sin(angle),c[1]+u*math.sin(angle)+v*math.cos(angle),c[2]+s[2]*math.sin(lat)))
    geom(g,m,vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(rings) for i in range(n)])

def oval_ring(g,m,rx,ry,width,bottom,top):
    n=96;vs=[]
    for z,dx,dy in [(bottom,rx,ry),(top,rx,ry),(top,rx-width,ry-width),(bottom,rx-width,ry-width)]:
        vs.extend((dx*math.cos(i*math.tau/n),dy*math.sin(i*math.tau/n),z) for i in range(n))
    fs=[]
    for k in range(4):
        for i in range(n):fs.append((k*n+i,k*n+(i+1)%n,((k+1)%4)*n+(i+1)%n,((k+1)%4)*n+i))
    geom(g,m,vs,fs)

def flower_pool():
    g='CentralFlowerFishPool'
    oval_ring(g,'poolstone',2.85,2.2,.23,.03,.58)
    # Shallow blue water and fish bodies visible under the surface glints.
    ellipsoid(g,'water',(0,0,.31),(2.61,1.96,.045))
    for k,(x,y,a) in enumerate([(-1.4,-.45,.5),(-.7,.1,2.1),(.05,-.7,2.7),(.8,.1,-.2),(1.5,-.4,1.1),(.25,.75,3.5)]):
        c='fishorange' if k%3==0 else 'fishwhite' if k%3==1 else 'fishred'
        ellipsoid(g,c,(x,y,.365),(.30,.095,.06),a)
        ellipsoid(g,'fishred' if c=='fishwhite' else 'fishwhite',(x+.07*math.cos(a),y+.07*math.sin(a),.414),(.075,.06,.014),a)
        # Tail fan plus two side fins.
        def fp(u,v,z):return (x+u*math.cos(a)-v*math.sin(a),y+u*math.sin(a)+v*math.cos(a),z)
        geom(g,c,[fp(-.24,0,.36),fp(-.46,-.14,.37),fp(-.46,.14,.37)],[(0,1,2)])
        for side in (-1,1):geom(g,c,[fp(0,side*.05,.365),fp(-.12,side*.2,.365),fp(.1,side*.06,.365)],[(0,1,2)])
        for side in (-1,1):ellipsoid(g,'dark',fp(.23,side*.046,.404),(.018,.018,.012))
    for cx,cy,rx,ry in [(-.8,-.8,.44,.2),(.8,.55,.36,.17),(1.3,-.5,.4,.22)]:
        for i in range(18):
            a=i*math.tau/28;b=(i+1)*math.tau/28
            tube(g,'ripple',(cx+rx*math.cos(a),cy+ry*math.sin(a),.426),(cx+rx*math.cos(b),cy+ry*math.sin(b),.426),.009,5)
    # Plant pockets occupy the rim; keep the center open water for fish.
    for side in (-1,1):
        ellipsoid(g,'soil',(0,side*1.68,.49),(1.53,.34,.12))
        for k in range(15):
            x=-1.36+k*.194;y=side*(1.62+.12*math.sin(k*2.4));h=.28+.16*(.5+.5*math.sin(k*2.1))
            for j in range(3):
                a=j*2.1+k*.8
                ellipsoid(g,'leaf' if j%2 else 'leaflight',(x+.13*math.cos(a),y+.12*math.sin(a),.63+h*.4),(.27,.10,.07),a)
            tube(g,'stem',(x,y,.53),(x,y,.63+h),.015,6)
            z=.66+h;color=['flowerpink','floweryellow','flowerpurple','flowerred'][k%4]
            for j in range(6):
                a=j*math.tau/6
                ellipsoid(g,color,(x+.095*math.cos(a),y+.095*math.sin(a),z),(.09,.055,.035),a)
            ellipsoid(g,'floweryellow',(x,y,z+.025),(.044,.044,.03))

def rail(g,p,q):
    a,b=Vector(p),Vector(q)
    for h in (.2,1.08):tube(g,'rail',a+Vector((0,0,h)),b+Vector((0,0,h)),.036)
    n=math.ceil((b-a).length/.28)
    for i in range(n+1):
        v=a.lerp(b,i/n);tube(g,'rail',v,v+Vector((0,0,1.08)),.019,6)

def rect(g,m,x0,x1,y0,y1,z,t=.18):box(g,m,((x0+x1)/2,(y0+y1)/2,z-t/2),(x1-x0,y1-y0,t))

def subtract_rect(g,m,base,holes,z,t=.18):
    xs=sorted({base[0],base[1],*[v for h in holes for v in h[:2]]})
    ys=sorted({base[2],base[3],*[v for h in holes for v in h[2:]]})
    for a,b in zip(xs,xs[1:]):
        for c,d in zip(ys,ys[1:]):
            x,y=(a+b)/2,(c+d)/2
            if not(base[0]<=x<=base[1] and base[2]<=y<=base[3]):continue
            if any(h[0]<x<h[1] and h[2]<y<h[3] for h in holes):continue
            rect(g,m,a,b,c,d,z,t)

def local_wall(g,axis,v,start,end,z,holes=()):
    """Wall with actual window/door openings, holes=(center,width,sill,height)."""
    cuts=sorted({start,end,*[max(start,min(end,u+s*w/2)) for u,w,_,_ in holes for s in (-1,1)]})
    def piece(a,b,lo,hi):
        if b-a<.01 or hi-lo<.01:return
        if axis=='x':box(g,'wall',((a+b)/2,v,z+(hi+lo)/2),(b-a,.22,hi-lo))
        else:box(g,'wall',(v,(a+b)/2,z+(hi+lo)/2),(.22,b-a,hi-lo))
    for a,b in zip(cuts,cuts[1:]):
        h=next((h for h in holes if abs((a+b)/2-h[0])<h[1]/2-.001),None)
        if h:piece(a,b,0,h[2]);piece(a,b,h[2]+h[3],3.4)
        else:piece(a,b,0,3.4)

def window(g,axis,v,u,z,w=2.6):
    def bx(m,a,b,h,du,dv,dh):
        box(g,m,(a,v+b,z+h) if axis=='x' else (v+b,a,z+h),(du,dv,dh) if axis=='x' else (dv,du,dh))
    bx('glass',u,0,1.9,w,.035,1.75)
    for s in (-1,1):
        bx('frame',u+s*w/2,0,1.9,.055,.1,1.85)
        bx('frame',u,0,1.9+s*.925,w+.08,.1,.055)
    bx('frame',u,0,1.9,.05,.1,1.8)
    bx('frame',u,0,2.2,w,.1,.035)

def door(g,axis,v,u,z,w=1.15,label=None,glazed=False):
    floor=round((z-.08)/3.6)
    label=label or f'Office_{floor+1}{len([r for r in ROOMS if r["floor"]==floor])+1:02d}'
    key='Door_'+label+'_'+str(len(DOORS))
    hinge_u=u+w/2 if glazed and u>0 else u-w/2
    hinge=(hinge_u,v,z) if axis=='x' else (v,hinge_u,z)
    DOORS[key]={'label':label,'floor':floor,'hinge':hinge,'openAngleDeg':-95 if glazed and u>0 else 95}
    if label.startswith('Office_'):
        ROOMS.append({'id':label,'floor':floor,'doorM':[u,z,-v] if axis=='x' else [v,z,-u]})
    def bx(m,uu,zz,du,dh,dv=.07):
        c=(uu,v,z+zz) if axis=='x' else (v,uu,z+zz)
        size=(du,dv,dh) if axis=='x' else (dv,du,dh)
        box(key,m,c,size)
    if glazed:
        bx('glass',u,1.45,w-.08,2.8,.035)
        for d in (-1,1):bx('frame',u+d*(w-.06)/2,1.45,.06,2.9,.1)
        for h in (.05,2.86):bx('frame',u,h,w,.07,.1)
    else:
        bx('door',u,.71,w,1.42)
        for d in (-1,1):bx('door',u+d*(w-.07)/2,1.90,.07,.96)
        bx('door',u,2.35,w,.08)
        bx('glass',u,1.9,w-.14,.85,.035)
    bx('rail',u+w*.33,1.06,.05,.17,.15)

def desk(g,x,y,z,rot=0):
    box(g,'desk',(x,y,z+.76),(2.1,.95,.08))
    for sx in (-.88,.88):box(g,'trim',(x+sx,y,z+.36),(.1,.72,.72))
    box(g,'dark',(x,y+.22,z+1.05),(.6,.05,.4))
    box(g,'paper',(x+.65,y-.05,z+.81),(.37,.48,.025))
    box(g,'chair',(x,y-.9,z+.46),(.52,.55,.1));box(g,'chair',(x,y-1.14,z+.8),(.52,.08,.62))
    for a in (-.2,.2):
        for b in (-.2,.2):tube(g,'rail',(x+a,y-.9+b,z),(x+a,y-.9+b,z+.43),.025)
    box(g,'trim',(x+2.3,y+.15,z+.85),(.85,.48,1.7))

def table_set(x,y):
    g='AtriumFurniture';z=.08
    box(g,'woodlight',(x,y,z+.78),(3.5,1.25,.12))
    for a in (-1.4,1.4):
        for b in (-.4,.4):box(g,'wood',(x+a,y+b,z+.36),(.12,.12,.72))
    for a in (-1.04,1.04):
        for b in (-1.0,1.0):
            box(g,'woodlight',(x+a,y+b,z+.46),(.52,.52,.11))
            for dx in (-.18,.18):
                for dy in (-.18,.18):box(g,'wood',(x+a+dx,y+b+dy,z+.2),(.065,.065,.4))

def human(x,y):
    g='People';tube(g,'skin',(x,y,.18),(x,y,1.62),.07)
    box(g,'shirt',(x,y,1.17),(.42,.25,.55))
    for s in (-1,1):
        tube(g,'dark',(x+s*.12,y,.08),(x+s*.1,y,.9),.078)
        tube(g,'skin',(x+s*.23,y,1.35),(x+s*.28,y,.88),.055)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=.135,location=(x,y,1.65))
    bpy.context.object.data.materials.append(M['skin']);bpy.context.object.name='People_head'

H=3.6
# Ground plane and level approach: no raised site pedestal.
rect('AtriumGround','floor',-11,11,-10,10,.025,.08)
for x in range(-11,12,2):box('AtriumGround','tileline',(x,0,.029),(.018,20,.007))
for y in range(-10,11,2):box('AtriumGround','tileline',(0,y,.029),(22,.018,.007))

west_hole=(-18.9,-14.4,3.95,8.25);east_hole=(14.4,18.9,-2.45,1.85)
for f in range(3):
    z=f*H+.08
    for wing,bounds,holes in [
        ('N',(-22,22,10,21),[]),('S',(-22,22,-21,-10),[]),
        ('W',(-22,-11,-10,10),[west_hole] if f else []),
        ('E',(11,22,-10,10),[east_hole] if f else [])]:
        g=f'{wing}_{f}'
        subtract_rect(g,'slab',bounds,holes,z,.2)
    # Four continuous inward-facing galleries; ground entry gap on west.
    rail(f'N_{f}',(-11,10,z),(11,10,z));rail(f'S_{f}',(-11,-10,z),(11,-10,z))
    rail(f'E_{f}',(11,-10,z),(11,10,z))
    if f:rail(f'W_{f}',(-11,-10,z),(-11,10,z))
    else:
        rail(f'W_{f}',(-11,-10,z),(-11,-2,z));rail(f'W_{f}',(-11,2,z),(-11,10,z))
    # Outer north/south facades. Office doors face the gallery.
    for sign,wing in [(1,'N'),(-1,'S')]:
        g=f'{wing}_{f}';windows=[(x,2.8,1.0,1.85) for x in (-18,-12,-6,0,6,12,18)]
        local_wall(g,'x',sign*21,-22,22,z,windows)
        for x,*_ in windows:window(g,'x',sign*21,x,z,2.8)
        entries=[(x-1.4,1.15,0,2.38) for x in (-18,-12,-6,0,6,12,18)]
        local_wall(g,'x',sign*12.5,-22,22,z,entries)
        for x,*_ in entries:door(g,'x',sign*12.5,x,z)
        for x in (-15,-9,-3,3,9,15):
            box(g,'wall',(x,sign*16.75,z+1.7),(.16,8.5,3.4))
        for x in (-18,-12,-6,0,6,12,18):desk(g,x,sign*18.3,z)
        for y in (sign*21,sign*12.5):box(g,'trim',(0,y,z+3.45),(44,.28,.16))
    # Outer west/east facades, with centered west entrance at ground level.
    for sign,wing in [(-1,'W'),(1,'E')]:
        g=f'{wing}_{f}';windows=[(y,2.7,1,1.85) for y in (-18,-12,-7,0,7,12,18)]
        if sign==-1 and f==0:windows=[(y,2.7,1,1.85) for y in (-18,-12,-7,7,12,18)]+[(0,3.6,0,2.95)]
        local_wall(g,'y',sign*22,-21,21,z,windows)
        for y,w,si,hi in windows:
            if si==0:
                door(g,'y',-22,-.9,z,1.8,'MainEntrance',True)
                door(g,'y',-22,.9,z,1.8,'MainEntrance',True)
                for yy in (-1.8,1.8):box(g,'frame',(-22.05,yy,z+1.5),(.12,.07,3))
            else:window(g,'y',sign*22,y,z,w)
        if sign==-1:
            holes=[(-6.1,1.15,0,2.38),(6.1,4.8,0,3.4)]
            if f==0:holes.append((0,3.6,0,3.4))
            else:holes.append((0,1.15,0,2.38))
            local_wall(g,'y',-13.5,-10,10,z,holes)
            for y in (-6.1,0):
                if f or y:door(g,'y',-13.5,y,z)
            for y in (-3,3):box(g,'wall',(-17.7,y,z+1.7),(8.6,.16,3.4))
            desk(g,-18,-7,z)
            if f:desk(g,-18,0,z)
        else:
            holes=[(-6.2,1.15,0,2.38),(0,4.8,0,3.4),(6.2,1.15,0,2.38)]
            local_wall(g,'y',13.5,-10,10,z,holes)
            for y in (-6.2,6.2):door(g,'y',13.5,y,z)
            for y in (-3.2,3.2):box(g,'wall',(17.7,y,z+1.7),(8.6,.16,3.4))
            for y in (-7,7):desk(g,17.6,y,z)
        box(g,'trim',(sign*22,0,z+3.45),(.28,42,.16))
    # Gallery support columns all three floors.
    for x in (-11,0,11):
        for y in (-10,10):box('Columns','wall',(x,y,z+1.7),(.25,.25,3.4))
    for y in (-4,4):
        for x in (-11,11):box('Columns','wall',(x,y,z+1.7),(.25,.25,3.4))

# Compact U stairs, two flights; bottom and top landings open toward gallery.
def stair(side,cy):
    sign=-1 if side=='W' else 1
    # u increases outwards from courtyard; v is across the two flights.
    def pos(u,v,h):return (sign*(13.8+u),cy+v,h)
    def b(g,m,u,v,h,du,dv,dh):box(g,m,pos(u,v,h),(du,dv,dh))
    for f in range(2):
        z=.08+f*H;g=f'{side}_Stair_{f}'
        # 1.5 m flights, 10 risers each, 1.3 m intermediate landing.
        for i in range(10):
            h=(i+1)*.18;u=.65+(i+.5)*.30
            b(g,'stair',u,-1.05,z+h-.19,.30,1.8,.38)
            u2=.65+(9-i+.5)*.30
            b(g,'stair',u2,1.05,z+1.8+(i+1)*.18-.19,.30,1.8,.38)
        b(g,'stair',4.30,0,z+1.7,1.3,4.1,.2)
        # Top/bottom circulation landing adjacent to the corridor.
        b(g,'slab',.30,0,z-.1,.60,4.1,.2)
        b(g,'slab',.30,0,z+3.5,.60,4.1,.2)
        for v in (-2.05,-.1):
            tube(g,'rail',pos(.65,v,z+.95),pos(3.65,v,z+2.75),.04)
            for i in range(11):
                u=.65+i*.3;h=i*.18
                tube(g,'rail',pos(u,v,z+h),pos(u,v,z+h+.95),.022)
        for v in (.1,2.05):
            tube(g,'rail',pos(3.65,v,z+2.75),pos(.65,v,z+4.55),.04)
            for i in range(11):
                u=3.65-i*.3;h=1.8+i*.18
                tube(g,'rail',pos(u,v,z+h),pos(u,v,z+h+.95),.022)
        rail(g,pos(4.95,-2.05,z+1.8),pos(4.95,2.05,z+1.8))
stair('W',6.1);stair('E',-.3)
for side,hole in [('W',west_hole),('E',east_hole)]:
    for f in (1,2):
        z=.08+f*H;a,b,c,d=hole;g=f'{side}_{f}'
        for yy in (c,d):rail(g,(a,yy,z),(b,yy,z))
        xx=a if side=='W' else b
        rail(g,(xx,c,z),(xx,d,z))

# Flat office roofs surround the transparent central skylight.
for bounds in [(-22,22,10,21),(-22,22,-21,-10),(-22,-11,-10,10),(11,22,-10,10)]:
    rect('Roof','slab',*bounds,10.88,.24)
for sign in (-1,1):
    box('Roof','wall',(0,sign*21,11.13),(44,.22,.5))
    box('Roof','wall',(sign*22,0,11.13),(.22,42,.5))
# Low pitched translucent glass canopy, not a solid fourth floor.
for s in (-1,1):
    vs=[(-11,s*10,10.97),(11,s*10,10.97),(11,0,12.1),(-11,0,12.1)]
    geom('GlassRoof','roofglass',vs,[(0,1,2,3)])
for x in (-11,-7.33,-3.67,0,3.67,7.33,11):
    tube('GlassRoof','frame',(x,-10,10.98),(x,0,12.1),.06)
    tube('GlassRoof','frame',(x,0,12.1),(x,10,10.98),.06)
for y in (-10,-5,0,5,10):
    z=12.1-abs(y)*.112;tube('GlassRoof','frame',(-11,y,z),(11,y,z),.045)
for x in (-11,11):tube('GlassRoof','frame',(x,-10,10.98),(x,10,10.98),.065)

# Modest entrance canopy; provisional styling only.
box('Entry','slab',(-23,0,3.3),(3.1,6,.18))
box('Entry','base',(-22.17,0,3.08),(.16,6.1,.28))
for y in (-2.8,2.8):box('Entry','trim',(-24.2,y,1.56),(.14,.14,3.12))
for x in (-5,5):
    for y in (-4.6,4.6):table_set(x,y)
flower_pool()
# No preview people in the exported scene.

# Normals, source visual, and collision derive from the same local meshes.
root=bpy.data.objects.new('CampusOfficeDVisual',None);bpy.context.collection.objects.link(root)
for (g,m),(vs,fs) in B.items():
    mesh=bpy.data.meshes.new(g+'_'+m);mesh.from_pydata(vs,[],fs);mesh.update()
    bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free()
    mesh.materials.append(M[m]);ob=bpy.data.objects.new(g+'_'+m,mesh);bpy.context.collection.objects.link(ob)
    if g in DOORS:
        meta=DOORS[g]
        parent=bpy.data.objects.get(g)
        if not parent:
            parent=bpy.data.objects.new(g,None);bpy.context.collection.objects.link(parent);parent.parent=root
            parent.location=meta['hinge'];parent['kind']='door';parent['label']=meta['label'];parent['floor']=meta['floor'];parent['openAngleDeg']=meta['openAngleDeg']
        hinge=Vector(meta['hinge'])
        for vert in mesh.vertices:vert.co-=hinge
        ob.parent=parent
    else:ob.parent=root
    # Foliage, flowers, water, and fish are visual details. Pool rim is solid.
    ob['collision']=not(g=='CentralFlowerFishPool' and m!='poolstone') and m not in ('tileline',)
    if m=='roofglass':
        # Use a glTF-compatible material; the game replaces this with its runtime glass.
        gl=M[m];gl.node_tree.nodes.clear();bs=gl.node_tree.nodes.new('ShaderNodeBsdfPrincipled');out=gl.node_tree.nodes.new('ShaderNodeOutputMaterial')
        gl.node_tree.links.new(bs.outputs[0],out.inputs[0]);bs.inputs['Base Color'].default_value=(.55,.74,.79,.18);bs.inputs['Alpha'].default_value=.18
        gl.surface_render_method='DITHERED'
# No people or preview site in the game export.
for ob in list(bpy.context.scene.objects):
    if ob.name.startswith('People'):bpy.data.objects.remove(ob,do_unlink=True)
bpy.ops.object.select_all(action='SELECT')
glb=OUT/'CampusOfficeDVisual.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_extras=True,export_texcoords=False,export_cameras=False,export_lights=False)
spec={'floors':3,'floorHeightM':3.6,'firstFloorM':.08,'widthM':44,'depthM':42,'atriumWidthM':22,'atriumDepthM':20,'corridorWidthM':2.5,
      'colors':{k:'#'+v for k,v in COLORS.items()},'mainEntrance':'west center','glassRoof':True,
      'pool':{'centerM':[0,0],'sizeM':[5.7,4.4],'rimHeightM':.58,'fishCount':6,'flowers':['pink','yellow','purple','red'],'greenPlants':True},
      'staircases':[{'id':side,'sign':sgn,'centerNorthM':cy,'widthM':1.8,'riserM':.18,'treadM':.30,'risersPerHalf':10,'hole':list(hole)}
                   for side,sgn,cy,hole in [('west',-1,6.1,west_hole),('east',1,-.3,east_hole)]]}
(OUT/'spec.json').write_text(json.dumps(spec,ensure_ascii=False,indent=2)+'\n')
(OUT/'manifest.json').write_text(json.dumps({'asset':'CampusOfficeDVisual','sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),'rooms':ROOMS,'doors':len(DOORS),'source':'User-approved Office D concept and central flower/fish pool, 2026-11-17','coordinateConvention':'metres; Y up; west entrance negative X; north negative Z'},ensure_ascii=False,indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'CampusOfficeD.blend'))
print('OFFICE D EXPORTED',len(ROOMS),'offices',len(DOORS),'door leaves',glb.stat().st_size,'bytes')
