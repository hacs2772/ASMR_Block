# 같은 협탁 위, 원목 받침에 세워 둔 휴대폰. 화면은 까맣게 찍고(유리 반사만) 나중에 앱 화면을 정확히 얹음
# phone.py <pc|ph> <rx> <ry> <샘플> <out.exr>
from room import *
import room as room,sys
kind,rx,ry,sm,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
sc,area=reset(sm);sc.render.film_transparent=False;sc.cycles.sample_clamp_indirect=4;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.02
next(q for q in sc.world.node_tree.nodes if q.type=='BACKGROUND').inputs[1].default_value=0
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
table=tex('table','walnut_veneer',.045,(.5,.4,.33),(.25,.45),.1,math.pi/2,.3);plate=tex('plate','oak_veneer_01',.09,(1.0,.88,.74),(.4,.65),.15,math.pi/2);stand=tex('stand','oak_veneer_01',.12,(.95,.8,.64),(.35,.55),.12,0,.2)
wall=tex('wall','clay_plaster',.035,(.95,.95,1.02),(.7,.95),.6,0,0,.5)
t=mesh_box(-60,70,-7.5,10,-1.2,0,.3,4);t.data.materials.clear();t.data.materials.append(table)
w=mesh_box(-80,90,9.5,10.5,-30,60,0);w.data.materials.clear();w.data.materials.append(wall)
S=(9.0,4.4) if kind=='pc' else (.6,4.8)     # 뒤에 흐리게 보이는 블록 자리
n0=len(bpy.data.objects)
B=[('wave',0,8,.42,'#0f6f78','#4fd0d9',.8),('fire',8,5,.42,'#c2401f','#ff9050',1.25),('rain',3,6,2.34,'#2458a8','#6fb0ff',.9),('key',9,4,2.34,'#c98a2f','#ffd08a',.85)]
old=set(bpy.data.objects);wood_plate(-1,16,0,.42,2,plate)
for p,x,n,z,c,ti,on in B:gem(p,x,n,z,1.9,2,core=c,tint=ti,on=on,rough=.16,cg=.36)
rz=math.radians(-7)
for o in set(bpy.data.objects)-old:
    if o.type=='MESH':
        for v in o.data.vertices:
            x,y=v.co.x,v.co.y;v.co.x=x*math.cos(rz)-y*math.sin(rz)+S[0]-6.5;v.co.y=x*math.sin(rz)+y*math.cos(rz)+S[1]
        o.data.update()
# 휴대폰
PW,PH,PT,PR=2.62,5.55,.27,.44
def rrect(w,h,r,seg=14):
    P=[]
    for cx,cz,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for i in range(seg+1):
            q=math.radians(a+90*i/seg);P.append((cx+r*math.cos(q),cz+r*math.sin(q)))
    return P
def slab(w,h,r,y0,y1,bev,name):
    import bmesh
    me=bpy.data.meshes.new(name);bm=bmesh.new();P=rrect(w,h,r);a=[bm.verts.new((x,y0,z)) for x,z in P];b=[bm.verts.new((x,y1,z)) for x,z in P];N=len(P)
    bm.faces.new(a);bm.faces.new(b[::-1])
    for i in range(N):bm.faces.new((a[i],b[i],b[(i+1)%N],a[(i+1)%N]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
    if bev:
        bpy.context.view_layer.objects.active=o;md=o.modifiers.new('b','BEVEL');md.width=bev;md.segments=5;md.limit_method='ANGLE';md.angle_limit=math.radians(50);bpy.ops.object.modifier_apply(modifier='b')
    for f in o.data.polygons:f.use_smooth=f.area<.5
    return o
fr=slab(PW,PH,PR,0,PT,.07,'frame');fm,_=principled('frame',Base_Color=(.19,.18,.17,1),Metallic=1.0,Roughness=.33);fr.data.materials.append(fm)
gs=slab(PW-.09,PH-.09,PR-.045,-.012,.05,.02,'glass');gm,gb=principled('glass',Base_Color=(.002,.002,.002,1),Roughness=.04,IOR=1.5);gs.data.materials.append(gm)
IN=.075;SW,SH=PW-.09-IN*2,PH-.09-IN*2
sc_o=slab(SW,SH,PR-.045-IN,-.0135,-.013,0,'screen');sm_,sb=principled('screen',Base_Color=(.002,.002,.002,1),Roughness=.04,IOR=1.5);nt=sm_.node_tree
ti=nt.nodes.new('ShaderNodeTexImage');ti.image=bpy.data.images.load(R+'app_a_ko.png');uv=sc_o.data.uv_layers.new().data
for f in sc_o.data.polygons:
    for li in f.loop_indices:
        c=sc_o.data.vertices[sc_o.data.loops[li].vertex_index].co;uv[li].uv=(c.x/SW+.5,c.z/SH+.5)
nt.links.new(ti.outputs[0],sb.inputs['Emission Color']);lp=nt.nodes.new('ShaderNodeLightPath');mr=nt.nodes.new('ShaderNodeMapRange');nt.links.new(lp.outputs['Is Camera Ray'],mr.inputs[0]);mr.inputs['To Min'].default_value=1.6;mr.inputs['To Max'].default_value=0;nt.links.new(mr.outputs[0],sb.inputs['Emission Strength'])
sc_o.data.materials.append(sm_)
from mathutils import Matrix
POS=Vector((0,-3.2,0));yaw=math.radians(-15 if kind=='pc' else -9);tilt=math.radians(-13)
M=Matrix.Translation(POS)@Matrix.Rotation(yaw,4,'Z')@Matrix.Translation(Vector((0,0,.5)))@Matrix.Rotation(tilt,4,'X')@Matrix.Translation(Vector((0,0,PH/2)))
for o in(fr,gs,sc_o):o.matrix_world=M
st=mesh_box(-1.75,1.75,-.62,1.25,0,.86,.09,5);st.data.materials.clear();st.data.materials.append(stand)
for f in st.data.polygons:f.use_smooth=f.area<.1
st.matrix_world=Matrix.Translation(POS)@Matrix.Rotation(yaw,4,'Z')
a=area((-24,-12,18),(0,0,0),9,12,2500,(.55,.7,1));aim(a,(4,0,0))
a=area((-9,-9,9),(0,0,0),1.6,10,620,(.8,.88,1));aim(a,POS+Vector((0,0,3)))      # 휴대폰 왼쪽 테두리 빛
cam=bpy.data.cameras.new('c');cam.sensor_width=36;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
if kind=='pc':co.location=(-5.2,-34,7.2);tg=(-.4,0,3.05);cam.lens=74
else:co.location=(-1.9,-38,7.4);tg=(.12,-3.2,4.42);cam.lens=226;cam.sensor_fit='HORIZONTAL'
aim(co,tg);cam.dof.use_dof=True;cam.dof.focus_distance=((M@Vector((0,0,0)))-co.location).length;cam.dof.aperture_fstop=.22 if kind=='pc' else .55
sc.render.resolution_x=rx;sc.render.resolution_y=ry;sc.render.filepath=out;sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_mode='RGB'
from bpy_extras.object_utils import world_to_camera_view as wv
bpy.context.view_layer.update();q=lambda x,z:[(lambda c:(c.x,1-c.y))(wv(sc,co,M@Vector((x,-.0135,z))))][0]
json.dump(dict(quad=[q(-SW/2,SH/2),q(SW/2,SH/2),q(SW/2,-SH/2),q(-SW/2,-SH/2)],sw=SW,sh=SH,r=PR-.045-IN),open(out[:-4]+'.json','w'))
t0=time.time();bpy.ops.render.render(write_still=True);print('OK',out.split('/')[-1],round(time.time()-t0,1),flush=True)
