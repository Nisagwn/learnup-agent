import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from ortak import *
for ad in ['ranger','knight','mage','rogue','barbarian']:
    s=bos(); objs=yukle('karakter-'+ad); once=set(bpy.data.actions); an=yukle('anim-genel')
    for o in an:o.hide_render=True
    act=next(a for a in bpy.data.actions if a.name.startswith('Idle_A')); arm=next(o for o in objs if o.type=='ARMATURE')
    arm.animation_data_create(); arm.animation_data.action=act
    try: arm.animation_data.action_slot=act.slots[0]
    except Exception as e: print(e)
    s.frame_set(10)
    ms=[o for o in objs if o.type=='MESH' and not o.hide_render]
    print(ad,[o.name for o in ms][:20],kutu(ms),flush=True)
    gunes(5); kamera((-1.1,-5,1.9),(0,0,1.42),olcek=2.1); cek('k_'+ad,420,420)
