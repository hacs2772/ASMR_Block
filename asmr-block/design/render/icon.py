# 앱 아이콘: 불 켜진 유리 블록 하나 (로고와 같은 모양). 쓰는 법: icon.py <full|back|front> <px> <샘플> <out.exr> [칸수] [보이는 폭(칸)]
#   full 통째로 · back 벽·나무 + 블록 불빛만 (안드로이드 배경) · front 블록만 투명 바탕 (안드로이드 앞 그림·첫 화면)
from part import *
import part,sys
mode,px,sm,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];n=int(sys.argv[5]) if len(sys.argv)>5 else 3;W=float(sys.argv[6]) if len(sys.argv)>6 else 4.6;LIT=float(os.environ.get('LIT','1.7'))
K,EL=.26,13;sc,area=reset(sm);sc.cycles.sample_clamp_indirect=4;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.015;sc.render.film_transparent=mode=='front'
next(q for q in sc.world.node_tree.nodes if q.type=='BACKGROUND').inputs[1].default_value=0
def soft(loc,sx,sy,e,cc,t,gl=True):
    o=area(loc,(0,0,0),sx,sy,e,cc);o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();o.visible_glossy=gl;return o
soft((n/2,-3,9),n+20,2.4,300,(1,.92,.82),(n/2,0,1),False);soft((-14,-3,6),3,40,420,(.7,.82,1),(0,0,1),False);soft((n/2,9,7),n+20,1.6,420,(1,.94,.86),(n/2,0,1.9));soft((n/2,-11,9),n+20,.4,300,(1,.96,.92),(n/2,-1,1.4))
brick5(n,'#c07a22','#ffc877',1,2,.24,.34,.13);shear(K,-.98);block=[o for o in bpy.data.objects if o.type=='MESH']
b=next(q for q in bpy.data.materials['ph'].node_tree.nodes if q.type=='BSDF_PRINCIPLED');nt=bpy.data.materials['ph'].node_tree
for l in list(nt.links):
    if l.to_node==b and l.to_socket.name.startswith('Emission'):nt.links.remove(l)
# 창은 가운데가 밝고 가장자리로 갈수록 따뜻한 전등 빛
tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Location'].default_value=(-.5,-.5,-.5);nt.links.new(tc.outputs['Generated'],mp.inputs['Vector'])
le=nt.nodes.new('ShaderNodeVectorMath');le.operation='LENGTH';nt.links.new(mp.outputs[0],le.inputs[0]);cr=nt.nodes.new('ShaderNodeValToRGB');nt.links.new(le.outputs['Value'],cr.inputs[0])
cr.color_ramp.elements[0].color=(1,.80,.50,1);cr.color_ramp.elements[0].position=.0;cr.color_ramp.elements[1].color=(.86,.42,.13,1);cr.color_ramp.elements[1].position=.72
nt.links.new(cr.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=LIT
def plane(x0,x1,y0,y1,z0,z1,m):
    o=mesh_box(x0,x1,y0,y1,z0,z1,.03,3);o.data.materials.clear();o.data.materials.append(m);return o
room_=[plane(-30,n+30,4.2,5,-3,30,tex('wall','clay_plaster',.035,(.86,.93,1.0),(.7,.95),.6,0,0,.16)),plane(-30,n+30,-9,4.2,-1.2,-.42,tex('table','walnut_veneer',.045,(.5,.4,.33),(.25,.45),.1,math.pi/2,.3))]
p=wood_plate(-10,n+20,-.42,.42,2,tex('plate','oak_veneer_01',.09,(1.0,.88,.74),(.4,.65),.15,math.pi/2,0,.8));shear2=[p]
for v in p.data.vertices:v.co.x-=K*(v.co.y+.98)
p.data.update();room_.append(p)
for o in block:o.visible_camera=mode!='back'
for o in room_:o.visible_camera=mode!='front'
e=math.radians(EL);cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.clip_end=200;o=bpy.data.objects.new('c',cam);sc.collection.objects.link(o);sc.camera=o
s,c=math.sin(e),math.cos(e);v=lambda y,z:y*s+z*c;lo,hi=v(-.98,0),v(1,H+.21);cx=(n-K*2)/2+.02;cy=(lo+hi)/2-.1
o.location=Vector((cx,-40*c,40*s))+Vector((0,s,c))*cy;o.rotation_euler=(math.pi/2-e,0,0);cam.ortho_scale=W
sc.render.resolution_x=sc.render.resolution_y=px;sc.render.filepath=out;sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_mode='RGBA' if mode=='front' else 'RGB'
t=time.time();bpy.ops.render.render(write_still=True);print('OK',mode,px,round(time.time()-t,1),flush=True)
