import numpy as np
from PIL import Image
A=np.array([[.6274,.3293,.0433],[.0691,.9195,.0113],[.0164,.0880,.8956]]);Ai=np.array([[1.6605,-.5876,-.0728],[-.1246,1.1329,-.0083],[-.0182,-.1006,1.1187]])
I=np.array([[.856627153315983,.0951212405381588,.0482516061458583],[.137318972929847,.761241990602591,.101439036467562],[.11189821299995,.0767994186031903,.811302368396859]])
O=np.array([[1.1271005818144368,-.11060664309660323,-.016493938717834573],[-.1413297634984383,1.157823702216272,-.016493938717834257],[-.14132976349843826,-.11060664309660294,1.2519364065950405]])
def agx(c,ex=1,sl=1.0,pw=1.0,sat=1.0):
    c=np.maximum(c@A.T*ex,0)@I.T;c=np.log2(np.maximum(c,1e-10));c=np.clip((c+12.47393)/(4.026069+12.47393),0,1)
    x2=c*c;x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232
    c=np.maximum(c*sl,0)**pw;l=(c@np.array([.2126,.7152,.0722]))[...,None];c=l+(c-l)*sat
    c=np.maximum(c@O.T,0)**2.2;c=np.clip(c@Ai.T,0,1);return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
if __name__=='__main__':
    L={k:np.load(f't_{k}.npy').astype(np.float32) for k in('moon','lamp','b0','b1','b2','b3')}
    S={'night':dict(moon=.9,b0=.8,b1=.9,b2=.9,b3=.7),'rain':dict(moon=.8,b2=1.5,b0=.05,b1=.05,b3=.05),'fire':dict(moon=.8,b1=1.6,b0=.05,b2=.05,b3=.05),'lamp':dict(moon=.2,lamp=.8)}
    G=[(1,1,1,1),(1.15,1,1.25,1.25),(1.35,1,1.4,1.35)]
    W=Image.new('RGB',(640*4,360*len(G)))
    for j,g in enumerate(G):
        for i,(n,w) in enumerate(S.items()):
            im=agx(sum(L[k]*v for k,v in w.items()),*g);W.paste(Image.fromarray((im*255+.5).astype(np.uint8)),(i*640,j*360))
    W.resize((1920,270*len(G))).save('v.png')
