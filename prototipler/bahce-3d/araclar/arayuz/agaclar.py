import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from ortak import *
TUR=dict(sogut=('A_sogut','#8fc463'),akca_agac=('A_akca_agac','#ef8a35'),mavi_cam=('A_mavi_cam','#86b4d6'),egri_agac=('A_egri_agac',None),dev_agac=('A_dev_agac',None),burgu=('A_burgu','#6fae4c'),isik_agaci=('A_isik_agaci','#f3d270'),parilti=('A_parilti','#f0a6d0'))
SUS=dict(mantar_kirmizi=('D_mantar','#d64b3c'),mantar_horoz=('D_mantar_iri','#eaa53a'),mantar_bej=('D_mantar','#d9c7a5'),filiz=('S_filiz',None))
sec=sys.argv[1:]
for ad,(model,ton) in {**TUR,**SUS}.items():
    if sec and ad not in sec: continue
    s=bos(); objs=yukle('agac-kit'); kok=next(o for o in objs if o.name==model); tut=set(alt(kok))
    for o in objs:
        if o not in tut: o.hide_render=True
    a,b=kutu(tut); m=(a+b)/2; boy=max(b.z-a.z,(b.x-a.x))
    if ton:
        for mm in {sl.material for o in tut if o.type=='MESH' for sl in o.material_slots}:
            if ad in SUS or 'eav' in mm.name: tonla(mm,ton)
    if not ton:
        for mm in {sl.material for o in tut if o.type=='MESH' for sl in o.material_slots}:
            if 'eav' in mm.name or ad=='filiz': isit(mm)
    gunes(); L=boy*4
    kamera((m.x-L*.25,m.y-L,m.z+L*.22),m,olcek=boy*1.1); bpy.context.view_layer.update(); from bpy_extras.object_utils import world_to_camera_view as wv; c=bpy.context.scene.camera; bpy.context.scene.render.resolution_x=bpy.context.scene.render.resolution_y=640; dg=bpy.context.evaluated_depsgraph_get(); P=[wv(bpy.context.scene,c,o.matrix_world@v.co) for o in tut if o.type=='MESH' for v in o.data.vertices]; x0,x1,y0,y1=min(p.x for p in P),max(p.x for p in P),min(p.y for p in P),max(p.y for p in P); k=max(x1-x0,y1-y0)*1.05; c.data.shift_x=((x0+x1)/2-.5)/k; c.data.shift_y=(y0+k/2-.02*k-.5)/k; c.data.ortho_scale*=k; (setattr(bpy.context.scene.view_settings,'view_transform','Standard'),setattr(bpy.context.scene.view_settings,'look','None'),setattr(bpy.context.scene.view_settings,'exposure',-.75)) if ad.startswith('mantar') else None; cek('t_'+ad,640,640)
    print(ad,model,round(boy,2),[mm.name for mm in {sl.material for o in tut if o.type=='MESH' for sl in o.material_slots}],flush=True)
