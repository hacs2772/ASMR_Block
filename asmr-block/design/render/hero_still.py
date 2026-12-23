# 첫 화면: 빛 겹 그림을 사이트에 넣고, 멈춘 사진(불 켠 밤·불 끈 밤)도 만들기
import numpy as np,shutil,sys
from PIL import Image
from grade import agx
F=sys.argv[1]
for p,name in(('d','d'),('n','m')):
    L={k:np.load(f'fin/{p}_{k}.npy').astype(np.float32)[...,:3] for k in('moon','lamp','b0','b1','b2','b3')}
    for k in L:shutil.copy(f'out/img/h_{p}_{k}.webp',f'{F}/{name}_{k}.webp')
    for n,w in(('lamp',dict(moon=.2,lamp=.85)),('night',dict(moon=.9,b0=.72,b1=.95,b2=.85,b3=.66))):
        im=agx(sum(L[k]*v for k,v in w.items()),1.15,1,1.25,1.25)
        Image.fromarray((im*255+.5).astype(np.uint8)).save(f"{F}/{n}{'_m' if p=='n' else ''}.webp",quality=82,method=6)
