# 앱 그림 넣기: 웹 그림·이음 조각을 mobile/assets/glass로 옮기고 이름표(glassImages.ts)를 만듦. 사용법 그림의 '불 끄기' 장면은 웹 첫 화면 사진을 잘라 씀
# 쓰는 법: app_assets.py <블록 조각 폴더> <빛 조각 폴더>   (parts_pack·glow_pack이 만든 폴더, _s = 8칸 이음 조각). 전등 두 장은 lamp_pack.py가 먼저 넣음
import os,re,shutil,sys
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));W=f'{HERE}/../../frontend/src/styles/img';A=f'{HERE}/../../mobile/assets/glass'
GROUPS='tap scratch crinkle whisper slime cut rain nature place noise'.split();PARTS='l s r 1 2 3'.split()
for d in 'bgp':os.makedirs(f'{A}/{d}',exist_ok=True)
for g in GROUPS:
    for s in('off','on'):
        for p in PARTS:shutil.copy(f'{sys.argv[1]}/{g}_{s}_{p}.webp',f'{A}/b/')
for k in 'beus':
    for p in PARTS:shutil.copy(f'{sys.argv[2]}/{k}_{p}.webp',f'{A}/g/')
photos=sorted(f[:-5] for f in os.listdir(f'{W}/p') if f.endswith('.webp'))
for f in photos:Image.open(f'{W}/p/{f}.webp').convert('RGB').resize((720,360),Image.LANCZOS).save(f'{A}/p/{f}.webp',quality=74,method=6)
for f in('bench','bench_start','shelf'):shutil.copy(f'{W}/{f}.webp',f'{A}/')
for f,o_ in(('lamp','room_lamp'),('night','room_night')):   # 430:240, 협탁이 보이는 오른쪽 아래
    im=Image.open(f'{W}/../../assets/hero/{f}.webp').convert('RGB');w=int(im.width*.62);h=int(w*240/430);x,y=int((im.width-w)*.8),int((im.height-h)*.78)
    im.crop((x,y,x+w,y+h)).resize((960,535),Image.LANCZOS).save(f'{A}/{o_}.webp',quality=80,method=6)
r=lambda p:f"require('../../../assets/glass/{p}.webp')"
o=["/* 유리 블록 그림 이름표. asmr-block/design/render/app_assets.py가 만들어 줌 (손으로 고치지 않음) */",
"import type { ImageSourcePropType } from 'react-native';","import type { GlassName } from '@/lib/glass';","",
"/** l·r = 왼쪽·오른쪽 끝 3칸, s = 가운데 8칸 이음 조각, n1~n3 = 1~3칸짜리 통그림 */",
"export type Strip = { l: ImageSourcePropType; s: ImageSourcePropType; r: ImageSourcePropType; n1: ImageSourcePropType; n2: ImageSourcePropType; n3: ImageSourcePropType };",
"export type GlowKind = 'b' | 'e' | 'u' | 's';",""]
key=lambda p:f'n{p}' if p.isdigit() else p
o.append('export const glassImages: Record<GlassName, { off: Strip; on: Strip }> = {')
for g in GROUPS:
    o.append(f'  {g}: {{')
    for s in('off','on'):o.append(f'    {s}: {{ '+', '.join(f'{key(p)}: '+r(f'b/{g}_{s}_{p}') for p in PARTS)+' },')
    o.append('  },')
o+=['};','','/** 켜진 블록이 번지는 빛 (투명도 그림, tintColor로 색을 입힘): b 판 첫째 줄 · e 판 바깥 · u 둘째 줄 · s 선반 */','export const glowImages: Record<GlowKind, Strip> = {']
o+=[f'  {k}: {{ '+', '.join(f'{key(p)}: '+r(f'g/{k}_{p}') for p in PARTS)+' },' for k in 'beus']
o+=['};','','/** 기본 사진 (이름은 lib/glass.ts PHOTO_BY_CODE) */','export const photoImages: Record<string, ImageSourcePropType> = {']
o+=[f'  {f}: '+r(f'p/{f}')+',' for f in photos]
o+=['};','']+[(f"/** 사용법 그림의 침대 옆 협탁: 전등 켠 방 · 불 끄고 블록만 켜진 방 */\n" if f=='room_lamp' else '')+f"export const {n}: ImageSourcePropType = {r(f)};" for n,f in(('benchImage','bench'),('benchStartImage','bench_start'),('shelfImage','shelf'),('lampImage','lamp_off'),('lampGlowImage','lamp_glow'),('roomLampImage','room_lamp'),('roomNightImage','room_night'))]
open(f'{HERE}/../../mobile/src/components/brand/glassImages.ts','w',encoding='utf-8').write('\n'.join(o)+'\n')
print('OK',len(photos),sum(os.path.getsize(os.path.join(d,f)) for d,_,fs in os.walk(A) for f in fs)//1024,'KB')
