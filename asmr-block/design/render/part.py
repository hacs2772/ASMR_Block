# 첫 화면 블록과 같은 유리 블록을 '정면은 반듯한 네모, 깊이는 왼쪽 위로' 보이게 (어떤 길이든 이어 붙일 수 있음)
# 쓰는 법: part.py <이름,...> <샘플> <칸수> [기울기 깊이칸 눈높이 테두리 속간격 거칠기]
from room import *
import room as room,sys
PAL={'blue':('#1d4f9f','#6fb0ff'),'amber':('#b3701f','#ffc676'),'red':('#a83016','#ff8650'),'teal':('#0c6068','#4fd0d9'),'plum':('#5a2f7e','#cf92ff'),'green':('#1c6b3c','#74e09c'),'rose':('#8f3450','#ff9ab8'),'indigo':('#353a9a','#9aa2ff')}
U=120;H=1.9
def shear(k,y0):
    for o in bpy.data.objects:
        if o.type=='MESH':
            for v in o.data.vertices:v.co.x-=k*(v.co.y-y0)
            o.data.update()
def brick5(n,core,tint,on,dp,m,cg,rough):
    g=.02;x0,x1=g,n-g;y0,y1=-dp/2+g,dp/2-g;z=0;h=H
    body=join([mesh_box(x0,x1,y0,y1,z,z+h,.075,5)]+[stud(i+.5,-dp/2+j+.5,z+h,.31,.21) for i in range(n) for j in range(dp)],True);vs=body.data.vertices
    for f in body.data.polygons:
        ax=max(abs(c) for c in f.normal);f.use_smooth=ax<.9995 or (abs(f.normal.z)<.01 and max(vs[v].co.z for v in f.vertices)>z+h+.02)
    mt,b=principled('gem',Base_Color=(1,1,1,1),Roughness=rough,IOR=1.35,Transmission_Weight=1.0,Coat_Weight=1.0,Coat_Roughness=.02,Coat_IOR=1.55);nt=mt.node_tree
    va=nt.nodes.new('ShaderNodeVolumeAbsorption');va.inputs['Color'].default_value=lin(tint);va.inputs['Density'].default_value=1.6;nt.links.new(va.outputs[0],next(q for q in nt.nodes if q.type=='OUTPUT_MATERIAL').inputs['Volume'])
    body.data.materials.clear();body.data.materials.append(mt);body.visible_shadow=False;body.visible_diffuse=False
    co=mesh_box(x0+cg,x1-cg,y0+.3,y1-cg,z+cg*.8,z+h-cg,.12,4);cm,cb=principled('core',Base_Color=lin(core),Roughness=.6);cb.inputs['Emission Color'].default_value=lin(tint);spill(cm,cb,on*1.0,SPC);co.data.materials.clear();co.data.materials.append(cm)
    a0,a1,b0,b1=x0+m,x1-m,z+m,z+h-m
    ph=mesh_box(a0,a1,y0-.012,y0+.03,b0,b1,.02,2);pm,pb=principled('ph',Base_Color=(.03,.03,.03,1),Roughness=.6);pb.inputs['Specular IOR Level'].default_value=0
    if on:pb.inputs['Emission Color'].default_value=lin(tint);spill(pm,pb,.55,2.2)
    ph.data.materials.clear();ph.data.materials.append(pm)
    gl=mesh_box(a0-.03,a1+.03,y0-.075,y0-.014,b0-.03,b1+.03,.025,3);gm,gb=principled('win',Base_Color=(1,1,1,1),Roughness=.015,IOR=1.45,Transmission_Weight=1.0);gl.data.materials.clear();gl.data.materials.append(gm);gl.visible_shadow=False;gl.visible_diffuse=False
    for f in gl.data.polygons:f.use_smooth=f.area<.05
    return a0,a1,b0,b1,y0-.075
def go(col,on,n,out,sm,k=.26,dp=2,el=13,m=.15,cg=.34,rough=.16):
    c,ti=PAL[col];sc,area=reset(sm);sc.cycles.sample_clamp_indirect=4;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.02
    next(q for q in sc.world.node_tree.nodes if q.type=='BACKGROUND').inputs[1].default_value=0
    W=n;q=.3 if on else 1
    def soft(loc,sx,sy,e,cc,t,gl=True):
        o=area(loc,(0,0,0),sx,sy,e,cc);o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();o.visible_glossy=gl;return o
    r=(W+60)/(W+16)
    soft((W/2,-3,9),W+60,2.4,2100*q*r,(1,.92,.82),(W/2,0,1),False);soft((W/2,-16,6),W+60,5,1100*q*r,(.86,.92,1),(W/2,0,1),False)
    soft((-14,-3,6),3,60,900*q,(.7,.82,1),(0,0,1),False)                      # 왼쪽 옆면
    soft((W/2,9,7),W+60,1.6,900*r*(.5 if on else 1),(1,.94,.86),(W/2,0,1.9));soft((W/2,-11,9),W+60,.4,520*(.5 if on else 1),(1,.96,.92),(W/2,-1,1.4))
    a0,a1,b0,b1,yw=brick5(n,c,ti,1 if on else 0,dp,m,cg,rough);yf=-dp/2+.02;shear(k,yf)
    sc.view_settings.view_transform='AgX';sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_mode='RGBA'
    e=math.radians(el);cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.clip_end=200;o=bpy.data.objects.new('c',cam);sc.collection.objects.link(o);sc.camera=o
    s,cc=math.sin(e),math.cos(e);v=lambda y,z:y*s+z*cc     # 화면 세로 자리
    P=.12;L=-(k*dp)-P;R=W+P;lo=v(yf,0)-P;hi=v(dp/2,H+.21)+P;PW,PH=round((R-L)*U),round((hi-lo)*U)
    up=Vector((0,s,cc));o.location=Vector(((L+R)/2,-40*cc,40*s))+up*((lo+hi)/2);o.rotation_euler=(math.pi/2-e,0,0);cam.ortho_scale=max(PW,PH)/U
    sc.render.resolution_x=PW;sc.render.resolution_y=PH;sc.render.filepath=out
    J=dict(w=PW,h=PH,x0=-L*U,front=(hi-v(yf,0))*U,win=[(a0-L)*U,(hi-v(yw,b1))*U,(a1-L)*U,(hi-v(yw,b0))*U],top=(hi-v(yf,H))*U);json.dump(J,open(out[:-4]+'.json','w'))
    t=time.time();bpy.ops.render.render(write_still=True);print('OK',col,on,PW,PH,round(time.time()-t,1),flush=True)
if __name__=='__main__':
    kw=dict(zip(('k','dp','el','m','cg','rough'),[float(v) for v in sys.argv[4:]]))
    if 'dp' in kw:kw['dp']=int(kw['dp'])
    for col in sys.argv[1].split(','):
        for s in('off','on'):go(col,s=='on',int(sys.argv[3]),f'{R}p5/{col}_{s}.exr',int(sys.argv[2]),**kw)
