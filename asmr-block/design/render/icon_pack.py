# 아이콘 그림(icon.py)을 앱·웹 아이콘 파일로. 쓰는 법: icon_pack.py <앱 assets 폴더> <웹 public 폴더>   (WORK/icon/{full,back,front}.npy)
#   아이콘 = 불 켜진 유리 블록 하나. 창 가운데가 가장 밝고 벽은 어둡게 → 작게 줄여도 "불 켜진 블록"으로 보임
import os,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from grade import agx
APP,WEB=sys.argv[1:3];I=os.path.join(os.environ['WORK'],'icon');N=1024;BG=(15,12,10)
load=lambda n:np.load(f'{I}/{n}.npy').astype('f4')
yy,xx=(np.mgrid[0:N,0:N]+.5)/N
def lit(a,mask,cx,cy,w,h,wall):
    """벽은 블록에서 멀수록 어둡게, 창(cx,cy,w,h: 0~1)은 가운데부터 환하게"""
    d=np.sqrt(((xx-cx)/.62)**2+((yy-cy)/.5)**2);k=mask+(1-mask)*(wall+(1-wall)*np.exp(-(d*1.2)**2))[...,None]
    if not w:return a*k
    win=((abs(xx-cx)<w/2)&(abs(yy-cy)<h/2))[...,None]
    g=1+2.6*np.exp(-(((xx-cx)/(.62*w))**2+((yy-cy)/(.7*h))**2))[...,None]
    return a*k*np.where(win,g,1)
def grade(a,bloom=.1):
    p=agx(a,1.25,1,1.62,1.3).clip(0,1);im=Image.fromarray((p*255+.5).astype('u1'))
    b=np.asarray(im.filter(ImageFilter.GaussianBlur(N*.045))).astype('f4')/255
    return 1-(1-p)*(1-b*bloom*2)   # 창 불빛이 살짝 번짐
pic=lambda p:Image.fromarray((np.clip(p,0,1)*255+.5).astype('u1'))
save=lambda im,path,s=None:(im if s is None else im.resize((s,s),Image.LANCZOS)).save(path,optimize=True)
full,back,front=load('full')[...,:3],load('back')[...,:3],load('front');al=front[...,3:4]
# front·back은 full보다 1.5배 멀리서 찍음(6.1칸 : 4.05칸) → 같은 자리로 맞춘 블록 모양
o=N*(1-4.6/6.9)/2;A=np.asarray(Image.fromarray(front[...,3]).resize((N,N),Image.BICUBIC,box=(o,o,N-o,N-o)))[...,None].clip(0,1)
WIN=(.559,.555,.618,.349);far=lambda v,c=.5:c+(v-c)*4.6/6.9   # 창 자리 (full 기준) → 멀리서 찍은 그림의 자리
FAR=(far(WIN[0]),far(WIN[1]),WIN[2]*4.6/6.9,WIN[3]*4.6/6.9)
icon=pic(grade(lit(full,A,*WIN,.14)));save(icon,f'{APP}/icon.png')
for n,s in (('icon-512',512),('icon-192',192),('apple-touch-icon',180)):save(icon,f'{WEB}/{n}.png',s)
# 안드로이드: 뒤 그림과 블록을 따로. 둥글게 잘려도 블록이 다 보이게 조금 작게, 늘어난 가장자리는 이어 칠함
def small(a,k=.9):
    m=round(N*k);e=(N-m)//2;im=np.asarray(pic(a).resize((m,m),Image.LANCZOS));return np.pad(im,((e,N-m-e),(e,N-m-e),(0,0)),mode='edge')
# 뒤 그림에는 블록이 없어서 창 불빛 대신 판에 비친 빛만
bg=grade(lit(back,np.zeros_like(al),FAR[0],.62,0,0,.14),.06);bg=small(bg);Image.fromarray(bg).save(f'{APP}/android-icon-background.png',optimize=True)
un=np.where(al>0,front[...,:3]/np.maximum(al,1e-3),0);fg=grade(lit(un,np.ones_like(al),*FAR,1),.05)
fg=np.dstack([pic(fg),np.asarray(pic(al[...,0]))]);m=round(N*.9);e=(N-m)//2
pre=fg.astype('f4');pre[...,:3]*=pre[...,3:]/255;pre=np.dstack([np.asarray(Image.fromarray(pre[...,c]).resize((m,m),Image.LANCZOS)) for c in range(4)]).clip(0,255)
rgb=np.where(pre[...,3:]>0,pre[...,:3]*255/np.maximum(pre[...,3:],1),0).clip(0,255);F=np.zeros((N,N,4),'u1');F[e:e+m,e:e+m]=np.dstack([rgb,pre[...,3]])
F=Image.fromarray(F,'RGBA');F.save(f'{APP}/android-icon-foreground.png',optimize=True)
both=Image.fromarray(bg).convert('RGBA');both.alpha_composite(F);save(both.convert('RGB'),f'{WEB}/icon-maskable-512.png',512)
# 첫 화면: 블록만 투명 바탕에 크게 (블록 둘레만 잘라 가운데로)
x0,y0,x1,y1=F.getbbox();c=F.crop((x0,y0,x1,y1));k=820/max(c.size);c=c.resize((round(c.width*k),round(c.height*k)),Image.LANCZOS)
S=Image.new('RGBA',(N,N));S.alpha_composite(c,((N-c.width)//2,(N-c.height)//2));S.save(f'{APP}/splash-icon.png',optimize=True)
# 한 가지 색(안드로이드 테마 아이콘·알림 아이콘): 로고 모양 그대로 (Brand.tsx LogoMark, 32x22)
def mono(size,width,line=1.5):
    s=4;im=Image.new('L',(size*s,size*s));d=ImageDraw.Draw(im);u=width*s/32;ox=(size*s-32*u)/2;oy=(size*s-22*u)/2
    r=lambda x,y,w,h,q,f:d.rounded_rectangle([ox+x*u,oy+y*u,ox+(x+w)*u,oy+(y+h)*u],q*u,fill=f)
    h=line/2
    for x in (5,13,21):r(x-h,1-h,6+line,6,1.4+h,255);r(x+h,1+h,6-line,6,1.4-h,0)
    r(1-h,4.8-h,30+line,16.2+line,2+h,255);r(1+h,4.8+h,30-line,16.2-line,2-h,0);r(4.4,8.2,23.2,9.4,0,255)
    a=im.resize((size,size),Image.LANCZOS);w=Image.new('RGBA',(size,size),(255,255,255,0));w.putalpha(a);return w
mono(N,520).save(f'{APP}/android-icon-monochrome.png',optimize=True);mono(96,84,2).save(f'{APP}/notification-icon.png',optimize=True)
# 아주 작은 파비콘은 3D 대신 로고 모양 (어두운 바탕 + 불 켜진 창)
def fav(size):
    s=8;im=Image.new('RGBA',(size*s,size*s));d=ImageDraw.Draw(im);n=size*s;d.rounded_rectangle([0,0,n-1,n-1],n*.22,fill=(27,21,17,255))
    u=n*.8/32;ox=n*.1;oy=(n-22*u)/2;r=lambda x,y,w,h,q,f:d.rounded_rectangle([ox+x*u,oy+y*u,ox+(x+w)*u,oy+(y+h)*u],q*u,fill=f);ink,lamp,dark=(245,240,231,255),(255,233,196,255),(27,21,17,255);h=1.15
    for x in (5,13,21):r(x-h,1-h,6+2*h,6,1.4+h,ink);r(x+h,1+h,6-2*h,6,.4,dark)
    r(1-h,4.8-h,30+2*h,16.2+2*h,2+h,ink);r(1+h,4.8+h,30-2*h,16.2-2*h,1,dark);r(5,8.8,22,8.2,.4,lamp)
    return im.resize((size,size),Image.LANCZOS)
f=fav(48);f.save(f'{APP}/favicon.png',optimize=True);f.save(f'{WEB}/favicon.png',optimize=True)
print('OK icon')
