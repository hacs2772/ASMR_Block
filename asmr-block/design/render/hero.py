from room import *
import argparse
ap=argparse.ArgumentParser();ap.add_argument('mode');ap.add_argument('rx',type=int);ap.add_argument('ry',type=int);ap.add_argument('sm',type=int);ap.add_argument('out');ap.add_argument('--crop');ap.add_argument('--exr',action='store_true');ap.add_argument('--rough',type=float,default=.16);ap.add_argument('--c',type=float,default=.36)
A=ap.parse_args();mode=A.mode
sc,area=reset(A.sm);sc.render.film_transparent=False;sc.cycles.sample_clamp_indirect=4;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.02
bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[1].default_value=0
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
table=tex('table','walnut_veneer',.045,(.5,.4,.33),(.25,.45),.1,math.pi/2,.3);plate=tex('plate','oak_veneer_01',.09,(1.0,.88,.74),(.4,.65),.15,math.pi/2)
wall=tex('wall','clay_plaster',.035,(.95,.95,1.02),(.7,.95),.6,0,0,.5)
t=mesh_box(-60,60,-6.2,10,-1.2,0,.3,4);t.data.materials.clear();t.data.materials.append(table)
w=mesh_box(-80,80,9.5,10.5,-30,60,0);w.data.materials.clear();w.data.materials.append(wall)
B=[('wave',0,8,.42,'#0f6f78','#4fd0d9'),('fire',8,5,.42,'#c2401f','#ff9050'),('rain',3,6,2.34,'#2458a8','#6fb0ff'),('key',9,4,2.34,'#c98a2f','#ffd08a')]
wood_plate(-1,16,0,.42,2,plate)
for i,(p,x,n,z,c,ti) in enumerate(B):gem(p,x,n,z,1.9,2,core=c,tint=ti,on=1 if mode=='b%d'%i or mode=='all' else 0,rough=A.rough,cg=A.c)
L=(13.6,4.9) if A.ry>A.rx else (18.2,4.6)
opal,ob=principled('opal',Base_Color=(.9,.86,.79,1),Roughness=.22,Coat_Weight=.6,Coat_Roughness=.05)
dome=[(0,9.6)]+[(4.4*math.sin(a),6.9+2.7*math.cos(a)) for a in [math.pi/2*k/18 for k in range(1,19)]]+[(4.3,6.75),(4.15,6.85),(0,7.6)]
base=[(0,0),(2.3,0),(2.4,.12),(2.4,.35),(2.2,.5),(.55,.75),(.42,1.2),(.42,7.2)]
for pts in (dome,base):
    o=lathe(pts);o.location=(L[0],L[1],0);o.data.materials.append(opal)
    if pts is dome:do=o
if mode=='lamp':
    dm=opal.copy();db=next(n for n in dm.node_tree.nodes if n.type=='BSDF_PRINCIPLED');db.inputs['Emission Color'].default_value=(1,.7,.42,1);db.inputs['Emission Strength'].default_value=1.15;do.data.materials.clear();do.data.materials.append(dm)
    l=bpy.data.lights.new('p','POINT');l.energy=2600;l.color=(1,.74,.46);l.shadow_soft_size=1.2;lo=bpy.data.objects.new('p',l);lo.location=(L[0],L[1],6.0);sc.collection.objects.link(lo)
    a=area((-14,-26,15),(0,0,0),12,9,6500,(1,.85,.68));aim(a,(6,0,1))
if mode in('moon','all'):
    a=area((-24,-12,18),(0,0,0),9,12,2600 if mode=='moon' else 1500,(.55,.7,1));aim(a,(6,2,0))
cam=bpy.data.cameras.new('c');cam.lens=62;cam.sensor_width=36;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
if A.ry>A.rx:co.location=(-3.5,-44,10.5);tg=(7.0,0,8.4);cam.lens=84;cam.sensor_fit='HORIZONTAL'
else:co.location=(-7,-38,9.5);tg=(3.2,0,4.3)
aim(co,tg);cam.dof.use_dof=True;cam.dof.focus_distance=(Vector((6,-1,2))-co.location).length;cam.dof.aperture_fstop=.55
sc.render.resolution_x=A.rx;sc.render.resolution_y=A.ry;sc.render.filepath=A.out
if A.crop:
    c=[float(v) for v in A.crop.split(',')];sc.render.use_border=True;sc.render.use_crop_to_border=True;sc.render.border_min_x,sc.render.border_min_y,sc.render.border_max_x,sc.render.border_max_y=c
if A.exr:sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_mode='RGB'
else:sc.view_settings.view_transform='AgX'
if mode=='moon':
    from bpy_extras.object_utils import world_to_camera_view as wv
    bpy.context.view_layer.update();q=lambda x,y,z:[round(v,4) for v in (lambda c:(c.x,1-c.y))(wv(sc,co,Vector((x,y,z))))]
    J={p:[q(x,-1,z),q(x+n,-1,z),q(x+n,-1,z+1.9),q(x+n,1,z+2.1),q(x,1,z+2.1),q(x,1,z)] for p,x,n,z,_,_ in B};J['lamp']=[q(L[0]-4.4,L[1],6.7),q(L[0]+4.4,L[1],6.7),q(L[0]+4.4,L[1],9.6),q(L[0]-4.4,L[1],9.6)]
    json.dump(J,open(A.out+'.json','w'))
t0=time.time();bpy.ops.render.render(write_still=True);print('OK',A.out,round(time.time()-t0,1),flush=True)
