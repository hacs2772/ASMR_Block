import bpy, math, sys, json, os, time
from mathutils import Vector
S=os.environ['WORK'].rstrip('/')+'/'   # 원본 사진·중간 파일 폴더 (README)
SRC={'rain':('big/rain_cc0.jpg',(.02,.12,.98,.54)),'key':('big/key_2.jpg',(0,.02,1,.74)),'wood':('tx/plywood.jpg',(0,0,.8,.8)),'slime':('big/slime_1.jpg',(.03,.36,.7,.93)),'bubble':('big/bubble_1.jpg',(0,0,1,1)),'leaves':('tx/leaves_forest_ground.jpg',(0,0,.55,.55)),'fire':('big/fire_3.jpg',(.1,.05,.8,.95)),'wave':('big/wave_7.jpg',(0,0,1,1))}
COL={'rain':'#2f6aa3','key':'#cf5f2b','wood':'#cf5f2b','slime':'#7a4fae','bubble':'#6d8f2c','leaves':'#6d8f2c','fire':'#d9473f','wave':'#4b8fd6'}
GL={'rain':'#6fb4f2','key':'#ffbf80','wood':'#ffbf80','slime':'#d98cff','bubble':'#a9dc5a','leaves':'#a9dc5a','fire':'#ff6a55','wave':'#4fc3d9'}
H=1.75; D=1.0
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
def reset(samples):
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
    sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=samples;sc.cycles.use_denoising=True
    sc.cycles.max_bounces=14;sc.cycles.transmission_bounces=12;sc.cycles.transparent_max_bounces=12;sc.cycles.caustics_refractive=False;sc.cycles.caustics_reflective=False
    sc.render.film_transparent=True;sc.cycles.film_transparent_glass=True
    sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
    sc.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True
    bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.75,.8,.9,1);bg.inputs[1].default_value=.32
    def area(loc,rot,sx,sy,e,c=(1,1,1)):
        l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=e;l.color=c
        o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=rot;sc.collection.objects.link(o);return o
    return sc,area
def lights(area,cx,W):
    def aim(o,t):
        o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    k=area((cx-W*.35-2,-5,7),(0,0,0),W*.8+3,3,520+90*W,(1,.97,.93));aim(k,(cx,0,.8))
    r=area((cx+W*.5+4,2.5,5),(0,0,0),3,3,330,(.86,.92,1));aim(r,(cx,0,.8))
    f=area((cx,-9,1.2),(0,0,0),W+6,2.4,170);aim(f,(cx,0,.9))
def principled(name,**k):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for a,v in k.items():b.inputs[a.replace('_',' ')].default_value=v
    return m,b
def photo_mat(p,rough=.4,coat=0,bump=0,emis=0):
    m,b=principled(p,Roughness=rough,Coat_Weight=coat,Coat_Roughness=.08);nt=m.node_tree
    t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(S+SRC[p][0],check_existing=True);t.interpolation='Cubic'
    nt.links.new(t.outputs[0],b.inputs['Base Color'])
    if emis:nt.links.new(t.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=emis
    if bump:
        n=nt.nodes.new('ShaderNodeBump');n.inputs['Strength'].default_value=bump;n.inputs['Distance'].default_value=.05;nt.links.new(t.outputs[0],n.inputs['Height']);nt.links.new(n.outputs[0],b.inputs['Normal'])
    return m
def mesh_box(x0,x1,y0,y1,z0,z1,bev=.05,seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2));o=bpy.context.object;o.scale=(x1-x0,y1-y0,z1-z0)
    bpy.ops.object.transform_apply(location=True,scale=True)
    if bev:
        md=o.modifiers.new('b','BEVEL');md.width=bev;md.segments=seg;bpy.ops.object.modifier_apply(modifier='b')
    return o
def stud(x,y,z,r=.3,h=.2,sink=.06):
    bpy.ops.mesh.primitive_cylinder_add(vertices=56,radius=r,depth=h+sink,location=(x,y,z+(h-sink)/2));o=bpy.context.object
    md=o.modifiers.new('b','BEVEL');md.width=.035;md.segments=3;md.limit_method='ANGLE';bpy.ops.object.modifier_apply(modifier='b');return o
def smooth(o):
    for f in o.data.polygons:f.use_smooth=True
    md=o.modifiers.new('wn','WEIGHTED_NORMAL');md.keep_sharp=False
def join(objs,boolean):
    a=objs[0]
    if boolean:
        for o in objs[1:]:
            md=a.modifiers.new('u','BOOLEAN');md.operation='UNION';md.solver='EXACT';md.object=o;bpy.context.view_layer.objects.active=a;bpy.ops.object.modifier_apply(modifier='u');bpy.data.objects.remove(o)
        return a
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=a;bpy.ops.object.join();return a
def box_uv(o,p,ref,h,z0=0):
    """재료 사진을 앞면 비율에 맞게(cover) 앞·위·옆에 이어지게 붙임"""
    im=bpy.data.images.load(S+SRC[p][0],check_existing=True);bx=SRC[p][1];pw=(bx[2]-bx[0])*im.size[0];ph=(bx[3]-bx[1])*im.size[1]
    x0,w=ref;s=max(w/pw,h*1.0/ph)  # 단위/픽셀
    uw=w/s/im.size[0];uh=h/s/im.size[1];cu=(bx[0]+bx[2])/2;cv=1-(bx[1]+bx[3])/2
    me=o.data;uv=(me.uv_layers.active or me.uv_layers.new()).data
    for f in me.polygons:
        n=f.normal
        for li in f.loop_indices:
            c=me.vertices[me.loops[li].vertex_index].co
            if abs(n.x)>.7:a,b=c.x+(c.y+.5)*(1 if n.x>0 else -1)*.6,c.z-z0
            elif abs(n.z)>.7:a,b=c.x,h+c.y+.5
            else:a,b=c.x,c.z-z0
            uv[li].uv=(cu+((a-x0)/w-.5)*uw,cv+(b/h-.5)*uh)
def brick(kind,p,x,n,z=0,h=H):
    g=.018;x0,x1=x+g,x+n-g
    if kind=='resin':
        body=join([mesh_box(x0,x1,-D/2,D/2,z,z+h,.07,4)]+[stud(x+i+.5,0,z+h) for i in range(n)],True);smooth(body)
        m,b=principled('resin',Base_Color=(1,1,1,1),Roughness=.03,IOR=1.42,Transmission_Weight=1.0,Coat_Weight=.4);nt=m.node_tree;va=nt.nodes.new('ShaderNodeVolumeAbsorption');va.inputs['Color'].default_value=lin(GL[p]);va.inputs['Density'].default_value=2.2
        nt.links.new(va.outputs[0],next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL').inputs['Volume']);body.data.materials.clear();body.data.materials.append(m);body.visible_shadow=False
        i=.17;inn=mesh_box(x0+i,x1-i,-D/2+i,D/2-i,z+i,z+h-i,.03,2);box_uv(inn,p,(x0+i,x1-x0-2*i),h-2*i,z+i)
        inn.data.materials.clear();inn.data.materials.append(photo_mat(p,.5,0,.2,.42))
    elif kind=='plastic':
        body=join([mesh_box(x0,x1,-D/2,D/2,z,z+h,.06,4)]+[stud(x+i+.5,0,z+h) for i in range(n)],False);smooth(body)
        m,b=principled('abs',Base_Color=lin(COL[p]),Roughness=.22,Coat_Weight=.5,Coat_Roughness=.05,Subsurface_Weight=.08);body.data.materials.append(m)
        i=.17;f=mesh_box(x0+i,x1-i,-D/2-.012,-D/2+.02,z+i,z+h-i,.01,2);box_uv(f,p,(x0+i,x1-x0-2*i),h-2*i,z+i);f.data.materials.append(photo_mat(p,.25,.6,0,.18))
    elif kind=='solid':
        body=join([mesh_box(x0,x1,-D/2,D/2,z,z+h,.07,4)]+[stud(x+i+.5,0,z+h) for i in range(n)],False);box_uv(body,p,(x0,x1-x0),h,z);smooth(body)
        body.data.materials.append(photo_mat(p,{'wood':.5,'leaves':.8}.get(p,.25),{'wood':0,'leaves':0}.get(p,.5),.5,.04 if p in('rain','key') else .12))
def shoot(sc,x0,x1,z1,out,ppu,el=24,pad=.12):
    e=math.radians(el);W=x1-x0+2*pad;top=(z1+.2)*math.cos(e)+D/2*math.sin(e);bot=-D/2*math.sin(e);HH=top-bot+2*pad;cx=(x0+x1)/2;mid=(top+bot)/2
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(W,HH);c.clip_end=200;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);sc.camera=o
    R=40;up=Vector((0,math.sin(e),math.cos(e)));o.location=Vector((cx,-R*math.cos(e),R*math.sin(e)))+up*mid;o.rotation_euler=(math.pi/2-e,0,0)
    sc.render.resolution_x=round(W*ppu);sc.render.resolution_y=round(HH*ppu);sc.render.filepath=out;t=time.time();bpy.ops.render.render(write_still=True);print('OK',out,sc.render.resolution_x,sc.render.resolution_y,round(time.time()-t,1),flush=True)
def one(kind,p,n,out,ppu=100,samples=96):
    sc,area=reset(samples);lights(area,n/2,n);brick(kind,p,0,n);shoot(sc,0,n,H,out,ppu)
def combo(kind,top,low,out,ppu=100,samples=96):
    """둘째 줄(아래) 위에 첫째 줄을 쌓은 모습"""
    sc,area=reset(samples);W=max(sum(n for _,n in top),max(x+n for _,x,n in low));lights(area,W/2,W);h2=1.0
    for p,x,n in low:brick(kind,p,x,n,0,h2)
    x=0
    for p,n in top:brick(kind,p,x,n,h2+.02,H);x+=n
    shoot(sc,0,W,h2+H,out,ppu)

# ── 옆으로 끼우는 투명 블록: 돌기는 오른쪽, 왼쪽 끝에는 돌기가 들어갈 홈 ──
SL=.30; SR=.30
def cyl_x(x0,x1,y,z,r,bev=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=x1-x0,location=((x0+x1)/2,y,z),rotation=(0,math.pi/2,0));o=bpy.context.object;bpy.ops.object.transform_apply(rotation=True,location=True)
    if bev:
        md=o.modifiers.new('b','BEVEL');md.width=bev;md.segments=3;md.limit_method='ANGLE';bpy.ops.object.modifier_apply(modifier='b')
    return o
def cut(a,b):
    md=a.modifiers.new('d','BOOLEAN');md.operation='DIFFERENCE';md.solver='EXACT';md.object=b;bpy.context.view_layer.objects.active=a;bpy.ops.object.modifier_apply(modifier='d');bpy.data.objects.remove(b)
def resin_mat(p,dens=2.0):
    m,b=principled('resin',Base_Color=(1,1,1,1),Roughness=.03,IOR=1.42,Transmission_Weight=1.0,Coat_Weight=.4);nt=m.node_tree;va=nt.nodes.new('ShaderNodeVolumeAbsorption');va.inputs['Color'].default_value=lin(GL[p]);va.inputs['Density'].default_value=dens
    nt.links.new(va.outputs[0],next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL').inputs['Volume']);return m
def side(p,x,n,z=0,h=H,studs=2,ml=.44):
    g=.012;x0,x1=x+g,x+n-g;zs=[z+h*(k+.5)/studs for k in range(studs)];r=min(SR,h/studs*.36)
    body=mesh_box(x0,x1,-D/2,D/2,z,z+h,.06,4)
    for q in zs:cut(body,cyl_x(x0-.1,x0+SL+.05,0,q,r+.045))
    body=join([body]+[cyl_x(x1-.05,x1+SL,0,q,r,.03) for q in zs],True);smooth(body);body.data.materials.clear();body.data.materials.append(resin_mat(p));body.visible_shadow=False
    i=.15;a,b=x0+ml,x1-i-.02;inn=mesh_box(a,b,-D/2+i,D/2-i,z+i,z+h-i,.03,2);box_uv(inn,p,(a,b-a),h-2*i,z+i);inn.data.materials.clear();inn.data.materials.append(photo_mat(p,.5,0,.2,.42))
def lane(items,out,h=H,studs=2,ppu=84,samples=64,el=24):
    sc,area=reset(samples);x=0;W=sum(n for _,n in items);lights(area,W/2,W)
    for p,n in items:
        if p:side(p,x,n,0,h,studs)
        x+=n
    shoot(sc,0,W+SL,h-.2,out,ppu,el)

# ── 위로 쌓는 투명 블록 (가로 4칸 · 깊이 2칸, 높이 = 소리 길이): 돌기가 윗블록 바닥 홈에 끼워짐 ──
def up(p,x,w,z,h,dp=2,sock=True,dens=1.5):
    g=.014;x0,x1=x+g,x+w-g;y0,y1=-dp/2+g,dp/2-g;xs=[(x+i+.5,-dp/2+j+.5) for i in range(w) for j in range(dp)]
    body=mesh_box(x0,x1,y0,y1,z,z+h,.06,4)
    if sock:
        for a,b in xs:
            bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=.33,depth=.34,location=(a,b,z+.08));cut(body,bpy.context.object)
    body=join([body]+[stud(a,b,z+h) for a,b in xs],True);smooth(body);body.data.materials.clear();body.data.materials.append(resin_mat(p,dens));body.visible_shadow=False
    i=.15;zb=z+.32;inn=mesh_box(x0+i,x1-i,y0+i,y1-i,zb,z+h-i,.03,2);box_uv(inn,p,(x0+i,x1-x0-2*i),z+h-i-zb,zb);inn.data.materials.clear();inn.data.materials.append(photo_mat(p,.5,0,.2,.42))
def shoot2(sc,x0,x1,z1,out,ppu,dp=2,el=20,pad=.1):
    global D
    k=D;D=dp;shoot(sc,x0,x1,z1,out,ppu,el,pad);D=k
def tower(cols,out,ppu=84,samples=64,el=20):
    """cols=[(x, 폭, [(소리, 높이)|(None, 빈칸)])]"""
    sc,area=reset(samples);W=max(x+w for x,w,_ in cols);T=max(sum(h for _,h in c) for _,_,c in cols)
    def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    a=area((-5,-6,T*.7+4),(0,0,0),5,T*.7+3,620+190*T,(1,.97,.93));aim(a,(W/2,0,T/2))
    a=area((W+5,3,T*.6+3),(0,0,0),3,T*.6+3,420+90*T,(.84,.91,1));aim(a,(W/2,0,T/2))
    a=area((W/2-1,-9,T+8),(0,0,0),W+4,3,420+70*T);aim(a,(W/2,0,T/2))
    for x,w,c in cols:
        z=0
        for p,h in c:
            if p:up(p,x,w,z,h)
            z+=h
    shoot2(sc,0,W,T,out,ppu,2,el)

# ── 깔끔한 가로 투명 블록 + 밑판: 사진은 앞면에만, 윗면은 단색, 굴절은 약하게 ──
TOP={'rain':'#a9c4dd','key':'#e3b591','wood':'#dba06a','slime':'#d7a0d8','bubble':'#b9cf98','leaves':'#b7b27a','fire':'#d97a55','wave':'#5fa3ad'}
def clear(p,x,n,z=0,h=1.6,dp=2,ior=1.18,dens=.9,m=.13):
    g=.02;x0,x1=x+g,x+n-g;y0,y1=-dp/2+g,dp/2-g
    body=join([mesh_box(x0,x1,y0,y1,z,z+h,.07,5)]+[stud(x+i+.5,-dp/2+j+.5,z+h,.31,.21) for i in range(n) for j in range(dp)],True);smooth(body)
    mt,b=principled('c',Base_Color=(1,1,1,1),Roughness=.04,IOR=ior,Transmission_Weight=1.0,Coat_Weight=1.0,Coat_Roughness=.04);nt=mt.node_tree;va=nt.nodes.new('ShaderNodeVolumeAbsorption');va.inputs['Color'].default_value=lin(GL[p]);va.inputs['Density'].default_value=dens
    nt.links.new(va.outputs[0],next(q for q in nt.nodes if q.type=='OUTPUT_MATERIAL').inputs['Volume']);body.data.materials.clear();body.data.materials.append(mt);body.visible_shadow=False
    mx=.09;inn=mesh_box(x0+mx,x1-mx,y0+m,y1-m,z+m,z+h-m,.05,4);box_uv(inn,p,(x0+mx,x1-x0-2*mx),h-2*m,z+m);smooth(inn);inn.data.materials.clear()
    inn.data.materials.append(photo_mat(p,.6,0,0,.3));t,_=principled('t',Base_Color=lin(TOP[p]),Roughness=.6);inn.data.materials.append(t)
    for f in inn.data.polygons:f.material_index=0 if f.normal.y<-.6 else 1
def plate(x,n,z=-.42,dp=2,c='#4a4a48'):
    o=join([mesh_box(x+.02,x+n-.02,-dp/2+.02,dp/2-.02,z,z+.4,.04,3)]+[stud(x+i+.5,-dp/2+j+.5,z+.4,.31,.21) for i in range(n) for j in range(dp)],False);smooth(o)
    m,_=principled('pl',Base_Color=lin(c),Roughness=.38,Coat_Weight=.15);o.data.materials.clear();o.data.materials.append(m)
def scene(items,out,W,T,z0=0,pl=None,dp=2,h=1.6,ppu=84,samples=56,el=20,lift=None):
    sc,area=reset(samples)
    def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    a=area((W*.25,-3,9),(0,0,0),W+4,5,130+30*W,(1,.98,.95));aim(a,(W/2,0,.6))
    a=area((W/2,-9,7),(0,0,0),W+6,3,190+42*W);aim(a,(W/2,0,.6))
    a=area((W/2,6,5),(0,0,0),W+4,3,45+10*W,(.85,.92,1));aim(a,(W/2,0,1))
    for o in bpy.data.objects:
        if o.type=='LIGHT':o.visible_glossy=False
    a=area((W*.3,.6,6),(0,0,0),W*.5,.18,26+5*W);aim(a,(W*.3,0,1.5))
    a=area((-7,-7,3.2),(0,0,0),1.2,5,150);aim(a,(W/2,0,1))
    for it in items:clear(it[0],it[1],it[2],it[3] if len(it)>3 else 0,it[4] if len(it)>4 else h,dp)
    if pl:plate(*pl,dp=dp)
    global D
    k=D;D=dp;e=math.radians(el)
    if z0:
        for o in list(sc.collection.objects)+list(bpy.context.collection.objects):
            if o.type=='MESH' and not o.get('up'):o.location.z-=z0;o['up']=1
    shoot(sc,0,W,T-z0,out,ppu,el);D=k

CORE={'rain':'#2f74bd','key':'#e07a2c','wood':'#e07a2c','slime':'#8f55cf','bubble':'#86a82e','leaves':'#86a82e','fire':'#cf4632','wave':'#1f8f8c'}
C0=.08
def smooth2(o):
    for f in o.data.polygons:f.use_smooth=f.area<.06
def clear(p,x,n,z=0,h=1.6,dp=2):
    """색이 든 투명 블록: 겉은 맑은 껍데기, 속은 소리 종류 색, 앞면 안쪽에 사진"""
    g=.02;x0,x1=x+g,x+n-g;y0,y1=-dp/2+g,dp/2-g
    body=join([mesh_box(x0,x1,y0,y1,z,z+h,.07,5)]+[stud(x+i+.5,-dp/2+j+.5,z+h,.31,.21) for i in range(n) for j in range(dp)],True);smooth2(body)
    mt,b=principled('c',Base_Color=(1,1,1,1),Roughness=.03,IOR=1.16,Transmission_Weight=1.0,Coat_Weight=1.0,Coat_Roughness=.03);nt=mt.node_tree;va=nt.nodes.new('ShaderNodeVolumeAbsorption');va.inputs['Color'].default_value=lin(GL[p]);va.inputs['Density'].default_value=2.2
    nt.links.new(va.outputs[0],next(q for q in nt.nodes if q.type=='OUTPUT_MATERIAL').inputs['Volume']);body.data.materials.clear();body.data.materials.append(mt);body.visible_shadow=False
    c=C0;core=mesh_box(x0+c,x1-c,y0+C0+.1,y1-c,z+c,z+h-c,.05,4);smooth2(core);core.data.materials.clear();t,_=principled('t',Base_Color=lin(CORE[p]),Roughness=.45);core.data.materials.append(t)
    m=.17;inn=mesh_box(x0+m,x1-m,y0+.11,y0+.2,z+m,z+h-m,.02,3);box_uv(inn,p,(x0+m,x1-x0-2*m),h-2*m,z+m);inn.data.materials.clear();inn.data.materials.append(photo_mat(p,.6,0,0,.55))
