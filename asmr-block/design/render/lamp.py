# 앱 플레이어: 나무판 뒤에 서 있는 버섯 전등 (꺼진 전등만 투명 바탕으로, 나무판에 가리는 곳은 잘라 냄)
#   lamp.py <off|glow> <1칸 px> <샘플> <out.exr>    off = 밤빛에 어렴풋한 전등 · glow = 앞 블록이 켜졌을 때 전등에 비치는 빛 (밝기만 씀)
#   그림 = 전등 가운데에서 왼쪽·오른쪽 3.6칸, 나무판 그림 바닥(-1.95)에서 위로 11칸
from room import *
import sys
mode,PP,sm,out=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),sys.argv[4];K,EL,SC=.26,13,.68;glow=mode=='glow'
sc,area=reset(sm);sc.render.film_transparent=True;sc.cycles.sample_clamp_indirect=3;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.015
next(q for q in sc.world.node_tree.nodes if q.type=='BACKGROUND').inputs[1].default_value=0
def soft(loc,sx,sy,e,cc,t):
    o=area(loc,(0,0,0),sx,sy,e,cc);o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();return o
def plane(x0,x1,y0,y1,z0,z1,m):
    o=mesh_box(x0,x1,y0,y1,z0,z1,.03,3);o.data.materials.clear();o.data.materials.append(m);o.visible_camera=False;return o
plane(-30,30,6.2,7,-3,30,tex('wall','clay_plaster',.035,(.86,.93,1.0),(.7,.95),.6,0,0,.16));plane(-30,30,-9,6.2,-1.2,-.42,tex('table','walnut_veneer',.045,(.5,.4,.33),(.25,.45),.1,math.pi/2,.3))
p=wood_plate(-14,28,-.42,.42,2,tex('plate','oak_veneer_01',.09,(1.2,1.1,.98),(.4,.65),.15,math.pi/2,0,.8))
for v in p.data.vertices:v.co.x-=K*(v.co.y+.98)
p.data.update();p.is_holdout=True
opal,ob=principled('opal',Base_Color=(.9,.86,.79,1),Roughness=.22,Coat_Weight=.6,Coat_Roughness=.05)
dome=[(0,9.6)]+[(4.4*math.sin(a),6.9+2.7*math.cos(a)) for a in [math.pi/2*k/18 for k in range(1,19)]]+[(4.3,6.75),(4.15,6.85),(0,7.6)]
base=[(0,0),(2.3,0),(2.4,.12),(2.4,.35),(2.2,.5),(.55,.75),(.42,1.2),(.42,7.2)]
for pts in(dome,base):
    o=lathe([(r*SC,z*SC) for r,z in pts]);o.location=(0,2.75,-.42);o.data.materials.append(opal)
if glow:
    for x0,n in((-7.5,5),(-2.2,4.4)):
        o=mesh_box(x0,x0+n,-.68,.64,.3,1.55,.05,3);o.data.materials.clear();o.data.materials.append(emit('em',(1,1,1,1),7));o.visible_camera=False;o.visible_glossy=False
else:
    soft((-15,-13,12),7,9,1500,(.55,.7,1),(0,2.7,4));soft((2,-5,13),30,3,260,(1,.92,.83),(0,0,0))
low,top=-1.95,9.05;W=7.2;HH=top-low;e=math.radians(EL);cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.clip_end=200;o=bpy.data.objects.new('c',cam);sc.collection.objects.link(o);sc.camera=o
o.location=Vector((0,-40*math.cos(e),40*math.sin(e)))+Vector((0,math.sin(e),math.cos(e)))*((top+low)/2);o.rotation_euler=(math.pi/2-e,0,0);cam.ortho_scale=max(W,HH)
sc.render.resolution_x=round(W*PP);sc.render.resolution_y=round(HH*PP);sc.render.filepath=out;sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_mode='RGBA'
t=time.time();bpy.ops.render.render(write_still=True);print('OK',mode,sc.render.resolution_x,sc.render.resolution_y,round(time.time()-t,1),flush=True)
