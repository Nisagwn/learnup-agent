import bpy, math, os
from mathutils import Vector
K=os.path.dirname(os.path.abspath(__file__))+'/'; G=K+'glb/'; O=K+'out/'
def bos():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=40; s.cycles.use_denoising=True
    s.cycles.use_adaptive_sampling=True; s.cycles.transparent_max_bounces=24; s.cycles.max_bounces=5
    s.render.film_transparent=True; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.use_persistent_data=True
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(0.62,0.75,0.95,1); b.inputs[1].default_value=0.55
    return s
def gunes(kuvvet=4.2, rot=(48,8,-38), renk=(1,.86,.66), aci=6):
    l=bpy.data.lights.new('g','SUN'); l.energy=kuvvet; l.color=renk; l.angle=math.radians(aci); o=bpy.data.objects.new('g',l); o.rotation_euler=[math.radians(a) for a in rot]; bpy.context.scene.collection.objects.link(o); return o
def kamera(konum, hedef, olcek=None, lens=60):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.scene.collection.objects.link(o); o.location=konum
    o.rotation_euler=(Vector(hedef)-Vector(konum)).to_track_quat('-Z','Y').to_euler()
    if olcek: c.type='ORTHO'; c.ortho_scale=olcek
    else: c.lens=lens
    bpy.context.scene.camera=o; return o
def yukle(ad):
    once=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=G+ad+'.glb'); return [o for o in bpy.data.objects if o not in once]
def alt(o):
    r=[o]
    for c in o.children: r+=alt(c)
    return r
def kutu(objs):
    bpy.context.view_layer.update(); P=[o.matrix_world@Vector(c) for o in objs if o.type=='MESH' for c in o.bound_box]
    return Vector([min(p[i] for p in P) for i in range(3)]),Vector([max(p[i] for p in P) for i in range(3)])
def cek(ad,w,h): 
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.render.filepath=O+ad+'.png'; bpy.ops.render.render(write_still=True)
def hexl(h): 
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def mat(ad,renk,rug=.7,metal=0):
    m=bpy.data.materials.new(ad); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=hexl(renk); b.inputs['Roughness'].default_value=rug; b.inputs['Metallic'].default_value=metal; return m
def tonla(m,h):
    """yaprak dokusunu gri tona çevirip renkle çarp (oyundaki yaprakTonla ile aynı fikir)"""
    nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); i=b.inputs['Base Color']
    mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1
    if i.is_linked:
        src=i.links[0].from_socket; bw=nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(src,bw.inputs[0]); mt=nt.nodes.new('ShaderNodeMath'); mt.operation='MULTIPLY'; mt.inputs[1].default_value=3.2; nt.links.new(bw.outputs[0],mt.inputs[0]); nt.links.new(mt.outputs[0],mx.inputs[6])
    else: mx.inputs[6].default_value=(1,1,1,1)
    mx.inputs[7].default_value=hexl(h); nt.links.new(mx.outputs[2],i); isit(m)

def isit(m,k=.55):
    """yaprak: oyundaki gibi kendi renginden biraz ışır, gölgede kararmaz"""
    nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); i=b.inputs['Base Color']
    if i.is_linked: nt.links.new(i.links[0].from_socket,b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value=k
