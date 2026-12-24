# Koç'un üç duruşu (dinle, dusun, anlat) x beş karakter. python koc.py PX [karakter...]
import bpy,math,sys
from mathutils import Matrix,Vector
U='/mnt/user-data/uploads/learnup-render/assets/kaykit/KayKit_Adventurers_2.0_FREE/Characters/gltf/'
PX=int(sys.argv[1]);KIM=sys.argv[2:] or ['ranger','knight','mage','rogue','barbarian']
def srgb(h):return tuple((int(h[i:i+2],16)/255)**2.2 for i in(0,2,4))+(1,)
def mat(h,r=.7,e=0,c=None):
    m=bpy.data.materials.new(h);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=srgb(h);b.inputs['Roughness'].default_value=r
    if e:b.inputs['Emission Color'].default_value=srgb(c or h);b.inputs['Emission Strength'].default_value=e
    return m
for kim in KIM:
  for duru in('dinle','dusun','anlat'):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
    S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=48;C.use_denoising=True;C.max_bounces=4;S.render.film_transparent=True;S.view_settings.view_transform='Standard';S.render.image_settings.color_mode='RGBA'
    W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.3,.3,.62,1);W.node_tree.nodes['Background'].inputs[1].default_value=.6
    bpy.ops.import_scene.gltf(filepath=U+kim.capitalize()+'.glb')
    a=next(o for o in bpy.data.objects if o.type=='ARMATURE')
    for o in list(bpy.data.objects):
        if o.type=='MESH' and not o.parent:bpy.data.objects.remove(o)
    if a.animation_data:a.animation_data.action=None
    def r(b,ek,d):
        p=a.pose.bones[b];h=p.head.copy();p.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(d),4,ek)@Matrix.Translation(-h)@p.matrix;bpy.context.view_layer.update()
    # sağ el (ekranda solda) feneri taşır
    r('upperarm.r','Y',-34);r('upperarm.r','Z',38);r('lowerarm.r','Y',52)
    if duru=='dinle':r('upperarm.l','Y',70);r('lowerarm.l','X',-18);r('head','Y',5);r('head','X',2)
    if duru=='dusun':r('upperarm.l','Y',62);r('upperarm.l','X',-38);r('lowerarm.l','X',-88);r('lowerarm.l','Z',-34);r('head','X',-9);r('head','Z',16);r('head','Y',-6)
    if duru=='anlat':r('upperarm.l','Y',34);r('upperarm.l','Z',-34);r('lowerarm.l','Y',-42);r('head','Y',-4);r('head','Z',-8);r('spine','X',4)
    el=a.matrix_world@a.pose.bones['handslot.r'].head
    G=S.collection;w=mat('4a2f1c',.6);cam=mat('ffd98a',.4,.0)
    def cyl(r1,r2,h,p,m,rot=(0,0,0)):
        bpy.ops.mesh.primitive_cone_add(vertices=28,radius1=r1,radius2=r2,depth=h,location=p,rotation=rot);o=bpy.context.object;o.data.materials.append(m)
        for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
        return o
    x,y,z=el;y-=.02;l=z-.50
    cyl(.02,.02,.34,(x,y,z),w,(math.pi/2,0,0))
    bpy.ops.mesh.primitive_torus_add(location=(x,y,z-.09),rotation=(math.pi/2,0,0),major_radius=.1,minor_radius=.012);bpy.context.object.data.materials.append(w)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=.21,location=(x,y,l));o=bpy.context.object;o.scale.z=1.18;o.data.materials.append(mat('ffc65a',.5,1.9 if duru!='dusun' else 1.0,'ff9d33'));o.visible_shadow=False
    for f in o.data.polygons:f.use_smooth=True
    cyl(.17,.09,.07,(x,y,l+.25),w);cyl(.11,.16,.07,(x,y,l-.25),w)
    for k in range(6):
        t=k/6*6.283;bpy.ops.mesh.primitive_torus_add(location=(x,y,l),rotation=(math.pi/2,0,t),major_radius=.214,minor_radius=.007);bpy.context.object.scale=(1,1.18,1);bpy.context.object.data.materials.append(w)
    def isik(t,e,c,p,h=None,s=.2):
        d=bpy.data.lights.new('l',t);d.energy=e;d.color=c
        if t=='AREA':d.size=s
        elif t=='POINT':d.shadow_soft_size=s
        q=bpy.data.objects.new('l',d);q.location=p
        if h is not None:q.rotation_euler=(Vector(h)-Vector(p)).to_track_quat('-Z','Y').to_euler()
        G.objects.link(q)
    isik('POINT',58 if duru!='dusun' else 34,(1,.62,.25),(x,y-.25,l),s=.2)
    isik('AREA',70,(1,.82,.62),(-1.6,-4.4,3.0),(0,0,1.3),2.2)
    isik('AREA',120,(.5,.5,1),(2.6,2.2,2.8),(0,0,1.4),1.4)
    c=bpy.data.cameras.new('c');c.lens=70;q=bpy.data.objects.new('c',c);q.location=(-.3,-5.55,1.62);q.rotation_euler=(Vector((-.12,0,1.2))-q.location).to_track_quat('-Z','Y').to_euler();G.objects.link(q);S.camera=q
    S.render.resolution_x=S.render.resolution_y=PX;S.render.filepath=f'/home/claude/ada/c/k_{kim}_{duru}.png';bpy.ops.render.render(write_still=True)
