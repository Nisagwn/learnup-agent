"""Çiftçi ve Denizci'nin görselleri: seçim portresi (kisi_*) ve Koç'un üç duruşu (dinle, dusun, anlat).
   node coz.mjs && blender -b -P koylu.py -- [portre|koc] [farmer|sailor]   →  out/"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ortak import *
from mathutils import Matrix
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
NE = [x for x in A if x in ('portre', 'koc')] or ['portre', 'koc']; KIM = [x for x in A if x in ('farmer', 'sailor')] or ['farmer', 'sailor']
BOY = 2.02 # KayKit karakterlerinin boyuna getirir: kamera ve ışık ikisinde de aynı kalır

def kisi(kim):
    objs = yukle('karakter-' + kim)
    for o in objs:
        if o.name.startswith('SulamaKabi'): o.hide_render = True
    a = next(o for o in objs if o.type == 'ARMATURE')
    kok = a
    while kok.parent: kok = kok.parent
    kok.scale = [s * BOY for s in kok.scale]; bpy.context.view_layer.update()
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name.startswith('Icosphere'): o.hide_render = True
    def r(b, ek, d):
        """kemiği dünya ekseninde kendi kökü çevresinde döndürür"""
        p = a.pose.bones[b]; D = a.matrix_world.to_3x3().normalized().to_4x4(); R = D.inverted() @ Matrix.Rotation(math.radians(d), 4, ek) @ D
        h = p.head.copy(); p.matrix = Matrix.Translation(h) @ R @ Matrix.Translation(-h) @ p.matrix; bpy.context.view_layer.update()
    return a, r

def portre(kim):
    bos(); a, r = kisi(kim)
    r('arm_r', 'Y', -62); r('arm_l', 'Y', 62)
    gunes(4.2); kamera((-1.1, -5, 1.75), (0, 0, 1.3), olcek=2.1); cek('k_' + kim, 420, 420)

def koc(kim, duru):
    s = bos(); s.cycles.samples = 48; s.cycles.max_bounces = 4; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    b = s.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.3, .3, .62, 1); b.inputs[1].default_value = .6
    a, r = kisi(kim)
    # sağ el (ekranda solda) feneri taşır
    r('arm_r', 'Y', -22); r('arm_r', 'Z', 18)
    if duru == 'dinle': r('arm_l', 'Y', 62); r('head', 'Y', 5); r('head', 'X', 2)
    if duru == 'dusun': r('arm_l', 'Y', 50); r('arm_l', 'Z', -16); r('forearm_l', 'Y', -96); r('head', 'X', -7); r('head', 'Z', 16); r('head', 'Y', -6)
    if duru == 'anlat': r('arm_l', 'Y', 14); r('arm_l', 'Z', -24); r('forearm_l', 'Y', -34); r('head', 'Y', -4); r('head', 'Z', -8)
    x, y, z = a.matrix_world @ a.pose.bones['hand_r'].tail
    w = mat('ahsap', '#4a2f1c', .6)
    def koni(r1, r2, h, p, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=r1, radius2=r2, depth=h, location=p, rotation=rot); o = bpy.context.object; o.data.materials.append(w)
        for f in o.data.polygons: f.use_smooth = len(f.vertices) == 4
    y -= .02; l = z - .50
    koni(.02, .02, .3, (x, y, z), (math.pi / 2, 0, 0))
    bpy.ops.mesh.primitive_torus_add(location=(x, y, z - .09), rotation=(math.pi / 2, 0, 0), major_radius=.1, minor_radius=.012); bpy.context.object.data.materials.append(w)
    isikli = mat('fener', '#ffc65a', .5); q = isikli.node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value = hexl('#ff9d33'); q.inputs['Emission Strength'].default_value = 1.0 if duru == 'dusun' else 1.9
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=.21, location=(x, y, l)); o = bpy.context.object; o.scale.z = 1.18; o.data.materials.append(isikli); o.visible_shadow = False
    for f in o.data.polygons: f.use_smooth = True
    koni(.17, .09, .07, (x, y, l + .25)); koni(.11, .16, .07, (x, y, l - .25))
    for k in range(6):
        bpy.ops.mesh.primitive_torus_add(location=(x, y, l), rotation=(math.pi / 2, 0, k / 6 * 6.283), major_radius=.214, minor_radius=.007); o = bpy.context.object; o.scale = (1, 1.18, 1); o.data.materials.append(w)
    def isik(t, e, c, p, h=None, boy=.2):
        d = bpy.data.lights.new('l', t); d.energy = e; d.color = c
        if t == 'AREA': d.size = boy
        else: d.shadow_soft_size = boy
        q = bpy.data.objects.new('l', d); q.location = p
        if h is not None: q.rotation_euler = (Vector(h) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
        s.collection.objects.link(q)
    isik('POINT', 34 if duru == 'dusun' else 58, (1, .62, .25), (x, y - .25, l))
    isik('AREA', 70, (1, .82, .62), (-1.6, -4.4, 3.0), (0, 0, 1.3), 2.2)
    isik('AREA', 120, (.5, .5, 1), (2.6, 2.2, 2.8), (0, 0, 1.4), 1.4)
    kamera((-.3, -5.55, 1.62), (-.12, 0, 1.2), lens=70); cek(f'koc_{kim}-{duru}', PX, PX)

PX = int(os.environ.get('PX', 860))
for kim in KIM:
    if 'portre' in NE: portre(kim)
    if 'koc' in NE:
        for duru in ('dinle', 'dusun', 'anlat'): koc(kim, duru)
