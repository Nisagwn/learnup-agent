import sys,random; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from ortak import *
import bmesh
sec=sys.argv[1:]
def ekle(me,ad,m=None):
    o=bpy.data.objects.new(ad,me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    return o
def kutuYap(ad,x,y,z,loc,m,pah=.02,rot=(0,0,0)):
    me=bpy.data.meshes.new(ad); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(x,y,z),verts=b.verts); b.to_mesh(me); b.free(); o=ekle(me,ad,m); o.location=loc; o.rotation_euler=rot
    md=o.modifiers.new('b','BEVEL'); md.width=pah; md.segments=3
    for p in me.polygons: p.use_smooth=True
    return o
def silindir(ad,r,h,loc,m,pah=.02,seg=48,r2=None,rot=(0,0,0)):
    me=bpy.data.meshes.new(ad); b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=h); b.to_mesh(me); b.free(); o=ekle(me,ad,m); o.location=loc; o.rotation_euler=rot
    md=o.modifiers.new('b','BEVEL'); md.width=pah; md.segments=3; md.limit_method='ANGLE'
    for p in me.polygons: p.use_smooth=len(p.vertices)<5
    return o
def ahsap(ad,koyu,acik,eksen='X',olcek=1.,rug=.62,boya=None,kayma=0):
    """damarlı ahşap: uzatılmış gürültü + dalga; boya verilirse üstü boyanmış, damar kabartısı kalır"""
    m=bpy.data.materials.new(ad); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); oi=n.new('ShaderNodeObjectInfo'); va=n.new('ShaderNodeVectorMath'); va.operation='ADD'
    cmb=n.new('ShaderNodeCombineXYZ'); mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=37
    l.new(oi.outputs['Random'],mu.inputs[0]); [l.new(mu.outputs[0],cmb.inputs[i]) for i in range(3)]
    l.new(tc.outputs['Object'],va.inputs[0]); l.new(cmb.outputs[0],va.inputs[1]); l.new(va.outputs[0],mp.inputs[0])
    k={'X':(.55,6,6),'Z':(6,6,.55)}[eksen]; mp.inputs['Scale'].default_value=[v*olcek for v in k]
    no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=1.6; no.inputs['Detail'].default_value=7; no.inputs['Roughness'].default_value=.62; no.inputs['Distortion'].default_value=.9; l.new(mp.outputs[0],no.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7; r.color_ramp.elements[0].color=hexl(koyu); r.color_ramp.elements[1].color=hexl(acik); l.new(no.outputs[0],r.inputs[0])
    hs=n.new('ShaderNodeHueSaturation'); mr=n.new('ShaderNodeMapRange'); mr.inputs[3].default_value=.8; mr.inputs[4].default_value=1.18; l.new(oi.outputs['Random'],mr.inputs[0]); l.new(mr.outputs[0],hs.inputs['Value']); l.new(r.outputs[0],hs.inputs['Color']); son=hs.outputs[0]
    if boya:
        mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; r2=n.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=.24; r2.color_ramp.elements[1].position=.36; l.new(no.outputs[0],r2.inputs[0]); l.new(r2.outputs[0],mx.inputs[0]); l.new(son,mx.inputs[6]); mx.inputs[7].default_value=hexl(boya); son=mx.outputs[2]
    l.new(son,b.inputs['Base Color']); b.inputs['Roughness'].default_value=rug
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=.03; l.new(no.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
def is_(ad): return not sec or ad in sec
# ---------- keseler ----------
if is_('kese'):
  for i,t in enumerate('sogut akca_agac mavi_cam egri_agac dev_agac burgu isik_agaci parilti'.split()):
    s=bos(); random.seed(i*7+3); W,H,NX,NY=3.,4.2,80,112
    m=bpy.data.materials.new('k'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; im=n.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(O+f'e_{t}.png'); im.extension='EXTEND'; l.new(im.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.55
    no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2.2; no.inputs['Detail'].default_value=5; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],no.inputs['Vector']); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.3; bp.inputs['Distance'].default_value=.12; l.new(no.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    f1,f2,f3=[random.uniform(0,6) for _ in range(3)]
    def P(u,v,sgn):
        e=min(v,1-v)*H; kr=max(0,1-e/.30)
        puf=(max(0,math.sin(math.pi*u))**.55)*(max(0,math.sin(math.pi*min(1,max(0,(v-.05)/.9))))**.5)*.42
        d=puf*(1+.05*math.sin(9*u+f1)*math.sin(7*v+f2))+.03*math.sin(u*math.pi*26)*(kr>0)*(sgn>0)
        dar=1-.035*math.sin(math.pi*v)
        x=(u-.5)*W*dar+ .02*math.sin(v*9+f3); z=(v)*H+(.05*(int(u*30)%2) if (v>=.999) else 0)
        return (x,-sgn*d,z)
    verts=[];faces=[];uv=[]
    for sgn in (1,-1):
        base=len(verts)
        for j in range(NY+1):
            for k in range(NX+1): verts.append(P(k/NX,j/NY,sgn)); uv.append((k/NX,j/NY))
        for j in range(NY):
            for k in range(NX):
                q=[base+j*(NX+1)+k,base+j*(NX+1)+k+1,base+(j+1)*(NX+1)+k+1,base+(j+1)*(NX+1)+k]; faces.append(q if sgn>0 else q[::-1])
    me=bpy.data.meshes.new('k'); me.from_pydata(verts,[],faces); ul=me.uv_layers.new(); 
    for lp in me.loops: ul.data[lp.index].uv=uv[lp.vertex_index]
    for p in me.polygons: p.use_smooth=True
    o=ekle(me,'k',m); o.rotation_euler=(math.radians(-7),0,math.radians(random.uniform(-9,9)))
    gunes(4.6,(52,6,-42)); a=bpy.data.lights.new('d','AREA'); a.energy=260; a.size=3; a.color=(.8,.9,1); ao=bpy.data.objects.new('d',a); ao.location=(5,-5,3); ao.rotation_euler=(math.radians(70),0,math.radians(45)); s.collection.objects.link(ao)
    kamera((0,-14,3.6),(0,0,2.08),olcek=4.7); s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.view_settings.exposure=-.62; cek('kese_'+t,440,560)
# ---------- raf ----------
if is_('raf'):
    s=bos(); W=ahsap('r','#6d4426','#b57f49'); W2=ahsap('r2','#4b2c17','#7d5230')
    kutuYap('ust',16,1.7,.26,(0,0,-.13),W,.04); kutuYap('alin',16.1,.16,.62,(0,-.86,-.33),W2,.05)
    for x in (-7.2,7.2): silindir('civi',.07,.08,(x,-.96,-.33),mat('civi','#2c2a28',.35,1),.02,24,rot=(math.pi/2,0,0))
    gunes(4.5,(46,6,-32)); kamera((0,-10,3.0),(0,-.2,-.2),olcek=16.3); s.cycles.samples=64; cek('raf',1600,150)
# ---------- duvar ----------
if is_('duvar'):
    s=bos(); s.render.film_transparent=False; random.seed(4); x=-9.5; D=[ahsap('d%d'%i,a,b,'Z',.8,.8) for i,(a,b) in enumerate([('#24150c','#4a2e1b'),('#2a190e','#553620'),('#1f130b','#432917')])]
    while x<9.5:
        w=random.uniform(1.05,1.6); kutuYap('t',w-.05,.2,14,(x+w/2,random.uniform(-.03,.03),0),random.choice(D),.05); 
        for z in (-3.9,3.9): silindir('c',.05,.1,(x+w/2+random.uniform(-.1,.1),-.13,z),mat('c','#15110f',.4,1),.02,16,rot=(math.pi/2,0,0))
        x+=w
    s.world.node_tree.nodes['Background'].inputs[1].default_value=.18
    for px in (-3.6,4.6):
        p=bpy.data.lights.new('f','POINT'); p.energy=620; p.color=(1,.62,.28); p.shadow_soft_size=.5; po=bpy.data.objects.new('f',p); po.location=(px,-2.6,3.4); s.collection.objects.link(po)
    kutuYap('arka',30,.1,30,(0,.4,0),mat('kara','#0b0705',1),.01); s.view_settings.exposure=.45
    kamera((0,-16,0),(0,0,0),olcek=16); cek('duvar',1600,1000)
# ---------- kütük dilimi ----------
def halka(ad,koyu,acik,merkez=(0,0)):
    m=bpy.data.materials.new(ad); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; tc=n.new('ShaderNodeTexCoord'); wv=n.new('ShaderNodeTexWave'); wv.wave_type='RINGS'; wv.rings_direction='Z'; wv.inputs['Scale'].default_value=2.6; wv.inputs['Distortion'].default_value=2.2; wv.inputs['Detail'].default_value=3; wv.inputs['Detail Scale'].default_value=1.4; l.new(tc.outputs['Object'],wv.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=hexl(koyu); r.color_ramp.elements[1].color=hexl(acik); r.color_ramp.elements[1].position=.6; l.new(wv.outputs[1],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.6; return m
if is_('kutuk'):
    s=bos(); random.seed(2); me=bpy.data.meshes.new('ka'); N=96; vs=[];f=[]
    for z in (-.18,.18):
        for i in range(N): a=i/N*2*math.pi; r=1+.03*math.sin(3*a+1)+.022*math.sin(7*a)+random.uniform(-.012,.012); vs.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(N): j=(i+1)%N; f.append((i,j,N+j,N+i))
    me.from_pydata(vs,[],f); ekle(me,'ka',ahsap('kb','#2f1c10','#6b4629','Z',2.,.9)); md=bpy.data.objects['ka'].modifiers.new('s','SOLIDIFY'); md.thickness=.11
    silindir('yuz',.93,.3,(0,0,0),halka('h','#c08d55','#ecc792'),.04,96)
    gunes(4.2,(40,10,-35)); kamera((0,-1.6,9),(0,0,0),olcek=2.3); cek('kutuk',220,220)
if is_('cerceve'):
    s=bos(); bpy.ops.mesh.primitive_torus_add(major_radius=1.,minor_radius=.085,major_segments=128,minor_segments=20); o=bpy.context.object; o.data.materials.append(ahsap('t','#5a351d','#a36f3f','X',1.6)); [setattr(p,'use_smooth',True) for p in o.data.polygons]
    ip=mat('ip','#d9bd8c',.9)
    for a in (45,135,225,315):
        for k in range(-3,4):
            t=math.radians(a+k*3.1); bpy.ops.mesh.primitive_torus_add(major_radius=.1,minor_radius=.024,major_segments=28,minor_segments=8,location=(math.cos(t),math.sin(t),0),rotation=(math.pi/2,0,t)); q=bpy.context.object; q.data.materials.append(ip); [setattr(p,'use_smooth',True) for p in q.data.polygons]
    gunes(4.6,(40,10,-35)); kamera((0,0,9),(0,0,0),olcek=2.3); cek('cerceve',420,420)
# ---------- tahta düğmeler / tabela ----------
def tahta(ad,m,w=8,h=1.7,civi=False,px=(800,190)):
    s=bpy.context.scene; o=kutuYap('t',w,.4,h,(0,0,0),m,.13)
    if civi:
        for x in (-w/2+.42,w/2-.42): silindir('c',.1,.12,(x,-.22,0),mat('c','#2b2826',.35,1),.03,24,rot=(math.pi/2,0,0))
    gunes(4.4,(44,6,-30)); kamera((0,-12,2.4),(0,0,0),olcek=w+.25); cek(ad,*px)
if is_('tahta'):
    bos(); tahta('tahta_yesil',ahsap('y','#4b3220','#7a5535','X',.8,.5,'#2a6335'))
    bos(); tahta('tahta_ham',ahsap('h','#a87342','#e2b67c','X',.8,.6))
    bos(); tahta('tabela',ahsap('b','#50301a','#935f35','X',.7,.6),9,2.1,True,(900,230))
# ---------- sikke, kova, sandık ----------
if is_('sikke'):
    s=bos(); A=mat('altin','#f7c23f',.35,.55); K=mat('altin2','#c9780f',.5,.4)
    silindir('a',1,.2,(0,0,0),A,.05,96); silindir('b',.8,.22,(0,0,0),K,.02,96)
    me=bpy.data.meshes.new('y'); b=bmesh.new(); n=20; sag=[(.42*math.sin(math.pi*i/n)**.8*(1-.25*i/n),-.6+1.2*i/n) for i in range(n+1)]; vv=[b.verts.new((x,y,.1)) for x,y in sag]+[b.verts.new((-x,y,.1)) for x,y in sag[-2:0:-1]]; fc=b.faces.new(vv); e=bmesh.ops.extrude_face_region(b,geom=[fc]); bmesh.ops.translate(b,vec=(0,0,.09),verts=[v for v in e['geom'] if isinstance(v,bmesh.types.BMVert)]); b.to_mesh(me); b.free(); o=ekle(me,'y',A); o.modifiers.new('b','BEVEL').width=.03; o.rotation_euler[2]=-.5
    kutuYap('d',.045,1.05,.06,(0,0,.21),K,.01,(0,0,-.5))
    gunes(5,(35,12,-30)); s.world.node_tree.nodes['Background'].inputs[1].default_value=1.1; kamera((-1.6,-3.4,8),(0,0,0),olcek=2.3); s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.view_settings.exposure=.1; cek('sikke',200,200)
def kova(ad,dolu):
    s=bos(); T=[ahsap('k%d'%i,'#6b4426','#b98350','Z',1.6) for i in range(1)][0]; D=mat('demir','#5d666b',.38,1); N=14
    for i in range(N):
        a=i/N*2*math.pi; o=kutuYap('c',.4,.1,1.5,(.92*math.cos(a),.92*math.sin(a),0),T,.03); o.rotation_euler=(0,0,a+math.pi/2); q=o.rotation_euler.to_matrix(); from mathutils import Matrix; o.rotation_euler=(Matrix.Rotation(-.12,3,Vector((-math.sin(a),math.cos(a),0)))@q).to_euler(); o.rotation_euler=(Matrix.Rotation(.26,3,Vector((-math.sin(a),math.cos(a),0)))@o.rotation_euler.to_matrix()).to_euler()
    for z,r in ((-.42,.935),(.42,1.05)): bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.05,major_segments=64,minor_segments=10,location=(0,0,z)); q=bpy.context.object; q.scale[2]=1.9; q.data.materials.append(D); [setattr(p,'use_smooth',True) for p in q.data.polygons]
    silindir('taban',.8,.1,(0,0,-.65),T)
    if dolu:
        su=mat('su','#3c9fc4',.05); b=su.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=hexl('#3c9fc4'); b.inputs['Emission Strength'].default_value=.35; silindir('su',.98,.06,(0,0,.52),su,.01,64)
    c=bpy.data.curves.new('s','CURVE'); c.dimensions='3D'; c.bevel_depth=.045; sp=c.splines.new('POLY'); sp.points.add(24)
    for i in range(25): a=math.pi*i/24; sp.points[i].co=(1.08*math.cos(a),0.25*math.sin(a),.62+.95*math.sin(a),1)
    c.materials.append(D); s.collection.objects.link(bpy.data.objects.new('s',c))
    gunes(4.8,(48,8,-38)); kamera((-1,-6,4.2),(0,0,.38),olcek=2.95); cek(ad,240,240)
if is_('kova'): kova('kova_bos',False); kova('kova_dolu',True)
if is_('sandik'):
    s=bos(); T=ahsap('s','#7a4f2b','#c08c55','X',.9); T2=ahsap('s2','#5a3820','#8f6238','X',.9)
    for k in range(4): kutuYap('o',3.2,.12,.5,(0,-1.0,.28+k*.55),T,.04); kutuYap('y',.12,2.0,.5,(1.6,0,.28+k*.55),T,.04); kutuYap('y',.12,2.0,.5,(-1.6,0,.28+k*.55),T,.04)
    for x in (-1.45,1.45): kutuYap('d',.32,.14,2.25,(x,-1.12,1.12),ahsap('v','#5a3820','#8f6238','Z',.9),.04)
    for k in range(4): kutuYap('u',3.4,.5,.12,(0,-.82+k*.55,2.3),T2,.04)
    gunes(4.6,(50,6,-40)); kamera((-3.2,-11,4.6),(0,0,1.12),olcek=4.3); cek('sandik',420,340)
if is_('ip'):
    s=bos(); c=bpy.data.curves.new('i','CURVE'); c.dimensions='3D'; c.bevel_depth=.05; sp=c.splines.new('BEZIER'); pts=[(0,0,0),(-.55,.55,.12),(-1.5,.75,.0),(-2.6,1.7,0)]; sp.bezier_points.add(len(pts)-1)
    for p,q in zip(sp.bezier_points,pts): p.co=q; p.handle_left_type=p.handle_right_type='AUTO'
    c.materials.append(mat('ip','#b99a68',.95)); s.collection.objects.link(bpy.data.objects.new('i',c))
    m=mat('h','#7a4f2b',.6,.3); bpy.ops.mesh.primitive_torus_add(major_radius=.2,minor_radius=.055,major_segments=48,minor_segments=12); bpy.context.object.data.materials.append(m); [setattr(p,'use_smooth',True) for p in bpy.context.object.data.polygons]
    gunes(4.5,(40,10,-35)); kamera((-1.15,.75,9),(-1.15,.75,0),olcek=3.0); cek('ip',300,220)
