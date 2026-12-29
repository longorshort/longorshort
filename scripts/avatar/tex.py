from bake import TX,OUT
import numpy as np
from PIL import Image
def sv(im,n,q=82):im.save(OUT+n+'.webp',quality=q,method=6)
def op(n,s=None):
    im=Image.open(TX+n)
    if im.mode in('P','LA'):im=im.convert('RGBA')
    return im.resize((s,s),Image.LANCZOS) if s and im.size[0]!=s else im
for e in('caucasian','asian','african'):
    for s in('male','female'):sv(op(f'skin_young_{e}_{s}_bare.jpg').convert('RGB'),f'skin_{e[:2]}_{s[0]}',84)
for a in('brown','blue','green','darkbrown'):sv(op(f'eyes_{a}.png',512).convert('RGBA'),'eye_'+a,90)
sv(op('teeth_teeth_base.png',512).convert('RGB'),'teeth',86)
def hair(n,o,s=1024):
    im=op(n,s).convert('RGBA');a=np.asarray(im).astype(float);m=a[...,3]>40;l=a[...,:3].mean(2);ref=np.percentile(l[m],85);l=np.clip(l/ref,0,1.15)/1.15*255
    # bleed colour under the transparent parts so edges do not turn dark
    from scipy.ndimage import distance_transform_edt as D
    i=D(~m,return_distances=False,return_indices=True);l=l[tuple(i)];sv(Image.fromarray(np.dstack([l,l,l,a[...,3]]).astype('u1'),'RGBA'),o,85)
for a,b in(('short02','short'),('short04','crop'),('short03','swept'),('afro01','afro'),('long01','long'),('rehmanpolanski_hair_bun_brown','bun'),('ponytail01','pony')):hair(f'hair_{a}_dye.png','h_'+b)
for n,o in(('eyebrows_eyebrow001','browm'),('eyebrows_eyebrow010','browf'),('eyelashes_eyelashes02','lashm'),('eyelashes_eyelashes01','lashf')):sv(op(n+'.png',512).convert('RGBA'),o,88)
def cloth(n,o,s=1024,fill=None,ref=None,ext='jpg'):
    a=np.asarray(op(f'outfit_{n}_dye.{ext}',s).convert('RGB')).astype(float).mean(2)
    if fill is not None:
        from scipy.ndimage import distance_transform_edt as D,gaussian_filter as G,binary_dilation as BD
        src=np.asarray(op(f'outfit_{n}.{ext}',s).convert('RGB')).astype(float);bad=BD(fill(src),iterations=4);i=D(bad,return_distances=False,return_indices=True);g=a[tuple(i)];a=np.where(bad,G(g,5)+(np.random.default_rng(1).normal(0,3,a.shape)),a)
    a=np.clip(a/(ref or np.percentile(a,60))*225,0,255);sv(Image.fromarray(a.astype('u1')).convert('RGB'),o,80)
def nm(n,o,s=1024):sv(op(f'outfit_{n}_normal.jpg',s).convert('RGB'),o+'_n',84)
top=np.zeros((1024,1024),bool);top[:425]=1;top[:,740:]=1
cloth('male_casualsuit02','t_crew',fill=lambda p:top&~((p[...,2]>p[...,0]*1.7)&(p[...,2]>90)),ref=200);nm('male_casualsuit02','t_crew')
cloth('male_casualsuit06','t_tee',ref=250);nm('male_casualsuit06','t_tee')
cloth('male_casualsuit01','t_shirt',ref=205);nm('male_casualsuit01','t_shirt')
cloth('male_casualsuit05','t_field',ref=205);nm('male_casualsuit05','t_field')
cloth('male_elegantsuit01','t_suit',ref=225);sv(op('outfit_male_elegantsuit01.jpg').convert('RGB'),'t_suit_o',80)
im=op('outfit_toigo_suit_with_jacket_and_bowtie_dye.png').convert('RGB');sv(im,'t_tux')
for a,b in(('01','derby'),('02','trainer'),('03','loafer'),('05','runner')):
    a_=np.asarray(op(f'outfit_shoes{a}.jpg').convert('RGB')).astype(float);l=a_.mean(2);r=np.percentile(l[l>12],90);sv(Image.fromarray(np.clip(l/r*235,0,255).astype('u1')).convert('RGB'),'s_'+b)
