"""Annotated first-floor plan directly from the model manifest and its shared spec."""
from pathlib import Path
import json,math,html
OUT=Path(__file__).resolve().parent
M=json.loads((OUT/'manifest.json').read_text());S=M['spec']
L=S['straightLengthM']/2;R=S['outerRadiusM'];C=S['courtyardRadiusM'];F=C+S['corridorWidthM'];SCALE=8.8
parts=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="850" viewBox="0 0 1600 850">',
       '<rect width="1600" height="850" fill="#f8f9f5"/>',
       '<style>text{font-family:system-ui,sans-serif;fill:#29424a}.small{font-size:18px}.label{font-size:23px;font-weight:600}.call{fill:none;stroke:#427b8b;stroke-width:2}</style>']
def p(x,z):return (800+x*SCALE,430+z*SCALE)
def text(x,y,content,size=20,color=None):
    parts.append(f'<text x="{x}" y="{y}" text-anchor="middle" font-size="{size}"'+(f' style="fill:{color}"' if color else '')+'>'+html.escape(content)+'</text>')
def line(a,b,color='#8e8b78',width=1.5):
    aa=p(*a);bb=p(*b);parts.append(f'<path d="M{aa[0]},{aa[1]} L{bb[0]},{bb[1]}" fill="none" stroke="{color}" stroke-width="{width}"/>')
def stadium(r,fill,stroke='#697c77',width=2):
    a=p(-L,-r);b=p(L,-r);c=p(L,r);d=p(-L,r);rr=r*SCALE
    parts.append(f'<path d="M{a[0]},{a[1]} H{b[0]} A{rr},{rr} 0 0 1 {c[0]},{c[1]} H{d[0]} A{rr},{rr} 0 0 1 {a[0]},{a[1]} Z" fill="{fill}" stroke="{stroke}" stroke-width="{width}"/>')
def polygon(points,fill,stroke='#427b8b'):
    coords=' '.join(f'{x},{y}' for x,y in [p(*pt) for pt in points])
    parts.append(f'<polygon points="{coords}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
def fp(f,u,v): return (f[0]+f[2]*u+f[4]*v,f[1]+f[3]*u+f[5]*v)
text(800,58,'教学 C 楼 · 一层布局',32)
text(800,94,'两端半圆 + 中间长方形 ｜ 四层 ｜ 这一版尺寸与房间数量为估值',20)
stadium(R,'#ecd99a');stadium(F,'#e3ece8');stadium(C,'#ffffff')
for sign in (-1,1):
    for j in range(1,12):
        x=-L+j*8
        if sign==1 and abs(x)<7.9:continue
        line((x,sign*F),(x,sign*R))
for wing,cx,start in [('L',-L,math.pi/2),('R',L,-math.pi/2)]:
    for i in range(9):
        if (wing=='L' and i==7) or (wing=='R' and i==1): continue
        a=start+i*math.pi/8
        line((cx+F*math.cos(a),F*math.sin(a)),(cx+R*math.cos(a),R*math.sin(a)))
for room in M['rooms']:
    if room['floor']!=0:continue
    x,_,z=room['centerM'];xx,yy=p(x,z);text(xx,yy+5,room['name'],14)
for portal in M['portals']:
    if portal['floor']!=0 or 'Classroom' in portal['name'] or portal['name']=='MainLobbyRoute':continue
    x,_,z=portal['centerM'];f=portal['frame'];w=portal['widthM']
    line((x-f[2]*w/2,z-f[3]*w/2),(x+f[2]*w/2,z+f[3]*w/2),'#f8f9f5',7)
    line((x-f[2]*w/2,z-f[3]*w/2),(x+f[2]*w/2,z+f[3]*w/2),'#427b8b',3)
front=C-1.4-S['stairRisersPerHalf']*S['stairTreadM']-S['stairLandingM']-.2
polygon([(-4.85,front),(4.85,front),(4.85,C),(-4.85,C)],'#d0e4e9')
for f in M['stairs']:
    if f['floor']!=0:continue
    for step in f['steps']:
        x,y,z=step['centerM']
        if f['id'].startswith('Central'):line((x-f['widthM']/2,z),(x+f['widthM']/2,z),'#7298a1',1)
for rear in M['rearStairs']:
    f=rear['frame'];u=rear['halfWidth'];a=rear['near'];b=rear['landingEnd']
    polygon([fp(f,-u,a),fp(f,u,a),fp(f,u,b),fp(f,-u,b)],'#d0e4e9')
    for sign in (-1,1):
        d=sign*(S['rearFlightWidthM']+S['rearFlightGapM'])/2
        for j in range(12):
            v=a+(j+.5)*S['stairTreadM'];line(fp(f,d-1.1,v),fp(f,d+1.1,v),'#7298a1',1)
text(800,373,'一个连续的露天庭院',27)
text(800,405,'头顶直接露天，内部不再保留两个整圆',18,'#637970')
text(800,435,'中央：中间上半层，两侧折返',19,'#427b8b')
text(800,700,'正门 · 从地面进入一楼',24,'#427b8b')
line((0,R+.3),(0,R+4.1),'#427b8b',2)
for side,x in [('后门 1',240),('后门 2',1360)]:
    text(x,151,side+' / 折返楼梯',23,'#427b8b')
    text(x,180,'先上半层，回头再上半层',18,'#427b8b')
for name,lx in [('RearLeftEntrance',240),('RearRightEntrance',1360)]:
    portal=next(d for d in M['portals'] if d['name']==name);x,_,z=portal['centerM'];xx,yy=p(x,z)
    parts.append(f'<path class="call" d="M{lx},189 L{xx},{yy-10}"/>')
text(800,748,'浅黄色：教室 / 入口大厅     灰绿色：内侧走廊     蓝色：楼梯',19)
text(800,789,'外轮廓约 144 × 48 米；直段 96 米；走廊宽 3 米；仅为独立模型，尚未接入校园地图',18)
parts.append('</svg>');(OUT/'plan.svg').write_text('\n'.join(parts))
print(OUT/'plan.svg')
