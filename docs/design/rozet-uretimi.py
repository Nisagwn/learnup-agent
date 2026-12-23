# Profil rafındaki rozet eşyaları. python rozet.py PX [id...]  (agac-kit.glb aynı klasörde)
import bpy,bmesh,math,sys
from mathutils import Matrix,Vector
PX=int(sys.argv[1]);IST=sys.argv[2:]
def srgb(h):return tuple((int(h[i:i+2],16)/255)**2.2 for i in(0,2,4))+(1,)
def mat(h,r=.6,e=0,met=0,c=None):
    m=bpy.data.materials.new(h);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=srgb(h);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=met
    if e:b.inputs['Emission Color'].default_value=srgb(c or h);b.inputs['Emission Strength'].default_value=e
    return m
def ekle(m):o=bpy.context.object;o.data.materials.append(m);return o
def yum(o):
    for f in o.data.polygons:f.use_smooth=True
    return o
def cyl(r1,r2,h,z,m,x=0,y=0,rot=(0,0,0),v=40,s=False):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r1,radius2=r2,depth=h,location=(x,y,z),rotation=rot);o=ekle(m)
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    b=o.modifiers.new('b','BEVEL');b.width=.015;b.segments=2;b.limit_method='ANGLE';return o
def box(w,d,h,x,y,z,m,rz=0,rx=0,b=.03):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z),rotation=(rx,0,rz));o=ekle(m);o.scale=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);q=o.modifiers.new('b','BEVEL');q.width=b;q.segments=3;return o
def kure(r,x,y,z,m,s=(1,1,1)):bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,radius=r,location=(x,y,z));o=yum(ekle(m));o.scale=s;return o
def hal(R,r,x,y,z,m,rot=(math.pi/2,0,0)):bpy.ops.mesh.primitive_torus_add(location=(x,y,z),rotation=rot,major_radius=R,minor_radius=r,major_segments=48,minor_segments=14);return yum(ekle(m))
def tornala(pr,m,n=56):  # profil (r,z) döndür
    b=bmesh.new();L=[[b.verts.new((math.cos(i/n*6.28319)*r,math.sin(i/n*6.28319)*r,z)) for i in range(n)] for r,z in pr]
    for A,B in zip(L,L[1:]):
        for i in range(n):b.faces.new((A[i],A[(i+1)%n],B[(i+1)%n],B[i]))
    b.faces.new(L[0][::-1]);b.faces.new(L[-1]);bmesh.ops.recalc_face_normals(b,faces=b.faces);me=bpy.data.meshes.new('t');b.to_mesh(me);b.free();me.materials.append(m)
    for f in me.polygons:f.use_smooth=len(f.vertices)==4
    o=bpy.data.objects.new('t',me);bpy.context.collection.objects.link(o);return o
def yildiz(R,r,d,x,y,z,m,n=5):
    b=bmesh.new();P=[(math.sin(i*math.pi/n)*(R if i%2==0 else r),math.cos(i*math.pi/n)*(R if i%2==0 else r)) for i in range(2*n)];V=[b.verts.new((p[0],0,p[1])) for p in P];on=b.verts.new((0,-d,0));ar=b.verts.new((0,d,0))
    for i in range(2*n):b.faces.new((V[i],V[(i+1)%(2*n)],on));b.faces.new((V[(i+1)%(2*n)],V[i],ar))
    bmesh.ops.recalc_face_normals(b,faces=b.faces);me=bpy.data.meshes.new('y');b.to_mesh(me);b.free();me.materials.append(m);o=bpy.data.objects.new('y',me);o.location=(x,y,z);bpy.context.collection.objects.link(o);return o
def isik(p,e,c=(1,.6,.25),s=.12):
    l=bpy.data.lights.new('l','POINT');l.energy=e;l.color=c;l.shadow_soft_size=s;o=bpy.data.objects.new('l',l);o.location=p;bpy.context.collection.objects.link(o)
def alev(x,y,z,s):
    o=kure(.13*s,x,y,z,mat('ff9a2e',.5,1.15,0,'ff7a18'),(1,1,1.7));me=o.data
    for v in me.vertices:
        t=max(0,v.co.z/.13/s);v.co.x*=1-.8*t;v.co.y*=1-.8*t
    kure(.065*s,x,y-.04*s,z-.05*s,mat('ffe28a',.5,1.5,0,'ffc850'),(1,1,1.6));isik((x,y-.25*s,z+.05),7*s)
AL=lambda:mat('f0b43a',.28,0,.75);GU=lambda:mat('d6dde2',.25,0,.75);BR=lambda:mat('c97f4a',.32,0,.7);AH=lambda:mat('7a4a2a',.65)
def mum(x,y,h,r=.2):tornala([(r*1.0,.06),(r,.06+h),(r*.7,.05+h),(r*.2,.03+h)],mat('fff1d6',.55)).location=(x,y,0);cyl(r*1.7,r*1.5,.07,.035,BR(),x,y);cyl(.012,.012,.12,h+.1,mat('3a2a20'),x,y,v=8);alev(x,y,h+.27,1)
def kaide():box(.95,.6,.16,0,0,.08,AH())
def madalya(m,h):
    kaide();cyl(.42,.42,.09,.72,m,rot=(math.pi/2,0,0),v=64);hal(.42,.035,0,0,.72,m);yildiz(.27,.12,.1,0,-.05,.72,mat('fff3d2',.4) if h else m);box(.3,.1,.18,0,0,.23,AH())
def saksi(tur,boy,renk,isi=0):
    tornala([(.3,0),(.42,.44),(.47,.44),(.47,.56),(.4,.56),(.38,.5),(.05,.48)],mat('d4694a',.75))
    bpy.ops.import_scene.gltf(filepath='./agac-kit.glb')
    for o in list(bpy.data.objects):
        if o.type=='MESH' and o.parent and o.parent.name[:2] in('A_','S_','D_'):
            if o.parent.name!=tur:bpy.data.objects.remove(o);continue
            me=o.data;me.transform(o.matrix_world);o.parent=None;o.matrix_world=Matrix.Identity(4);H=max(v.co.z for v in me.vertices);o.scale=(boy/H,)*3;o.location=(0,0,.46);cx=sum(v.co.x for v in me.vertices)/len(me.vertices)*boy/H
            for m in me.materials:
                if 'Leaves' in m.name:
                    b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');s=b.inputs['Base Color'];l=s.links[0].from_socket if s.links else None;nt=m.node_tree;g=nt.nodes.new('ShaderNodeRGBToBW');q=nt.nodes.new('ShaderNodeMath');q.operation='MULTIPLY_ADD';q.inputs[1].default_value=2;q.inputs[2].default_value=.9;x=nt.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;x.inputs[7].default_value=srgb(renk)
                    if l:nt.links.new(l,g.inputs[0])
                    nt.links.new(g.outputs[0],q.inputs[0]);nt.links.new(q.outputs[0],x.inputs[6]);nt.links.new(x.outputs[2],s);nt.links.new(x.outputs[2],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.2+isi
def e(id):
    if id=='streak_3':mum(0,0,.5,.24)
    if id=='streak_7':mum(-.3,.05,.78);mum(.28,-.05,.42)
    if id=='streak_30':
        w=mat('4a2f1c',.6);cyl(.34,.38,.1,.05,w);cyl(.3,.12,.14,1.12,w);hal(.13,.02,0,0,1.27,w);cyl(.27,.27,.86,.6,mat('ffe0a0',.2,.0));o=bpy.context.object;o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=.9;alev(0,0,.45,1.7)
        for k in range(4):t=k*math.pi/2+.4;cyl(.025,.025,.95,.6,w,math.cos(t)*.31,math.sin(t)*.31,v=10)
    if id=='streak_100':
        tornala([(.34,0),(.3,.08),(.1,.14),(.09,.52),(.2,.6),(.5,.82),(.52,.88),(.42,.86),(.1,.78)],AL());alev(0,.05,1.14,2.1);alev(-.24,-.05,1.02,1.3);alev(.24,-.05,1.02,1.3)
    if id=='solved_25':
        tornala([(.28,0),(.31,.62),(.27,.62),(.25,.08)],mat('3f8fa3',.6))
        for x,a,c,h in((-.1,-.16,ALT,1.15),(.09,.13,'e86f51',1.25),(.0,.03,'7f9d57',1.0)):
            R=Matrix.Translation((x,0,.1))@Matrix.Rotation(a,4,'Y');z=(R@Vector((0,0,h/2)));cyl(.055,.055,h,z.z,mat(c,.5),z.x,0,(0,a,0),v=6);z=R@Vector((0,0,h+.07));cyl(.055,.008,.14,z.z,mat('f2d9b0'),z.x,0,(0,a,0),v=6)
    if id=='solved_100':
        for i,(c,r,w) in enumerate((('2f6f7d',.08,1.1),('e86f51',-.12,1.0),(ALT,.16,.95))):
            z=.13+i*.26;box(w,.72,.24,0,0,z,mat(c,.65),r,b=.02);box(w-.05,.72,.17,.05*math.cos(r),-.02,z,mat('fff3dc',.9),r,b=.01)
        kure(.17,0,-.05,.95,mat('d8432f',.35),(1,1,.92));cyl(.012,.012,.1,1.13,AH(),0,-.05,v=8)
    if id=='solved_500':
        tornala([(.34,0),(.34,.12),(.26,.14),(.08,.24),(.07,.44),(.14,.52),(.36,.68),(.43,1.16),(.39,1.16),(.3,.72),(.05,.6)],AL())
        for d in(-1,1):hal(.2,.035,d*.46,0,.9,AL())
        yildiz(.15,.065,.06,0,-.41,.92,mat('fff3d2',.35))
    if id=='level_3':madalya(BR(),0)
    if id=='level_5':madalya(GU(),0)
    if id=='level_8':
        kure(.5,0,0,.2,mat('8c3a4a',.95),(1.05,.8,.42));n=48;b=bmesh.new();L=[]
        for i in range(n):
            a=i/n*6.28319;t=abs(((i/n*6)%1)-.5)*2;h=.95+.3*t**1.4;L.append((b.verts.new((math.cos(a)*.36,math.sin(a)*.36,.38)),b.verts.new((math.cos(a)*.42,math.sin(a)*.42,h))))
        for i in range(n):A,B=L[i],L[(i+1)%n];b.faces.new((A[0],B[0],B[1],A[1]))
        me=bpy.data.meshes.new('c');b.to_mesh(me);b.free();me.materials.append(AL());o=bpy.data.objects.new('c',me);s=o.modifiers.new('s','SOLIDIFY');s.thickness=.04;bpy.context.collection.objects.link(o);yum(o);hal(.37,.045,0,0,.41,AL(),(0,0,0))
        for i in range(6):a=i/6*6.28319;kure(.055,math.cos(a)*.42,math.sin(a)*.42,1.28,mat(('d8432f','3f8fa3')[i%2],.2))
    if id=='mastery_80':  # dürbün
        t=mat('2f6f7d',.4);w=AL();R=.42
        def boru(r1,r2,h,s,m):p=Matrix.Rotation(-1.05,4,'Y')@Vector((0,0,s));cyl(r1,r2,h,.88+p.z,m,p.x,0,(0,-1.05,0))
        boru(.15,.15,.5,-.28,t);boru(.18,.18,.5,.18,t);boru(.21,.21,.08,.44,w);boru(.17,.17,.06,-.06,w);boru(.12,.12,.12,-.56,w)
        for a in(.5,2.6,4.7):
            u=Vector((math.cos(a)*.42,math.sin(a)*.42,0));v=Vector((0,0,.78))-u;m=u+v/2;o=cyl(.035,.028,v.length,m.z,AH(),m.x,m.y,v=12);o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    if id=='mastery_100':kaide();cyl(.035,.03,.3,.28,AL());yildiz(.52,.23,.2,0,0,.86,mat('ffc94a',.3,.28,0,'ffb030'));isik((0,-.7,.9),9,(1,.75,.35))
    if id=='bloom_80':saksi('A_sogut',1.25,'86c43e')
    if id=='phoenix':saksi('A_isik_agaci',1.45,'ff8a4a',.35);isik((.1,-.7,1.3),10,(1,.55,.25))
ALT='f2b93e'
HEP=['streak_3','streak_7','streak_30','streak_100','solved_25','solved_100','solved_500','level_3','level_5','level_8','mastery_80','mastery_100','bloom_80','phoenix']
for id in IST or HEP:
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=64;C.use_denoising=True;C.max_bounces=5;S.render.film_transparent=True;S.view_settings.view_transform='Standard';S.render.image_settings.color_mode='RGBA'
    W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.85,.9,.85,1);W.node_tree.nodes['Background'].inputs[1].default_value=.55
    e(id)
    for p,en,c,sz in(((-2.4,-3,4),190,(1,.88,.7),1.5),((3,-1,2),45,(.6,.85,1),2)):
        l=bpy.data.lights.new('l','AREA');l.energy=en;l.color=c;l.size=sz;o=bpy.data.objects.new('l',l);o.location=p;o.rotation_euler=(Vector((0,0,.6))-Vector(p)).to_track_quat('-Z','Y').to_euler();S.collection.objects.link(o)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=2.1;q=bpy.data.objects.new('c',c);a=math.radians(9);q.location=(0,-10*math.cos(a),.93+10*math.sin(a));q.rotation_euler=(math.pi/2-a,0,0);S.collection.objects.link(q);S.camera=q
    S.render.resolution_x=S.render.resolution_y=PX;S.render.filepath=f'./c/r_{id}.png';bpy.ops.render.render(write_still=True)
