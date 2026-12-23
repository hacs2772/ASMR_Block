# 블록 불빛이 벽·나무에 번지는 그림(투명도만). 1칸 = 24px, 양옆 4칸씩 더 넓음
#   {b|e|u|s}_{1,2,3} 짧은 블록 통째로 / _l(6칸) _m(1칸, 반복, 웹) _s(8칸 띠, 앱) _r(6칸) = 4칸부터
#   b 나무판 첫째 줄 · e 판 바깥(돌기 없이 매끈하게) · u 둘째 줄 · s 선반
import numpy as np,os,sys
from PIL import Image
out=sys.argv[1];os.makedirs(out,exist_ok=True);rng=np.random.default_rng(3);tot=0;P=.8;TOP=.8;PP=24
sm=lambda q:q*q*(3-2*q)
def maps(k,n):
    a=np.load(f'g5/{k}{n}.npy').astype(np.float32)[...,:3]@np.array([.2126,.7152,.0722],np.float32);h,w=a.shape
    top=4.6;vv=top-(np.arange(h)+.5)/24.;xx=(np.arange(w)+.5)/24.-4;cv=.7 if k!='u' else 2.57
    m=min(n/2,.5);wl=a[(vv>cv+.4)&(vv<cv+1.6)][:,(xx>n/2-m)&(xx<n/2+m)] if n<4 else a[(vv>cv+.4)&(vv<cv+1.6)][:,(xx>0)&(xx<n)]
    ref=np.percentile(wl,98);v=np.clip(a/ref,0,None);v=(v/(1+v*.55))**P;v=v/(1/1.55)**P*TOP*.72;v=np.minimum(v,TOP)
    if n<4:v=v*{1:.74,2:.86,3:.95}[n]
    dx=np.clip(np.abs(xx-n/2)-n*.25,0,None)/(n*.25+4);dy=np.where(vv>cv,(vv-cv)/(top-cv),0);r=np.sqrt(dx[None]**2+dy[:,None]**2);wx=sm(np.clip((1-r)/.85,0,1));lo=vv.min()
    wy=np.clip((vv-lo)/.7,0,1)[:,None] if k!='u' else np.clip((vv-.9)/1.2,0,1)[:,None]
    R=[(k,v)]
    if k=='b':
        hi=v[(vv>.85)&(vv<1.05)].mean(0);lo2=v[(vv<-1.02)&(vv>-1.3)].mean(0);K=25;s=lambda z:np.convolve(np.pad(z,K//2,'edge'),np.ones(K)/K,'valid');hi,lo2=s(hi),s(lo2);z=v.copy();q=sm(np.clip((.85-vv)/1.87,0,1));b=(vv<=.9)&(vv>=-1.06)
        z[b]=(hi[None]*(1-q[b][:,None])+lo2[None]*q[b][:,None]);R.append(('e',z))
    return [(j,np.clip(z*wx*wy,0,1)) for j,z in R]
def save(v,o):
    global tot
    u=np.clip(v*255+rng.random(v.shape)-.5+.5,0,255).astype(np.uint8);im=np.zeros((*v.shape,4),np.uint8);im[...,:3]=255;im[...,3]=u
    Image.fromarray(im,'RGBA').save(f'{out}/{o}.webp',quality=80,alpha_quality=80,method=6);tot+=os.path.getsize(f'{out}/{o}.webp')
for k in 'bus':
    for n in(1,2,3):
        for j,v in maps(k,n):save(v,f'{j}_{n}')
    for j,v in maps(k,8):                       # 8칸 그림에서 가운데 1칸을 반복 조각으로
        c=8*PP;mid=(v[:,c-PP:c]+v[:,c:c+PP])/2
        # 좌우가 똑같이 이어지게 (한 칸 주기): 앞뒤 12px를 서로 섞음
        ramp=np.linspace(0,1,PP)[None];mid=mid*(1-ramp*0)+0;e=(mid[:,:1]+mid[:,-1:])/2;edge=np.clip(1-np.minimum(np.arange(PP),PP-1-np.arange(PP))/4.,0,1)[None];mid=mid*(1-edge)+e*edge
        L=v[:,:6*PP].copy();R=v[:,-6*PP:].copy();x=(np.arange(6*PP)+.5)/PP;t=np.tile(mid,(1,6));q=sm(np.clip((x-3)/3,0,1))[None]
        L=L*(1-q)+t*q;R=R*(1-q[:,::-1])+t*q[:,::-1]
        save(L,f'{j}_l');save(mid,f'{j}_m');save(np.tile(mid,(1,8)),f'{j}_s');save(R,f'{j}_r')
        print(j,'이음새',round(float(np.abs(L[:,-1]-mid[:,0]).max())*255,1),round(float(np.abs(R[:,0]-mid[:,-1]).max())*255,1))
print(tot//1024,'KB')
