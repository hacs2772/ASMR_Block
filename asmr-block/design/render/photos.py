# 블록 기본 사진: CC0·퍼블릭 도메인·CC BY 원본 → 2:1로 자르고 밤 분위기로 살짝 어둡게 → 960x480 webp
import sys,os
from PIL import Image
import numpy as np
D=os.environ['WORK'].rstrip('/')+'/';O=sys.argv[1];os.makedirs(O,exist_ok=True)
# 이름: (파일, 가로 가운데, 세로 가운데, 확대(1=폭 전체), 채도, 밝기, 색조)
P={
'wood':('ph2/soap_bar_8.jpg',.5,.5,.8,1,.6,(1.28,1,.74)),
'keyboard':('big/key_2.jpg',.5,.42,1,1,1,(1,1,1)),
'clock':('ph2/clock_0.jpg',.49,.4,.86,1,.92,(1,1,1)),
'nails':('ph2/nail_polish_5.jpg',.56,.52,.86,.95,.8,(1.04,1,.94)),
'glass':('ph2/water_glass_0.jpg',.55,.6,.86,1,1,(1,1,1)),
'rope':('ph2/cotton_4.jpg',.5,.5,1,1,.72,(1.08,1,.88)),
'brush':('ph2/paint_brush_4.jpg',.5,.55,1,.95,.78,(1.06,1,.92)),
'mic':('ph2/microphone_6.jpg',.5,.5,1,1,.85,(1.06,1,.92)),
'tweed':('ph2/blanket_4.jpg',.5,.5,1,.9,.8,(1.05,1,.92)),
'comb':('ph2/comb_1.jpg',.5,.6,1,1,.8,(1.08,1,.9)),
'pages':('ph2/library_1.jpg',.5,.5,1,.9,.7,(1.04,1,.9)),
'leaves':('ph2/autumn_leaves_5.jpg',.5,.5,1,1,1.05,(1,1,1)),
'foil':('ph2/foil_0.jpg',.5,.5,1,.0,1.25,(1,1,1)),
'candle':('ph2/candle_8.jpg',.68,.36,.62,1,.85,(1.06,1,.94)),
'bed':('ph2/pillow_4.jpg',.55,.62,.86,.8,.72,(1.08,1,.9)),
'towel':('ph2/towel_0.jpg',.42,.45,.86,.9,.75,(1.05,1,.94)),
'cherries':('ph2/bowl_8.jpg',.55,.55,.9,1,.85,(1,1,1)),
'headphones':('ph2/headphones_0.jpg',.44,.5,1,.55,.62,(1.05,1,.95)),
'honey':('ph2/honey_1.jpg',.5,.55,1,1,.72,(1,1,1)),
'wax':('ph2/candle_4.jpg',.6,.5,.86,1,.82,(1,1,1)),
'sand':('ph2/sand_5.jpg',.6,.45,1,.9,.75,(1.06,1,.9)),
'scissors':('ph2/scissors_3.jpg',.5,.58,.86,.9,.7,(1.06,1,.92)),
'fries':('ph2/chips_2.jpg',.55,.5,1,1,.88,(1,1,1)),
'pot':('ph2/bowl_7.jpg',.5,.42,.86,1,.72,(1,1,1)),
'frost':('ph2/snow_footprints_4.jpg',.45,.55,.9,1,1.15,(1,1,1)),
'rain':('big/rain_cc0.jpg',.5,.33,1,1,1.15,(1,1,1)),
'tent':('ph2/rain_window_0.jpg',.5,.6,1,.55,.62,(.86,.96,1.12)),
'stream':('ph2/waterfall_2.jpg',.5,.6,1,1,1.0,(1,1,1)),
'wave':('big/wave_7.jpg',.5,.42,1,1,1,(1,1,1)),
'thunder':('ph2/clouds_0.jpg',.4,.6,.9,1,.62,(.78,.92,1.3)),
'forest':('big/green.jpg',.5,.5,1,1,1,(1,1,1)),
'bird':('ph2/bird_3.jpg',.52,.5,.8,1,.85,(1,1,1)),
'fire':('big/fire_3.jpg',.45,.5,.7,1,1,(1,1,1)),
'stars':('ph2/mountain_snow_3.jpg',.5,.62,1,1,1.05,(1,1,1)),
'snow':('ph2/snow_footprints_5.jpg',.5,.55,1,1,.95,(1,1,1)),
'coffee':('ph2/coffee_cup_5.jpg',.52,.52,.9,1,1,(1,1,1)),
'crossing':('ph2/city_night_2.jpg',.5,.5,1,1,1.05,(1,1,1)),
'market':('ph2/market_8.jpg',.5,.55,1,1,.8,(1,1,1)),
'books':('ph2/library_2.jpg',.5,.5,1,.9,.8,(1.05,1,.9)),
'drive':('ph2/car_night_3.jpg',.5,.55,1,1,.8,(.92,1,1.08)),
'plane':('ph2/airplane_window_0.jpg',.5,.5,1,1,1.05,(1,1,1)),
'clouds':('ph2/clouds_2.jpg',.5,.5,1,1,.85,(1,1,1)),
'laundry':('ph2/washing_machine_0.jpg',.86,.69,.4,.9,.66,(1,1,1)),
'candles':('ph2/candle_7.jpg',.5,.45,.94,1,1,(1,1,1)),
'radio':('ph2/radio_0.jpg',.68,.5,.64,1,.92,(1,1,1)),
}
def curve(x):  # 어두운 곳은 눌러 주고 밝은 곳은 부드럽게
    return np.clip(x*x*(3-2*x)*.35+x*.65,0,1)
tot=0;T=[]
for k,(f,cx,cy,z,sat,br,tint) in P.items():
    im=Image.open(D+f).convert('RGB');W,H=im.size;w=W*z;h=w/2
    if h>H:h=H;w=2*h
    x0=min(max(cx*W-w/2,0),W-w);y0=min(max(cy*H-h/2,0),H-h)
    im=im.crop((round(x0),round(y0),round(x0+w),round(y0+h))).resize((960,480),Image.LANCZOS)
    a=(np.asarray(im).astype(float)/255)**2.2;g=(a@np.array([.2126,.7152,.0722]))[...,None]
    if k=='foil':g=np.clip((g-.02)/.55,0,1)**.8
    a=(g+(a-g)*sat)*br*np.array(tint);a=curve(np.clip(a,0,1)**(1/2.2))
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'));p=f'{O}/{k}.webp';im.save(p,quality={'tweed':42,'sand':46,'market':58,'honey':60,'crossing':62,'forest':62,'wood':62}.get(k,74),method=6);tot+=os.path.getsize(p);T.append((k,im,os.path.getsize(p)))
print(len(T),tot)
if len(sys.argv)>2:
    from PIL import ImageDraw
    C=7;s=Image.new('RGB',(C*270,((len(T)+C-1)//C)*152),(12,10,9));d=ImageDraw.Draw(s)
    for i,(k,im,b) in enumerate(T):
        s.paste(im.resize((264,132),Image.LANCZOS),(i%C*270,i//C*152+16));d.text((i%C*270+4,i//C*152+3),f'{k} {b//1024}K',fill=(255,225,170))
    s.save(sys.argv[2])
