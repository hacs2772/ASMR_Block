# p5·p6의 블록 그림 -> 화면에서 쓰는 조각. 1칸 = 100px, 블록 앞면 왼쪽 위가 (100, 90), 둘레는 투명
#   {색}_{off|on}_l(왼쪽 2칸, 300x300) · _m(가운데 1칸 반복, 100x300, 웹) · _s(가운데 8칸 띠, 800x300, 앱) · _r(오른쪽 2칸, 300x300) · _1 _2 _3(짧은 블록 통째로)
import numpy as np,json,os,sys
from PIL import Image
from grade import agx
G=(1.15,1,1.28,1.08);LO,KN,OG=.32,.78,.27
FIX=dict(green=(1.32,1.22),teal=(1.18,1.1),plum=(1.12,1.08),rose=(1.15,1.12),amber=(1.1,1.08),honey=(1.12,1.1),lime=(1.2,1.16),smoke=(1.0,1.06))
SRC=dict(tap=('amber',),scratch=('honey',),crinkle=('lime',),whisper=('rose',),slime=('plum',),cut=('red',),rain=('blue',),nature=('green',),place=('teal',),noise=('smoke',))
def L(c,n,s):
    f=f'p5/{c}_{s}' if n==5 and os.path.exists(f'p5/{c}_{s}.npy') else f'p6/{c}{n}_{s}'
    return np.load(f+'.npy').astype(np.float32),f
def part(c,n):
    (o,f),(q,_)=L(c,n,'off'),L(c,n,'on');J=json.load(open(f+'.json'));x0,y0,x1,y1=[int(round(v)) for v in J['win']]
    a=np.clip(o[...,3:],0,1);lo=o[...,:3]/np.maximum(a,1e-3);ln=q[...,:3]/np.maximum(np.clip(q[...,3:],0,1),1e-3);R={}
    for s,v in(('off',lo*OG),('on',lo*LO+ln*KN)):
        A=a.copy();w=lo[y0:y1,x0:x1]*.8;v=agx(v,*G);r=agx(w,*G);m=r.max(-1,keepdims=True);A[y0:y1,x0:x1]=np.clip(m-.02,0,1);v[y0:y1,x0:x1]=r/np.maximum(m,1e-3)
        v=np.clip(v,0,1)
        if s=='on' and c in FIX:
            sa,co=FIX[c];l=(v*np.array([.2126,.7152,.0722])).sum(-1,keepdims=True);v=np.clip(l+(v-l)*sa,0,1)**co
        R[s]=np.concatenate([v,A],-1)
    return R,J
def place(r,J,n):
    P=130;w=np.pad(r,((P,P),(P,P),(0,0))).astype(np.float32);w[...,:3]*=w[...,3:]          # 투명한 곳과 섞이지 않게 미리 곱함
    X0=J['x0']+P-100*1.2;Y0=J['top']+P-90*1.2;W=(n+2)*100;box=(X0,Y0,X0+W*1.2,Y0+360)
    o=np.stack([np.asarray(Image.fromarray(w[...,i],'F').resize((W,300),Image.LANCZOS,box=box)) for i in range(4)],-1)
    a=np.clip(o[...,3:],0,1);return np.concatenate([np.clip(o[...,:3]/np.maximum(a,1e-3),0,1),a],-1)
def save(a,o):
    im=(np.clip(a,0,1)*255+.5).astype(np.uint8);im[im[...,3]==0]=0;Image.fromarray(im,'RGBA').save(o,quality=86,alpha_quality=90,method=6,exact=True);return os.path.getsize(o)
if __name__=='__main__':
    out=sys.argv[1];os.makedirs(out,exist_ok=True);t=0
    for k,(c,) in SRC.items():
        for n in(5,1,2,3):
            R,J=part(c,n)
            for s in('off','on'):
                im=place(R[s],J,n)
                if n==5:
                    t+=save(im[:,:300],f'{out}/{k}_{s}_l.webp')+save(im[:,300:400],f'{out}/{k}_{s}_m.webp')+save(im[:,400:],f'{out}/{k}_{s}_r.webp')+save(np.tile(im[:,300:400],(1,8,1)),f'{out}/{k}_{s}_s.webp')
                    if s=='on':print(k,'이음새',round(float(np.abs(im[:,300]*im[:,300,3:]-im[:,399]*im[:,399,3:]).mean())*255,2),end=' ')
                else:t+=save(im,f'{out}/{k}_{s}_{n}.webp')
    print('\n',t//1024,'KB')
