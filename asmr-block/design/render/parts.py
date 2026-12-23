# 트리거 10색 전부 + 1~3칸 짧은 블록. 결과: p6/{색}{칸}_{off|on}.exr
import sys
import part
from part import go,R
part.PAL.update({'honey':('#a87f12','#ffdf6e'),'lime':('#5c8a1c','#c6f06a'),'smoke':('#4b4f5b','#d3daea')})
import os;os.makedirs(f'{R}p6',exist_ok=True)
for job in sys.argv[2:]:
    c,n=job.split(':')
    for s in('off','on'):go(c,s=='on',int(n),f'{R}p6/{c}{n}_{s}.exr',int(sys.argv[1]))
