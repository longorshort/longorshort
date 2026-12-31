"""Renders the trophy pictures in /trophies with Blender's Cycles.
   pip install bpy pillow; python tro.py OUT SIZE SAMPLES [ids...]   (needs saira.ttf next to it, made from fonts/saira.woff2) """
import bpy,sys,math,os,random
from math import sin,cos,pi,tau
from mathutils import Vector
OUT,SZ,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);IDS=sys.argv[4:]
HERE=os.path.dirname(os.path.abspath(__file__))
def hexc(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)];return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
TIER={'B':('#d98244','#ff9a4d'),'S':('#dfe6ee','#dbe9ff'),'G':('#ffc23c','#ffd24a'),'P':('#d9f2ff','#7fe6ff')}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);M.clear()
    s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=SPP;c.use_denoising=True;c.max_bounces=10;c.transmission_bounces=10;c.glossy_bounces=6;c.caustics_reflective=False;c.caustics_refractive=False;c.sample_clamp_indirect=6
    s.render.film_transparent=True;c.film_transparent_glass=True;s.render.resolution_x=SZ;s.render.resolution_y=int(SZ*1.125);s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.exposure=.1
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;nt=w.node_tree;bg=nt.nodes['Background'];tc=nt.nodes.new('ShaderNodeTexCoord');sp=nt.nodes.new('ShaderNodeSeparateXYZ');r=nt.nodes.new('ShaderNodeValToRGB');nt.links.new(tc.outputs['Generated'],sp.inputs[0]);ma=nt.nodes.new('ShaderNodeMapRange');ma.inputs[1].default_value=-1;nt.links.new(sp.outputs['Z'],ma.inputs[0]);nt.links.new(ma.outputs[0],r.inputs[0]);nt.links.new(r.outputs[0],bg.inputs[0])
    e=r.color_ramp.elements;e[0].color=(.05,.05,.06,1);e[0].position=.30;e[1].color=(.42,.46,.54,1)
    for p,v in((.40,.06),(.45,.72),(.53,.95),(.56,.12),(.76,.10),(.84,.70),(.90,.70)):q=e.new(p);q.color=(v*.95,v*.98,v*1.04,1)
def area(loc,to,sx,sy,p,col):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=hexc(col)[:3];o=bpy.data.objects.new('a',l);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
M={}
def mat(k,**kw):
    if k in M:return M[k]
    m=bpy.data.materials.new(k);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    for n,v in kw.items():
        n={'color':'Base Color','metal':'Metallic','rough':'Roughness','trans':'Transmission Weight','ior':'IOR','em':'Emission Color','es':'Emission Strength','coat':'Coat Weight','film':'Thin Film Thickness','fior':'Thin Film IOR','an':'Anisotropic'}[n]
        if n in b.inputs:b.inputs[n].default_value=hexc(v) if isinstance(v,str) else v
    M[k]=m;return m
def metal(t):
    m=mat('m'+t,color=TIER[t][0],metal=1,rough={'B':.2,'S':.13,'G':.14,'P':.07}[t],**({'film':420,'fior':1.5} if t=='P' else {}))
    if not m.get('n'):
        m['n']=1;nt=m.node_tree;n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=5;n.inputs['Detail'].default_value=8;mr=nt.nodes.new('ShaderNodeMapRange');b=nt.nodes['Principled BSDF'];r=b.inputs['Roughness'].default_value;mr.inputs[3].default_value=r*.6;mr.inputs[4].default_value=r*1.7;nt.links.new(n.outputs[0],mr.inputs[0]);nt.links.new(mr.outputs[0],b.inputs['Roughness'])
    return m
dark=lambda:mat('dark',color='#0b0e13',metal=.0,rough=.16,coat=.6)
gun=lambda:mat('gun',color='#3c444f',metal=1,rough=.24)
glass=lambda c,e=0:mat('gl'+c+str(e),color=c,trans=1,rough=.02,ior=1.46,em=c,es=e)
glow=lambda c,s=6:mat('gw'+c+str(s),color='#000000',em=c,es=s)
gem=lambda c,e=.12:mat('gm'+c+str(e),color=c,trans=1,rough=0,ior=1.9,em=c,es=e)
UP,DN,CIT,VIO='#1fe08a','#ff3f56','#c6ff3a','#8b7bff'
def fin(o,m,smooth=True,bev=0,seg=3):
    o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=.6;b.harden_normals=False
    if smooth and o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
        try:
            bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.shade_smooth_by_angle(angle=.6);o.select_set(False)
        except Exception as e:pass
    return o
def act():return bpy.context.active_object
def box(x,y,z,sx,sy,sz,m,bev=.03,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=rot);o=act();o.scale=(sx,sy,sz);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return fin(o,m,True,bev)
def cyl(x,y,z,r,h,m,bev=.02,n=96,rot=(0,0,0),r2=None):
    if r2 is None:bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=(x,y,z),rotation=rot)
    else:bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r2,depth=h,location=(x,y,z),rotation=rot)
    return fin(act(),m,n>12,bev)
def sph(x,y,z,r,m,n=64):bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=n//2,radius=r,location=(x,y,z));return fin(act(),m)
def tor(x,y,z,R,r,m,rot=(pi/2,0,0)):bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=128,minor_segments=32,location=(x,y,z),rotation=rot);return fin(act(),m)
def ext(polys,d,m,bev=.03,y=0,rot=0,at=(0,0),sc=1,holes=True):
    """flat outline(s) in x,z, given depth d and a round bevel"""
    c=bpy.data.curves.new('c','CURVE');c.dimensions='2D';c.fill_mode='BOTH';c.extrude=max(0,d/2-bev);c.bevel_depth=bev;c.bevel_resolution=4;c.offset=-bev
    for p in polys:
        s=c.splines.new('POLY');s.points.add(len(p)-1)
        for i,(a,b) in enumerate(p):s.points[i].co=(a*sc,b*sc,0,1)
        s.use_cyclic_u=True
    o=bpy.data.objects.new('e',c);bpy.context.collection.objects.link(o);o.data.materials.append(m);o.rotation_euler=(pi/2,0,0);o.rotation_euler.rotate_axis('Z',rot);o.location=(at[0],y,at[1]);return o
def text(t,size,d,m,z,x=0,y=0,bev=.03,sp=1):
    c=bpy.data.curves.new('t','FONT');c.font=bpy.data.fonts.load(HERE+'/saira.ttf',check_existing=True);c.body=t;c.size=size;c.align_x='CENTER';c.extrude=d/2-bev;c.bevel_depth=bev;c.bevel_resolution=4;c.offset=0;c.space_character=sp
    o=bpy.data.objects.new('t',c);bpy.context.collection.objects.link(o);o.data.materials.append(m);o.rotation_euler=(pi/2,0,0);o.location=(x,y,z);return o
def tube(pts,r,m,cyc=False,taper=None):
    c=bpy.data.curves.new('u','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=8;c.use_fill_caps=True;s=c.splines.new('NURBS');s.points.add(len(pts)-1)
    for i,p in enumerate(pts):s.points[i].co=(*p,1);s.points[i].radius=taper(i/(len(pts)-1)) if taper else 1
    s.use_endpoint_u=not cyc;s.use_cyclic_u=cyc;s.order_u=4;s.resolution_u=6;o=bpy.data.objects.new('u',c);bpy.context.collection.objects.link(o);o.data.materials.append(m);return o
def lathe(pr,m,n=128,at=(0,0,0),bev=0):
    v=[];f=[];k=len(pr)
    for i in range(n):
        a=tau*i/n
        for r,z in pr:v.append((r*cos(a),r*sin(a),z))
    for i in range(n):
        for j in range(k-1):a=i*k+j;b=(i+1)%n*k+j;f.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new('l');me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new('l',me);bpy.context.collection.objects.link(o);o.location=at;return fin(o,m,True)
def smooth(p,n=8):
    o=[]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]
        for s in range(n):
            t=s/n;o.append(tuple(.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t**3) for k in range(len(b))))
    return o+[p[-1]]
def loop(p,n=8):
    q=[p[-1]]+p+[p[0],p[1]];o=smooth(q,n);return o[n:-n-1]
star=lambda R,r=.42,n=5,a0=pi/2:[((R if i%2==0 else R*r)*cos(a0+i*pi/n),(R if i%2==0 else R*r)*sin(a0+i*pi/n)) for i in range(2*n)]
ngon=lambda R,n,a0=pi/2:[(R*cos(a0+i*tau/n),R*sin(a0+i*tau/n)) for i in range(n)]
def diamond(x,y,z,R,m,n=8,rot=.2):
    v=[];f=[];T=[(R*.58,R*.36),(R*.86,R*.24),(R,R*.04),(R,-R*.02)]
    def ring(r,h,o):b=len(v);v.extend((r*cos(rot+(i+o)*tau/n),r*sin(rot+(i+o)*tau/n),h) for i in range(n));return b
    a=ring(R*.56,R*.36,0);b=ring(R*.84,R*.21,.5);c=ring(R,R*.03,0);d=ring(R,-R*.02,0);e=ring(R*.55,-R*.44,.5);v.append((0,0,-R*.86));t=len(v)-1
    f.append(tuple(a+i for i in range(n)))
    for i in range(n):
        j=(i+1)%n;f+= [(a+i,b+i,a+j),(b+i,c+i,c+j) if 0 else (a+i,c+i,b+i),(b+i,c+j,a+j) if 0 else (b+i,c+i,c+j),(a+j,b+i,c+j),(c+i,d+i,d+j,c+j),(d+i,e+i,d+j),(e+i,t,e+j),(d+j,e+i,e+j)]
    me=bpy.data.meshes.new('d');me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new('d',me);bpy.context.collection.objects.link(o);o.location=(x,y,z);bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');o.select_set(False);o.data.materials.append(m);return o
def candle(x,z0,z1,w,h0,h1,m,wm,y=0):
    box(x,y,(z0+z1)/2,w,w,z1-z0,m,.035);cyl(x,y,(h0+z0)/2,.032,z0-h0+.02,wm,.008,32);cyl(x,y,(h1+z1)/2,.032,h1-z1+.02,wm,.008,32)
def laurel(m,R=.98,cz=1.02,sz=.24,a0=-1.15,a1=1.05,n=9):
    for s in(-1,1):
        tube([(s*R*cos(a0+(a1-a0)*i/20),.02,cz+R*sin(a0+(a1-a0)*i/20)) for i in range(21)],.022,m,taper=lambda t:1.2-t*.7)
        for i in range(n):
            t=i/(n-1);a=a0+.1+(a1-a0-.05)*t;L=sz*(1.05-.35*t)
            for e in(-1,1):
                th=a+pi/2+e*.62;pts=[(0,0),(L*.35,L*.20),(L*.75,L*.15),(L*1.1,0),(L*.75,-L*.15),(L*.35,-L*.20)];pts=[(p*cos(th)-q*sin(th),p*sin(th)+q*cos(th)) for p,q in loop(pts,5)]
                o=ext([[(s*p,q) for p,q in pts][::s]],.05,m,.018,y=-.02*e,at=(s*R*cos(a),cz+R*sin(a)));o.rotation_euler.rotate_axis('X',.25*e)
def coin(x,y,z,m,m2,r=.42,h=.12,rot=(0,0,0)):
    e=cyl(x,y,z,r,h,m,.022,6,rot);return e
def plinth(t):
    m=metal(t);r=pi/6
    for z,h,a,b,mm,bv in[(-.70,.13,1.10,1.10,dark(),.02),(-.60,.07,1.13,1.13,m,.018),(-.34,.46,1.00,.86,dark(),.02),(-.07,.08,.93,.93,m,.018)]:
        bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=a,radius2=b,depth=h,location=(0,0,z),rotation=(0,0,pi/6));o=act();fin(o,mm,False,bv)
    cyl(0,0,-.552,1.05,.022,glow(TIER[t][1],2.2),.004,6,(0,0,pi/6));cyl(0,0,-.02,.80,.05,dark(),.012,6,(0,0,pi/6))
    # maker's mark on the front face: the two crossed candles
    tilt=math.atan2(.14*cos(pi/6),.46)
    for s,c in((-1,UP),(1,DN)):
        o=box(s*.10,-.815,-.34,.085,.03,.21,glow(c,1.6),.01,(-tilt,0,0));o2=box(s*.10,-.815,-.34,.018,.02,.32,m,.004,(-tilt,0,0))
# ---------- the trophies ----------
def first(m,t):
    candle(0,.52,1.62,.52,.05,2.10,glass(UP,.35),m);box(0,0,.52,.60,.60,.06,m,.02);box(0,0,1.62,.60,.60,.06,m,.02);box(0,0,1.07,.12,.12,.96,glow(UP,5),.03)
def rookie(m,t):
    for x,a,b,l,h,c in[(-.62,.30,.86,.05,1.05,UP),(0,.62,1.22,.05,1.46,DN),(.62,.95,1.80,.05,2.10,UP)]:
        candle(x,a,b,.36,l,h,glass(c,.4),m);box(x,0,a,.42,.42,.05,m,.015);box(x,0,b,.42,.42,.05,m,.015)
def quiz(m,t):text('?',2.75,.46,m,.12,bev=.07);tor(0,.0,1.05,1.02,.035,glow(VIO,3));
def half(m,t):
    S=[(0,2.12),(.45,1.98),(.92,1.92),(.92,1.2),(.72,.62),(0,.10),(-.72,.62),(-.92,1.2),(-.92,1.92),(-.45,1.98)];s2=smooth(S[4:7],6)
    ext([[S[0]]+smooth(S[0:3],6)[1:]+smooth(S[2:6],6)[1:]+smooth(S[5:9],6)[1:]+smooth(S[8:]+[S[0]],6)[1:-1]],.24,gun(),.05)
    k=.84;ctr=(0,1.12);T=[(0,2.12),(.45,1.98),(.92,1.92),(.92,1.2),(.72,.62),(0,.10)];P=smooth(T[:3],6)+smooth(T[2:],6)[1:];ext([[(p*k,ctr[1]+(q-ctr[1])*k) for p,q in P]],.34,m,.04)
    ext([[(-p*k,ctr[1]+(q-ctr[1])*k) for p,q in P][::-1]],.30,glass(CIT,.12),.03)
    for i,c in enumerate((0,1,2)):ext([[(-.24,0),(0,.20),(.24,0),(.24,-.13),(0,.07),(-.24,-.13)]],.40,metal('S'),.02,at=(.36,.82+i*.30),sc=.9)
def sword(m,s,y,gc):
    r=s*.62
    def P(l):return [(p*cos(r)-q*sin(r),p*sin(r)+q*cos(r)) for p,q in l]
    k=dict(at=(0,1.12));ext([P([(-.10,-.45),(-.085,1.05),(0,1.28),(.085,1.05),(.10,-.45)])],.07,metal('S'),.03,y=y,**k);ext([P([(-.02,-.40),(-.015,.95),(.015,.95),(.02,-.40)])],.10,glow(gc,3),.004,y=y,**k)
    ext([P(loop([(-.36,-.42),(-.30,-.55),(0,-.52),(.30,-.55),(.36,-.42),(0,-.40)],6))],.18,m,.03,y=y,**k);ext([P([(-.055,-.95),(-.055,-.5),(.055,-.5),(.055,-.95)])],.13,dark(),.03,y=y,**k)
    q=P([(0,-1.02)])[0];sph(q[0],y,1.12+q[1],.10,m)
def rival(m,t):sword(m,1,.09,UP);sword(m,-1,-.09,DN);cyl(0,-.17,1.12,.20,.10,m,.02,6,(pi/2,0,0));cyl(0,-.22,1.12,.12,.06,glow(CIT,3),.01,6,(pi/2,0,0))
def shop1(m,t):
    ext([[(-.80,.02),(-.68,1.36),(.68,1.36),(.80,.02)]],.62,m,.05);tube(smooth([(-.36,-.22,1.25),(-.36,-.22,1.72),(-.20,-.22,2.02),(0,-.22,2.08),(.20,-.22,2.02),(.36,-.22,1.72),(.36,-.22,1.25)],4),.05,gun());tube(smooth([(-.36,.22,1.25),(-.36,.22,1.72),(-.20,.22,2.02),(0,.22,2.08),(.20,.22,2.02),(.36,.22,1.72),(.36,.22,1.25)],4),.05,gun())
    cyl(0,-.33,.68,.40,.07,dark(),.015,6,(pi/2,pi/6,0));T=[(-.20,.18),(.20,.18),(.20,.08),(.06,.08),(.06,-.22),(-.06,-.22),(-.06,.08),(-.20,.08)];ext([T[::-1]],.06,glow(CIT,3),.008,y=-.39,at=(0,.70))
def chest1(m,t):
    z=[(-.66+1.32*i/12,1.42+(.10 if i%2 else -.02)+.10*sin(i*1.3)) for i in range(13)];ext([[(-.66,.08)]+z+[(.66,.08)]],.36,m,.05)
    ext([[(-.70,.04),(-.70,.20),(.70,.20),(.70,.04)]],.30,gun(),.02);ext([[(-.44,.44),(-.44,1.12),(.44,1.12),(.44,.44)]],.44,dark(),.03);diamond(0,-.02,1.88,.44,gem(CIT,.25))
    T=[(-.20,.18),(.20,.18),(.20,.08),(.06,.08),(.06,-.22),(-.06,-.22),(-.06,.08),(-.20,.08)];ext([T[::-1]],.06,glow(CIT,3),.008,y=-.24,at=(0,.80));
    for a in(-.9,-.45,0,.45,.9):tube([(sin(a)*.62,.05,1.75+cos(a)*.45),(sin(a)*.95,.05,1.75+cos(a)*.75)],.018,glow(CIT,5))
def race1(m,t):
    text('2X',1.42,.40,m,.08,bev=.04);ext([[(-.95,0),(-.35,.42),(-.02,.16),(.62,.66),(.52,.80),(1.06,.86),(.98,.36),(.80,.50),(-.02,-.10),(-.35,.18),(-.85,-.16)][::-1]],.24,glass(UP,.7),.03,at=(0,1.32));cyl(-.56,.06,1.05,.03,.75,m);cyl(.56,.06,1.35,.03,1.3,m)
def sharp(m,t):
    a=[(1.08*cos(pi*i/24),.62*sin(pi*i/24)**.85) for i in range(25)];b=[(1.08*cos(pi+pi*i/24),-.62*abs(sin(pi*i/24))**.85) for i in range(1,24)];o=a+b;I=[(p*.84,q*.80) for p,q in o]
    ext([o,I[::-1]],.36,m,.05,at=(0,1.12));sph(0,.02,1.12,.44,dark());tor(0,-.30,1.12,.33,.035,m);cyl(0,-.36,1.12,.30,.10,glass(UP,.9),.03,64,(pi/2,0,0));cyl(0,-.43,1.12,.13,.06,dark(),.02,64,(pi/2,0,0));sph(-.10,-.46,1.24,.045,glow('#ffffff',6),24)
    for x in(-.62,-.32,0,.32,.62):tube([(x,.0,1.86-abs(x)*.30),(x*1.22,.0,2.16-abs(x)*.42)],.035,m)
    cyl(0,0,.26,.09,.56,m)
def roll(m,t):
    for i,(c,s) in enumerate([(gun(),.86),(m,.94),(glass(CIT,.6),1.02)]):ext([[(-.86,-.42),(0,.22),(.86,-.42),(.86,-.02),(0,.62),(-.86,-.02)]],.42,c,.05,at=(0,.50+i*.56),sc=s*.98)
def speed(m,t):
    B=[(.22,2.22),(-.62,.98),(-.10,.98),(-.34,.02),(.66,1.34),(.12,1.34),(.50,2.22)];ext([B],.40,m,.06);ext([[(p*.62+.02,1.13+(q-1.13)*.66) for p,q in B]],.50,glow(CIT,3.2),.02);tor(0,.0,1.12,1.0,.03,m);tor(0,0,1.12,1.0,.028,gun(),(1.2,.5,0))
def top10(m,t):laurel(m);text('10',1.45,.34,m,.50,bev=.04);ext([star(.24)],.16,glow(CIT,2.2),.02,at=(0,1.88))
def brain(m,t):
    G=mat('bulb',color='#f4fbff',trans=1,rough=0,ior=1.12);pr=smooth([(0,2.18),(.36,2.10),(.64,1.84),(.70,1.50),(.56,1.16),(.36,.92),(.30,.72)],8);lathe(pr,G);lathe([(.0,.74),(.33,.74),(.35,.70),(.31,.66),(.35,.60),(.31,.55),(.35,.49),(.31,.44),(.35,.38),(.31,.33),(.24,.20),(.10,.12),(0,.12)],m)
    P=smooth([(-.10,0,.75),(-.12,0,1.20),(-.30,0,1.48),(-.20,0,1.72),(-.06,.04,1.50),(.0,0,1.76),(.06,-.04,1.50),(.20,0,1.72),(.30,0,1.48),(.12,0,1.20),(.10,0,.75)],6);tube(P,.030,glow('#ffd76a',14));tube([(0,0,.72),(0,0,1.3)],.05,m)
def clock(m,t):
    cyl(0,0,1.0,.90,.34,m,.05,128,(pi/2,0,0));cyl(0,-.14,1.0,.76,.10,dark(),.02,128,(pi/2,0,0));tor(0,-.17,1.0,.80,.045,m)
    for i in range(12):
        a=i*tau/12;o=box(.62*sin(a),-.20,1.0+.62*cos(a),.045 if i%3 else .07,.03,.12 if i%3 else .18,glow(CIT,2) if i%3==0 else m,.006,(0,a,0))
    for a,L,mm,w in((.0,.50,m,.05),(2.1,.40,glow(DN,5),.04)):box(L/2*sin(a),-.24,1.0+L/2*cos(a),w,.03,L,mm,.01,(0,a,0))
    cyl(0,-.25,1.0,.07,.08,m,.015,48,(pi/2,0,0));cyl(0,0,1.96,.11,.18,m,.02);cyl(0,0,2.10,.20,.14,gun(),.03);
    for s in(-1,1):cyl(s*.64,0,1.72,.09,.22,gun(),.02,48,(0,s*.72,0))
def iron(m,t):
    ext([smooth([(-1.12,1.62),(-.62,1.48),(-.55,1.72)],4)+[(.95,1.72),(.95,1.42),(.55,1.22),(.34,.95),(.34,.55),(.62,.34),(.70,.05),(-.70,.05),(-.62,.34),(-.34,.55),(-.34,.95),(-.50,1.18),(-.80,1.36)]][::1],.58,m,.06);box(.12,0,1.60,1.36,.60,.05,glow(DN,1.2),.01)
    box(.34,0,1.80,.56,.30,.30,gun(),.04,(0,0,.3));tube([(.34,0,1.85),(.10,-.05,2.12),(-.14,-.10,2.42)],.05,metal('B'))
def host(m,t):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=34,ring_count=18,radius=.86,location=(0,0,1.10));o=act();o.data.materials.append(gun());o.data.materials.append(m);o.data.materials.append(mat('mir',color='#ffffff',metal=1,rough=.03));o.data.materials.append(glow('#ff5fd0',2.5));o.data.materials.append(glow('#54d8ff',2.5));o.data.materials.append(glow(CIT,2.2))
    import bmesh;bm=bmesh.new();bm.from_mesh(o.data);r=bmesh.ops.inset_individual(bm,faces=bm.faces[:],thickness=.012,depth=.012);rr=random.Random(4)
    for f in bm.faces:f.material_index=0
    for f in bm.faces:
        if all(abs(v.co.length-.872)<.006 for v in f.verts) and len(f.verts)>=3:f.material_index=rr.choices([2,3,4,5],[82,6,6,6])[0]
    for f in bm.faces:
        if f.material_index==2:
            j=Vector((rr.random()-.5,rr.random()-.5,rr.random()-.5))*.0
    bm.to_mesh(o.data);bm.free();cyl(0,0,1.99,.13,.12,m,.02);tor(0,0,2.12,.09,.025,m);tube([(0,.0,.05),(0,0,.3)],.12,m)
def century(m,t):text('100',1.30,.42,m,.52,bev=.04);box(0,0,.42,1.95,.40,.10,glow(CIT,1.6),.02);box(0,0,.22,.5,.32,.40,m,.03);ext([star(.30)],.18,m,.03,at=(0,1.88));cyl(0,0,1.50,.035,.6,m)
def srank(m,t):text('S',2.45,.55,m,.24,bev=.05);ext([ngon(1.10,6,0),ngon(1.0,6,0)[::-1]],.14,glow('#ffb52e',2.4),.015,y=.12,at=(0,1.10))
def flame(sc,d,m,y,bev=.06):
    p=[(0,0),(.46,.10),(.72,.48),(.66,.92),(.44,1.22),(.36,.98),(.20,1.50),(-.12,2.16),(-.10,1.66),(-.38,1.30),(-.62,.92),(-.70,.48),(-.44,.10)];return ext([[(a*sc,b*sc) for a,b in loop(p,7)]],d,m,bev,y=y,at=(0,.06))
def hot(m,t):flame(1.0,.34,m,.06);flame(.70,.44,glass('#ff7a1f',1.4),-.02,.05);flame(.40,.56,glow('#ffe27a',5),-.02,.04)
def podium(m,t):
    for x,h,n,mm in[(-.70,.72,'2',metal('S')),(0,1.18,'1',m),(.70,.48,'3',metal('B'))]:
        box(x,0,h/2,.68,.70,h,dark(),.03);box(x,0,h,.70,.72,.08,mm,.025);text(n,.42 if n!='1' else .56,.06,mm,h/2-.14 if n!='3' else .08,x=x,y=-.36,bev=.012)
    ext([star(.44)],.22,m,.045,at=(0,1.76));tor(0,0,1.76,.56,.025,glow(CIT,2.5))
def perfect(m,t):
    R=[.98,.76,.54,.32];C=[m,dark(),glass(DN,.8),m]
    for i,(r,c) in enumerate(zip(R,C)):cyl(0,.10-i*.055,1.06,r,.14,c,.03,128,(pi/2-.0,0,0))
    cyl(0,-.16,1.06,.13,.08,glow(CIT,4),.02,64,(pi/2,0,0))
    a=Vector((0,-.18,1.06));b=Vector((.62,-1.0,1.72));d=(b-a).normalized();tube([tuple(a+(b-a)*k) for k in(0,.4,.7,1)],.035,gun())
    for k in range(3):
        o=ext([[(0,0),(.17,.10),(.17,.42),(0,.32)]],.025,glow(CIT,1.2),.006);o.rotation_euler=(d.to_track_quat('Y','Z') @ __import__('mathutils').Quaternion((0,1,0),k*tau/3)).to_euler();o.location=a+(b-a)*.74
    cyl(0,.05,.10,.12,.3,m)
def marathon(m,t):
    for s in(-1,1):
        for i in range(5):
            L=1.02-i*.13;a=.72-i*.27;p=loop([(0,-.06),(L*.4,-.10),(L*.85,-.02),(L,.10),(L*.7,.13),(L*.3,.10),(0,.08)],5);p=[(x*cos(a)-z*sin(a),x*sin(a)+z*cos(a)) for x,z in p];ext([[(s*x,z) for x,z in p][::s]],.10,m if i%2==0 else metal('S'),.03,y=.05*i-.05,at=(s*.26,1.36-i*.13))
    ext([ngon(.58,6)],.36,dark(),.05,at=(0,1.14));ext([ngon(.58,6),ngon(.49,6)[::-1]],.42,m,.03,at=(0,1.14));text('1K',.54,.10,glow(CIT,2.2),.95,y=-.20,bev=.004);cyl(0,0,.32,.10,.66,m)
def roller(m,t):
    r=random.Random(3)
    for x,y,n in[(-.52,.12,5),(.50,.20,8),(-.02,-.34,3)]:
        for i in range(n):cyl(x+r.uniform(-.03,.03),y+r.uniform(-.03,.03),.08+i*.145,.40,.13,m if i%3!=1 else gun(),.028,6,(0,0,r.uniform(-.2,.2)))
    o=cyl(.02,-.10,1.62,.56,.18,m,.04,6,(pi/2,pi/6,.25));o=cyl(.02,-.10,1.62,.44,.22,glass(CIT,.7),.03,6,(pi/2,pi/6,.25));T=[(-.24,.22),(.24,.22),(.24,.10),(.07,.10),(.07,-.26),(-.07,-.26),(-.07,.10),(-.24,.10)];e=ext([T[::-1]],.10,dark(),.012,at=(.05,1.64),y=-.235);e.rotation_euler=(pi/2,0,.25)
def collector(m,t):
    G=mat('dome',color='#eef8ff',trans=1,rough=0,ior=1.08);lathe(smooth([(0,2.18),(.45,2.08),(.76,1.74),(.80,1.2),(.80,.16)],10),G);lathe([(0,.18),(.86,.18),(.90,.14),(.90,.06),(.86,.0),(0,0)],m);sph(0,0,2.24,.075,m)
    diamond(0,0,1.38,.36,gem('#7fe6ff',.2));diamond(-.36,-.12,.62,.27,gem(DN,.2),8,.5);diamond(.36,-.12,.62,.27,gem(UP,.2),8,.9);diamond(0,.28,.72,.27,gem(VIO,.25))
    cyl(0,0,.72,.03,.95,m)
def drip(m,t):
    for s in(-1,1):
        L=[(s*(.54+p),1.30+q) for p,q in loop([(-.40,.24),(0,.28),(.42,.24),(.40,-.10),(.18,-.32),(-.16,-.32),(-.38,-.10)],6)];L=L[::s];I=[(s*.54+(p-s*.54)*.83,1.30+(q-1.30)*.80) for p,q in L]
        ext([L,I[::-1]],.16,m,.035,y=-.3);ext([I],.05,mat('lens',color='#0b0d12',metal=.9,rough=.04,film=380,fior=1.7),.012,y=-.32);tube([(s*.95,-.3,1.46),(s*1.0,-.1,1.47),(s*.96,.55,1.42),(s*.92,.72,1.22)],.045,m)
    tube(smooth([(-.16,-.3,1.42),(0,-.34,1.50),(.16,-.3,1.42)],5),.05,m)
    for x,z,l in[(-.72,1.0,.38),(-.40,1.0,.18),(.52,1.0,.52),(.80,1.05,.20)]:tube([(x,-.3,z+.08),(x,-.3,z-l*.6),(x,-.3,z-l)],.045,m,taper=lambda k:.7+.6*k);sph(x,-.3,z-l,.075,m)
    cyl(0,.1,.55,.07,1.1,gun());box(0,-.1,1.22,.12,.5,.10,gun(),.03);cyl(0,0,.05,.5,.08,m,.02,6)
def cup(m,m2,z=0):
    lathe(smooth([(0,.10),(.42,.08),(.44,.16),(.20,.26),(.10,.44),(.12,.60),(.30,.72),(.58,.96),(.74,1.36),(.80,1.86)],8)+[(.84,1.90),(.80,1.93),(.75,1.90)]+smooth([(.73,1.82),(.66,1.36),(.50,1.02),(0,.86)],8),m,at=(0,0,z))
    for s in(-1,1):tube(smooth([(s*.74,0,1.70+z),(s*1.02,0,1.76+z),(s*1.16,0,1.48+z),(s*1.00,0,1.12+z),(s*.62,0,.98+z)],5),.055,m)
def champ(m,t):
    cup(m,m);lathe(smooth([(0,1.80),(.40,1.80),(.73,1.80)],3),glass('#4fdcff',.8));tor(0,0,.52,.15,.035,metal('G'),(0,0,0))
    ext([star(.34)],.10,metal('G'),.03,y=-.80,at=(0,1.40)).rotation_euler.rotate_axis('X',-.24)
    for i in range(7):a=i*tau/7;diamond(.76*cos(a),.76*sin(a),2.02,.10,gem('#7fe6ff',.4))
def golden(m,t):
    g=metal('G')
    def bar(x,y,z,r=0):
        bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=.5,radius2=.40,depth=.34,location=(x,y,z),rotation=(0,0,pi/4));o=act();bpy.ops.object.transform_apply(rotation=True,location=False);o.scale=(1.02,.62,1) ;o.rotation_euler=(0,0,r);fin(o,g,False,.03);
    for x in(-.74,0,.74):bar(x,0,.18)
    for x in(-.37,.37):bar(x,0,.53)
    bar(0,0,.88);diamond(0,-.02,1.72,.44,gem('#9be9ff',.18));
    for a in range(12):
        q=a*tau/12;tube([(cos(q)*.66,.1,1.66+sin(q)*.66),(cos(q)*(.86 if a%2 else 1.0),.1,1.66+sin(q)*(.86 if a%2 else 1.0))],.02,g)
def legend(m,t):
    diamond(0,0,1.44,.94,gem('#8f7bff',.22),10);
    for i in range(6):
        a=i*tau/6+.26;tube(smooth([(cos(a)*.16,sin(a)*.16,.10),(cos(a)*.30,sin(a)*.30,.62),(cos(a)*.86,sin(a)*.86,1.18),(cos(a)*.99,sin(a)*.99,1.42),(cos(a)*.88,sin(a)*.88,1.58)],5),.045,m,taper=lambda k:1.2-k*.5)
    lathe(smooth([(0,.0),(.46,.02),(.40,.12),(.18,.20),(.20,.42),(0,.44)],6),m)
def everything(m,t):
    ext([star(.86,.46)],.40,m,.09,at=(0,1.22));ext([star(.44,.46)],.56,glass(CIT,1.2),.04,at=(0,1.22))
    tor(0,0,1.22,1.05,.035,metal('G'),(1.25,.35,0));tor(0,0,1.22,1.12,.028,m,(1.25,-.45,0));tor(0,0,1.22,.98,.024,metal('B'),(.18,.1,0))
    for a,c,rx,ry,R in((.4,UP,1.25,.35,1.05),(2.6,DN,1.25,.35,1.05),(5.3,VIO,1.25,-.45,1.12),(3.5,'#ffd24a',1.25,-.45,1.12)):
        from mathutils import Euler;p=Euler((rx,ry,0)).to_matrix()@Vector((R*cos(a),R*sin(a),0));diamond(p.x,p.y,p.z+1.22+.04,.13,gem(c,.5))
    cyl(0,0,.18,.08,.42,m)
def spotter(m,t):
    a=.62;cx,cz=-.12,1.34;tor(cx,0,cz,.74,.085,m);cyl(cx,0,cz,.69,.07,mat('lens2',color='#f2fbff',trans=1,rough=0,ior=1.12),.02,96,(pi/2,0,0));tor(cx,-.02,cz,.655,.018,glow(VIO,3.5))
    candle(cx,1.10,1.60,.24,.93,1.82,glow(UP,1.8),m,-.02)
    d=(sin(a+.2),-cos(a+.2))
    def bar(r0,r1,w,mm):
        L=r1-r0;x=cx+d[0]*(r0+r1)/2;z=cz+d[1]*(r0+r1)/2;cyl(x,0,z,w,L,mm,.03,48,(0,math.atan2(d[0],d[1]),0))
    bar(.78,.98,.075,gun());bar(.94,1.58,.125,m);bar(1.05,1.12,.14,glow(VIO,3));bar(1.40,1.47,.14,glow(VIO,3))
    cyl(-.12,0,.26,.07,.66,gun())
def forger(m,t):
    # a fountain pen writing a fake ending
    r=.50;o=(.0,.34)
    def P(l):return [(o[0]+p*cos(r)+q*sin(r),o[1]-p*sin(r)+q*cos(r)) for p,q in l]
    ext([P(smooth([(0,0),(.10,.26),(.25,.56),(.21,.80)],6)+smooth([(-.21,.80),(-.25,.56),(-.10,.26)],6)[:]) ][::1],.13,m,.03);ext([P([(-.012,.05),(-.012,.50),(.012,.50),(.012,.05)])],.17,dark(),.003)
    q=P([(0,.52)])[0];cyl(q[0],0,q[1],.05,.18,dark(),.005,32,(pi/2,0,0))
    def seg(a,b,w,mm,w2=None):
        A=P([(0,a)])[0];B=P([(0,b)])[0];cyl((A[0]+B[0])/2,0,(A[1]+B[1])/2,w,b-a,mm,.02,64,(0,r,0),w2)
    seg(.76,.92,.24,gun(),.27);seg(.90,.97,.285,glow(VIO,3));seg(.96,1.62,.28,dark(),.29);seg(1.60,1.68,.31,m);seg(1.68,2.08,.29,m,.22);seg(1.12,1.20,.30,m);seg(1.36,1.40,.30,m)
    tube(smooth([(0,-.02,.32),(-.22,-.02,.22),(-.42,-.02,.62),(-.62,-.02,.42),(-.84,-.02,1.02),(-1.02,-.02,.86)],6),.042,glow(VIO,4))
    for x,a,b,c in((-.96,1.12,1.44,UP),(-.62,1.30,1.72,UP)):candle(x,a,b,.17,a-.12,b+.14,glass(c,.6),m,.10)
def notit(m,t):
    # a money bag with its fuse lit
    b=lathe(smooth([(0,.02),(.60,.03),(.84,.26),(.82,.66),(.58,1.06),(.30,1.32),(.24,1.42),(.30,1.52),(.46,1.72),(.40,1.76),(.18,1.62),(0,1.60)],10),m);tor(0,0,1.42,.26,.055,dark(),(0,0,0));tor(0,0,1.42,.29,.022,glow('#ff7a3d',4),(0,0,0))
    T=[(-.24,.22),(.24,.22),(.24,.10),(.07,.10),(.07,-.26),(-.07,-.26),(-.07,.10),(-.24,.10)];cyl(0,-.80,.52,.34,.16,dark(),.03,64,(pi/2,0,0));ext([T[::-1]],.08,glow('#ff7a3d',3),.012,y=-.93,at=(0,.52),sc=.8)
    tube(smooth([(0,0,1.60),(.04,0,1.86),(.22,-.02,2.02),(.42,-.04,1.98)],6),.030,gun());sph(.45,-.05,1.98,.075,glow('#ffe27a',16))
    for i in range(7):
        a=i*tau/7;tube([(.45+.12*cos(a),-.05,1.98+.12*sin(a)),(.45+(.30 if i%2 else .22)*cos(a),-.05,1.98+(.30 if i%2 else .22)*sin(a))],.014,glow('#ff9a3d',9))
def coins(n):
    def f(m,t):
        for i in range(n):
            c=cyl(.05*(-1)**i,0,.10+i*.20,.72,.17,metal('G') if i%2==0 else gun(),.04,6,(0,0,.12*i))
        z=n*.20+.62;o=cyl(0,-.05,z,.66,.20,metal('G'),.045,6,(pi/2,pi/6,.25));cyl(0,-.05,z,.52,.24,glass(CIT,.7),.03,6,(pi/2,pi/6,.25));T=[(-.28,.26),(.28,.26),(.28,.12),(.08,.12),(.08,-.30),(-.08,-.30),(-.08,.12),(-.28,.12)];e=ext([T[::-1]],.10,dark(),.012,at=(.04,z+.01),y=-.20);e.rotation_euler=(pi/2,0,.25)
    return f
def grand(m,t):
    # the Weekly Cup itself: tall gold cup, crossed candles on the bowl, laurel and a ring of gems
    p=smooth([(0,.04),(.52,.05),(.54,.14),(.30,.22),(.13,.38),(.17,.56),(.13,.66),(.30,.78),(.60,1.02),(.80,1.44),(.88,2.02)],10)+[(.94,2.06),(.95,2.12),(.90,2.14),(.84,2.10)]+smooth([(.80,2.0),(.72,1.44),(.52,1.08),(0,.92)],8);lathe(p,m)
    lathe(smooth([(0,2.00),(.40,2.00),(.795,1.985)],3),glass('#c79bff',1.0));tor(0,0,.57,.19,.04,gun(),(0,0,0));tor(0,0,1.93,.885,.022,glow(CIT,2.4),(0,0,0));tor(0,0,.80,.33,.022,glow('#ff9ad5',2.6),(0,0,0))
    for s in(-1,1):
        tube(smooth([(s*.80,0,1.84),(s*1.12,0,1.98),(s*1.34,0,1.70),(s*1.20,0,1.28),(s*.88,0,1.12),(s*.62,0,1.04)],6),.065,m);tube(smooth([(s*1.12,0,1.98),(s*1.28,0,2.12),(s*1.20,0,2.24),(s*1.10,0,2.17)],5),.042,m,taper=lambda k:1-.55*k);diamond(s*1.35,0,1.68,.11,gem('#8fe7ff',.5))
    for a in range(9):q=a*tau/9+.17;diamond(.925*cos(q),.925*sin(q),2.17,.075,gem([ '#ff9ad5','#8fe7ff',CIT][a%3],.5))
    ext([ngon(.46,6)],.10,dark(),.03,y=-.88,at=(0,1.52));ext([ngon(.47,6),ngon(.40,6)[::-1]],.16,m,.03,y=-.90,at=(0,1.52));cyl(0,-.70,1.52,.12,.3,m,.02,48,(pi/2,0,0))
    for s,c in((-1,UP),(1,DN)):
        for w,h,mm,d in((.125,.30,glow(c,1.7),.05),(.028,.52,metal('S'),.03)):box(0,-.955-.012*s,1.52,w,d,h,mm,.012,(0,s*.62,0))
def medal(tn,g):
    def f(m,t):
        mm=metal(tn);ext([ngon(1.0,6),ngon(.83,6)[::-1]],.34,mm,.06,at=(0,1.1));ext([ngon(.84,6)],.16,dark(),.03,at=(0,1.1));ext([ngon(.80,6),ngon(.765,6)[::-1]],.22,glow(g,2.2),.006,at=(0,1.1));b=set(bpy.data.objects);laurel(mm,.56,1.10,.19,-1.15,.95,7)
        for o in set(bpy.data.objects)-b:o.location.y-=.14
        ext([star(.40)],.30,mm,.05,at=(0,1.12),y=-.08);diamond(0,-.30,1.13,.13,gem(g,.5))
    return f
EX={'cup':(grand,'G'),'m1':(grand,'G'),'m2':(medal('S','#8fe7ff'),'S'),'m3':(medal('B','#ffb27a'),'B')}
ALL={'notit':(notit,'S'),'spotter':(spotter,'S'),'forger':(forger,'G'),'first':(first,'B'),'rookie':(rookie,'B'),'quiz':(quiz,'B'),'half':(half,'B'),'rival':(rival,'B'),'shop1':(shop1,'B'),'chest1':(chest1,'B'),'race1':(race1,'S'),'sharp':(sharp,'S'),'roll':(roll,'S'),'speed':(speed,'S'),'top10':(top10,'S'),'brain':(brain,'S'),'clock':(clock,'S'),'iron':(iron,'S'),'host':(host,'S'),'century':(century,'S'),'srank':(srank,'G'),'hot':(hot,'G'),'podium':(podium,'G'),'perfect':(perfect,'G'),'marathon':(marathon,'G'),'roller':(roller,'G'),'collector':(collector,'G'),'drip':(drip,'G'),'champ':(champ,'P'),'golden':(golden,'P'),'legend':(legend,'P'),'all':(everything,'P')}
for k in IDS or ALL:
    bare=k[:2]=='q-' or k in('m1','m2','m3') or k[0]=='c' and k[1:].isdigit();f,t=EX[k] if k in EX else (coins(int(k[1:])),'G') if bare and k[0]=='c' else ALL[k[2:] if bare else k];reset();bare or plinth(t);keep=set(bpy.data.objects);f(metal(t),t)
    e=bpy.data.objects.new('turn',None);bpy.context.collection.objects.link(e);e.rotation_euler=(0,0,-.30)
    for o in list(bpy.data.objects):
        if o not in keep and o is not e and o.parent is None:o.parent=e
    area((-3.4,-4.2,4.6),(0,0,.9),2.6,3.4,420,'#fff4e6');area((4.2,-1.6,2.4),(0,0,.9),.7,4.2,330,'#dfe9ff');area((-3.6,2.8,2.2),(0,0,.9),.8,4.2,420,TIER[t][1]);area((2.8,3.4,3.2),(0,0,1.0),.8,3.4,380,'#ffffff');area((0,-5.5,3.2),(0,0,.9),4.5,.6,70,'#ffffff');area((0,.2,6),(0,0,0),2.6,2.6,170,'#ffffff')
    c=bpy.data.cameras.new('c');c.lens=78;co=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(co);co.location=(0,-8.9,2.45);co.rotation_euler=(Vector((0,0,.70))-co.location).to_track_quat('-Z','Y').to_euler();s=bpy.context.scene;s.camera=co;
    if k=='cup':c.lens=74;s.render.resolution_y=int(SZ*1.2);co.rotation_euler=(Vector((0,0,.80))-co.location).to_track_quat('-Z','Y').to_euler()
    if k=='m1':c.lens=92
    if bare:
        s.render.resolution_y=SZ;n=int(k[1:]) if k[0]=='c' and k!='cup' else 0;tz=(n*.2+1.28)/2 if n else 1.10;co.location=(0,-8.9,2.45);co.rotation_euler=(Vector((0,0,tz))-co.location).to_track_quat('-Z','Y').to_euler();c.lens=112 if n else 88 if k=='m1' else 108
    s.render.filepath=f'{OUT}/{k}.png';bpy.ops.render.render(write_still=True)
