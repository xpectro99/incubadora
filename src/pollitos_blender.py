import bpy, sys, math
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]
kind, out, mode = a[0], a[1], a[2]   # silkie|layer , dir , test|full
S = kind=='silkie'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def mat(name,col,rough=.6,sss=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    if sss: b.inputs['Subsurface Weight'].default_value=sss
    return m
def hairmat(col,tip):
    m=bpy.data.materials.new('fluff'); m.use_nodes=True; nt=m.node_tree
    b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.75; b.inputs['Sheen Weight'].default_value=.4
    h=nt.nodes.new('ShaderNodeHairInfo'); r=nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color=(*col,1); r.color_ramp.elements[1].color=(*tip,1)
    nt.links.new(h.outputs['Intercept'],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color']); return m
skin = mat('skin',(.045,.05,.065) if S else (.75,.45,.16),.5)
horn = mat('horn',(.06,.075,.10) if S else (.80,.36,.10),.4)
black= mat('eye',(.004,.004,.005),.03)
fluff= hairmat((.66,.52,.36),(1,.92,.78)) if S else hairmat((.80,.33,.02),(1,.66,.10))
def meta(name,balls,res=.045):
    mb=bpy.data.metaballs.new(name); mb.resolution=res; mb.render_resolution=res
    o=bpy.data.objects.new(name,mb); sc.collection.objects.link(o)
    for (x,y,z,r) in balls:
        e=mb.elements.new(); e.co=(x,y,z); e.radius=r
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o); n=bpy.data.objects.new(name,me); sc.collection.objects.link(n)
    for p in me.polygons: p.use_smooth=True
    return n
# -Y is forward
body=meta('body',[(0,.1,.92,.98),(0,.32,.95,.85),(0,-.12,1.02,.82),(0,.62,1.12,.42),(0,-.22,1.42,.60),(0,-.30,1.80,.80),(0,-.38,1.86,.72)])
under=mat('under',(.62,.53,.43) if S else (.80,.45,.10),.8)
body.data.materials.append(under); body.data.materials.append(fluff); body.data.materials.append(skin)
for p in body.data.polygons:
    x,y,z=p.center
    if S and (Vector((x,y,z))-Vector((0,-.98,1.79))).length<.25: p.material_index=2
bpy.context.view_layer.objects.active=body
vg=body.vertex_groups.new(name='dens'); vl=body.vertex_groups.new(name='len')
for v in body.data.vertices:
    x,y,z=v.co; d=1.0; l=.62
    if z>1.45: l=.40
    q=(Vector((x,y,z))-Vector((0,-.98,1.79))).length
    if q<.42: l=.12+max(0,q-.2)*1.2
    if q<.21: d=0      # around beak
    for sx in(-1,1):
        if (Vector((x,y,z))-Vector((.35*sx,-.68,1.95))).length<.09: d=0
    if y>.62 : l=.8
    if S:
        l*=1.25
        if z>2.12: l=1.7
    vg.add([v.index],d,'REPLACE'); vl.add([v.index],l,'REPLACE')
def fur(o,n,length,seed=1,dens='dens',ln='len',matslot=2):
    mod=o.modifiers.new('hair','PARTICLE_SYSTEM'); ps=mod.particle_system; st=ps.settings
    st.type='HAIR'; st.count=n; st.hair_length=length; st.hair_step=4; ps.seed=seed
    st.use_advanced_hair=True; st.normal_factor=.016; st.factor_random=.012; st.brownian_factor=.01; st.object_align_factor=(0,.006,-.006)
    st.child_type='INTERPOLATED'; st.rendered_child_count=22 if mode=='full' else 14; st.child_length=1; st.child_radius=.12
    st.roughness_1=.012; st.roughness_endpoint=.05 if S else .025; st.roughness_2=.03
    st.clump_factor=.25 if S else .1
    st.root_radius=.35; st.tip_radius=.05; st.radius_scale=.01; st.material=matslot; st.render_step=4
    if dens: ps.vertex_group_density=dens
    if ln: ps.vertex_group_length=ln
fur(body,9000,.40 if S else .27)
def sph(loc,sc3,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=loc,rotation=rot); o=bpy.context.object; o.scale=sc3; o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
for sx in(-1,1):
    sph((.35*sx,-.695,1.95),(.075,.07,.085),black)
    w=sph((.59*sx,.16,1.04),(.13,.44,.29),under,(math.radians(-18),0,math.radians(6*sx)))
    w.data.materials.append(fluff); bpy.context.view_layer.objects.active=w; fur(w,1500,.28 if S else .18,3,None,None)
# beak
bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=.135,radius2=.018,depth=.32,location=(0,-1.0,1.78),rotation=(math.radians(100),0,0)); b=bpy.context.object; b.scale=(1,.8,1); b.data.materials.append(horn)
for p in b.data.polygons:p.use_smooth=True
sph((0,-1.0,1.745),(.085,.12,.03),horn)
sph((0,-1.135,1.80),(.022,.02,.022),mat('tooth',(.9,.88,.8)))
def cyl(p,q,r,m,r2=None):
    p,q=Vector(p),Vector(q); d=q-p
    bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=r,radius2=r2 or r,depth=d.length,location=(p+q)/2,rotation=d.to_track_quat('Z','Y').to_euler()); o=bpy.context.object;o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    return o
for sx in(-1,1):
    x=.34*sx; leg=cyl((x,.05,.05),(x,.08,.45),.055,horn)
    if S:
        leg.data.materials.append(fluff); bpy.context.view_layer.objects.active=leg; fur(leg,260,.17,5,None,None)
    toes=[(-32,.40),(0,.47),(32,.40),(180,.20)]
    if S: toes.append((140*sx,.27))
    for i,(ang,l) in enumerate(toes):
        an=math.radians(ang); tip=(x+math.sin(an)*l,.05-math.cos(an)*l,.035 if i!=4 else .15)
        t=cyl((x,.05,.06),tip,.048,horn,.03); sph(tip,(.034,.034,.03),horn)
        cyl(tip,(tip[0]+math.sin(an)*.07,tip[1]-math.cos(an)*.07,tip[2]-.02),.02,black,.004)
        if S and i in(1,2 if sx>0 else 0):
            t.data.materials.append(fluff); bpy.context.view_layer.objects.active=t; fur(t,110,.13,7,None,None)
    sph((x,.05,.06),(.062,.062,.05),horn)
# turntable
root=bpy.data.objects.new('root',None); sc.collection.objects.link(root)
for o in list(sc.objects):
    if o is not root and o.type=='MESH': o.parent=root
def light(loc,e,size,col):
    l=bpy.data.lights.new('l','AREA'); l.energy=e;l.size=size;l.color=col; o=bpy.data.objects.new('l',l);sc.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector((0,0,1.1))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
light((-3.2,-4,4.2),420,3,(1,.93,.85)); light((4,-2.5,2),150,3,(1,.82,.84)); light((1.5,4,4),420,2,(1,.9,.72))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.95,.92,1); w.node_tree.nodes['Background'].inputs[1].default_value=.45
c=bpy.data.cameras.new('c');c.lens=88;co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);sc.camera=co
co.location=(0,-8.2,2.0);co.rotation_euler=(Vector((0,0,1.17))-co.location).to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES'; sc.render.film_transparent=True
p=bpy.context.preferences.addons['cycles'].preferences
for t in('OPTIX','CUDA'):
    try:
        p.compute_device_type=t;p.get_devices()
        for d in p.devices:d.use=True
        sc.cycles.device='GPU';print('GPU',t);break
    except Exception as e:print(e)
sc.cycles.samples=64; sc.cycles.use_denoising=True
sc.render.resolution_x=sc.render.resolution_y=420
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Punchy'; sc.view_settings.exposure=.55
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
N=1 if mode=='test' else 24
A,B=(int(a[3]),int(a[4])) if len(a)>4 else (0,N)
for i in range(A,B):
    root.rotation_euler=(0,0,math.radians(-28) if mode=='test' else math.radians(-28)+2*math.pi*i/N)
    sc.render.filepath=f'{out}/{kind}_{i:02d}.png'; bpy.ops.render.render(write_still=True)
