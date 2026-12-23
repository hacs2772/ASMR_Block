# 나무판·선반 배경을 끝없이 이어지는 타일로: [시작 조각][반복 타일]. 이어지는 곳은 앞 내용과 섞어서 티가 안 나게
import numpy as np,os,sys
from PIL import Image
os.makedirs('out/tile',exist_ok=True)
U=96
s=lambda t:(lambda q:q*q*(3-2*q))(np.clip(t,0,1))
def load(src):
    im=Image.open(src).convert('RGB');return np.asarray(im).astype(np.float32)
def flat(a,x0,x1):            # 좌우로 천천히 변하는 밝기를 x0~x1 구간 평균에 맞춤 (타일이 반복될 때 얼룩 방지)
    K=U*3+1;c=a.mean((0,2));c=np.convolve(np.pad(c,K//2,'edge'),np.ones(K)/K,'valid');ref=c[x0:x1].mean();return a*(ref/c)[None,:,None]
def fade(h,top,bot):          # 위아래로 사라지는 투명도
    y=np.arange(h)+.5;return s(y/(top*U))*s((h-y)/(bot*U))
def save(rgb,A,o,q=82):
    r=np.random.default_rng(1).random(A.shape)-.5;a=np.clip(A*255+r*(A>0)*(A<1),0,255)
    Image.fromarray(np.concatenate([np.clip(rgb,0,255),a[...,None]],-1).astype(np.uint8),'RGBA').save(o,quality=q,alpha_quality=85,method=6);print(o,rgb.shape[:2],os.path.getsize(o)//1024,'KB')
def tile(a,x0,n,mix):         # x0칸부터 n칸을 반복 타일로. 마지막 mix칸은 x0 바로 앞 내용으로 바뀜
    x0*=U;w=n*U;m=mix*U;t=a[:,x0:x0+w].copy();k=s((np.arange(m)+.5)/m)[None,:,None];t[:,w-m:]=t[:,w-m:]*(1-k)+a[:,x0-m:x0]*k;return t
b=load('bench5.png');h=b.shape[0];b=flat(b,U*6,U*22);A=fade(h,5.2,1.05)
st=b[:,:6*U];save(st,np.repeat(A[:,None],st.shape[1],1),'out/tile/bench_start.webp')
t=tile(b,6,16,3);save(t,np.repeat(A[:,None],t.shape[1],1),'out/tile/bench.webp')
c=load('shelf5.png');h=c.shape[0];c=flat(c,U*4,U*24);A=fade(h,4.0,.62)
t=tile(c,5,20,4);save(t,np.repeat(A[:,None],t.shape[1],1),'out/tile/shelf.webp')
# 확인: 시작 + 타일 두 번
v=np.concatenate([st,tile(b,6,16,3),tile(b,6,16,3)],1);Image.fromarray(np.clip(v,0,255).astype(np.uint8)).resize((v.shape[1]//3,v.shape[0]//3),3).save('v1.png')
v=np.concatenate([t,t],1);Image.fromarray(np.clip(v,0,255).astype(np.uint8)).resize((v.shape[1]//3,v.shape[0]//3),3).save('v2.png')
