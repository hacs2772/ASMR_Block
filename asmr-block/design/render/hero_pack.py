# 빛 겹(EXR 선형) → 로그 8비트 webp
import numpy as np,sys,os
from PIL import Image
rng=np.random.default_rng(1)
def enc(k,q=93):
    c=np.load(f'fin/{k}.npy').astype(np.float32)[...,:3];t=np.log2(np.clip(c,0,4)*2048+1)/13.0005
    v=t*255+rng.random(t.shape)-.5;im=Image.fromarray(np.clip(v+.5,0,255).astype(np.uint8));f=f'out/img/h_{k}.webp';im.save(f,quality=q,method=6);return os.path.getsize(f)//1024
for k in sys.argv[1:]:print(k,enc(k),'KB')
