# 블록 안 "창문에 맺힌 비" 사진: 물방울 사진(CC0)을 푸른 밤 창문처럼 어둡게 → big/rain_cc0.jpg
import os
from PIL import Image
import numpy as np
D=os.environ['WORK'].rstrip('/')+'/'
a=np.asarray(Image.open(D+'ph2/water_glass_1.jpg').convert('RGB')).astype(float)/255
h,w,_=a.shape;l=a**2.2;g=l@np.array([.2126,.7152,.0722])
Y,X=np.mgrid[0:h,0:w];X=X/w;Y=Y/h
m=.10+1.15*np.exp(-(((X-.63)/.2)**2+((Y-.34)/.2)**2))+.42*np.exp(-(((X-.24)/.16)**2+((Y-.24)/.13)**2))
x=np.clip(g[...,None]+(l-g[...,None])*.7,0,None)
x=(x**1.55)*1.75*np.array((.50,.80,1.30))*m[...,None]
x=np.clip(x/(1+x*.18),0,1)**(1/2.2)
Image.fromarray((x*255).astype('uint8')).resize((1593,1062),Image.LANCZOS).save(D+'big/rain_cc0.jpg',quality=94)
