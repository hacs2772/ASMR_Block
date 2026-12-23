# 블록 그림 이름표(frontend/src/styles/blocks.css) 만들기: python3 styles.py ../../frontend/src/styles
import os,sys
F=sys.argv[1].rstrip('/');u=lambda p:f'url(./img/{p}.webp)'
row=lambda sel,v:f'{sel} {{ '+'; '.join(f'{k}: {x}' for k,x in v)+'; }'
o=['/* 유리 블록 그림 이름표. design/README.md의 스크립트가 만들어 줌 (손으로 고치지 않음) */']
for g in 'tap scratch crinkle whisper slime cut rain nature place noise'.split():
    v=[(f'--{n}',u(f'b/{g}_{s}_{p}')) for s,names in(('off','lmr'),('on',('ll','lm','lr'))) for n,p in zip(names,'lmr')]
    for n in(1,2,3):v+=[(f'--o{n}',u(f'b/{g}_off_{n}')),(f'--i{n}',u(f'b/{g}_on_{n}'))]
    o.append(row(f'.gl-{g}',v))
for k in 'beus':o.append(row(f'.gw-{k}',[(f'--m{n}',u(f'g/{k}_{n}')) for n in('l','m','r',1,2,3)]))
o.append('/* 기본 사진 (블록에 올린 사진이 없을 때, lib/glass.js PHOTO_BY_CODE) */')
o+=[f'.ph-{f[:-5]} {{ background-image: url(./img/p/{f}); }}' for f in sorted(os.listdir(f'{F}/img/p'))]
open(f'{F}/blocks.css','w',encoding='utf-8').write('\n'.join(o)+'\n')
