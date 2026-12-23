# 서버가 공유 카드(카톡 미리보기, share/ShareCardRenderer)를 그릴 때 쓰는 조각. 자바는 WebP를 못 읽어서 JPEG으로 따로 둠
# 쓰는 법: share_pack.py <backend/src/main/resources/share 폴더>   (parts·glow·tiles를 만든 WORK 폴더에서)
#   b/{색}.jpg + b/{색}_a.jpg  켜진 블록 색·투명도. 1칸 = 120px(만든 그대로), 왼쪽부터 끝 3칸 · 가운데 1칸 · 끝 3칸 · 1칸짜리(3칸 폭) · 2칸짜리(4) · 3칸짜리(5), 앞면 왼쪽 위가 (120, 108)
#   g/{b|e|u|s}.png            번지는 빛(밝기 = 투명도). 1칸 = 24px, 끝 6칸 · 가운데 1칸 · 끝 6칸 · 1칸짜리(9) · 2칸짜리(10) · 3칸짜리(11)
#   bench.jpg · shelf.jpg       벽 + 나무판 · 벽 + 선반 (1칸 = 96px, 28칸)      p/{사진}.jpg  기본 사진 640x320
import os,sys
import numpy as np
from PIL import Image
from parts_pack import SRC,part
HERE=os.path.dirname(os.path.abspath(__file__));IMG=f'{HERE}/../../frontend/src/styles/img';out=sys.argv[1];U=120
for d in 'bgp':os.makedirs(f'{out}/{d}',exist_ok=True)
def place(r,J,n):                       # parts_pack.place와 같되 줄이지 않고 만든 크기 그대로
    P=160;w=np.pad(r,((P,P),(P,P),(0,0))).astype(np.float32);w[...,:3]*=w[...,3:];X0=J['x0']+P-U;Y0=J['top']+P-.9*U;W=(n+2)*U
    o=np.stack([np.asarray(Image.fromarray(w[...,i],'F').resize((W,3*U),Image.BICUBIC,box=(X0,Y0,X0+W,Y0+3*U))) for i in range(4)],-1);return np.clip(o,0,1)
def fill(p):                            # 투명한 자리를 가까운 색으로 채움 (JPEG이 테두리에서 번지지 않게)
    a=p[...,3:];c=np.where(a>.004,p[...,:3]/np.maximum(a,.004),0);done=a[...,0]>.02
    h,wd=a.shape[:2]
    for r in(4,10,24,60,180):           # 작게 줄였다 되돌려서 점점 넓게 번지게
        g=lambda x:np.asarray(Image.fromarray(x.astype('f4'),'F').resize((max(1,wd//r),max(1,h//r)),Image.BOX).resize((wd,h),Image.BILINEAR))
        w=g(a[...,0]);k=np.stack([g(p[...,i])/np.maximum(w,1e-6) for i in range(3)],-1);m=~done&(w>1e-3);c[m]=k[m];done|=m
    return np.clip(c,0,1)
u8=lambda x:(np.clip(x,0,1)*255+.5).astype(np.uint8);tot=0
for g,(c,) in SRC.items():
    R,J=part(c,5);a=place(R['on'],J,5);strip=[a[:,:3*U],a[:,3*U:4*U],a[:,4*U:]]
    for n in(1,2,3):R,J=part(c,n);strip.append(place(R['on'],J,n))
    col=np.concatenate([fill(s) for s in strip],1);al=np.concatenate([s[...,3] for s in strip],1)
    Image.fromarray(u8(col)).save(f'{out}/b/{g}.jpg',quality=88,subsampling=0,optimize=True);Image.fromarray(u8(al),'L').save(f'{out}/b/{g}_a.jpg',quality=92,optimize=True)
for k in 'beus':
    f=lambda p:np.asarray(Image.open(f'{IMG}/g/{k}_{p}.webp').convert('RGBA'))[...,3]
    Image.fromarray(np.concatenate([f(p) for p in('l','m','r','1','2','3')],1),'L').save(f'{out}/g/{k}.png',optimize=True)
def flat(a,x0,x1,K=96*3+1):             # tiles.py와 같은 밝기 고르기
    a=a.astype(np.float32);c=a.mean((0,2));c=np.convolve(np.pad(c,K//2,'edge'),np.ones(K)/K,'valid');return np.clip(a*(c[x0*96:x1*96].mean()/c)[None,:,None],0,255).astype(np.uint8)
for n,x0,x1 in(('bench',6,22),('shelf',4,24)):Image.fromarray(flat(np.asarray(Image.open(f'{n}5.png').convert('RGB')),x0,x1)).save(f'{out}/{n}.jpg',quality=86,optimize=True)
for f in sorted(os.listdir(f'{IMG}/p')):
    if f.endswith('.webp'):Image.open(f'{IMG}/p/{f}').convert('RGB').resize((640,320),Image.LANCZOS).save(f'{out}/p/{f[:-5]}.jpg',quality=80,optimize=True)
print('OK share',sum(os.path.getsize(os.path.join(d,f)) for d,_,fs in os.walk(out) for f in fs)//1024,'KB')
