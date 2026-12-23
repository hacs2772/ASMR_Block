# 버섯 전등 두 장 → 앱 assets/glass/lamp_{off,glow}.webp (너비 6.2칸, 나무판 그림 바닥에서 2칸 위 ~ 8.9칸)
import numpy as np,os,sys
from PIL import Image
from grade import agx
out=sys.argv[1];os.makedirs(out,exist_ok=True);rng=np.random.default_rng(5)
a,g=(np.load(f'lamp/{k}.npy').astype(np.float32) for k in('off','glow'));PP=a.shape[1]/7.2
y0,y1,x0,x1=(round(v*PP) for v in(11-8.9,11-2.0,.5,6.7));a,g=a[y0:y1,x0:x1],g[y0:y1,x0:x1]
al=np.clip(a[...,3:4],0,1);c=np.clip(agx(a[...,:3]/np.maximum(al,1e-3)*.46,1.0,1,1.2,1.15),0,1)
save=lambda rgb,A,o:(Image.fromarray(np.clip(np.concatenate([rgb*255,A*255],-1)+rng.random((*A.shape[:2],1))-.5+.5,0,255).astype(np.uint8),'RGBA').save(f'{out}/{o}.webp',quality=86,alpha_quality=90,method=6),print(o,A.shape[:2],os.path.getsize(f'{out}/{o}.webp')//1024,'KB'))
save(c,al,'lamp_off')
ga=np.clip(g[...,3:4],0,1);L=(g[...,:3]@np.array([.2126,.7152,.0722],np.float32))[...,None]/np.maximum(ga,1e-3);ref=np.percentile(L[ga>.9],97)
v=L/ref;v=(v/(1+v*.7))**.85*1.05;save(np.ones_like(c),np.clip(v,0,.82)*ga,'lamp_glow')
