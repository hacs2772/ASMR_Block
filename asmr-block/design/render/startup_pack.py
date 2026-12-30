# 아이폰 홈 화면에서 열 때 잠깐 보이는 첫 화면 (없으면 하얗게 번쩍임). 쓰는 법: startup_pack.py <앱 assets 폴더> <웹 public 폴더>
#   아이폰은 화면 크기가 딱 맞는 그림만 씀 → 새 아이폰이 나오면 SIZES에 더하고, 찍혀 나오는 줄을 public/index.html에 붙이기
import os,sys
from PIL import Image
APP,WEB=sys.argv[1:3];OUT=f'{WEB}/startup';os.makedirs(OUT,exist_ok=True)
SIZES=[(440,956,3),(430,932,3),(428,926,3),(420,912,3),(414,896,3),(414,896,2),(414,736,3),(402,874,3),(393,852,3),(390,844,3),(375,812,3),(375,667,2)]
block=Image.open(f'{APP}/splash-icon.png').convert('RGBA');block=block.crop(block.getbbox())
for w,h,d in SIZES:
    W,H=w*d,h*d;k=round(W*.36);b=block.resize((k,round(block.height*k/block.width)),Image.LANCZOS)
    im=Image.new('RGBA',(W,H),(15,12,10,255));im.alpha_composite(b,((W-k)//2,(H-b.height)//2))
    name=f'{W}x{H}.png';im.convert('RGB').quantize(255,dither=Image.Dither.FLOYDSTEINBERG).save(f'{OUT}/{name}',optimize=True)
    print(f'    <link rel="apple-touch-startup-image" media="(device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {d}) and (orientation: portrait)" href="%PUBLIC_URL%/startup/{name}" />')
