import os,sys
from PIL import Image
D=os.path.join(os.path.dirname(__file__),'../../trophies/')
for d,sz in(('out',480),('outq',224)):
    for f in sorted(os.listdir(d)):
        a=Image.open(f'{d}/{f}');w=sz;h=round(a.height*sz/a.width);a.resize((w,h),Image.LANCZOS).save(D+f[:-4]+'.webp',quality=88,method=6,alpha_quality=92)
print(len(os.listdir(D)),sum(os.path.getsize(D+f) for f in os.listdir(D))//1024,'KB')
