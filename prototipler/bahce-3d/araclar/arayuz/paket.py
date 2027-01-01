from PIL import Image
import os
D='../../../../frontend-v2/public/bahce-oyun/arayuz/'; os.makedirs(D,exist_ok=True)
def k(n,w=None,kirp=True,q=84,ad=None):
    im=Image.open('out/'+n+'.png').convert('RGBA' if kirp else 'RGB')
    if kirp: im=im.crop(im.getchannel('A').point(lambda v:255 if v>12 else 0).getbbox())
    if w and im.width>w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    im.save(D+(ad or n)+'.webp',quality=q,method=6); print(ad or n,im.size,os.path.getsize(D+(ad or n)+'.webp')//1024,'KB')
T='sogut akca_agac mavi_cam egri_agac dev_agac burgu isik_agaci parilti'.split()
for t in T: k('kese_'+t,320); k('t_'+t,420,ad='agac_'+t)
for t in ['mantar_kirmizi','mantar_horoz','mantar_bej','filiz']: k('t_'+t,260,ad=t)
for t in ['farmer','sailor','ranger','knight','mage','rogue','barbarian']: k('k_'+t,200,ad='kisi_'+t)
for t in ['farmer','sailor']:
    for d in ['dinle','dusun','anlat']: Image.open(f'out/koc_{t}-{d}.png').save(D+f'../../dunya/koc/{t}-{d}.webp',quality=84,method=6)
k('duvar',1600,False,72)
for n,w in [('raf',1500),('kutuk',150),('cerceve',320),('sikke',96),('kova_bos',150),('kova_dolu',150),('tahta_yesil',600),('tahta_ham',600),('tabela',700),('sandik',300),('ip',200)]: k(n,w)
