"""R63 • Original widebody rally coupe. Blender 5.3 --background --factory-startup --python build.py.
Authoring convention: X right, S rearward, Z up in metres. Export converts to glTF +Y up, Z rearward.
Parametric lofts describe the sheet metal. All details are geometric, including the race lettering.
"""
import bpy, math, os, sys
from mathutils import Vector as V
from math import sin,cos,pi,sqrt,atan2
from pathlib import Path
from collections import defaultdict
ROOT=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.name='R63 • Forest special'
collection=scene.collection
mats={}
def col(h):
    def lin(v): return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(lin(int(h[i:i+2],16)/255) for i in (0,2,4))
def mat(name,tint,rough=.4,metal=.1,alpha=1,emit=0,coat=0):
    ma=mats[name]=bpy.data.materials.new(name)
    if bpy.app.version < (5,0,0):ma.use_nodes=True
    ma.diffuse_color=(*col(tint),alpha)
    sh=ma.node_tree.nodes.get('Principled BSDF')
    for k,v in {'Base Color':(*col(tint),1),'Roughness':rough,'Metallic':metal,'Coat Weight':coat,'Coat Roughness':.11,'Alpha':alpha}.items():
        sh.inputs[k].default_value=v
    if emit:
        sh.inputs['Emission Color'].default_value=(*col(tint),1)
        sh.inputs['Emission Strength'].default_value=emit
    if alpha<1: ma.surface_render_method='BLENDED'
    return name
P=mat('Paint','ff6207',.237,.38,coat=1)
G=mat('Glass','28404e',.092,.16,.39,coat=.52)
K=mat('Piano','10151c',.216,.35,coat=.39)
C=mat('Carbon','252931',.373,.34)
M=mat('Matte','151a1f',.672,.08)
B=mat('Shadow','04070a',.81,.04)
A=mat('Alloy','9fa9b0',.298,.83)
D=mat('DarkAlloy','555864',.298,.84)
F=mat('SportGold','c98d43',.273,.74)
W=mat('Ivory','fff4d9',.34,.16)
R=mat('Ruby','a0000b',.19,.32,coat=1)
L=mat('BrakeLED','ff2012',.202,.17,emit=2.7)
H=mat('HeadLED','f4fcff',.21,.19,emit=3.2)
Y=mat('Amber','ff870b',.24,.26,emit=1.18)
T=mat('Tire','15181e',.81,.03)
U=mat('RaisedRubber','292a2f',.66,.04)
def mix(a,b,t): return a+(b-a)*t
def sat(t):return max(0,min(1,t))
def sm(a,b,x):
    t=sat((x-a)/(b-a))
    return t*t*(3-2*t)
def seq(a,b,n):return [mix(a,b,i/n) for i in range(n+1)]
def spline(rows,t):
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        if t<=b[0]:
            p=rows[max(0,i-1)]; q=rows[min(i+2,len(rows)-1)]
            d=b[0]-a[0];v=sat((t-a[0])/d)
            def cubic(j):
                l=(b[j]-p[j])*d/(b[0]-p[0]);r=(q[j]-a[j])*d/(q[0]-a[0])
                return mix(a[j],b[j],v*v*(3-2*v))+l*v*(1-v)**2-r*v*v*(1-v)
            return tuple(cubic(j) for j in range(1,len(a)))
    return tuple(rows[-1][1:])
def orient(p):
    x,s,z=p
    if part.name=='Body' and fairings:
        # Pull the bumper corners back into the fenders. Keep wing and pipe mounts rigid.
        if s < -2.06:s+=.18*x*x*sm(-2.06,-2.411,s)
        if s > 2.10 and z<1.137:s-=(.093*x*x+.035*sm(.82,.316,z))*sm(2.10,2.35,s)
    return (x,-s,z)
fairings=True
def make_node(name,p=(0,0,0),parent=None):
    ob=bpy.data.objects.new(name,None);collection.objects.link(ob)
    ob.empty_display_size=.11
    ob.location=orient(p)
    if parent:ob.parent=parent
    return ob
class Part:
    def __init__(self,name):
        self.name=name;self.groups=defaultdict(lambda:[[],[],[]])
    def add(self,material,pts,faces,smooth=True):
        vs,fs,ss=self.groups[material]
        o=len(vs);vs.extend(orient(p) for p in pts)
        fs.extend(tuple(o+j for j in reversed(f)) for f in faces)
        ss.extend([smooth]*len(faces))
    def finish(self,parent):
        out=[]
        for material,(pts,fs,ss) in self.groups.items():
            name=self.name+'_'+material
            mesh=bpy.data.meshes.new(name);mesh.from_pydata(pts,[],fs);mesh.update()
            mesh.polygons.foreach_set('use_smooth',ss)
            mesh.materials.append(mats[material])
            o=bpy.data.objects.new(name,mesh);collection.objects.link(o)
            if parent:o.parent=parent
            out.append(o)
        return out
part=Part('Body')
car=make_node('Chassis')
def flat(m,points):part.add(m,points,[tuple(range(len(points)))],False)
def grid(m,rows,loop=False,rev=False,smooth=True,caps=False):
    l=len(rows[0]); n=len(rows);faces=[]
    for i in range(n-1):
        for j in range(l if loop else l-1):
            k=(j+1)%l
            f=(i*l+j,i*l+k,(i+1)*l+k,(i+1)*l+j)
            faces.append(f[::-1] if rev else f)
    part.add(m,[pt for row in rows for pt in row],faces,smooth)
    if caps:
        flat(m,rows[0] if rev else rows[0][::-1])
        flat(m,rows[-1][::-1] if rev else rows[-1])
def ring(w,h,r,n=3):
    r=max(.0003,min(r,w*.995,h*.995))
    return [(sx*(w-r)+cos(a)*r,sy*(h-r)+sin(a)*r) for i,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for a in seq(i*pi/2,(i+1)*pi/2,n)]
def box(m,p,w,d,h,r=.0,n=2,ax=0,ay=0,az=0):
    # A bevelled solid in the chosen local basis.
    from mathutils import Euler
    rot=Euler((ax,ay,az)).to_matrix() if ax or ay or az else None
    def tr(x,y,z):
        if rot:return tuple(rot@V((x,y,z))+V(p))
        return (p[0]+x,p[1]+y,p[2]+z)
    w*=.5;d*=.5;h*=.5
    if r<.0001:
        grid(m,[[tr(i*w,j*d,z) for i,j in [(1,1),(-1,1),(-1,-1),(1,-1)]] for z in (-h,h)],True,False,False,True);return
    r=min(r,w*.975,d*.975,h*.975)
    layers=[(-h,.91*r),(-h+.32*r,.235*r),(-h+r,0),(h-r,0),(h-.32*r,.235*r),(h,.91*r)]
    grid(m,[[tr(x,y,z) for x,y in ring(w-u,d-u,r-u,n)] for z,u in layers],True,caps=True)
def pipe(m,pts,r,n=6,caps=False):
    pts=[V(p) for p in pts]; rows=[];u=None
    for i,v in enumerate(pts):
        axis=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        if u is None:u=V((0,0,1)) if abs(axis.z)<.91 else V((0,1,0))
        u=(u-axis*u.dot(axis)).normalized()
        b=axis.cross(u);radius=r[i] if type(r) in (tuple,list) else r
        rows.append([tuple(v+(u*cos(j*2*pi/n)+b*sin(j*2*pi/n))*radius) for j in range(n)])
    grid(m,rows,True,caps=caps)
def tube(m,a,b,r,n=9,end=None,cap=True):pipe(m,[a,b],[r,r if end is None else end],n,cap)
def ell(m,p,rx,ry,rz,n=12,k=6):
    grid(m,[[(p[0]+rx*cos(a)*cos(b),p[1]+ry*sin(a)*cos(b),p[2]+rz*sin(b)) for a in seq(0,2*pi,n)[:-1]] for b in seq(-1.558,1.558,k)],True,caps=True)
def band(m,fn,a,b,n=8,rev=False):
    grid(m,[[fn(x,0),fn(x,1)] for x in seq(a,b,n)],rev=rev)
def fontfile():
    # Text is converted to geometry. No system fonts are packed in the project.
    for f in [os.environ.get('R63_FONT',''), 'C:/Windows/Fonts/impact.ttf',
              'C:/Windows/Fonts/ariblk.ttf', 'C:/Windows/Fonts/arialbd.ttf']:
        if Path(f).is_file():return bpy.data.fonts.load(f)
    return bpy.data.fonts[0]
font=fontfile()
def lettering(m,letters,w,h,fn,italic=.0):
    c=bpy.data.curves.new('Racing type','FONT');c.body=letters;c.font=font;c.resolution_u=3
    ob=bpy.data.objects.new('Decal construction',c);collection.objects.link(ob)
    dep=bpy.context.evaluated_depsgraph_get()
    me=ob.evaluated_get(dep).to_mesh()
    coords=[v.co for v in me.vertices]
    if not coords: raise RuntimeError('No geometry for '+letters)
    x0=min(v.x for v in coords);x1=max(v.x for v in coords)
    y0=min(v.y for v in coords);y1=max(v.y for v in coords)
    pts=[]
    for v in coords:
        x=w*((v.x-x0)/(x1-x0)-.5);y=h*((v.y-y0)/(y1-y0)-.5)
        pts.append(fn(x+italic*y,y))
    part.add(m,pts,[tuple(p.vertices) for p in me.polygons],False)
    ob.evaluated_get(dep).to_mesh_clear()
    collection.objects.unlink(ob)


# Body loft, in longitudinal sections. Width, inner level, peak of shoulder, and lower limit.
bands=[
 (-2.4,.811,.806,.775,.313),(-2.365,.91,.845,.831,.297),(-2.285,1.008,.875,.93,.291),
 (-2.09,1.063,.904,1.012,.306),(-1.87,1.113,.943,1.087,.323),
 (-1.475,1.136,.975,1.128,.324),(-1.22,1.119,1.014,1.107,.318),
 (-1.04,1.081,1.033,1.078,.299),(-.82,1.036,1.03,1.058,.278),
 (-.46,1.006,1.03,1.041,.271),(.13,1.005,1.045,1.055,.271),
 (.65,1.034,1.065,1.083,.27),(.937,1.097,1.077,1.126,.282),
 (1.186,1.131,1.086,1.165,.301),(1.475,1.14,1.097,1.179,.323),
 (1.816,1.133,1.084,1.155,.351),(2.082,1.112,1.067,1.122,.36),
 (2.245,1.068,1.057,1.094,.345),(2.321,1.024,1.043,1.07,.344),
 (2.355,.963,1.026,1.043,.342),(2.365,.89,1.021,1.029,.338)
]
def specs(s):return spline(bands,s)
def sill(s):
    w,h,a,z=specs(s)
    return min(w*.82,.867+.022*sm(-.41,1.42,s))
def archfloor(s):
    d=abs(abs(s)-1.475)
    return .438+sqrt(max(0,.517**2-d*d)) if d<=.517 else specs(s)[3]
def sidept(k,s,z,pad=0):
    w,h,a,b=specs(s)
    t=sat((a-.074-z)/(a-.074-b))
    swell=sm(.76,1.2,abs(s))*(1-sm(1.8,2.12,abs(s)))
    inset=(.018+.039*t+.062*t*t+.028*sin(t*pi)**2)*(1-.853*swell)
    return k*(w-inset+pad),s,z
def archpt(k,s,z,pad):return sidept(k,s,z,pad)
def toppt(s,u,pad=0):
    w,h,a,b=specs(s);return u*sill(s),s,h+.037*(1-u*u)+pad
ss=[v[0] for v in bands]+seq(-2.4,2.365,56)+[-1.04,1.816]
for q in [-1.475,1.475]:
    for u in seq(-.517,.517,28):ss.append(q+u)
    for delta in [-.518,-.5175,.5175,.518]:ss.append(q+delta)
ss=sorted(set(round(x,6) for x in ss))
for span in [[s for s in ss if s<=-1.04],[s for s in ss if s>=1.816]]:
    grid(P,[[toppt(s,u) for u in seq(-1,1,16)] for s in span])
for k in [-1,1]:
    shoulder=[];door=[]
    for s in ss:
        w,h,a,b=specs(s);c=sill(s)
        edge=sidept(k,s,a-.074)
        shoulder.append([(k*c,s,h),(k*mix(c,w,.15),s,mix(h,a,.49)),
            (k*mix(c,w,.43),s,mix(h,a,.95)),(k*mix(c,w,.638),s,a+.003),
            (k*mix(c,w,.8),s,a-.008),(k*(w-.016),s,a-.036),edge])
        bottom=archfloor(s)
        door.append([sidept(k,s,mix(a-.074,bottom,f)) for f in [0,.066,.12,.25,.47,.66,.81,.905,.99,1]])
    grid(P,shoulder,rev=k<0)
    grid(P,door,rev=k<0)
    for center in [-1.475,1.475]:
        # 3D wheel arch, wheel well liner, edge moulding and flush fasteners.
        arc=seq(-.218,pi+.218,39)
        def at(a,r,o):
            s=center-r*cos(a);z=.438+r*sin(a)
            return archpt(k,s,z,o)
        grid(C,[[at(a,r,o) for r,o in [(.48,-.076),(.48,.022),(.486,.033),(.498,.038),(.545,.013),(.558,-.002),(.558,-.04)]] for a in arc],rev=k<0)
        grid(B,[[at(a,.50,-.03),(k*.674,center-.50*cos(a),.438+.50*sin(a))] for a in arc],rev=k>0)
        # Partial inner backing for the arc, cut flat above the lowest skid plate.
        flat(B,[(k*.674,center-.508*cos(a),.438+.508*sin(a)) for a in arc])
        for a in arc[3::5]:
            x,y,z=at(a,.531,.023)
            tube(D,(x-k*.005,y,z),(x+k*.003,y,z),.009,6)
        # Mud flaps
        box(M,(k*.925,center+.529,.303),.321,.029,.329,.013,1,ax=-.124)
        box(P,(k*.925,center+.533,.18),.293,.008,.031,ax=-.124)
    box(C,(k*.959,0,.28),.122,1.915,.082,.031,1)
    box(P,(k*1.02,-.022,.268),.017,1.61,.029,.006,1)
    # deeply cut channel feeding the rear quarter intake
    for u,m in enumerate([P,M,B]):
        under=[]
        for t in seq(0,1,11):
            s=.542+t*.373
            edge=.041*sin(t*pi)+.025
            lo=.38+.09*t+u*.013;hi=.39+.447*t+u*-.012
            if t<.1:hi=max(lo+.008,hi)
            under.append([sidept(k,s,z,edge-u*.011) for z in [lo,hi]])
        grid(m,under,rev=k>0)
    for j in range(3):
        s=.78+j*.052
        pipe(C,[sidept(k,s,.447,.079),sidept(k,s+.013,.684+.053*j,.079)],.013)
    # Curved side scoop under the haunch, black split between body and intake.
    grid(B,[[sidept(k,s,z,.078) for z in [mix(.418,.498,t),mix(.456,.782,t)]] for t in seq(0,1,10) for s in [.638+.239*t]],rev=k>0)
    for z in [.535,.602,.669]:
        pipe(C,[sidept(k,s,z,.084) for s in seq(.712+(z-.53)*.74,.881,3)],.008)
    # Gap and shadow lines at the leading and trailing edges of the door.
    for track in [[(-.856,1.015),(-.851,.87),(-.831,.59),(-.782,.365),(-.741,.341),(-.584,.328),(.31,.328),(.473,.348),(.547,.445),(.689,.92),(.677,1.011)]]:
        pipe(B,[sidept(k,s,z,.004) for s,z in track],.005,5)
    x,s,z=sidept(k,.49,.914,.008)
    box(K,(x,s,z),.033,.211,.037,.015)
    box(D,(x+k*.017,s-.011,z+.004),.013,.145,.016,.004)
    # Race number panel and dihedral side flashes.
    def badge(y,z,pad):return sidept(k,y,z,pad)
    def flag(m,b,t,lf,rt,offset):
        grid(m,[[badge(mix(lf,rt,x)+.135*(z-.7),z,offset) for x in seq(0,1,10)] for z in seq(b,t,10)],rev=k<0)
    flag(K,.386,.967,-.524,.223,.005)
    flag(W,.437,.894,-.511,.208,.009)
    for i,m in enumerate([W,K,C]):
        flag(m,.39,.959,.24+i*.062,.269+i*.062,.009)
    lettering(K,'63',.488,.405,lambda x,y:badge(-.154-k*x+.147*y,.666+y,.019),.138)
    lettering(W,'R U I N   R A L L Y',.529,.038,lambda x,y:badge(-.115-k*x,.932+y,.012))
    flag(K,.731,.886,-.771,-.57,.007)
    flag(W,.758,.861,-.749,-.58,.009)
    lettering(K,'T1',.101,.070,lambda x,y:badge(-.662-k*x+.135*(.809+y-.7),.809+y,.015),.115)
    # Quarter-panel catches. The right fuel cap follows the curved outer skin.
    if k>0:
        def fuel(rad,a,pad):
            return sidept(k,1.935+rad*cos(a),.917+rad*sin(a),pad)
        for gap,low,high,material in [(.009,.092,.078,K),(.013,.078,.064,D),(.009,.064,.0002,C)]:
            grid(material,[[fuel(r,a,gap) for r in [low,high]] for a in seq(0,2*pi,26)])
        for a in seq(0,2*pi,7)[:-1]:
            tube(A,fuel(.073,a,.011),fuel(.073,a,.018),.004,6)
        pipe(A,[fuel(.031,-.7,.016),fuel(.031,pi-.7,.016)],.008)
    # Cover lower sill joint with a tapering insert over the mud flap.
    for side in [-1,1]:
        lip=[]
        for i in seq(0,1,10):
            s=side*mix(1.998,2.249,i)
            lip.append([sidept(k,s,.329+.107*i,.008),sidept(k,s,.27+.054*i,.009),
                        (k*.958,s,.241+.061*i),(k*.736,s,.256+.058*i)])
        grid(C,lip,rev=k*side<0,caps=True)
        pipe(P,[lp[1] for lp in lip],.008)
        pipe(B,[lp[0] for lp in lip],.007)
    # Gill slots over front arch.
    for i in range(3):
        s=-1.322+i*.064
        x,y,z=sidept(k,s,.996,.013)
        box(K,(x,y,z),.011,.033,.093,.005,1,ax=.27)
# Pan and side liners
box(B,(0,0,.307),1.631,4.56,.087,.034)
box(M,(0,-.025,.517),1.638,2.108,.43,.055)
# Cabin with continuous curvature, separate glazing, extruded gaskets and painted pillars.
cabin=[(-1.047,.833,1.044),(-.973,.821,1.095),(-.67,.771,1.33),(-.374,.729,1.493),(-.264,.72,1.522),(-.105,.719,1.535),(.242,.716,1.549),(.45,.713,1.542),(.64,.707,1.521),(.757,.696,1.487),(1.045,.697,1.393),(1.356,.737,1.277),(1.699,.804,1.143),(1.826,.846,1.095)]
def cap(s,p,off=0):
    b,h=spline(cabin,s)
    return b*p,s,h+.047*(1-p*p)+off
def sideglass(k,s,v,off=0):
    w,h,a,b=specs(s);x,z=spline(cabin,s)
    return (k*(mix(sill(s),x,v)+.019*sin(pi*v)+off),s,mix(h,z,v))
for start,finish,m in [(-1.047,-.991,K),(-.991,-.334,G),(-.334,-.285,K),(-.285,.721,P),(.721,.774,K),(.774,1.695,G),(1.695,1.826,K)]:
    grid(m,[[cap(s,p) for p in seq(-1,1,22)] for s in seq(start,finish,12)])
for k in [-1,1]:
    for start,finish,m in [(-1.047,-.888,P),(-.888,-.843,K),(-.843,.46,G),(.46,.525,K),(.525,.95,G),(.95,1.036,K),(1.036,1.826,P)]:
        grid(m,[[sideglass(k,s,v) for v in seq(0,1,6)] for s in seq(start,finish,14)],rev=k>0)
    pipe(K,[sideglass(k,s,.036,.004) for s in seq(-1.03,1.18,29)],.024,7)
    pipe(K,[sideglass(k,s,.956,.002) for s in seq(-1.019,1.075,30)],.033,8)
    pipe(P,[cap(s,k,.002) for s in seq(-1.04,1.807,54)],[.022+.018*sm(-1,-.66,s)+.034*sm(.52,1.02,s)*(1-sm(1.35,1.83,s)) for s in seq(-1.04,1.807,54)],9)
    pipe(K,[sideglass(k,.954+.254*(1-t),t,.012) for t in seq(0,1,8)],.023,8)
    # mirror, support arm, face panel
    tube(C,(k*.851,-.708,1.117),(k*1.04,-.694,1.177),.026,9,.034)
    ell(C,(k*1.091,-.702,1.212),.143,.101,.062)
    ell(P,(k*1.091,-.714,1.239),.135,.091,.042)
    ell(A,(k*1.09,-.636,1.219),.105,.027,.044)
    pipe(M,[cap(s,k*.81,.002) for s in seq(-.235,.661,13)],.009)
    # wipers at the base of the windscreen
    pipe(M,[cap(-.95+.033*(1-u*u),k*.5+.36*u,.013) for u in seq(-1,1,13)],.008)
    tube(M,cap(-.986,k*.18,.01),cap(-.932,k*.53,.019),.007)
    # Roof bands and windshield sun strip.
    for x0,x1,m in [(.593,.724,K),(.746,.805,W)]:
        grid(m,[[cap(s,k*x,.003) for x in [x0,x1]] for s in seq(-.279,.715,15)],rev=k<0)
grid(K,[[cap(s,u,.008) for u in seq(-1,1,17)] for s in seq(-.466,-.326,6)])
lettering(W,'R U I N   R A C I N G',.974,.069,lambda x,y:cap(-.4+y,-x/.727,.018))
# Roof intake, aerial, white on black number
box(C,(0,-.093,1.609),.528,.298,.077,.033,3,ax=-.087)
box(B,(0,-.245,1.622),.432,.019,.047,.009)
grid(W,[[cap(s,u,.004) for u in seq(-.551,.551,14)] for s in seq(.084,.695,14)])
lettering(K,'63',.567,.491,lambda x,y:cap(.39-y,x/.716,.013),.145)
tube(C,(0,.69,1.55),(0,.846,1.875),.009,8,.003)
ell(K,(0,.687,1.563),.071,.082,.035)
pipe(L,[cap(.756,u,.009) for u in seq(-.338,.338,16)],.008)
for k in [-1,1]:
    # Matte number-board sill and roof corner trim.
    pipe(M,[sideglass(k,s,.016,.005) for s in seq(-.966,1.812,32)],.019)
    pipe(K,[cap(s,k*.903,.002) for s in seq(.71,1.801,20)],.013)
# Dark cabin, harnesses, buckets and exposed cage
box(M,(0,-.74,.957),1.696,.425,.112,.053,3)
box(K,(0,-.718,1.009),1.59,.34,.073,.03)
for k in [-1,1]:
    box(M,(k*.381,.246,.89),.488,.193,.679,.081,3,ax=-.197)
    box(C,(k*.381,.325,1.26),.323,.159,.232,.063)
    box(K,(k*.381,.038,.681),.48,.502,.121,.057)
    for r in [-1,1]:
        tube(P,(k*.381+r*.103,.161,1.173),(k*.381+r*.102,-.14,.731),.025)
        box(C,(k*.381+r*.21,.112,1.104),.108,.246,.271,.051,2,ax=-.162)
        tube(P,(k*.381+.118*r,.352,1.137),(k*.381+.139*r,.87,.976),.022)
    pipe(A,[(k*.761,-.863,.982),(k*.644,-.315,1.428),(k*.661,.414,1.483),(k*.718,1.514,1.021)],.033)
    tube(A,(k*.708,.57,.623),(k*.644,.414,1.48),.032)
    tube(A,(k*.621,.529,1.435),(-k*.667,1.372,.819),.026)
    tube(P,(k*.697,1.355,1.019),(-k*.653,.758,.636),.023)
tube(A,(-.652,.433,1.452),(.652,.433,1.452),.031)
box(M,(0,1.802,.984),1.802,.137,.225,.03)
pipe(M,[(-.38+.179*cos(a),-.495+.037*sin(a),.995+.17*sin(a)) for a in seq(0,2*pi,25)],.023)
tube(C,(-.38,-.61,.942),(-.38,-.492,.995),.043,12)


# Rear fairing and front fairing follow the same shoulder endcap.
def nose(x,z,off=0):
    return x,-2.405+.004*(.83-z)-off,z
def tail(x,z,off=0):
    return x,2.371+.012*(.91-z)+off,z
def panel(m,fn,points,off):
    flat(m,[fn(x,z,off) for x,z in points])
def stroke(m,fn,points,off,r=.01):
    pipe(m,[fn(x,z,off) for x,z in points],r,7,True)
def annulus(fn,mid,hw,hh,r,m,off):
    x,z=mid;grid(m,[[fn(x+a,z+b,u) for a,b in ring(hw,hh,r)] for u in off],True,caps=True)
# Sew the end of the two main shoulder loops.
for front,s,fn in [(False,2.365,tail),(True,-2.4,nose)]:
    w,h,a,b=specs(s)
    grid(P,[[(x,s+(-1 if front else 1)*.002,h+.037*(1-(x/sill(s))**2)) for x in seq(-sill(s),sill(s),16)],
            [(x,s,.62) for x in seq(-sill(s),sill(s),16)]],rev=front)
    for z0,z1,m,off in [(.335,.654,P,.004),(.654,.998 if not front else .783,P,.002)]:
        grid(m,[[fn(x,z,off) for x in seq(-.983,.983,46)] for z in [z0,z1]],rev=not front)
    for k in [-1,1]:
        # Wrap the front and rear corners with a rounded shoulder.
        rows=[]
        for z in seq(.335,.908 if front else 1.022,14):
            start=-2.237 if front else 2.256
            w=.995 if front else 1.021
            t=sm(.76,.908,z) if front else sm(.89,1.022,z)
            rows.append([fn(k*.87,z,-.015),fn(k*(w-.032),z,-.006),fn(k*w,z,-.014),
                         fn(k*(w+.024),z,-.044),
                         (k*(w+.032),mix(start,s,.48),z),
                         (k*(w-.011),start,z)])
        if front:
            grid(P,rows,rev=k<0)
        else:
            grid(P,rows[:-5],rev=k>0)
            grid(K,rows[-6:-1],rev=k>0)
            grid(P,rows[-2:],rev=k>0)
    if front:
        grid(P,[[nose(x,z,.004) for x in seq(-.993,.993,28)] for z in [.77,.795]],rev=False)
        for k in [-1,1]:
            grid(P,[[nose(k*x,.78+t*(.164*(x-.494)/.509),.002) for x in seq(.49,.998,14)] for t in seq(0,1,5)],rev=k<0)
# Smoked rear lamp panel, floating light blades and a central marque.
# Narrow valance wraps around either tail lamp to form a continuous rear corner.
for k in [-1,1]:
    for matname,z0,z1,depth in [(K,.749,1.009,.021),(P,.677,.755,.017),(C,.316,.449,.036)]:
        rows=[]
        for z in seq(z0,z1,6):
            rows.append([tail(k*.882,z,depth),tail(k*.967,z,depth),tail(k*1.012,z,depth-.009),
                         tail(k*1.039,z,depth-.023),tail(k*1.056,z,depth-.056),
                         (k*1.066,2.29,z),sidept(k,2.267,z,.038),sidept(k,2.218,z,.032),sidept(k,2.163,z,.007)])
        grid(matname,rows,rev=k>0)
    # A short red side lens turns the corner at the belt line.
    pipe(R,[tail(k*.94,.923,.048),tail(k*1.009,.936,.028),tail(k*1.074,.944,-.022),
            sidept(k,2.24,.956,.049),sidept(k,2.189,.959,.038)],.021)
    pipe(L,[tail(k*.935,.939,.056),tail(k*1.012,.947,.049),tail(k*1.066,.953,-.018),
            sidept(k,2.24,.963,.068),sidept(k,2.189,.967,.058)],.0065)
    # Rounded lower cladding with a continuous skid flange.
    pipe(C,[tail(k*.866,.324,.064),tail(k*.979,.324,.053),tail(k*1.031,.329,.052),
            tail(k*1.059,.337,.02),tail(k*1.072,.341,-.053),sidept(k,2.232,.343,.028),
            sidept(k,2.16,.344,.014),sidept(k,2.033,.344,.016)],.024,8)
    for z in [.578,.642,.706]:
        pipe(K,[sidept(k,2.179,z,.012),sidept(k,2.095,z-.053,.014)],.012)

grid(K,[[tail(x,z,.017) for x in seq(-.983,.983,48)] for z in [.735,.751,.996,1.008]],rev=True)
for k in [-1,1]:
    def kp(points):return [(k*x,z) for x,z in points]
    lens=kp([(.331,.947),(.914,.988),(.978,.956),(.943,.804),(.686,.797),(.588,.893),(.327,.889)])
    # The outer lens is split along the curvature to avoid triangulation against the deck.
    grid(R,[[tail(k*x,z,.035) for z in [z0,z1]] for x,z0,z1 in [(.323,.897,.941),(.522,.89,.949),(.588,.877,.953),(.676,.798,.961),(.799,.798,.972),(.934,.798,.979),(.97,.91,.955)]],rev=k>0)
    stroke(A,tail,kp([(.31,.977),(.586,.984),(.914,.999)]),.049,.003)
    stroke(L,tail,kp([(.275,.937),(.447,.936),(.754,.955),(.919,.96),(.953,.94),(.918,.832),(.835,.829)]),.047,.013)
    for i in range(4):
        x=.599+i*.071
        stroke(L,tail,kp([(x,.91+i*.003),(x+.072,.838),(x+.102,.838)]),.053,.012)
    stroke(L,tail,kp([(.335,.907),(.553,.91)]),.048,.006)
    stroke(Y,tail,kp([(.81,.981),(.914,.982)]),.043,.006)
    stroke(C,tail,kp([(.1,.731),(.687,.739),(.986,.718)]),.033,.014)
    # Exhaust recess, lower diffuser and quarter vents.
    grid(C,[[tail(k*x,z,.023) for x in seq(.42,1.01,15)] for z in [.345,.566]],rev=k>0)
    panel(B,tail,kp([(.747,.706),(.988,.696),(.997,.393),(.872,.376)]),.053)
    for j in range(4):
        z=.453+j*.068
        stroke(C,tail,kp([(.862-.026*j,z),(.969,z+.029)]),.068,.009)
    # Deep rear diffuser with a thinning trailing edge.
    for x in [.162,.343,.477]:
        profile=[(2.037,.38),(2.459,.38),(2.466,.354),(2.423,.23),(2.374,.216),(2.017,.29)]
        grid(C,[[(k*x+off,y,z) for y,z in profile] for off in [-.014,.014]],True,rev=True,caps=True)
        tube(D,(k*x,2.458,.359),(k*x,2.424,.249),.007,6)
    # Exhaust collar and rear quarter reflectors.
    pipe(C,[tail(k*.685+.155*cos(a),.464+.155*sin(a),.069) for a in seq(0,pi*2,30)],.019)
    for i in range(3):
        stroke(R,tail,kp([(.854+i*.025,.71),(.89+i*.025,.672)]),.062,.009)
    stroke(A,tail,kp([(.4,.648),(.48,.63),(.665,.63)]),.046,.004)
    box(R,(k*.846,2.396,.656),.15,.013,.027,.004,1)
    # Burnished metallic exhaust rim, deep black bore.
    x=.685*k
    fairings=False
    tube(B,(x,2.18,.464),(x,2.376,.464),.137,28)
    pipe(D,[(x,2.18,.464),(x,2.415,.464)],[.124,.13],28)
    path=[(2.394,.125),(2.413,.131),(2.425,.128),(2.428,.112),(2.416,.106),(2.32,.102)]
    grid(A,[[(x+r*cos(a),y,.464+r*sin(a)) for a in seq(0,2*pi,28)[:-1]] for y,r in path],True,rev=True)
    # Recessed double-wall exhaust rather than a cap flush with the lip.
    tube(B,(x,2.24,.464),(x,2.368,.464),.111,28)
    grid(B,[[(x+r*cos(a),y,.464+r*sin(a)) for a in seq(0,2*pi,32)[:-1]] for y,r in [(2.411,.104),(2.364,.099)]],True)
    pipe(D,[(x+.117*cos(a),2.428,.464+.117*sin(a)) for a in seq(0,2*pi,32)],.0026)
    fairings=True
# Carbon deck spans under the splitter to avoid exposing the paint beneath the diffuser.
grid(C,[[tail(x,z,d) for x in seq(-.908,.908,42)] for z,d in [(.4,.067),(.352,.084),(.331,.074),(.294,.025),(.281,-.107),(.26,-.32)]])
for k in [-1,1]:
    stroke(C,tail,[(k*x,.321) for x in seq(.47,.991,14)],.061,.018)
    stroke(P,tail,[(k*x,.319) for x in seq(.504,.962,16)],.08,.005)
box(C,(0,2.351,.386),1.897,.106,.136,.042)
grid(B,[[tail(x,z,.062) for x in seq(-.545,.545,20)] for z in [.416,.564]],rev=True)
# Pierced honeycomb insert, two metal grille rails.
for j in range(3):
    for x in seq(-.466,.466,18):
        cx=x+(.0259 if j==1 else 0)
        grid(D,[[tail(cx+r*cos(a),.483+(j-1)*.041+r*sin(a),.069) for r in (.026,.022)] for a in seq(pi/6,pi*2+pi/6,6)],rev=True)
for z in [.416,.552]:
    stroke(K,tail,[(x,z) for x in seq(-.527,.527,23)],.077,.01)
box(K,(0,2.389,.676),.702,.088,.202,.031)
box(W,(0,2.438,.676),.513,.008,.138,.003)
box(K,(0,2.445,.676),.503,.007,.126)
lettering(W,'RR  63',.387,.088,lambda x,y:(x,2.452,.674+y),.125)
lettering(A,'R U I N',.32,.047,lambda x,y:tail(x,.893+y,.052),.17)
for k in [-1,1]:
    tube(A,(k*.228,2.446,.68),(k*.228,2.455,.68),.009,7)
# Tail registration recess and a set of stepped lower intakes with a rain light.
for k in [-1,1]:
    stroke(D,tail,[(k*x,z) for x,z in [(.339,.613),(.457,.589),(.69,.582)]],.033,.009)
    stroke(K,tail,[(k*x,z) for x,z in [(.347,.63),(.47,.606),(.691,.599)]],.027,.013)
# Red recovery ring with an inset mounting bolt.
tube(K,tail(-.48,.681,.014),tail(-.48,.681,.068),.034,12)
pipe(R,[tail(-.48+.043*cos(a),.653+.042*sin(a),.077) for a in seq(0,2*pi,15)],.009,7)
box(K,(0,2.422,.372),.254,.073,.092,.016)
box(R,(0,2.461,.376),.207,.009,.052,.003)
for x in seq(-.08,.08,6):
    box(L,(x,2.47,.38),.016,.004,.013)
# Wing, pierced swan-neck brackets and full-width Gurney lip
grid(P,[[(x,s,1.051+.032*sm(2.16,2.376,s)+.023*(1-x*x)) for x in seq(-.912,.912,42)] for s in seq(2.159,2.374,6)])
grid(P,[[(x,2.375,z+.023*(1-x*x)) for x in seq(-.912,.912,42)] for z in [1.085,1.061,.988]])
for k in [-1,1]:
    for u1,u2,m in [(.58,.709,K),(.746,.823,W)]:
        grid(m,[[toppt(s,k*u,.005) for u in [u1,u2]] for s in seq(1.817,2.225,14)],rev=k<0)
    pipe(K,[toppt(s,k*.923,.002) for s in seq(1.822,2.261,9)],.005)
for k in [-1,1]:
    box(C,(k*.599,2.196,1.11),.101,.325,.039,.016)
    for shift in [-.021,.021]:
        pipe(C,[(k*.599+shift,2.138,1.099),(k*.599+shift,2.269,1.281),(k*.599+shift,2.27,1.364),(k*.599+shift,2.184,1.361)],.018)
        tube(C,(k*.599+shift,2.299,1.088),(k*.599+shift,2.273,1.313),.015)
    box(C,(k*1.025,2.205,1.332),.039,.383,.196,.018,2,ax=.149)
    box(P,(k*1.046,2.206,1.302),.005,.33,.019,ax=.142)
    lettering(W,'63',.124,.084,lambda x,y:(k*1.049,2.19-k*x,1.375+y),.172)
    for s,z in [(2.045,1.329),(2.296,1.38)]:
        tube(A,(k*1.042,s,z),(k*1.051,s,z),.009,6)
wing=[(-.179,.011),(-.151,.042),(-.052,.031),(.156,.049),(.173,.042),(.15,.021),(-.039,-.024),(-.148,-.019)]
grid(C,[[(x,2.185+s-.037*x*x,1.342+z+.036*x*x) for s,z in wing] for x in seq(-1.026,1.026,26)],True,rev=True,caps=True)
pipe(K,[(x,2.351-.037*x*x,1.395+.036*x*x) for x in seq(-1.021,1.021,25)],.013)
lettering(W,'R U I N   R A C I N G',.852,.103,lambda x,y:(x,2.214-y-.037*x*x,1.39-y*.089+.036*x*x))
# Nose, splitter and hood channels.
grid(C,[[nose(x,z,.047) for x in seq(-1.026,1.026,42)] for z in [.26,.323]],rev=False)
grid(C,[[nose(x,.262,z) for x in seq(-1.026,1.026,42)] for z in [-.253,.046]],rev=False)
for k in [-1,1]:box(C,(k*1.007,-2.271,.285),.067,.296,.13,.031,1)
stroke(P,nose,[(x,.275) for x in seq(-1.021,1.021,46)],.05,.008)
grid(B,[[nose(x,z,.034) for x in seq(-.655,.655,32)] for z in [.336,.697]],rev=False)
for x in seq(-.6,.6,16):
    tube(M,nose(x,.341,.051),nose(x,.671,.051),.009,5)
for z in [.401,.484,.565,.633]:
    stroke(C,nose,[(x,z) for x in seq(-.592,.592,14)],.053,.011)
box(K,(0,-2.443,.704),.408,.046,.103,.016)
lettering(W,'R 6 3',.242,.064,lambda x,y:(-x,-2.473,.704+y),.15)
for k in [-1,1]:
    x0=.736*k
    # Carbon intake wall sweeps back along the sides of the front quarter.
    swept=[]
    for v in seq(0.,1.,5):
        z=mix(.303,.528,v)
        swept.append([nose(k*.88,z,.038),nose(k*.951,z,.041),nose(k*.991,z,.037),
                      nose(k*1.024,z,.014),(k*1.044,-2.345,z),
                      sidept(k,-2.261,.347+v*.183,.065),
                      sidept(k,-2.174,.377+v*.168,.034),sidept(k,-2.067,.426+v*.061,.024)])
    grid(C,swept,rev=k<0)
    pipe(P,swept[0][1:],.011,6)
    pipe(P,swept[4],.012,6)
    # Side reflector follows the headlamp into the wheel arch.
    pipe(K,[nose(k*.94,.794,.072),nose(k*1.014,.813,.053),
            (k*1.036,-2.345,.808),sidept(k,-2.242,.799,.028),sidept(k,-2.174,.792,.006)],.021)
    pipe(Y,[nose(k*.982,.816,.075),nose(k*1.033,.823,.054),
            (k*1.056,-2.345,.819),sidept(k,-2.242,.809,.044)],.006)
    # Split LED lamps inset into the hood
    panel(K,nose,[(k*x,z) for x,z in [(.367,.774),(.959,.926),(.982,.724),(.571,.696)]],.063)
    for i in range(2):
        stroke(H,nose,[(k*x,z-i*.057) for x,z in [(.493,.766),(.729,.813),(.942,.877)]],.082,.013)
    stroke(H,nose,[(k*.94,.873),(k*.927,.769),(k*.892,.754)],.081,.014)
    panel(B,nose,[(k*x,z) for x,z in [(.747,.619),(.923,.681),(.985,.388),(.744,.341)]],.055)
    for j in range(3):stroke(C,nose,[(k*.762,.439+j*.061),(k*.943,.475+j*.061)],.07,.015)
    for x,m,w in [(.73,K,.132),(.817,W,.033)]:
        grid(m,[[toppt(s,k*(x+u*w),.007) for u in [-.5,.5]] for s in seq(-2.358,-1.064,24)],rev=k<0)
    for j in range(4):
        s=-1.455+j*.082
        grid(K,[[toppt(y,k*x,.009) for x in [.447,.621]] for y in [s,s+.055]],rev=k<0)
        pipe(D,[toppt(s+.046,k*x,.016) for x in [.451,.618]],.009)
    pipe(B,[toppt(s,k*.9,.003) for s in seq(-2.35,-1.05,18)],.006)
    for z in [.344,.412,.481]:
        tube(C,nose(k*.677,z,.061),nose(k*.705,z+.165,.058),.013,6)
    stroke(C,nose,[(k*.411,.778),(k*.577,.685),(k*.985,.693)],.065,.012)
    stroke(K,nose,[(k*.432,.793),(k*.893,.921),(k*.979,.923)],.069,.021)
    # Floating grille centre and hood shutline.
    stroke(C,nose,[(k*x,.796-.006*x*x) for x in seq(.0,.49,9)],.012,.006)
    stroke(C,nose,[(k*.161,.714),(k*.308,.714),(k*.41,.766)],.035,.014)
    stroke(C,nose,[(k*.182,.706),(k*.315,.71),(k*.432,.764)],.036,.006)
    tube(C,nose(k*.981,.912,.071),nose(k*.987,.691,.077),.022)
    # Fluted headlight pods with internal diverters.
    for n in range(4):
        x=k*(.559+.087*n);z=.741+.022*n
        tube(A,nose(x,z,.067),nose(x,z,.08),.018,10)
        tube(H,nose(x,z,.081),nose(x,z,.086),.011,9)
    tube(Y,nose(k*.978,.711,.084),nose(k*.978,.852,.084),.009)
grid(K,[[toppt(s,u,.006) for u in seq(-.39,.39,9)] for s in seq(-2.072,-1.698,9)])
grid(B,[[toppt(s,u,.011) for u in seq(-.35,.35,9)] for s in seq(-2.041,-1.857,9)])
for j in range(4):
    pipe(C,[toppt(-2.012+j*.061,u,.021) for u in seq(-.331,.331,12)],.014)
fairings=False
part.finish(car)

# Detailed rolling stock. Shared wheel mesh, left side mirrored at the mesh, not the pivot.
part=Part('Rim')
def revolve(m,profile,n=36,rev=False):
    grid(m,[[(x,r*cos(a),r*sin(a)) for a in seq(0,pi*2,n)[:-1]] for x,r in profile],True,rev=rev)
def hub(m,x1,x2,r,n=24):tube(m,(x1,0,0),(x2,0,0),r,n)
revolve(T,[(-.125,.273),(-.173,.324),(-.174,.373),(-.142,.414),(-.12,.425),(.119,.425),(.161,.401),(.18,.369),(.18,.312),(.166,.274),(.158,.268),(-.125,.273)],48)
for i in range(36):
    a=i*pi/18
    for k in [-1,1]:
        a+=.037
        box(T,(k*.078,.423*cos(a),.423*sin(a)),.154,.03,.051,ax=a,ay=.217*k)
        box(U,(k*.148,.395*cos(a),.395*sin(a)),.045,.021,.042,ax=a,ay=.117*k,az=-.521*k)
for r in [.305,.356,.366]:
    revolve(U,[(.177,r-.004),(.184,r),(.178,r+.004)])
hub(C,-.135,.124,.274,36)
hub(D,.128,.149,.229,36)
hub(M,.146,.151,.166,32)
for i in range(24):
    a=i*pi/12
    for r in [.187,.205]:
        a+=.06
        tube(B,(.147,r*cos(a),r*sin(a)),(.151,r*cos(a),r*sin(a)),.007,6)
revolve(F,[(.126,.273),(.169,.291),(.182,.294),(.191,.282),(.19,.265),(.181,.26),(.143,.26)],42)
for i in range(10):
    a=i*pi/5
    rows=[]
    for x,r,width,t in [(.201,.042,.033,0),(.207,.089,.021,.016),(.171,.219,.018,.097),(.182,.265,.026,.094)]:
        rows.append([(x+ax,r*cos(a+t)-u*sin(a+t),r*sin(a+t)+u*cos(a+t)) for ax,u in [(-.022,-width),(.004,-width),(.011,-width*.74),(.011,width*.74),(.005,width),(-.022,width)]])
    grid(F,rows,True,rev=True,caps=True)
hub(F,.152,.215,.088,18)
hub(K,.21,.219,.042,18)
hub(F,.214,.224,.028,12)
for i in range(5):
    a=i*2*pi/5;r=.066
    tube(K,(.205,r*cos(a),r*sin(a)),(.218,r*cos(a),r*sin(a)),.015,9)
    tube(A,(.213,r*cos(a),r*sin(a)),(.226,r*cos(a),r*sin(a)),.011,6)
for sign in [-1,1]:
    lettering(U,'A P E X',.186,.029,lambda u,v:(.184,-sign*u,sign*(.328+v-u*u*1.4)),.147)
wheel=None
for ident in ['FR','FL','RR','RL']:
    k=1 if ident[1]=='R' else -1
    pivot=make_node(ident,(k*.929,-1.475 if ident[0]=='F' else 1.475,.438))
    spin=make_node('Spin'+ident,parent=pivot)
    if wheel is None:wheel=part.finish(spin)
    else:
        for obj in wheel:
            cp=obj.copy();collection.objects.link(cp);cp.parent=spin;cp.scale.x=k
    base=part;part=Part('Caliper')
    box(R,(k*.153,.178,.032),.026,.058,.174,.012,1,ax=.143)
    part.finish(pivot);part=base

# Compact area-occlusion bake. Short cosine-weighted rays sample adjacent parts, never
# the ground; wheel shadows in the game must move independently of the body.
def bake_cavities():
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    vertices=[];polys=[];targets={}
    for ob in scene.objects:
        if ob.type!='MESH':continue
        name=ob.data.materials[0].name
        if name in (L,H,Y,G):continue
        t=ob.matrix_world
        if not ob.data.name in targets:targets[ob.data.name]=ob
        i=len(vertices)
        vertices.extend(t@v.co for v in ob.data.vertices)
        polys.extend(tuple(i+j for j in f.vertices) for f in ob.data.polygons)
    tree=BVHTree.FromPolygons(vertices,polys)
    samples=24
    dirs=[]
    for j in range(samples):
        a=j*2.39996322972865
        r=sqrt((j+.4)/samples)
        dirs.append(V((r*cos(a),r*sin(a),sqrt(1-r*r))))
    for ob in targets.values():
        data=ob.data
        ao=data.color_attributes.new(name='Cavity',type='BYTE_COLOR',domain='POINT')
        tr=ob.matrix_world;nmat=tr.to_3x3().inverted_safe().transposed()
        luma=[]
        for v in data.vertices:
            n=(nmat@v.normal).normalized()
            pos=(tr@v.co)+n*.004
            face=n.to_track_quat('Z','Y')
            amount=0
            for d in dirs:
                dist=tree.ray_cast(pos,face@d,.215)[3]
                if dist is not None:amount+=1-sm(.005,.215,dist)
            luma.append(1.-.59*amount/samples)
        # Blur only across actual edges, preserving grooves and material breaks.
        sum_=luma.copy();weights=[1]*len(luma)
        for e in data.edges:
            i,j=e.vertices
            weight=.92*(1-sm(.015,.29,(data.vertices[i].co-data.vertices[j].co).length))
            sum_[i]+=luma[j]*weight;sum_[j]+=luma[i]*weight
            weights[i]+=weight;weights[j]+=weight
        for i,c in enumerate(ao.data):
            f=mix(luma[i],sum_[i]/weights[i],.70)
            c.color=(f,f,f,1.)
        data.color_attributes.active_color=ao
bake_cavities()
scene.render.engine='CYCLES'
scene.view_settings.view_transform='AgX'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_distance=7.5
        area.spaces.active.region_3d.view_rotation=V((-4.2,5.8,-2.9)).to_track_quat('-Z','Y')
        area.spaces.active.region_3d.view_location=(0,0,.787)
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.shading.show_cavity=True
# The letters already belong to the mesh. Detach the optional construction font.
builtin = next(f for f in bpy.data.fonts if f.filepath == '<builtin>')
if font != builtin:
    font.user_remap(builtin)
    font.filepath = '<builtin>'
for screen in bpy.data.screens:
    for area in screen.areas:
        for space in area.spaces:
            if space.type == 'FILE_BROWSER' and space.params:
                # Clear the previous browser path, including the unused tail of its buffer.
                space.params.directory = b'/' * max(2,len(space.params.directory))
                space.params.directory = b'//'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'R63.blend'),compress=True,relative_remap=False)
dest=ROOT.parent/'assets'/'R63.glb'
bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',export_yup=True,export_texcoords=False,export_vertex_color='ACTIVE',export_animations=False,export_skins=False,export_cameras=False,export_lights=False)
print('GLB size',dest.stat().st_size, 'triangles',sum(len(o.data.loop_triangles) for o in scene.objects if o.type=='MESH'))

