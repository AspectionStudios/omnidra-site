"""Blender 4.3. Run with blender -b --factory-startup -P sculpt.py -- /tmp/poses"""
import bpy as b,sys,math,os
from mathutils import Vector as V
from math import sin,cos,pi
out=sys.argv[sys.argv.index('--')+1]
os.makedirs(out,exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=20
sc.cycles.max_bounces=3
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.render.resolution_x=480
sc.render.resolution_y=360
sc.render.resolution_percentage=200 if 'hd' in sys.argv else 100
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=b.data.worlds.new('Dusk')
sc.world.color=(.16,.22,.36)
def material(name,col,metal=.77,rough=.29,glow=0):
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 for key,val in [('Base Color',(*col,1)),('Metallic',metal),('Roughness',rough),('Emission Color',(*col,1)),('Emission Strength',glow)]:
  p.inputs[key].default_value=val
 return m
silver=material('Moon silver',(.6,.74,.89))
steel=material('Blue steel',(.13,.27,.51))
white=material('Ivory',(.89,.95,1),.3,.23)
blue=material('Lapis',(.03,.09,.22),.45,.34)
night=material('Midnight',(.004,.009,.035),.1,.5)
glow=material('Pearl',(.001,.41,1),.18,.22,3)
ice=material('Frost',(.2,.71,1),.35,.27,.44)
def group(name):
 o=b.data.objects.new(name,None);sc.collection.objects.link(o);return o
root=group('Skull')
jaw=group('Mandible');jaw.parent=root;jaw.location=(.5,0,-.38)
def place(o,mat,parent):
 o.data.materials.append(mat)
 for f in o.data.polygons:f.use_smooth=True
 o.parent=parent
 if parent==jaw:o.location-=jaw.location
 return o
def orb(pos,radii,mat,rot=0,parent=root):
 b.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=16,location=V(pos)/50)
 o=b.context.object;o.scale=V(radii)/50;o.rotation_euler.y=rot
 return place(o,mat,parent)
def sweep(points,mat=silver,thin=1,parent=root):
 # Smooth tapered sections with parallel-transported local frames.
 n=14;verts=[];faces=[];prev=V((0,1,0))
 for i,(*xyz,r) in enumerate(points):
  d=(V(points[min(i+1,len(points)-1)][:3])-V(points[max(i-1,0)][:3])).normalized()
  if abs(prev.dot(d))>.98:prev=V((0,0,1))
  u=(prev-d*prev.dot(d)).normalized();prev=u;v=d.cross(u)
  for j in range(n):
   a=j*2*pi/n
   verts.append((V(xyz)+r*(cos(a)*u*thin+sin(a)*v))/50)
   if i:
    k=i*n+j;z=i*n+(j+1)%n;faces.append((k-n,z-n,z,k))
 faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
 me=b.data.meshes.new('Carving');me.from_pydata(verts,[],faces)
 o=b.data.objects.new('Carving',me);sc.collection.objects.link(o)
 sub=o.modifiers.new('Polish','SUBSURF');sub.levels=1;sub.render_levels=2
 return place(o,mat,parent)
orb((5,0,10),(63,47,54),steel)
sweep([(-37,0,8,27),(7,0,14,56),(42,0,18,46),(75,0,17,23),(116,0,5,19),(149,0,11,23),(156,0,10,12)],silver,1.18)
sweep([(17,0,-13,20),(60,0,-14,11),(117,0,-10,8),(148,0,-9,5)],night,2.35)
sweep([(5,0,-16,24),(39,0,-32,23),(107,0,-26,12),(141,0,-19,12),(148,0,-16,6)],silver,1.49,jaw)
sweep([(33,0,-25,10),(89,0,-18,6),(134,0,-14,4)],night,2.5,jaw)
sweep([(38,0,-39,15),(56,0,-67,19),(7,0,-83,13),(-19,0,-99,.1)],steel,.8,jaw)
for i in range(4):
 sweep([(60-i*17,0,37,10),(49-i*21,0,70,11),(32-i*24,0,76+i*4,.2)],silver,.47)
for side in (-1,1):
 def horn(data,m=silver,k=.8,par=root):return sweep([(x,side*y,z,r) for x,y,z,r in data],m,k,par)
 horn([(2,27,37,14),(-15,32,73,10),(-65,38,82,6),(-100,42,107,4),(-112,43,129,.1)],white)
 horn([(-38,34,76,7),(-49,35,93,4),(-42,35,116,.1)],white)
 horn([(-67,39,87,4),(-106,43,81,3),(-137,55,95,.1)],white)
 horn([(3,32,39,19),(-5,37,59,14),(-19,38,72,6)],steel)
 for j in range(7):
  z=54-j*16
  horn([(4,26,z*.48,23),(-39,41,z*.89,24),(-67-j%3*11,42,z*1.34,12),(-123+abs(j-3)*5,45,z*1.27+15,.1)], [silver,steel,blue][j%3],.47)
  horn([(-13,43,z*.68,7),(-48,53,z,10),(-92,49,z*1.3+6,.1)],silver,.4)
 # Incised cheek armor, brow ridges and horn collars.
 for j in range(3):
  for k in range(4):
   x=19-10*k-4*(j%2); z=1-6*j+1.2*k; y=52+2*j-1.15*k
   orb((x,side*y,z),(8,2.6,4.4),silver if (k+j)%3 else steel,-.28)
 for k in range(6):
  horn([(24-5*k,54-k,34+1.7*k,1.2),(18-5*k,55-k,39+1.7*k,1.5),(8-6*k,51-k,43+1.8*k,.1)],white,.6)
 for k in range(4):
  orb((-9-k*3,34*side,60+k*3),(12-k,11-k,2),silver,-.57)
 horn([(83,21,18,1),(100,22,12,2),(120,22,16,.1)],ice)
 orb((37,side*39,20),(24,8,15),night,.31)
 orb((43,side*45,20),(14,6,6),glow,.33)
 orb((46,side*50.7,19),(1.6,1,5),night)
 horn([(66,30,19,4),(56,44,31,9),(29,49,36,11),(-4,42,44,12),(-35,51,72,.1)],silver,1.3)
 horn([(62,33,14,5),(48,42,6,5),(25,51,6,9),(4,52,18,.1)],silver)
 horn([(34,43,3,11),(3,52,-14,20),(-38,54,-9,16),(-88,58,12,.1)],silver,.64)
 for j in range(4):
  horn([(17-j*10,48,18,6),(6-j*11,57,17,11),(-19-j*11,57,30,1)],steel if j%2 else silver,.6)
 horn([(41,33,-12,10),(2,50,-32,13),(-55,56,-62,.1)],steel)
 horn([(61,29,-35,10),(38,32,-61,11),(-6,40,-76,.1)],silver,.55,jaw)
 orb((138,side*16,15),(20,14,17),steel)
 orb((145,side*27,20),(9,4,5),night,-.35)
 horn([(98,18,18,4),(125,26,28,6),(147,24,32,2)],silver)
 for i,x in enumerate([62,75,88,101,116,133]):
  horn([(x,19,-3,6),(x,20,-12,4),(x-5,19,-(29 if i==4 else 18),.15)],white)
  horn([(x+5,14,-24,5),(x+6,15,-17,4),(x+3,15,-9,.1)],white,.83,jaw)
 horn([(55,16,33,6),(78,23,25,8),(110,17,23,.2)],steel)
orb((52,0,49),(10,9,15),ice,.55)
def aim(o):o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
for pos,en,size,col in [((2,-5,6),660,5,(.85,.94,1)),((0,4,3),1250,4,(.38,.66,1)),((-5,-3,0),410,3,(.29,.52,1)),((4,-1,-4),340,3,(.44,.65,1))]:
 b.ops.object.light_add(type='AREA',location=pos);l=b.context.object;l.data.energy=en;l.data.size=size;l.data.color=col;aim(l)
b.ops.object.camera_add(location=(0,-15,0));sc.camera=b.context.object;aim(sc.camera)
sc.camera.data.type='ORTHO';sc.camera.data.ortho_scale=7.5;sc.camera.location.z=.28
for i in ([0,6,12] if 'sample' in sys.argv else range(13)):
 t=i/12
 root.rotation_euler=(.14-.42*t,.075-.15*t,-.07-.58*t)
 jaw.rotation_euler.y=.02+.35*t
 sc.render.filepath=os.path.join(out,str(i)+'.png')
 b.ops.render.render(write_still=True)
