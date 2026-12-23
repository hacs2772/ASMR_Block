# 휴대폰 장면 마무리: 앱 화면 세 장(app_{a,b,c}_{언어}.png)을 얹음. a는 장면 전체, b·c는 화면 자리만(나머지는 투명) → 겹쳐서 스르르 바뀜
#   phone_pack.py <언어> <장면들>   예: phone_pack.py ko pc ph → out/img/{pc,ph}_{a,b,c}_ko.webp
import numpy as np,sys,os,json
from PIL import Image
from phone_scene import scene,ui
# 3D로 찍을 때 쓴 화면의 밝은 버튼이 나무 받침에 비친 자국: 옆 나무결로 덮음  (x0,x1,y0,y1, 가져올 만큼 옆)
SPOT=dict(pc=(1176,1266,972,1006,104),ph=(426,535,1566,1604,118))
def clean(b,n):
    x0,x1,y0,y1,d=SPOT[n];m=np.zeros(b.shape[:2],np.float32);m[y0:y1,x0:x1]=1
    from PIL import ImageFilter
    m=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(7))).astype(np.float32)[...,None]/255
    c=b.copy();sl=(J_['quad'][2][1]-J_['quad'][3][1])*b.shape[0]/((J_['quad'][2][0]-J_['quad'][3][0])*b.shape[1])   # 받침 기울기만큼 위아래도 맞춤
    c=np.roll(np.roll(b,-d,1),int(round(-d*sl)),0);return b*(1-m)+c*m,m
def hide(b,J):
    # 나무 받침에 꽂혀 가려진 아래쪽: 까만 화면이 끝나는 줄을 찾아 그 아래는 얹지 않음
    h,w=b.shape[:2];q=J['quad'];L=b.mean(-1);x0,x1=q[3][0]*w,q[2][0]*w;X=np.arange(int(x0+(x1-x0)*.08),int(x1-(x1-x0)*.08));Y=[]
    for x in X:
        y=int(q[3][1]*h+8)
        while y>0 and L[y,x]>.045:y-=1
        Y.append(y+1)
    Y=np.array(Y,float);X=X.astype(float)
    for _ in range(4):a,c=np.polyfit(X,Y,1);k=np.abs(a*X+c-Y)<2.5;X,Y=X[k],Y[k]
    a,c=np.polyfit(X,Y,1);yy,xx=np.mgrid[0:h,0:w];return np.clip(a*xx+c-yy+.5,0,1).astype(np.float32)[...,None],(round(a,4),round(c,1),len(X))
def noise(sh,s=1.1,seed=2):return (np.random.default_rng(seed).random(sh)-.5)*s/255
lang=sys.argv[1]
for n in sys.argv[2:]:
    b,J=scene(n);J_=J;h,w=b.shape[:2];tot=0;hd,info=hide(b,J);b,_=clean(b,n);print(n,info)
    for k in 'abc':
        I,M=ui(f'{k}_{lang}',J,w,h);M=M*hd;scr=1-(1-I*.97)*(1-np.clip(b,0,1))
        if k=='a':
            o=b*(1-M)+scr*M;o=np.clip(o+noise(o.shape),0,1);im=Image.fromarray((o*255+.5).astype(np.uint8))
        else:
            sc=scr*(M>0);al=M;col=np.where(al>0,(sc*M+b*(1-M)),0);im=Image.fromarray((np.concatenate([col,al],-1)*255+.5).clip(0,255).astype(np.uint8),'RGBA')
            t=Image.fromarray((np.clip(b*(1-al)+col*al,0,1)*255).astype(np.uint8));t.save(f'v_{n}_{k}_{lang}.png')
        f=f'out/img/{n}_{k}_{lang}.webp';im.save(f,quality=86 if k=='a' else 88,method=6);tot+=os.path.getsize(f)
        if k=='a':im.save(f'v_{n}_{lang}.png')
    print(n,lang,(w,h),tot//1024,'KB')
