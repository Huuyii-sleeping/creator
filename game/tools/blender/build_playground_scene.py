"""Build the approved v30 playground as a separate visual GLB and colliders.

All placements come from the accepted drawing. Unmeasured construction details
are listed in the manifest as provisional; existing court and actor are untouched.
"""
from collections import defaultdict
from pathlib import Path
import hashlib
import json
import math
import runpy
import sys

import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_campus_scene as shared

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT.parent/'output/playground-implementation-20261025'
REFERENCE=ROOT/'tools/playground-reference-layout.json'
DATA=json.loads(REFERENCE.read_text())
GLB=ROOT/'assets/resources/models/CampusPlaygroundVisual.glb'
BATCHES={}
COLLISIONS=[]
OBJECTS=[]
VISUAL_STYLE={
    'rubber':'#c74743','turf':'#498650','yellow':'#e1bb42',
    'red':'#d54d4a','blue':'#3578bd','stool':'#c74743','line':'#ffffff',
    'trackLineWidthM':.08,'footballLineWidthM':.12,
    'trackLineOverlayYM':.035,'footballLineOverlayYM':.04,
    'note':'user-requested natural, softer colors after the vivid palette; clear white marking display, lane spacing and measured lap retained',
}
SPECS={
    'groundY':0.0,'fenceHeightM':4.0,'southernPicketHeightM':2.4,
    'frontRailingHeightM':1.1,'canopyNorthY':12.2,'canopySouthY':11.2,
    'flagpoleHeightM':10.0,'flagPlatformHeightM':0.45,
    'barHeightM':2.25,'verticalLadderHeightM':3.0,'horizontalLadderHeightM':2.5,
    'buildingDoorHeightM':2.1,'buildingDoorWidthM':1.2,
    'windowSillM':1.1,'windowHeightM':1.35,
    'note':'construction reference choices for initial implementation; not school measurements',
}


def color(hex_color):
    rgb=[int(hex_color[i:i+2],16)/255 for i in [1,3,5]]
    return tuple(v/12.92 if v<=0.04045 else ((v+0.055)/1.055)**2.4 for v in rgb)+(1,)


def materials():
    maps=shared.generate_surfaces()
    def textured(name,hex_color,tile=2):
        m=shared.make_material(name,color(hex_color),roughness=.88,
            color_texture=maps/'SportsCoating_Color.png',normal_texture=maps/'SportsCoating_NormalGL.png',
            roughness_texture=maps/'SportsCoating_Roughness.png',normal_strength=.55)
        m['surfaceTileM']=tile
        return m
    result={
        'rubber':textured('M_PlaygroundRubber',VISUAL_STYLE['rubber']),
        'white':shared.make_material('M_PlaygroundLine',color(VISUAL_STYLE['line']),roughness=.78,emission_strength=.10),
        'turf':textured('M_PlaygroundArtificialTurf',VISUAL_STYLE['turf'],.35),
        'sand':textured('M_PlaygroundSand','#dbc09b',.5),
        'yellow':textured('M_TerraceYellow',VISUAL_STYLE['yellow']),
        'red':textured('M_TerraceRed',VISUAL_STYLE['red']),
        'blue':textured('M_TerraceBlue',VISUAL_STYLE['blue']),
        'concrete':shared.make_material('M_PlaygroundConcrete',color('#ede7dc'),roughness=.92),
        'metal':shared.make_material('M_PlaygroundGreen',color('#287d60'),roughness=.38),
        'wire':shared.make_material('M_PlaygroundWire',color('#529a76'),roughness=.48),
        'silver':shared.make_material('M_PlaygroundSilver',color('#b9c4c8'),metallic=.65,roughness=.3),
        'dark':shared.make_material('M_PlaygroundDark',color('#465256'),metallic=.3,roughness=.54),
        'roof':shared.make_material('M_PlaygroundCanopy',color('#e6edf0'),metallic=.1,roughness=.45),
        'glass':shared.make_material('M_PlaygroundWindow',color('#b5d7e3'),roughness=.16),
        'stool':shared.make_material('M_PlaygroundRedStools',color(VISUAL_STYLE['stool']),roughness=.5),
    }
    return result


def batch(category,material):
    key=(category,material)
    if key not in BATCHES:BATCHES[key]=[[],[]]
    return BATCHES[key]


def geometry(category,material,vertices,faces):
    v,f=batch(category,material);offset=len(v)
    v.extend(shared.cocos_point(*p) for p in vertices)
    f.extend(tuple(offset+i for i in face) for face in faces)


def collision(name,position,size,rotation=(0,0,0)):
    COLLISIONS.append({'name':name,'position':list(position),'size':list(size),'rotation':list(rotation)})


def box(name,category,position,size,material,collider=False):
    x,y,z=position;w,h,d=[v/2 for v in size]
    vertices=[(x+dx,y+dy,z+dz) for dx,dy,dz in [
        (-w,-h,-d),(w,-h,-d),(w,-h,d),(-w,-h,d),
        (-w,h,-d),(w,h,-d),(w,h,d),(-w,h,d)]]
    geometry(category,material,vertices,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    OBJECTS.append({'name':name,'category':category,'center':list(position),'size':list(size),'material':material})
    if collider:collision(name,position,size)


def rect(name,category,bounds,top,depth,material,collider=False):
    box(name,category,((bounds['west']+bounds['east'])/2,top-depth/2,(bounds['north']+bounds['south'])/2),
        (bounds['east']-bounds['west'],depth,bounds['south']-bounds['north']),material,collider)


def pipe(category,start,end,radius,material,sides=8):
    a,b=Vector(start),Vector(end);axis=b-a
    if axis.length<1e-6:return
    axis.normalize();reference=Vector((0,1,0)) if abs(axis.y)<.9 else Vector((1,0,0))
    u=axis.cross(reference).normalized();v=axis.cross(u).normalized()
    vertices=[]
    for p in [a,b]:
        for i in range(sides):vertices.append(tuple(p+radius*(u*math.cos(i*math.tau/sides)+v*math.sin(i*math.tau/sides))))
    faces=[(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
    faces.extend([tuple(reversed(range(sides))),tuple(range(sides,sides*2))])
    geometry(category,material,vertices,faces)


def pointed_rod(category,x,z,height):
    pipe(category,(x,.10,z),(x,height-.14,z),.022,'silver',6)
    vertices=[(x+.043*math.cos(i*math.tau/6),height-.14,z+.043*math.sin(i*math.tau/6)) for i in range(6)]+[(x,height,z)]
    geometry(category,'silver',vertices,[(i,(i+1)%6,6) for i in range(6)])


def horizontal_polygon(category,points,y,material):
    geometry(category,material,[(x,y,z) for x,z in points],[tuple(range(len(points)))])


def circle(category,x,z,radius,width,y,material,start=0,end=math.tau,segments=128):
    vertices=[];faces=[]
    for i in range(segments+1):
        t=start+(end-start)*i/segments
        for r in [radius-width/2,radius+width/2]:vertices.append((x+r*math.cos(t),y,z+r*math.sin(t)))
    for i in range(segments):faces.append((2*i,2*i+1,2*i+3,2*i+2))
    geometry(category,material,vertices,faces)


def line(category,a,b,width=.08,y=.035,material='white'):
    dx,dz=b[0]-a[0],b[1]-a[1];length=math.hypot(dx,dz)
    if length<1e-6:return
    nx,nz=-dz/length*width/2,dx/length*width/2
    horizontal_polygon(category,[(a[0]+nx,a[1]+nz),(b[0]+nx,b[1]+nz),(b[0]-nx,b[1]-nz),(a[0]-nx,a[1]-nz)],y,material)


def ground():
    g=DATA['playgroundGround'];bb=DATA['basketballLayout']['outerBounds']
    bounds=dict(g['illustrationBoundsM'])
    bounds['west']=min(bounds['west'],DATA['playgroundFencing']['sections'][-3]['start']['x'])
    # Neutral support ground behind the room blocks and below stair approaches;
    # this adds no road, building or decorative asset to the accepted layout.
    parts=DATA['grandstand']['parts']
    rect('RearStandSupportGround','PlaygroundGroundSupport',
        {'west':DATA['playgroundFencing']['sections'][-3]['start']['x'],
         'east':bb['west'],'north':min(p['north'] for p in parts)-2,'south':bounds['north']},
        -.04,.18,'concrete',True)
    # Clip the small diagram overlap rather than stacking two equal-height floors.
    upper=dict(bounds,south=bb['north'])
    lower=dict(bounds,north=bb['north'],east=bb['west'])
    rect('NorthRedGround','PlaygroundGround',upper,0,.18,'rubber',True)
    rect('SouthRedGround','PlaygroundGround',lower,0,.18,'rubber',True)
    ext=g['southernExtension']['illustrationBoundsM']
    ext=dict(ext,north=bounds['south'])
    rect('SouthernRedExtension','PlaygroundGround',ext,0,.18,'rubber',True)
    for apron in g['entranceAprons']:
        rect(apron['id'],'PlaygroundGround',apron['illustrationBoundsM'],0,.18,'rubber',True)
    # Ground-level paths between independent stand blocks connect the two open portals.
    for entry in DATA['playgroundEntrances']['items']:
        if entry['number'] in [2,3]:
            b=entry['openingBoundsM']
            rect(f'PortalGround{entry["number"]}','PlaygroundGround',
                {'west':b['west'],'east':b['east'],'north':b['z'],'south':bounds['north']},0,.18,'rubber',True)


def track_and_pitch():
    cx,cz=DATA['trackCenter']['x'],DATA['trackCenter']['z'];half=DATA['straightM']/2
    category='PlaygroundGroundLines'
    for lane in range(DATA['lanes']+1):
        r=DATA['kerbRadiusM']+lane*DATA['laneWidthM']
        line(category,(cx-half,cz-r),(cx+half,cz-r))
        line(category,(cx-half,cz+r),(cx+half,cz+r))
        circle(category,cx+half,cz,r,VISUAL_STYLE['trackLineWidthM'],VISUAL_STYLE['trackLineOverlayYM'],'white',-math.pi/2,math.pi/2,192)
        circle(category,cx-half,cz,r,VISUAL_STYLE['trackLineWidthM'],VISUAL_STYLE['trackLineOverlayYM'],'white',math.pi/2,math.pi*1.5,192)
    fw,fe=cx-52.5,cx+52.5;fn,fs=cz-34,cz+34
    rect('FootballArtificialTurf','PlaygroundGroundTurf',{'west':fw,'east':fe,'north':fn,'south':fs},.004,.025,'turf')
    y=VISUAL_STYLE['footballLineOverlayYM']
    def marking(a,b):line(category,a,b,VISUAL_STYLE['footballLineWidthM'],y)
    for z in [fn,fs]:marking((fw,z),(fe,z))
    for x in [fw,cx,fe]:marking((x,fn),(x,fs))
    circle(category,cx,cz,9.15,VISUAL_STYLE['footballLineWidthM'],y,'white')
    circle(category,cx,cz,.12,.24,y,'white',segments=16)
    for sign,baseline in [(1,fw),(-1,fe)]:
        for depth,halfwidth in [(16.5,20.16),(5.5,9.16)]:
            end=baseline+sign*depth
            marking((baseline,cz-halfwidth),(end,cz-halfwidth));marking((end,cz-halfwidth),(end,cz+halfwidth));marking((end,cz+halfwidth),(baseline,cz+halfwidth))
        spot=baseline+sign*11
        circle(category,spot,cz,.12,.24,y,'white',segments=16)
        limit=math.acos(5.5/9.15)
        start=-limit if sign==1 else math.pi-limit
        circle(category,spot,cz,9.15,VISUAL_STYLE['footballLineWidthM'],y,'white',start,start+2*limit,48)
        goal_category=f'FootballGoal{sign}'
        depth=2.;back=baseline-sign*depth
        for z in [cz-3.66,cz+3.66]:
            pipe(goal_category,(baseline,.04,z),(baseline,2.44,z),.06,'white')
            pipe(goal_category,(baseline,2.44,z),(back,1.5,z),.035,'white')
            pipe(goal_category,(back,.03,z),(back,1.5,z),.035,'white')
            pipe(goal_category,(baseline,.04,z),(back,.04,z),.035,'white')
            collision(f'GoalPost-{sign}-{z}',(baseline,1.22,z),(.12,2.44,.12))
        pipe(goal_category,(baseline,2.44,cz-3.66),(baseline,2.44,cz+3.66),.06,'white')
        collision(f'GoalCrossbar-{sign}',(baseline,2.44,cz),( .12,.12,7.32))
        for i in range(38):
            z=cz-3.66+7.32*i/37
            pipe(goal_category,(back,.03,z),(back,1.5,z),.005,'white',4)
            pipe(goal_category,(back,1.5,z),(baseline,2.44,z),.005,'white',4)
        for i in range(9):
            h=1.5*i/8
            pipe(goal_category,(back,h,cz-3.66),(back,h,cz+3.66),.005,'white',4)


def jumping_and_shot():
    for pit in DATA['jumping']['pits']:
        b=pit['illustrationBoundsM'];rect(pit['type'],'PlaygroundGroundSand',b,.004,.03,'sand')
        for z in [b['north'],b['south']]:line('PlaygroundGroundLines',(b['west'],z),(b['east'],z),.10,.012,'concrete')
        for x in [b['west'],b['east']]:line('PlaygroundGroundLines',(x,b['north']),(x,b['south']),.10,.012,'concrete')
    for runway in DATA['jumping']['runways']:
        b=runway['illustrationBoundsM']
        for z in [b['north'],b['south']]:line('PlaygroundGroundLines',(b['west'],z),(b['east'],z),.05,.01)
    shot=DATA['infield']['shotPut'];x,z=shot['circles'][0]['x'],shot['circles'][0]['z']
    circle('ShotPut',x,z,shot['circleDiameterM']/2,.05,.013,'silver')
    horizontal_polygon('PlaygroundGroundCircle',[(x+shot['circleDiameterM']/2*math.cos(i*math.tau/96),z+shot['circleDiameterM']/2*math.sin(i*math.tau/96)) for i in range(96)],.005,'concrete')
    stop=shot['stopBoard'];angle=stop['lengthM']/(shot['circleDiameterM']/2)
    circle('ShotPut',x,z,shot['circleDiameterM']/2-.045,stop['widthM'],stop['heightM'],'white',-math.pi/2-angle/2,-math.pi/2+angle/2,24)
    outer=shot['landingSectorLengthM'];inner=shot['landingSectorInnerRadiusM'];span=math.radians(shot['sectorAngleDeg'])
    points=[]
    for r,indices in [(outer,range(65)),(inner,range(64,-1,-1))]:
        for i in indices:
            t=-math.pi/2-span/2+span*i/64;points.append((x+r*math.cos(t),z+r*math.sin(t)))
    horizontal_polygon('PlaygroundGroundSand',points,.006,'sand')
    for sign in [-1,1]:
        t=-math.pi/2+sign*span/2
        line('PlaygroundGroundLines',(x+inner*math.cos(t),z+inner*math.sin(t)),(x+outer*math.cos(t),z+outer*math.sin(t)),.05,.012)


def wall_with_door(category,west,east,z,height,door):
    width=SPECS['buildingDoorWidthM'];center=(west+east)/2
    if door:
        for a,b in [(west,center-width/2),(center+width/2,east)]:
            box('RoomWall',category,((a+b)/2,height/2,z),(b-a,height,.20),'concrete',True)
        dh=SPECS['buildingDoorHeightM']
        box('DoorLintel',category,(center,(dh+height)/2,z),(width,height-dh,.20),'concrete',True)
        # Door opening stays open to permit the room access shown in the plan.
        for x in [center-width/2,center+width/2]:box('DoorFrame',category,(x,dh/2,z),(.05,dh,.23),'dark')
    else:box('RoomWall',category,(center,height/2,z),(east-west,height,.20),'concrete',True)


def stands():
    spec=DATA['grandstand']['illustrationDimensions'];first=spec['firstRowHeightM'];pitch=spec['rowPitchM'];rise=.75
    for part in DATA['grandstand']['parts']:
        name=part['name'];category=f'Grandstand-{name}';material={'left':'yellow','middle':'red','right':'blue'}[name]
        w,e,n,s=part['west'],part['east'],part['north'],part['south'];width=e-w
        rect(f'RoomFloor-{name}',category,{'west':w,'east':e,'north':n,'south':s},0,.18,'concrete',True)
        roof=first-.20
        wall_with_door(category,w,e,n,roof,True)
        wall_with_door(category,w,e,s,roof,name=='middle')
        for x in [w,e]:box('RoomSideWall',category,(x,roof/2,(n+s)/2),(.20,roof,s-n),'concrete',True)
        rect('RoomRoof',category,{'west':w,'east':e,'north':n,'south':s},first-.12,.20,'concrete',True)
        for facade in ['north','south']:
            if facade=='north' and name!='middle':continue
            z=(n-.105) if facade=='north' else (s+.105)
            for i in range(6):
                x=w+width*(i+.5)/6
                if abs(x-(w+e)/2)<2:continue
                box('WindowPane',category,(x,1.1+1.35/2,z),(1.7,1.35,.026),'glass')
                for dx in [-.875,.875]:box('WindowFrame',category,(x+dx,1.775,z),(.045,1.43,.06),'silver')
                for y in [1.1,2.45]:box('WindowFrame',category,(x,y,z),(1.8,.045,.06),'silver')
        for row in range(spec['rowsShown']):
            south=s-row*pitch;north=south-pitch;top=first+row*rise
            # Terrace decks span above the three independent rooms.
            rect(f'Terrace-{name}-{row+1}',category,{'west':w+1.5,'east':e-1.5,'north':north,'south':south},top,top-first+.14,material,True)
            if name=='middle':
                for i in range(44):
                    x=w+2+(width-4)*(i+.5)/44;z=(north+south)/2
                    box('FixedStoolSeat',category,(x,top+.40,z),(.44,.09,.40),'stool')
                    for dx in [-.13,.13]:pipe(category,(x+dx,top,z),(x+dx,top+.36,z),.025,'dark')
        # Separate internal B aisles climb south -> north in 15cm risers.
        for stair in part['stairs']:
            sw,se=stair['west'],stair['east']
            for landing_n,landing_s,landing_y in [(s-.75,s,first),(n,n+.75,first+4.5)]:
                rect(f'B-EndLanding-{name}-{stair["side"]}',category,{'west':sw,'east':se,'north':landing_n,'south':landing_s},landing_y,landing_y-first+.15,material,True)
            for i in range(30):
                south=stair['south']-i*.3;top=first+(i+1)*.15
                rect(f'B-{name}-{stair["side"]}-{i+1}',category,{'west':sw,'east':se,'north':south-.3,'south':south},top,top-first+.15,material,True)
        # The A access stairs start on northern ground, have a middle landing,
        # and arrive at the elevated southern first row.
        for stair in part['externalAccessStairs']:
            sw,se=stair['west'],stair['east'];cursor=n
            for i in range(30):
                top=(i+1)*.15
                rect(f'A-{name}-{stair["side"]}-{i+1}',category,{'west':sw,'east':se,'north':cursor,'south':cursor+.3},top,top,material,True)
                cursor+=.3
                if i==14:
                    rect(f'A-Landing-{name}-{stair["side"]}',category,{'west':sw,'east':se,'north':cursor,'south':cursor+1.5},top,top,material,True)
                    cursor+=1.5
            assert abs(cursor-s)<1e-6
        # Silver horizontal bars along the southern first-row frontage.
        for y in [.3,.65,1.1]:pipe(category,(w,first+y,s),(e,first+y,s),.022,'silver')
        for i in range(math.ceil(width/2)+1):
            x=w+width*i/math.ceil(width/2)
            pipe(category,(x,first,s),(x,first+1.1,s),.028,'silver')
        collision(f'FrontRail-{name}',((w+e)/2,first+.55,s),(width,1.1,.10))
        if name=='middle':
            rn,rs=n-.4,s+.4;topn,tops=SPECS['canopyNorthY'],SPECS['canopySouthY']
            vertices=[(w-.5,tops,rs),(e+.5,tops,rs),(e+.5,topn,rn),(w-.5,topn,rn)]
            geometry('GrandstandCanopy','roof',vertices,[(0,1,2,3)])
            for i in range(7):
                x=w+width*i/6
                pipe('GrandstandCanopy',(x,first,n+.15),(x,topn-.08,n+.15),.075,'silver')
                pipe('GrandstandCanopy',(x,first,s-.15),(x,tops-.08,s-.15),.075,'silver')
                pipe('GrandstandCanopy',(x,tops,rs),(x,topn,rn),.055,'silver')


def fences_and_gates():
    for section in DATA['playgroundFencing']['sections']:
        name=section['id'];a,b=section['start'],section['end'];length=math.hypot(b['x']-a['x'],b['z']-a['z'])
        axis='x' if abs(a['x']-b['x'])>1e-6 else 'z';x=(a['x']+b['x'])/2;z=(a['z']+b['z'])/2
        height=4 if section['type']=='basketball-mesh' else SPECS['southernPicketHeightM']
        collision(name,(x,height/2,z),(length,height,.12) if axis=='x' else (.12,height,length))
        count=math.ceil(length/3)
        for i in range(count+1):
            px=a['x']+(b['x']-a['x'])*i/count;pz=a['z']+(b['z']-a['z'])*i/count
            pipe('PlaygroundFencePosts',(px,0,pz),(px,height,pz),.065,'metal' if height==4 else 'silver')
        for y in ([.22,2,3.86] if height==4 else [.55,1.8]):
            pipe('PlaygroundFenceRails',(a['x'],y,a['z']),(b['x'],y,b['z']),.038,'metal' if height==4 else 'silver')
        if height==4:
            # Same 28cm diamond mesh and green finish as the basketball court.
            segments=shared.clipped_diagonal_segments(axis,x,z,length,height,.28)
            for start,end in segments:
                # Return from Blender helper coordinates to Cocos convention.
                pipe('PlaygroundChainLink',(start.x,start.z,-start.y),(end.x,end.z,-end.y),.006,'wire',4)
        else:
            count=math.ceil(length/.16)
            for i in range(count+1):pointed_rod('PlaygroundPickets',a['x']+(b['x']-a['x'])*i/count,z,height)
    for entry in DATA['playgroundEntrances']['items']:
        num=entry['number'];x,z=entry['planAnchor']['x'],entry['planAnchor']['z'];width=entry['planWidthM'];w,e=x-width/2,x+width/2
        for px in [w,e]:
            pipe('PlaygroundGatePosts',(px,0,z),(px,4,z),.09,'metal')
            collision(f'GatePost-{num}-{px}',(px,2,z),(.18,4,.18))
        if not entry['hasDoorLeaf']:
            box(f'PortalLintel-{num}','PlaygroundGate',(x,2.06,z),(width,.12,.12),'metal',True)
            for i in range(9):
                px=w+width*i/8;pipe('PlaygroundGate',(px,2.12,z),(px,4,z),.016,'wire',6)
            for y in [3,4]:pipe('PlaygroundGate',(w,y,z),(e,y,z),.035,'metal')
            collision(f'PortalUpper-{num}',(x,3,z),(width,1.88,.10))
        else:
            # Static open display pose: leaf extends north from its confirmed side hinge.
            hinge=w if entry['hingeSide']=='west' else e;free=z-width
            for zz in [z,free]:pipe('PlaygroundGate',(hinge,.32,zz),(hinge,2.9,zz),.04,'metal')
            for y in [.32,2.9]:pipe('PlaygroundGate',(hinge,y,z),(hinge,y,free),.04,'metal')
            for i in range(25):
                zz=z-width*i/24;pipe('PlaygroundGate',(hinge,.32,zz),(hinge,2.9,zz),.006,'wire',4)
            for i in range(16):
                y=.32+2.58*i/15;pipe('PlaygroundGate',(hinge,y,z),(hinge,y,free),.006,'wire',4)
            pipe('PlaygroundGateWheels',(hinge-.07,.16,free+.1),(hinge+.07,.16,free+.1),.16,'dark',20)
            collision(f'OpenGateLeaf-{num}',(hinge,1.6,z-width/2),(.10,2.6,width))


def platform_and_fitness():
    p=DATA['trainingPlatform'];b=p['illustrationBoundsM'];n,s=b['north'],b['south'];height=p['heightM']
    for section in p['sections']:
        w,e=section['west'],section['east'];yw,ye=section['westHeightM'],section['eastHeightM']
        vertices=[(w,0,n),(e,0,n),(e,0,s),(w,0,s),(w,yw,n),(e,ye,n),(e,ye,s),(w,yw,s)]
        geometry('TrainingPlatform','rubber',vertices,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
        if section['type']=='flat':collision('TrainingPlatformFlat',((w+e)/2,height/2,(n+s)/2),(e-w,height,s-n))
        else:
            angle=math.atan2(ye-yw,e-w);thickness=.12
            collision(f'Training-{section["type"]}',((w+e)/2,(yw+ye)/2-thickness/(2*math.cos(angle)),(n+s)/2),
                (math.hypot(e-w,ye-yw),thickness,s-n),(0,0,math.degrees(angle)))
    for zone in DATA['fitness']['zones']:
        for item in zone['equipment']:
            b=item['planSymbolBoundsM'];w,e,n,s=b['west'],b['east'],b['north'],b['south'];category='FitnessEquipment'
            if item['type']=='single-horizontal-bar':
                z=(n+s)/2;height=SPECS['barHeightM']
                for x in [w,e]:
                    pipe(category,(x,0,z),(x,height,z),.055,'metal')
                    collision(item['id']+f'-post-{x}',(x,height/2,z),(.11,height,.11))
                pipe(category,(w,height,z),(e,height,z),.025,'silver')
            elif item['type']=='vertical-ladder':
                z=(n+s)/2;height=SPECS['verticalLadderHeightM'];width=1.2;x=(w+e)/2
                for px in [x-width/2,x+width/2]:
                    pipe(category,(px,0,z),(px,height,z),.045,'metal')
                    collision('ClimbingLadderPost',(px,height/2,z),(.09,height,.09))
                for i in range(10):pipe(category,(x-width/2,.3+i*.3,z),(x+width/2,.3+i*.3,z),.025,'silver')
            else:
                height=SPECS['horizontalLadderHeightM']
                for x in [w,e]:
                    for z in [n,s]:
                        pipe(category,(x,0,z),(x,height,z),.055,'metal')
                        collision('HorizontalClimbingPost',(x,height/2,z),(.11,height,.11))
                for z in [n,s]:pipe(category,(w,height,z),(e,height,z),.045,'metal')
                for i in range(21):pipe(category,(w+(e-w)*i/20,height,n),(w+(e-w)*i/20,height,s),.025,'silver')
                for i in range(8):pipe(category,(w,.3+i*.3,n),(w,.3+i*.3,s),.025,'silver')


def flag_area():
    flag=DATA['flagRaising'];b=flag['platformPlanSymbolBoundsM'];h=SPECS['flagPlatformHeightM']
    rect('FlagPlatform','FlagRaising',b,h,h,'concrete',True)
    # Three low steps on the southern approach; poles remain in a N-S row.
    for i in range(3):
        sb=dict(b,north=b['south']+i*.3,south=b['south']+(i+1)*.3)
        rect('FlagPlatformStep','FlagRaising',sb,h-i*.15,h-i*.15,'concrete',True)
    for i,p in enumerate(flag['flagpolePlanSymbolPoints']):
        height=SPECS['flagpoleHeightM'];x,z=p['x'],p['z']
        pipe('FlagRaising',(x,h,z),(x,height,z),.065,'silver',12)
        collision(f'Flagpole-{i}',(x,height/2,z),(.14,height,.14))


def export(materials_):
    root=bpy.data.objects.new('CampusPlaygroundVisual',None);bpy.context.collection.objects.link(root)
    mesh_report=[]
    for (category,material),(vertices,faces) in BATCHES.items():
        mesh=bpy.data.meshes.new(f'{category}-{material}Mesh');mesh.from_pydata(vertices,[],faces);mesh.update()
        bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
        mesh.materials.append(materials_[material])
        tile=materials_[material].get('surfaceTileM')
        if tile:
            uv=mesh.uv_layers.new(name='UVMap')
            for polygon in mesh.polygons:
                axis=max(range(3),key=lambda i:abs(polygon.normal[i]));axes=(0,1) if axis==2 else (0,2) if axis==1 else (1,2)
                for li in polygon.loop_indices:
                    point=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(point[axes[0]]/tile,point[axes[1]]/tile)
        obj=bpy.data.objects.new(f'{category}_{material}',mesh);bpy.context.collection.objects.link(obj);obj.parent=root
        bpy.context.view_layer.objects.active=obj
        triang=obj.modifiers.new('Export triangles','TRIANGULATE');bpy.ops.object.modifier_apply(modifier=triang.name)
        mesh_report.append({'name':obj.name,'vertices':len(obj.data.vertices),'triangles':len(obj.data.polygons)})
    root['approvedDraftVersion']=30;root['referenceSha256']=hashlib.sha256(REFERENCE.read_bytes()).hexdigest()
    shared.OUTPUT_PATH=GLB;shared.export_scene()
    runtime={'referenceVersion':30,'groundBounds':DATA['playgroundGround']['illustrationBoundsM'],
             'worldBounds':{'west':DATA['playgroundFencing']['sections'][-3]['start']['x']-1,
                            'east':DATA['basketballLayout']['traversableBounds']['east'],
                            'north':min(s['planAnchor']['z'] for s in DATA['playgroundEntrances']['items'])-8,
                            'south':DATA['playgroundFencing']['southernBoundaryZ']+2},
             'lowClearanceZones':[
                 {'west':c['position'][0]-c['size'][0]/2-.6,'east':c['position'][0]+c['size'][0]/2+.6,
                  'north':c['position'][2]-1,'south':c['position'][2]+1,'ceilingM':c['position'][1]-c['size'][1]/2}
                 for c in COLLISIONS if 'Lintel' in c['name']
             ],
             'collisions':COLLISIONS}
    text='// Generated from the approved v30 layout by build_playground_scene.py.\nexport const PLAYGROUND_LAYOUT = '+json.dumps(runtime,indent=2)+' as const;\n'
    (ROOT/'assets/scripts/world/PlaygroundLayout.ts').write_text(text)
    manifest={'referenceVersion':30,'referenceSha256':root['referenceSha256'],'glbSha256':hashlib.sha256(GLB.read_bytes()).hexdigest(),
              'glbBytes':GLB.stat().st_size,'provisionalConstruction':SPECS,'visualStyle':VISUAL_STYLE,
              'staticGatePose':'both wheeled gates open 90 degrees north about confirmed west/east axes; swing direction provisional',
              'unknownDetails':['exact window count and sizes','actual canopy construction and slope','real fence/flagpole/equipment heights',
                                'fixed stool count/spacing','exact room door position and appearance'],
              'meshBatches':mesh_report,'collisionCount':len(COLLISIONS),'objects':OBJECTS}
    (ROOT/'tools/playground-reference-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    OUT.mkdir(parents=True,exist_ok=True)
    print(json.dumps({'glbBytes':GLB.stat().st_size,'batches':len(mesh_report),'triangles':sum(m['triangles'] for m in mesh_report),'collisions':len(COLLISIONS)}))


def main():
    assert DATA['version']==30
    shared.reset_scene();m=materials()
    ground();track_and_pitch();jumping_and_shot();stands();fences_and_gates();platform_and_fitness();flag_area();export(m)
    runpy.run_path(str(ROOT/'tools/export_map_reference.py'))


if __name__=='__main__':main()
