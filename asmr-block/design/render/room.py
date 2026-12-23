import sys;from brick import *
R=S
def tex(mat,name,scale,mult=(1,1,1),rough=(.35,.6),bump=.15,rot=0,coat=0,sat=1):
    """폴리헤이븐 재료를 상자 투영으로 붙임"""
    m=bpy.data.materials.new(mat);m.use_nodes=True;nt=m.node_tree;b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    co=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(scale,)*3;mp.inputs['Rotation'].default_value=(0,0,rot);nt.links.new(co.outputs['Object'],mp.inputs[0])
    def im(s,cs):
        t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(f'{R}mat/{name}_{s}.jpg',check_existing=True);t.image.colorspace_settings.name=cs;t.projection='BOX';t.projection_blend=.1;nt.links.new(mp.outputs[0],t.inputs[0]);return t
    d=im('d','sRGB');mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs['Factor'].default_value=1;a=[i for i in mx.inputs if i.type=='RGBA'];nt.links.new(d.outputs[0],a[0]);a[1].default_value=(*mult,1)
    hs=nt.nodes.new('ShaderNodeHueSaturation');hs.inputs['Saturation'].default_value=sat;nt.links.new([o for o in mx.outputs if o.type=='RGBA'][0],hs.inputs['Color']);nt.links.new(hs.outputs[0],b.inputs['Base Color'])
    r=im('r','Non-Color');mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs['To Min'].default_value=rough[0];mr.inputs['To Max'].default_value=rough[1];nt.links.new(r.outputs[0],mr.inputs[0]);nt.links.new(mr.outputs[0],b.inputs['Roughness'])
    bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.02;nt.links.new(d.outputs[0],bp.inputs['Height']);nt.links.new(bp.outputs[0],b.inputs['Normal'])
    b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.12
    return m
def emit(name,c,s):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();e=nt.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=c;e.inputs[1].default_value=s;o=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(e.outputs[0],o.inputs[0]);return m
def lathe(pts,seg=96):
    import bmesh
    me=bpy.data.meshes.new('l');bm=bmesh.new();rings=[]
    for r,z in pts:
        rings.append([bm.verts.new((r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),z)) for i in range(seg)] if r>1e-4 else [bm.verts.new((0,0,z))])
    for a,b in zip(rings,rings[1:]):
        for i in range(seg):
            j=(i+1)%seg
            if len(a)==1:bm.faces.new((a[0],b[i],b[j]))
            elif len(b)==1:bm.faces.new((a[i],b[0],a[j]))
            else:bm.faces.new((a[i],b[i],b[j],a[j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();o=bpy.data.objects.new('l',me);bpy.context.scene.collection.objects.link(o)
    for f in me.polygons:f.use_smooth=True
    return o
SPC=7;SPP=1.6;PHE=2.2
def spill(m,b,s,k):
    """카메라에 보이는 밝기는 s, 주변으로 번지는 빛은 s*k"""
    if not s:b.inputs['Emission Strength'].default_value=0;return
    nt=m.node_tree;lp=nt.nodes.new('ShaderNodeLightPath')
    mx=nt.nodes.new('ShaderNodeMath');mx.operation='MAXIMUM';nt.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);nt.links.new(lp.outputs['Is Transmission Ray'],mx.inputs[1])
    m2=nt.nodes.new('ShaderNodeMath');m2.operation='MAXIMUM';nt.links.new(mx.outputs[0],m2.inputs[0]);nt.links.new(lp.outputs['Is Glossy Ray'],m2.inputs[1])
    mr=nt.nodes.new('ShaderNodeMapRange');nt.links.new(m2.outputs[0],mr.inputs[0]);mr.inputs['To Min'].default_value=s*k;mr.inputs['To Max'].default_value=s;nt.links.new(mr.outputs[0],b.inputs['Emission Strength'])
def gem(p,x,n,z=0,h=1.9,dp=2,photo=None,core='#2f74bd',tint='#6fb4f2',on=0,crop=None,rough=.22,cg=.28,cx=None):
    """보석 같은 레진 블록: 속이 뿌연 색 레진 + 겉은 반짝 + 앞면 유리창 뒤에 사진"""
    g=.02;x0,x1=x+g,x+n-g;y0,y1=-dp/2+g,dp/2-g
    body=join([mesh_box(x0,x1,y0,y1,z,z+h,.075,5)]+[stud(x+i+.5,-dp/2+j+.5,z+h,.31,.21) for i in range(n) for j in range(dp)],True)
    vs=body.data.vertices
    for f in body.data.polygons:
        ax=max(abs(c) for c in f.normal);f.use_smooth=ax<.9995 or (abs(f.normal.z)<.01 and max(vs[v].co.z for v in f.vertices)>z+h+.02)
    mt,b=principled('gem',Base_Color=(1,1,1,1),Roughness=rough,IOR=1.35,Transmission_Weight=1.0,Coat_Weight=1.0,Coat_Roughness=.02,Coat_IOR=1.55);nt=mt.node_tree
    va=nt.nodes.new('ShaderNodeVolumeAbsorption');va.inputs['Color'].default_value=lin(tint);va.inputs['Density'].default_value=1.6;nt.links.new(va.outputs[0],next(q for q in nt.nodes if q.type=='OUTPUT_MATERIAL').inputs['Volume'])
    body.data.materials.clear();body.data.materials.append(mt);body.visible_shadow=False;body.visible_diffuse=False
    c=cg;cx=c if cx is None else cx;co=mesh_box(x0+cx,x1-cx,y0+.3 if cx==c else y0+.12,y1-c,z+(c*.8 if cx==c else cx),z+h-c,.12,4)
    cm,cb=principled('core',Base_Color=lin(core),Roughness=.6);cb.inputs['Emission Color'].default_value=lin(tint);spill(cm,cb,on*1.0,SPC);co.data.materials.clear();co.data.materials.append(cm)
    m=.17;a0,a1,b0,b1=x0+m,x1-m,z+m,z+h-m
    ph=mesh_box(a0,a1,y0-.012,y0+.03,b0,b1,.02,2);box_uv(ph,p,(a0,a1-a0),b1-b0,b0);ph.data.materials.clear();pm=photo_mat(p,.6,0,0,0)
    pb=next(n for n in pm.node_tree.nodes if n.type=='BSDF_PRINCIPLED');ti=next(n for n in pm.node_tree.nodes if n.type=='TEX_IMAGE');pm.node_tree.links.new(ti.outputs[0],pb.inputs['Emission Color']);spill(pm,pb,on*PHE,SPP)
    ph.data.materials.append(pm)
    gl=mesh_box(a0-.03,a1+.03,y0-.075,y0-.014,b0-.03,b1+.03,.025,3);gm,gb=principled('win',Base_Color=(1,1,1,1),Roughness=.015,IOR=1.45,Transmission_Weight=1.0);gl.data.materials.clear();gl.data.materials.append(gm);gl.visible_shadow=False;gl.visible_diffuse=False
    for f in gl.data.polygons:f.use_smooth=f.area<.05
    return body
def wood_plate(x,n,z=0,h=.42,dp=2,mat=None):
    o=join([mesh_box(x+.02,x+n-.02,-dp/2+.02,dp/2-.02,z,z+h,.05,3)]+[stud(x+i+.5,-dp/2+j+.5,z+h,.31,.2) for i in range(n) for j in range(dp)],False)
    for f in o.data.polygons:f.use_smooth=f.area<.06
    o.data.materials.clear();o.data.materials.append(mat);return o
