# 세로(휴대폰) 첫 화면 장면을 아래로 8.5% 내려 글과 스탠드 사이를 넓히고 아래 빈 어둠을 줄임
import numpy as np,json
S=.085
for k in('moon','lamp','b0','b1','b2','b3'):
    a=np.load(f'fin/m_{k}.npy');h=a.shape[0];d=round(h*S);top=a[2:26].mean(0,keepdims=True);K=61;w=np.pad(top,((0,0),(K//2,K//2),(0,0)),'edge')
    sm=np.stack([np.convolve(w[0,:,c],np.ones(K)/K,'valid') for c in range(a.shape[2])],-1)[None]
    b=np.concatenate([np.repeat(sm,d,0),a[:h-d]],0).astype(a.dtype);n=round(h*.05)   # 이어진 곳이 안 보이게 살짝 섞음
    for i in range(n):b[d+i]=b[d+i]*(i/n)+sm[0]*(1-i/n) if i<n else b[d+i]
    np.save(f'fin/n_{k}.npy',b)
print('OK',a.shape,d)
