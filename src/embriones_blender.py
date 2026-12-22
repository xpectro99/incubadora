import bpy,sys,math
from mathutils import Vector
out=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
M={}
for n,c in dict(flesh=(.42,.07,.04),eye=(.01,.004,.004),horn=(.55,.28,.10),heart=(.7,.02,.02)).items():
    m=bpy.data.materials.new(n);m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*c,1);M[n]=m
def meta(name,balls,m,res=.05,tris=3500):
    mb=bpy.data.metaballs.new(name);mb.resolution=res;o=bpy.data.objects.new(name,mb);sc.collection.objects.link(o)
    for x,y,z,r in balls: e=mb.elements.new();e.co=(x,y,z);e.radius=r*1.5
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o)
    n=bpy.data.objects.new(name,me);sc.collection.objects.link(n);me.materials.clear();me.materials.append(M[m])
    me.calc_loop_triangles();k=len(me.loop_triangles)
    if k>tris:
        d=n.modifiers.new('d','DECIMATE');d.ratio=tris/k;bpy.context.view_layer.objects.active=n;bpy.ops.object.modifier_apply(modifier='d')
    for p in n.data.polygons:p.use_smooth=True
    return n
def sph(name,loc,s,m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,location=loc);o=bpy.context.object;o.scale=s;o.name=name;o.data.materials.append(M[m])
    for p in o.data.polygons:p.use_smooth=True
    return o
def beak(name,loc,d,l,r):
    bpy.ops.mesh.primitive_cone_add(vertices=14,radius1=r,radius2=.01,depth=l,location=loc,rotation=Vector(d).to_track_quat('Z','Y').to_euler());o=bpy.context.object;o.name=name;o.data.materials.append(M['horn']);return o
def line(p,q,r1,r2,n=6): return [tuple(p[i]+(q[i]-p[i])*t/(n-1) for i in range(3))+(r1+(r2-r1)*t/(n-1),) for t in range(n)]
G={}
def group(n,obs):
    e=bpy.data.objects.new(n,None);sc.collection.objects.link(e)
    for o in obs:o.parent=e
# early: C-shaped, side on XZ plane, ~1 unit tall
arc=[(.42*math.cos(t),0,.42*math.sin(t),.17-.085*i/13) for i,t in enumerate([math.radians(100-i*17) for i in range(14)])]
ob=[meta('early_b',arc+[(-.16,0,.40,.27),(-.30,0,.27,.20)]+[(s*.13,.0,.0,.0001) for s in(1,)]+line((.40,.1,.12),(.30,.24,.08),.07,.06,3)+line((.40,-.1,.12),(.30,-.24,.08),.07,.06,3)+line((.18,.1,-.34),(.06,.24,-.30),.07,.06,3)+line((.18,-.1,-.34),(.06,-.24,-.30),.07,.06,3),'flesh')]
for s in(-1,1): ob.append(sph('early_eye%d'%s,(-.26,s*.15,.36),(.10,.055,.10),'eye'))
ob.append(sph('early_heart',(.13,0,.08),(.12,.11,.12),'heart')); group('early',ob)
# mid: head large, neck, body, wings, legs
b=[(-.18,0,.42,.33),(-.27,0,.32,.24),(.05,0,.26,.18),(.17,0,.12,.19),(.18,0,-.08,.28),(.14,0,-.26,.27),(.24,0,-.44,.13),(.30,0,-.54,.07)]
for s in(-1,1): b+=line((.22,s*.20,.06),(.06,s*.33,-.14),.09,.06,5)+line((.10,s*.16,-.32),(-.14,s*.24,-.30),.10,.06,5)+line((-.14,s*.24,-.30),(-.10,s*.25,-.55),.05,.04,5)+line((-.10,s*.25,-.55),(-.30,s*.24,-.57),.04,.03,4)
ob=[meta('mid_b',b,'flesh',.04,5000)]
for s in(-1,1): ob.append(sph('mid_eye%d'%s,(-.27,s*.20,.42),(.11,.06,.11),'eye'))
ob+=[beak('mid_beak',(-.52,0,.30),(-1,0,-.25),.22,.075),sph('mid_heart',(.0,0,.0),(.10,.10,.10),'heart')]; group('mid',ob)
# late: folded in hatching posture; wings, legs and head are separate so the folds read clearly
M['down']=M['flesh'].copy(); M['down'].name='down'; M['wing']=M['flesh'].copy(); M['wing'].name='wing'
ob=[meta('late_b',[(.10,0,-.34,.40),(.12,0,-.10,.42),(.16,0,.14,.36),(.14,0,.34,.25),(.26,0,-.62,.20)],'down',.045,3500)]
ob.append(meta('late_h',[(-.10,0,.56,.27),(-.22,0,.52,.21),(.02,0,.46,.22)],'down',.04,2000))
for s in(-1,1):
    ob.append(meta('late_w%d'%s,line((.22,s*.40,.26),(.02,s*.47,-.02),.13,.12,5)+line((.02,s*.47,-.02),(.26,s*.42,-.46),.11,.05,6),'wing',.04,1200))
    ob.append(meta('late_t%d'%s,line((.05,s*.30,-.56),(-.36,s*.28,-.22),.15,.09,7),'wing',.04,1000))
    ob.append(meta('late_l%d'%s,line((-.36,s*.28,-.24),(-.22,s*.27,-.68),.045,.04,7)+line((-.24,s*.27,-.68),(-.52,s*.20,-.52),.035,.022,6)+line((-.24,s*.27,-.68),(-.50,s*.32,-.60),.035,.022,6),'horn',.025,900))
    ob.append(sph('late_eye%d'%s,(-.24,s*.215,.57),(.062,.035,.062),'eye'))
ob.append(beak('late_beak',(-.47,0,.50),(-1,0,-.12),.22,.075)); group('late',ob)
bpy.ops.export_scene.gltf(filepath=out+'/embryo.glb',export_format='GLB',export_yup=True,export_apply=True)
for n in('early','mid','late'):
    e=bpy.data.objects[n]; print('SIZE',n,[len(o.data.polygons) for o in e.children])
