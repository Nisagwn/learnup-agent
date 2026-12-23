# Konular ve Plan adalarının üretimi (bpy 4.5). Aynı klasörde meshopt'suz agac-kit.glb ve ornek-kit.glb ister.
# Çalıştır: python ada-uretimi.py 880 mat fiz ... | 460 u00..u23 | 520 g0 g1 g2 | 1000 sinav  (çıktı: ./c/*.png)
import bpy,bmesh,math,random,sys
from mathutils import Vector,noise,Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in('agac-kit','ornek-kit'):bpy.ops.import_scene.gltf(filepath=f'./{f}.glb')
for m in bpy.data.materials:
    for n in m.node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED':n.inputs['Emission Strength'].default_value=0
SRC={}
for o in list(bpy.data.objects):
    if o.type=='MESH':
        k=o.parent.name if o.parent else o.name
        me=o.data.copy();me.transform(o.matrix_world);SRC[k]=me
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
S=bpy.context.scene;S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=40;C.use_denoising=True;C.max_bounces=4;C.transparent_max_bounces=12;C.use_adaptive_sampling=True
S.render.film_transparent=True;S.view_settings.view_transform='Standard';S.render.image_settings.color_mode='RGBA'
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.52,.72,.85,1);W.node_tree.nodes['Background'].inputs[1].default_value=.75
def sun(r,e,c,a=.06):
    l=bpy.data.lights.new('s','SUN');l.energy=e;l.color=c;l.angle=a;o=bpy.data.objects.new('s',l);o.rotation_euler=r;S.collection.objects.link(o)
sun((math.radians(48),0,math.radians(-52)),4.2,(1,.88,.68));sun((math.radians(105),0,math.radians(120)),.9,(1,.7,.55),.5)
def srgb(h):return tuple((int(h[i:i+2],16)/255)**2.2 for i in(0,2,4))+(1,)
MM={}
def mat(h,ruf=.85,emit=0,var=0):
    k=(h,ruf,emit,var)
    if k in MM:return MM[k]
    m=bpy.data.materials.new(h);m.use_nodes=True;n=m.node_tree;b=n.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=srgb(h);b.inputs['Roughness'].default_value=ruf
    if var:
        t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=var;r=n.nodes.new('ShaderNodeValToRGB');c=srgb(h);r.color_ramp.elements[0].position=.35;r.color_ramp.elements[1].position=.68
        r.color_ramp.elements[0].color=tuple(x*.66 for x in c[:3])+(1,);r.color_ramp.elements[1].color=tuple(min(1,x*1.3) for x in c[:3])+(1,)
        n.links.new(t.outputs[0],r.inputs[0]);n.links.new(r.outputs[0],b.inputs['Base Color'])
    if emit:b.inputs['Emission Color'].default_value=srgb(h);b.inputs['Emission Strength'].default_value=emit
    MM[k]=m;return m
def koy(me,x,y,z,s=1,r=0,mats=None):
    o=bpy.data.objects.new('o',me);o.location=(x,y,z);o.scale=(s,)*3 if not isinstance(s,tuple) else s;o.rotation_euler=(0,0,r) if not isinstance(r,tuple) else r
    G.objects.link(o)
    if mats:
        for i,m in enumerate(mats):o.material_slots[i].link='OBJECT';o.material_slots[i].material=m
    return o
def yaprak(me,h,guc=1.25):  # yaprak dokusunu renge boya
    out=[]
    for m in me.materials:
        if ('Leaves' in m.name or 'Grass' in m.name) and h or 'Flowers' in m.name:
            if 'Flowers' in m.name:h=random.choice(['ffd15c','ff9fb8','fff2d8','c9a6f2'])
            k=m.name+h
            if k not in MM:
                n=m.copy();b=next(x for x in n.node_tree.nodes if x.type=='BSDF_PRINCIPLED');s=b.inputs['Base Color'];mx=n.node_tree.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MIX';mx.inputs[0].default_value=.94
                if s.links:n.node_tree.links.new(s.links[0].from_socket,mx.inputs[6])
                # parlaklığı koru: dokunun değeriyle çarpılmış renk
                bw=n.node_tree.nodes.new('ShaderNodeRGBToBW');ml=n.node_tree.nodes.new('ShaderNodeMix');ml.data_type='RGBA';ml.blend_type='MULTIPLY';ml.inputs[0].default_value=1;ml.clamp_result=False;ml.inputs[7].default_value=srgb(h)
                g=n.node_tree.nodes.new('ShaderNodeMath');g.operation='MULTIPLY_ADD';g.inputs[1].default_value=2.2*(guc);g.inputs[2].default_value=.95*(guc)
                if s.links:n.node_tree.links.new(s.links[0].from_socket,bw.inputs[0])
                n.node_tree.links.new(bw.outputs[0],g.inputs[0]);n.node_tree.links.new(g.outputs[0],ml.inputs[6]);n.node_tree.links.new(ml.outputs[2],mx.inputs[7]);n.node_tree.links.new(mx.outputs[2],s);n.node_tree.links.new(mx.outputs[2],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=.2;MM[k]=n
            out.append(MM[k])
        else:out.append(m)
    return out
def agac(k,h,x,y,renk,r=0):
    me=SRC[k];b=max(v.co.z for v in me.vertices);koy(me,x,y,yuk(x,y)-.06,h/b,r,yaprak(me,renk))
def mesh(fn,m,smooth=False):
    b=bmesh.new();fn(b);me=bpy.data.meshes.new('m');
    if smooth:
        for f in b.faces:f.smooth=True
    b.to_mesh(me);b.free();me.materials.append(m);return me
cube=lambda m:mesh(lambda b:(bmesh.ops.create_cube(b,size=1),bmesh.ops.bevel(b,geom=b.edges[:],offset=.05,segments=2,affect='EDGES')),m)
cyl=lambda m,r1=.5,r2=.5,n=20:mesh(lambda b:bmesh.ops.create_cone(b,cap_ends=True,segments=n,radius1=r1,radius2=r2,depth=1),m,False)
kure=lambda m,r=.5,s=3:mesh(lambda b:bmesh.ops.create_icosphere(b,subdivisions=s,radius=r),m,True)
SEED=0;R=3.4;OT=1
def kenar(a):  # adanın açıya göre yarıçapı
    p=Vector((math.cos(a)*1.1+SEED*7.3,math.sin(a)*1.1,SEED*1.7));return R*(1+.16*noise.noise(p)+.05*noise.noise(p*3.1))
def yuk(x,y):
    d=math.hypot(x,y)/kenar(math.atan2(y,x));return .34*(1-d*d)+.07*noise.noise(Vector((x*.7+SEED,y*.7,3)))*(1-d)
def ada(der=1.0,cim='7fb548'):
    n=72;b=bmesh.new()
    def halka(rf,zf):return [b.verts.new((math.cos(2*math.pi*i/n)*rf(2*math.pi*i/n),math.sin(2*math.pi*i/n)*rf(2*math.pi*i/n),zf(2*math.pi*i/n))) for i in range(n)]
    ust=[halka(lambda a,t=t:kenar(a)*t,lambda a,t=t:yuk(math.cos(a)*kenar(a)*t,math.sin(a)*kenar(a)*t)) for t in(.12,.3,.5,.7,.85,.95,1.0)]
    fs=lambda A,B,m,sm:[(lambda f:(setattr(f,'material_index',m),setattr(f,'smooth',sm)))(b.faces.new((A[i],B[i],B[(i+1)%n],A[(i+1)%n]))) for i in range(n)]
    c=b.verts.new((0,0,yuk(0,0)))
    for i in range(n):f=b.faces.new((c,ust[0][i],ust[0][(i+1)%n]));f.smooth=True
    for A,B in zip(ust,ust[1:]):fs(A,B,0,True)
    # çim saçağı
    nz=lambda a,z,s:noise.noise(Vector((math.cos(a)*s+SEED*3,math.sin(a)*s,z)))
    e=halka(lambda a:kenar(a)*1.025,lambda a:-.13-.12*abs(nz(a,1,9)));fs(ust[-1],e,0,True)
    t0=halka(lambda a:kenar(a)*.965,lambda a:-.2);fs(e,t0,1,False);pr=t0
    prof=[(.94,-.5,1),(.86,-.85,1),(.80,-1.05,2),(.66,-1.6,2),(.52,-2.15,2),(.36,-2.75,2),(.2,-3.4,2),(.07,-4.0,2)]
    for j,(rr,z,m) in enumerate(prof):
        h=halka(lambda a:kenar(a)*rr*(1+.2*nz(a,j*.8,2.4)+.13*nz(a,j*2.1,6)),lambda a:z*der*(1+.17*nz(a,j+9,2)));fs(pr,h,m,False);pr=h
    f=b.faces.new(pr);f.material_index=2
    bmesh.ops.recalc_face_normals(b,faces=b.faces);me=bpy.data.meshes.new('ada');b.to_mesh(me);b.free()
    for m in(mat(cim,.95,0,1.3),mat('a86a3c',.95,0,3),mat('c09a7c',.9,0,1.1)):me.materials.append(m)
    G.objects.link(bpy.data.objects.new('ada',me))
    rk=mat('b8957a',.9,0,1.5)
    for i in range(4):  # altında asılı kopuk taşlar
        a=random.random()*6.28;r=random.uniform(.5,1.7)*R/3.4;t=mesh(lambda b:bmesh.ops.create_icosphere(b,subdivisions=1,radius=.5),rk);koy(t,math.cos(a)*r,math.sin(a)*r,-(3.3+random.random()*1.2)*der,random.uniform(.25,.6)*R/3.4,(random.random()*3,random.random()*3,0))
YASAK=[]
def bitki(n=60,cicek=1):
    ot=['P_Grass_Common_Short','P_Grass_Wispy_Short','P_Grass_Common_Tall','P_Clover_1','P_Plant_7']
    for i in range(n):
        a=random.random()*6.28;r=kenar(a)*math.sqrt(random.random())*.95;x,y=math.cos(a)*r,math.sin(a)*r
        if any(math.hypot(x-X,y-Y)<q for X,Y,q in YASAK):continue
        k=random.choice(ot);koy(SRC[k],x,y,yuk(x,y)-.02,random.uniform(.2,.34)*OT,random.random()*6,yaprak(SRC[k],random.choice(['7fbf3f','93c94a','6aad3c'])))
    for i in range(int(10*cicek)):
        a=random.random()*6.28;r=kenar(a)*random.uniform(.45,.93);x,y=math.cos(a)*r,math.sin(a)*r
        if any(math.hypot(x-X,y-Y)<q for X,Y,q in YASAK):continue
        k=random.choice(['P_Flower_3_Single','P_Flower_4_Single']);koy(SRC[k],x,y,yuk(x,y),random.uniform(.26,.38)*OT,random.random()*6,yaprak(SRC[k],'7fbf3f'))
def tas(x,y,s=1,h='9b948c'):koy(mesh(lambda b:bmesh.ops.create_icosphere(b,subdivisions=1,radius=.5),mat(h,.9,0,2)),x,y,yuk(x,y)+.1*s,(s,s*.8,s*.65),(random.random(),random.random(),random.random()*3))
ALTIN='f2b93e';MERMER='efe6d6'
# ---- ders eşyaları (ön sol tarafta durur, kamera -y'den bakar) ----
def e_mat():
    YASAK.append((-1.5,-1.5,1.1));koy(cube(mat('e86f51',.5)),-1.95,-1.3,yuk(-1.95,-1.3)+.42,.85,.5);koy(kure(mat(ALTIN,.35)),-1.0,-1.9,yuk(-1,-1.9)+.38,.8)
    koy(mesh(lambda b:bmesh.ops.create_cone(b,segments=4,radius1=.55,radius2=0,depth=1),mat('3f8fa3',.5)),-.75,-.95,yuk(-.75,-.95)+.5,1,.3)
def e_fiz():  # sarkaç
    YASAK.append((-1.3,-1.4,1.2));w=mat('8b5a33',.7);x0,y0=-1.3,-1.4;z=yuk(x0,y0)
    for d in(-1,1):koy(cyl(w,.07,.06,10),x0+d*.95,y0,z+.95,(1,1,2.1),(0,-d*.16,0))
    koy(cyl(w,.07,.07,10),x0,y0,z+1.95,(1,1,1.75),(0,math.pi/2,0))
    for i,(d,q) in enumerate([(-.42,.55),(-.12,0),(.18,0),(.48,0)]):
        L=1.25;px=x0+d;koy(cyl(mat('3a3026'),.012,.012,6),px-math.sin(q)*L/2,y0,z+1.93-math.cos(q)*L/2,(1,1,L),(0,q,0));koy(kure(mat(ALTIN if i==0 else 'c9d3d6',.18)),px-math.sin(q)*L,y0,z+1.93-math.cos(q)*L,.3)
def e_kim():
    YASAK.append((-1.4,-1.4,1.1))
    for i,(x,y,s,c) in enumerate([(-1.5,-1.3,1.5,'7fe3e0'),(-1.05,-1.6,1.0,'a7f0dd'),(-1.95,-1.65,.85,'c6a5f2'),(-1.15,-1.05,.8,'8fd0f5'),(-.6,-1.95,.6,'c6a5f2')]):
        def f(b):
            bmesh.ops.create_cone(b,segments=6,radius1=.2,radius2=.24,depth=.7);r=bmesh.ops.create_cone(b,segments=6,radius1=.24,radius2=0,depth=.4);bmesh.ops.translate(b,verts=r['verts'],vec=(0,0,.55))
        koy(mesh(f,mat(c,.15,.55)),x,y,yuk(x,y)+.3*s,s,(random.uniform(-.3,.3),random.uniform(-.35,.35),0))
def golet(x=-1.35,y=-1.35,r=1.0,sel=True):
    YASAK.append((x,y,r+.15));su=mat('58b7c9',.06)
    koy(cyl(su,1,1,40),x,y,yuk(x,y)+.03,(r,r*.72,.08))
    for i in range(16):
        a=i/16*6.28
        if sel and abs(a-4.3)<.45:continue
        tas(x+math.cos(a)*r*1.02,y+math.sin(a)*r*.75,random.uniform(.24,.42))
    if sel:
        a=4.35;ex,ey=x+math.cos(a)*r*.6,y+math.sin(a)*r*.6
        def f(b):
            pts=[(0,0,.05),(0,-.75,.0),(0,-1.25,-.12),(0,-1.45,-.6),(0,-1.5,-1.6),(0,-1.5,-2.7)];w=[.3,.3,.3,.3,.27,.16];L=[]
            for (px,py,pz),q in zip(pts,w):L.append([b.verts.new((d*q+px,py,pz)) for d in(-1,-.4,.4,1)])
            for A,B in zip(L,L[1:]):
                for i in range(3):b.faces.new((A[i],A[i+1],B[i+1],B[i]))
        koy(mesh(f,mat('b9e8ee',.2,.15),True),ex,ey,yuk(x,y)+.03,1)
def e_bio():
    golet();
    for x,y,s in[(.5,-2.2,1.0),(.85,-1.9,.7),(.15,-2.5,.6)]:koy(SRC['D_mantar'],x,y,yuk(x,y),s,random.random()*6)
def kitap(x,y,s,rz,h='c8553d'):
    def sayfa(b):
        for d in(-1,1):
            L=[[b.verts.new((d*(i/8)*1.0,yy,.16*math.sin(i/8*math.pi*.9)+.1)) for yy in(-.65,.65)] for i in range(9)]
            for A,B in zip(L,L[1:]):b.faces.new((A[0],B[0],B[1],A[1]) if d>0 else (A[1],B[1],B[0],A[0]))
    z=yuk(x,y)+.12;koy(mesh(sayfa,mat('fff6e6',.9),True),x,y,z+.05,s,(.38,0,rz));koy(cube(mat(h,.7)),x,y,z+.05,(s*2.15,s*1.42,.09),(.38,0,rz))
    for d in(-1,1):
        for i in range(5):
            o=koy(cube(mat('8a7a66')),0,0,0,1);M=Matrix.Translation((x,y,z+.05))@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(.38,4,'X')@Matrix.Scale(s,4)@Matrix.Translation((d*.52,.42-i*.2,.262))@Matrix.Diagonal((.62 if i<4 else .4,.035,.012,1));o.matrix_world=M
def e_trk():YASAK.append((-1.3,-1.6,1.25));kitap(-1.3,-1.6,.85,.25)
def e_ede():
    YASAK.append((-1.3,-1.4,1.1));z=yuk(-1.4,-1.4)
    for i,(c,r) in enumerate([('2f6f7d',.2),('c8553d',-.15),(ALTIN,.35),('56744a',.05)]):
        koy(cube(mat(c,.7)),-1.4,-1.4,z+.17+i*.3,(1.5-i*.1,1.05-i*.05,.27),r);koy(cube(mat('fff3dc')),-1.4+math.cos(r)*.05,-1.42,z+.17+i*.3,(1.46-i*.1,1.06-i*.05,.17),r)
def sutun(x,y,h,kir=False):
    m=mat(MERMER,.7,0,3);z=yuk(x,y);koy(cube(m),x,y,z+.08,(.62,.62,.18),0);koy(cyl(m,.21,.18,14),x,y,z+.15+h/2,(1,1,h))
    if not kir:koy(cube(m),x,y,z+h+.2,(.56,.56,.15))
def e_tar():
    YASAK.append((-1.4,-1.4,1.3));sutun(-2.1,-.95,2.0);sutun(-1.15,-1.35,2.0);sutun(-.2,-1.75,1.0,True);m=mat(MERMER,.7,0,3)
    a=math.atan2(-.4,.95);koy(cube(m),-1.62,-1.15,yuk(-1.6,-1.1)+2.42,(1.65,.5,.24),a);koy(cyl(m,.2,.2,14),-1.3,-2.35,yuk(-1.3,-2.35)+.2,(1,1,.9),(math.pi/2,0,1.2))
def e_ink():
    YASAK.append((-1.3,-1.5,1.2));m=mat(MERMER,.7,0,3);z=yuk(-1.3,-1.5)
    for i in range(3):koy(cube(m),-1.3,-1.5,z+.08+i*.2,(1.9-i*.45,1.5-i*.4,.22),.3)
    koy(cyl(mat('8b5a33'),.09,.16,12),-1.3,-1.5,z+1.05,(1,1,.95));koy(cyl(mat(ALTIN,.3),.17,.3,14),-1.3,-1.5,z+1.6,(1,1,.25))
    koy(mesh(lambda b:(bmesh.ops.create_icosphere(b,subdivisions=3,radius=.3),[setattr(v.co,'z',v.co.z*(1+max(0,v.co.z)*5)) for v in b.verts],[setattr(v.co,'x',v.co.x*(1-max(0,v.co.z)*.75)) for v in b.verts],[setattr(v.co,'y',v.co.y*(1-max(0,v.co.z)*.75)) for v in b.verts]),mat('ff9d2e',.5,2.2),True),-1.3,-1.5,z+1.9,.85)
def e_cog():
    for x,y,s,h in[(.7,.7,1.75,3.9),(-.75,.5,1.35,2.8),(1.75,.1,1.0,2.0)]:
        def f(b):
            n=14;L=[]
            for j in range(9):
                t=j/8;L.append([b.verts.new((math.cos(i/n*6.283)*s*(1-t)**.85*(1+.28*noise.noise(Vector((i*.9,j*.6,x*5)))),math.sin(i/n*6.283)*s*(1-t)**.85*(1+.28*noise.noise(Vector((i*.9+4,j*.6,x*5)))),t*h*(1+.0*i))) for i in range(n)])
            for j,(A,B) in enumerate(zip(L,L[1:])):
                for i in range(n):f=b.faces.new((A[i],A[(i+1)%n],B[(i+1)%n],B[i]));f.material_index=1 if j>=5 or(j==4 and i%3==0) else 0
            bmesh.ops.remove_doubles(b,verts=b.verts,dist=.001)
        me=mesh(f,mat('7d8a86',.9,0,1.2));me.materials.append(mat('fbfdff',.6));koy(me,x,y,yuk(x,y)-.12)
    golet(-1.2,-1.6,.95)
def e_fel():
    YASAK.append((-1.4,-1.3,1.4))
    for i in range(7):
        a=i/7*6.28+.4;x,y=-1.4+math.cos(a)*1.05,-1.35+math.sin(a)*.75;koy(cube(mat('a9a39a',.9,0,2)),x,y,yuk(x,y)+.42,(.34,.25,random.uniform(.8,1.25)),(random.uniform(-.08,.08),random.uniform(-.08,.08),a))
    koy(kure(mat(ALTIN,.4,.4)),-1.4,-1.35,yuk(-1.4,-1.35)+.3,.42)
def e_din():
    YASAK.append((-1.3,-1.5,1.3));w=mat('5b3a22')
    for x,y,h in[(-2.1,-1.1,1.5),(-1.3,-1.75,1.2),(-.4,-2.05,1.0)]:
        z=yuk(x,y);koy(cyl(w,.05,.06,8),x,y,z+h/2,(1,1,h));koy(kure(mat('ffd36a',.5,1.8)),x,y,z+h+.2,(.42,.42,.52));koy(cyl(w,.13,.1,12),x,y,z+h+.47,(1,1,.07));koy(cyl(w,.1,.13,12),x,y,z+h-.05,(1,1,.07))
def e_mantik():
    YASAK.append((-1.3,-1.4,1.3));c=['3f8fa3','e86f51',ALTIN,'7f9d57','c6a5f2','3f8fa3'];k=[(0,0),(1,0),(2,0),(.5,1),(1.5,1),(1,2)]
    for (u,v),h in zip(k,c):koy(cube(mat(h,.55)),-2.0+u*.68,-1.25-u*.22,yuk(-1.3,-1.4)+.3+v*.62,.6,-.31)
def e_psi():golet(-1.1,-1.35,1.35,False);koy(kure(mat('fff3cf',.4,.6)),-1.1,-1.35,yuk(-1.1,-1.35)+.32,.5)
def e_sos():
    YASAK.append((-1.3,-1.4,1.5))
    for x,y,s,r,c in[(-2.0,-1.0,1,.4,'e86f51'),(-.95,-1.55,1.1,-.2,'3f8fa3'),(-1.75,-2.05,.8,.9,ALTIN)]:
        z=yuk(x,y);koy(cube(mat('fbeed6',.9)),x,y,z+.28*s,(.7*s,.6*s,.6*s),r);koy(mesh(lambda b:bmesh.ops.create_cone(b,segments=4,radius1=.66,radius2=0,depth=.6),mat(c,.8)),x,y,z+.85*s,s,r+math.pi/4)
        koy(cube(mat('5b3a22')),x+math.sin(r)*.31*s,y-math.cos(r)*.31*s,z+.18*s,(.17*s,.04,.32*s),r)
def e_sinav():
    YASAK.append((.1,-.6,1.5));m=mat(MERMER,.7,0,3)
    for x in(-.95,1.15):
        z=yuk(x,-.4);koy(cube(m),x,-.4,z+.1,(.85,.85,.24));koy(cyl(m,.3,.26,16),x,-.4,z+1.35,(1,1,2.5));koy(cube(m),x,-.4,z+2.65,(.75,.75,.2))
    def f(b):
        n=24;L=[]
        for i in range(n+1):
            a=math.pi*i/n;L.append([b.verts.new((math.cos(a)*r,y,math.sin(a)*r)) for r,y in((.8,-.27),(1.3,-.27),(1.3,.27),(.8,.27))])
        for A,B in zip(L,L[1:]):
            for i in range(4):b.faces.new((A[i],A[(i+1)%4],B[(i+1)%4],B[i]))
        bmesh.ops.recalc_face_normals(b,faces=b.faces)
    koy(mesh(f,m),.1,-.4,2.98);koy(kure(mat(ALTIN,.3,1.2)),.1,-.4,4.55,.62)
    for x,c in((-.95,'e86f51'),(1.15,'e86f51')):koy(cube(mat(c,.8)),x,-.73,1.75,(.42,.03,1.25))
    for i in range(7):t=i/6;koy(cube(mat('d9c9ae',.9,0,2)),.1+math.sin(t*5)*.18,-.5-t*2.5,yuk(.1,-.5-t*2.5)+.03,(.75,.36,.1),random.uniform(-.2,.2))
def fener(yan):
    w=mat('5b3a22');z=yuk(.55,.2);koy(cyl(w,.05,.07,8),.55,.2,z+.75,(1,1,1.5));koy(cyl(w,.035,.035,8),.35,.2,z+1.45,(1,1,.5),(0,math.pi/2,0));koy(kure(mat('ffcf5c',.5,2.6) if yan else mat('e9d9bd',.8)),.15,.2,z+1.13,(.42,.42,.5));koy(cyl(w,.13,.09,12),.15,.2,z+1.38,(1,1,.07));koy(cyl(w,.09,.13,12),.15,.2,z+.88,(1,1,.07))
D={ # ad:(tohum, çim, ağaçlar[(tür,boy,x,y,renk)], eşya)
'mat':(1,'7fb548',[('A_burgu',5.0,.9,.3,'e79a3c')],e_mat),'fiz':(2,'6fae5a',[('A_dev_agac',5.2,1.0,.2,'5f9e3f')],e_fiz),
'kim':(3,'74b06a',[('A_isik_agaci',4.8,.8,.3,'4fb3a0')],e_kim),'bio':(4,'86bb45',[('A_sogut',5.1,1.1,.4,'7dbb3c')],e_bio),
'trk':(5,'8fb84a',[('A_egri_agac',4.7,.4,.4,'e0709a')],e_trk),'ede':(6,'8fb04a',[('A_parilti',5.0,1.0,.3,'c9584c')],e_ede),
'tar':(7,'a3b553',[('A_akca_agac',5.1,1.1,.4,'d9a02f')],e_tar),'ink':(8,'8ab04c',[('A_akca_agac',4.6,1.2,.2,'c8503a'),('P_Pine_3',3.0,-.8,1.4,'5aa865')],e_ink),
'cog':(9,'79ad5a',[('A_mavi_cam',2.5,2.2,-1.2,'3f9a80'),('P_Pine_1',1.9,1.4,-1.9,'5aa865'),('P_Pine_3',1.6,-2.3,.0,'5aa865')],e_cog),
'fel':(10,'8cad55',[('A_egri_agac',4.6,.5,.5,'8f7bd0')],e_fel),'din':(11,'83b257',[('A_sogut',4.6,1.0,.3,'3f8f6a')],e_din),
'man':(12,'7db363',[('A_mavi_cam',4.6,1.2,.4,'3f9a80'),('P_Pine_3',3.0,2.2,-.3,'5aa865')],e_mantik),'psi':(13,'7fae7c',[('A_parilti',4.9,1.1,.5,'7f9fe0')],e_psi),
'sinav':(15,'8fbf4a',[('A_isik_agaci',4.4,-2.0,1.0,'f0a93c'),('A_dev_agac',3.6,2.3,.7,'8cbf45')],e_sinav),
'sos':(14,'93b651',[('A_dev_agac',5.0,1.1,.4,'8aa83a')],e_sos)}
def kur(ad):
    global G,SEED,R,OT
    if 'G' in globals() and G.name in bpy.data.collections:bpy.data.collections.remove(G)
    for o in list(bpy.data.objects):
        if o.type=='MESH':bpy.data.objects.remove(o)
    G=bpy.data.collections.new('g');S.collection.children.link(G);YASAK.clear()
    if ad in D:
        SEED,cim,ag,es=D[ad];R=3.4;OT=1;random.seed(SEED);ada(1,cim);es()
        for k,h,x,y,c in ag:YASAK.append((x,y,.45));agac(k,h,x,y,c,random.random()*6)
        bitki(70)
        for i in range(4):a=random.random()*6.28;r=kenar(a)*.85;tas(math.cos(a)*r,math.sin(a)*r,random.uniform(.2,.4))
    elif ad[0]=='g':
        ev=int(ad[1]);SEED=40+ev;R=1.45;OT=.6;random.seed(SEED);ada(.5,['8fae6a','8cc244','83b257'][ev]);YASAK.append((.4,.2,.4));fener(ev==1);bitki(14,.5 if ev else 0)
        for i in range(3):a=i*2.1+1;tas(math.cos(a)*1.0,math.sin(a)*.9,random.uniform(.2,.35))
    else: # ünite adacıkları: u<sekil><evre>
        sek,ev=int(ad[1]),int(ad[2]);SEED=20+sek*3;R=1.75;OT=.62;random.seed(SEED)
        ada(.62,['a9a98f','86b34c','80b548','7cb742'][ev]);
        if ev==1:bitki(5,0)
        if ev>=1 and ev==1:koy(SRC['S_filiz'],0,0,yuk(0,0),.75,1,yaprak(SRC['S_filiz'],'8fd04a'))
        if ev==2:YASAK.append((0,0,.3));agac('A_sogut',1.9,0,0,'8cc043',2);bitki(18,.4)
        if ev==3:YASAK.append((0,0,.3));agac(['A_dev_agac','A_akca_agac','A_sogut'][sek],3.3,0,.1,['6aa83e','d9a02f','4f9d5a'][sek],1);bitki(30,1.2)
        if ev==0:
            for i in range(4):a=i*1.7;tas(math.cos(a)*.8,math.sin(a)*.8,random.uniform(.3,.5))
cam=bpy.data.cameras.new('c');cam.type='ORTHO';co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
def cek(ad,cikti,px):
    kur(ad);buyuk=ad in D
    e=math.radians(20);d=30;merkez=Vector((0,0,.4 if buyuk else .45 if ad[0]=='u' else .1));co.location=merkez+Vector((0,-math.cos(e)*d,math.sin(e)*d));co.rotation_euler=(math.pi/2-e,0,0);cam.ortho_scale=9.9 if buyuk else 6.6 if ad[0]=='u' else 4.6
    S.render.resolution_x=S.render.resolution_y=px;S.render.filepath=cikti;bpy.ops.render.render(write_still=True)
a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
for ad in a[1:]:cek(ad,f'./c/{ad}.png',int(a[0]))
