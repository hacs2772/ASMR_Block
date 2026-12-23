# 배경 두 가지와 '블록이 켜졌을 때 벽·나무에 번지는 빛'만 따로
# bench5.py <bench|shelf> <W> <PP> <샘플> <out>            → 배경
# bench5.py <bench|shelf> glow <PP> <샘플> <out> <칸수> [줄]  → 그 길이 블록이 내는 빛
from room import *
import room as room,sys
kind,W,PP,sm,out=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]),sys.argv[5];EL=13;K=.26;glow=W=='glow'
n=int(sys.argv[6]) if glow else 0;lane=int(sys.argv[7]) if len(sys.argv)>7 else 0;W=n+8. if glow else float(W)
sc,area=reset(sm);sc.render.film_transparent=False;sc.cycles.sample_clamp_indirect=3;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.015
next(q for q in sc.world.node_tree.nodes if q.type=='BACKGROUND').inputs[1].default_value=0
def soft(loc,sx,sy,e,cc,t,gl=True):
    if glow:return
    o=area(loc,(0,0,0),sx,sy,e,cc);o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();o.visible_glossy=gl;return o
def plane(x0,x1,y0,y1,z0,z1,m):
    o=mesh_box(x0,x1,y0,y1,z0,z1,.03,3);o.data.materials.clear();o.data.materials.append(m);return o
def shear(o,k=K,y0=-.98):
    for v in o.data.vertices:v.co.x-=k*(v.co.y-y0)
    o.data.update()
wall=tex('wall','clay_plaster',.035,(.86,.93,1.0),(.7,.95),.6,0,0,.16)
if kind=='bench':
    N=24;x0=-4. if glow else -(W-N)/2;top=4.6 if glow else 7.0;low=-1.95
    plane(x0-30,x0+W+30,4.2,5,-3,30,wall)
    plane(x0-30,x0+W+30,-9,4.2,-1.2,-.42,tex('table','walnut_veneer',.045,(.5,.4,.33),(.25,.45),.1,math.pi/2,.3))
    p=wood_plate(-8 if glow else 0,n+16 if glow else N,-.42,.42,2,tex('plate','oak_veneer_01',.09,(1.2,1.1,.98),(.4,.65),.15,math.pi/2,0,.8));shear(p)
    soft((N*.5,-5,13),N*1.5,3,1500,(1,.92,.83),(N/2,0,0),False);soft((N*.5,2.4,10),N*1.2,.6,470,(.92,.95,1),(N/2,4.2,3),False)
else:
    x0=-4. if glow else 0;top=4.6 if glow else 5.0;low=-1.35
    plane(x0-30,x0+W+30,1.35,2,-6,30,wall)
    plane(x0-30,x0+W+30,-1.3,1.35,-.46,0,tex('shelf','walnut_veneer',.06,(.8,.68,.6),(.25,.45),.1,math.pi/2,.3))
    soft((W/2,-1.4,8.5),W*1.4,1.2,1000*W/28,(1,.94,.88),(W/2,.5,0),False);soft((W/2,-9,2),W*1.4,3,430*W/28,(1,.92,.83),(W/2,0,-.2),False)
if glow:
    z=1.92*lane;g=.36
    def em(x0,x1,y0,y1,z0,z1,s,nm):
        o=mesh_box(x0,x1,y0,y1,z0,z1,.05,3);shear(o);o.data.materials.clear();o.data.materials.append(emit(nm,(1,1,1,1),s));o.visible_camera=False;o.visible_glossy=False;return o
    em(g,n-g,-.68,1-g,z+.29,z+1.9-g,7,'core');em(.17,n-.17,-1.0,-.96,z+.17,z+1.73,3.2,'ph')
e=math.radians(EL);cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.clip_end=200;o=bpy.data.objects.new('c',cam);sc.collection.objects.link(o);sc.camera=o
HH=top-low;up=Vector((0,math.sin(e),math.cos(e)));cx=x0+W/2
o.location=Vector((cx,-40*math.cos(e),40*math.sin(e)))+up*((top+low)/2);o.rotation_euler=(math.pi/2-e,0,0);cam.ortho_scale=max(W,HH)
sc.render.resolution_x=round(W*PP);sc.render.resolution_y=round(HH*PP);sc.view_settings.view_transform='AgX';sc.render.filepath=out
if out.endswith('exr'):sc.render.image_settings.file_format='OPEN_EXR'
sc.render.image_settings.color_mode='RGB';t=time.time();bpy.ops.render.render(write_still=True);print('OK',out.split('/')[-1],sc.render.resolution_x,sc.render.resolution_y,round(time.time()-t,1),flush=True)
