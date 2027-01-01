"""Generate modular garage equipment for DVOJ-SERVIS. Blender 4.x:
   blender -b -t 2 -P tools/blender/equipment.py
All assets authored in metres; Blender (x,y,z) -> glTF/Three(x,z,-y).
"""
import bpy
import math
import os
import sys
import tempfile
from pathlib import Path
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets" / "equipment.glb"
OUT.parent.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for mat in list(bpy.data.materials):
    bpy.data.materials.remove(mat)

# Shared 512px baked texture images, packed into GLB. The procedural material
# signal is evaluated into pixels here (rather than leaving unsupported Noise
# Texture nodes in the exported GLTF). Use an RGB ORM map for both PBR channels.
# JPEG color/ORM/normal image data stay compact; normals are shallow and high quality.
SIZE=512
rng=np.random.default_rng(1287)
Y,X=np.mgrid[0:SIZE,0:SIZE].astype(np.float32)/SIZE
micro=rng.random((SIZE,SIZE),dtype=np.float32)-.5
brushed=.015*np.sin(2*math.pi*(Y*170+X*.42))+.025*np.sin(2*math.pi*(Y*37+.2*np.sin(X*20)))
scratches=np.zeros_like(X)
for _ in range(63):
    sy=int(rng.integers(1,SIZE-1)); sx=int(rng.integers(0,SIZE-35)); width=int(rng.integers(8,95))
    scratches[sy:min(sy+2,SIZE),sx:min(sx+width,SIZE)] += float(rng.uniform(.016,.09))
metal_height=(micro*.012+brushed*.35+scratches*.4)
rubber_height=.022*np.sin(X*math.pi*140)*np.sin(Y*math.pi*120)+micro*.009
paint_height=.017*micro+brushed*.22+scratches*.30

cache_dir = Path(tempfile.mkdtemp(prefix="dvoj-equipment-"))
def img(name, pixels, noncolor=False, lossless=False):
    a=np.clip(np.asarray(pixels,dtype=np.float32),0,1)
    if a.ndim==2: a=np.repeat(a[:,:,None],3,axis=2)
    rgba=np.ones((SIZE,SIZE,4),dtype=np.float32); rgba[:,:,:3]=a
    im=bpy.data.images.new(name,SIZE,SIZE,alpha=False)
    if noncolor: im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(rgba.ravel())
    im.file_format='PNG' if lossless else 'JPEG'
    im.filepath_raw=str(cache_dir/(name+('.png' if lossless else '.jpg')))
    im.save()
    im.pack()
    return im

def normal(name,h,strength=5.0):
    dy,dx=np.gradient(h)
    v=np.stack((-dx*strength,dy*strength,np.ones_like(h)),axis=2)
    v/=np.linalg.norm(v,axis=2,keepdims=True)
    return img(name,.5+.5*v,True,False)

normal_steel=normal("eq_brushed_normal",metal_height)
normal_paint=normal("eq_painted_normal",paint_height)
normal_rubber=normal("eq_rubber_normal",rubber_height)
common_noise=brushed+micro*.038+scratches
texture_cache={}
def pbr(name,hexcolor,metallic,roughness,kind='paint',emission=0.0,texture=True):
    """Image-baked Principled BSDF material with packed metal/rough channels."""
    base=np.array([int(hexcolor[i:i+2],16)/255 for i in (0,2,4)],dtype=np.float32)
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*base,1)
    m.use_nodes=True
    nd=m.node_tree.nodes; lk=m.node_tree.links
    bs=nd.get("Principled BSDF")
    bs.inputs['Base Color'].default_value=(*base,1)
    bs.inputs['Metallic'].default_value=metallic
    bs.inputs['Roughness'].default_value=roughness
    if emission:
        bs.inputs['Emission Color'].default_value=(*base,1)
        bs.inputs['Emission Strength'].default_value=emission
    if texture:
        # Single coherent pattern, palette intentionally controlled to keep
        # individual machine silhouettes readable from isometric camera.
        noise=(common_noise if kind=='steel' else micro*.032+scratches*.25+brushed*.2)
        rgb=np.clip(base[None,None,:]*(1+noise[:,:,None])+.07*scratches[:,:,None],0,1)
        tex=nd.new('ShaderNodeTexImage'); tex.image=img(name+"_color",rgb)
        lk.new(tex.outputs['Color'],bs.inputs['Base Color'])
        key=(metallic,roughness,kind)
        if key not in texture_cache:
            orm=np.ones((SIZE,SIZE,3),dtype=np.float32)
            orm[:,:,1]=np.clip(roughness+noise*.2,0,1)
            orm[:,:,2]=metallic
            texture_cache[key]=img(name+"_orm",orm,True)
        tex=nd.new('ShaderNodeTexImage'); tex.image=texture_cache[key]
        sep=nd.new('ShaderNodeSeparateColor')
        lk.new(tex.outputs['Color'],sep.inputs['Color'])
        lk.new(sep.outputs['Green'],bs.inputs['Roughness'])
        lk.new(sep.outputs['Blue'],bs.inputs['Metallic'])
        tex=nd.new('ShaderNodeTexImage')
        tex.image={'steel':normal_steel,'rubber':normal_rubber}.get(kind,normal_paint)
        n=nd.new('ShaderNodeNormalMap'); n.inputs['Strength'].default_value=.65
        lk.new(tex.outputs['Color'],n.inputs['Color'])
        lk.new(n.outputs['Normal'],bs.inputs['Normal'])
    return m

# Same neutral industrial palette throughout, with safety accents that cue actions.
navy=pbr("Eq_NavyEnamel","25495e",.68,.37)
steel=pbr("Eq_BrushedSteel","9ba7ac",.91,.37,'steel')
charcoal=pbr("Eq_Charcoal","25313a",.84,.42,'steel')
yellow=pbr("Eq_HazardOrange","e4aa37",.72,.35)
red=pbr("Eq_OxideRed","a34737",.78,.41)
rubber=pbr("Eq_Rubber","1a2226",.0,.91,'rubber')
ivory=pbr("Eq_OffWhite","c4cbd0",.5,.4)
green=pbr("Eq_ServiceGreen","3e896d",.65,.42)
rust=pbr("Eq_AgedSteel","77584b",.85,.45,'steel')
screen=pbr("Eq_Display","49b9cf",.1,.29,emission=1.5,texture=False)
red_glow=pbr("Eq_RedSignal","f05045",.0,.35,emission=3.0,texture=False)
green_glow=pbr("Eq_GreenSignal","78ee95",.0,.35,emission=2.3,texture=False)
amber_glow=pbr("Eq_AmberSignal","ffbf57",.0,.35,emission=2.0,texture=False)
black=pbr("Eq_DarkTrim","0c1318",.15,.85,texture=False)

GROUPS={}
def group(name,x=0,z=0):
    ob=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(ob)
    ob.location=(x,-z,0)
    GROUPS[name]=ob
    return ob

def assign(obj, parent, mat):
    obj.parent=parent
    obj.data.materials.append(mat)
    return obj

def box(name,p,loc,dimensions,mat,bevel=.025,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    ob=bpy.context.object; ob.name=name; ob.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel>=.012 and min(dimensions)>=.08:
        mod=ob.modifiers.new("edge radius","BEVEL")
        mod.width=min(bevel,min(dimensions)*.26)
        mod.segments=1
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=ob.modifiers.new("clean normals","WEIGHTED_NORMAL")
        bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.rotation_euler[2]=rot
    return assign(ob,p,mat)

def cyl(name,p,loc,r,h,mat,axis='z',verts=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=h,location=loc)
    ob=bpy.context.object; ob.name=name
    if axis=='x': ob.rotation_euler[1]=math.pi/2
    if axis=='y': ob.rotation_euler[0]=math.pi/2
    for face in ob.data.polygons: face.use_smooth=len(face.vertices)==4
    return assign(ob,p,mat)

def sphere(name,p,loc,scale,mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=loc)
    ob=bpy.context.object; ob.name=name; ob.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for face in ob.data.polygons: face.use_smooth=True
    return assign(ob,p,mat)

def rod(name,p,a,b,r,mat,verts=12):
    a,b=Vector(a),Vector(b)
    ob=cyl(name,p,(a+b)*.5,r,(b-a).length,mat,verts=verts)
    ob.rotation_mode='QUATERNION'
    ob.rotation_quaternion=(b-a).to_track_quat('Z','Y')
    return ob

def beam(name,p,a,b,width,height,mat,bevel=.018):
    a,b=Vector(a),Vector(b)
    ob=box(name,p,(a+b)*.5,(width,(b-a).length,height),mat,bevel)
    ob.rotation_euler[2]=math.atan2(-(b-a).x,(b-a).y)
    return ob

def tube(name,p,points,r,mat):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.resolution_u=1
    cu.bevel_depth=r; cu.bevel_resolution=0; cu.resolution_u=1
    spl=cu.splines.new('POLY'); spl.points.add(len(points)-1)
    for pt,xyz in zip(spl.points,points): pt.co=(*xyz,1)
    ob=bpy.data.objects.new(name,cu); bpy.context.collection.objects.link(ob); ob.parent=p; cu.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active=ob
    bpy.ops.object.convert(target='MESH')
    return bpy.context.object

def ring(name,p,loc,r,wire,mat,axis='z'):
    points=[]
    for i in range(21):
        a=2*math.pi*i/20; x,z=r*math.cos(a),r*math.sin(a)
        if axis=='x': points.append((loc[0],loc[1]+x,loc[2]+z))
        elif axis=='y': points.append((loc[0]+x,loc[1],loc[2]+z))
        else: points.append((loc[0]+x,loc[1]+z,loc[2]))
    return tube(name,p,points,wire,mat)

def bolt(p,x,y,z,axis='z',r=.028):
    return cyl("Fastener",p,(x,y,z),r,.035,steel,axis,6)
def feet(p,w,d,z=.055):
    for x in (-w/2,w/2):
      for y in (-d/2,d/2):
        box("Rubber foot",p,(x,y,z),(0.14,.14,.10),rubber,.012)
def panel(p,loc,dims,back=black,edge=steel):
    x,y,z=loc; w,d,h=dims
    box("Panel bezel",p,loc,dims,edge,.035)
    box("Inset panel",p,(x,y-d/2-.012,z),(w-.06,.026,h-.065),back,.012)
def status_lights(p,x,y,z):
    for i,mat in enumerate((green_glow,amber_glow,red_glow)):
        cyl("Status",p,(x+i*.075,y,z),.023,.028,mat,'y',10)

# 1. Two post hydraulic lift, 1.12m visible travelling assembly.
lift=group("lift")
for x in (-2.15,2.15):
    box("Anchor plate",lift,(x,0,.065),(.82,.90,.13),charcoal,.035)
    for dx in (-.29,.29):
      for yy in (-.32,.32):
        bolt(lift,x+dx,yy,.147)
    # Deep C channel column plus rail, ribs and safety locking teeth.
    box("Lift column",lift,(x,0,1.52),(.36,.58,2.92),navy,.055)
    box("Column inner track",lift,(x+(0.195 if x<0 else -.195),0,1.55),(.055,.32,2.55),black,.012)
    for yy in (-.23,.23):
        box("Guide rail",lift,(x+(0.19 if x<0 else -.19),yy,1.53),(.055,.07,2.57),steel,.009)
    box("Hydraulic cap",lift,(x,0,3.015),(.42,.64,.13),yellow,.035)
    for k in range(8):
        yy=-.294
        box("Safety lock rung",lift,(x,yy,.56+k*.26),(.17,.032,.045),steel,.003)
    # Structural braces, visible cylinder and exposed piston at rear.
    box("Outer reinforcing spine",lift,(x+(.215 if x>0 else -.215),0,1.34),(.11,.38,2.16),charcoal,.018)
    cyl("Hydraulic cylinder",lift,(x,.39,1.19),.084,1.55,charcoal)
    cyl("Chrome ram",lift,(x,.39,2.15),.041,.73,steel)
    tube("Hydraulic line",lift,[(x,.35,.37),(x,.61,.35),(x,.68,.62),(x,.61,1.45),(x,.48,1.57)],.028,rubber)
    for z in (.35,2.77): box("Warning stripe",lift,(x,-.303,z),(.32,.021,.10),yellow,.006)
# remote lift control pedestal at STATIONS.lift (+2.9,0).
box("Control pedestal base",lift,(2.9,0,.09),(.53,.58,.18),charcoal,.025)
box("Control pedestal",lift,(2.9,0,.52),(.28,.29,.88),navy,.03)
panel(lift,(2.90,-.11,1.01),(.40,.27,.39),black,yellow)
status_lights(lift,2.80,-.26,1.10)
for x,z,mat in ((2.83,.98,green_glow),(2.98,.98,red_glow)):
    cyl("Control button",lift,(x,-.268,z),.045,.04,mat,'y',12)
arms=group("lift_arms")
for x in (-2.15,2.15):
    side=1 if x<0 else -1
    box("Travelling carriage",arms,(x+side*.18,0,.35),(.25,.56,.52),yellow,.03)
    for yy in (-.22,.22): bolt(arms,x+side*.32,yy,.57)
    for sign in (-1,1):
        a=(x+side*.22,sign*.15,.22); b=(x+side*.82,sign*.96,.22)
        beam("Primary swing arm",arms,a,b,.23,.15,yellow)
        c=(x+side*1.03,sign*1.31,.22)
        beam("Telescoping lift beam",arms,b,c,.15,.12,steel,.009)
        cyl("Rubber contact",arms,(c[0],c[1],.31),.145,.08,rubber)
        cyl("Pivot pin",arms,(a[0],a[1],.31),.085,.10,steel)
        cyl("Adjustment collar",arms,(b[0],b[1],.32),.077,.06,charcoal)

# 2. Start station, slim floor-standing test/approval control.
start=group("start",2.9,2.8)
box("Pedestal foot",start,(0,0,.08),(.54,.56,.16),charcoal)
box("Diagnostic column",start,(0,0,.46),(.26,.26,.75),green)
panel(start,(0,-.08,.98),(.52,.28,.40),black,steel)
box("Start display",start,(0,-.237,1.055),(.32,.024,.10),screen,.008)
cyl("Start round button",start,(.065,-.241,.89),.055,.046,green_glow,'y')
cyl("Stop round button",start,(-.10,-.241,.89),.035,.035,red_glow,'y')

# 3. Rolling battery charger with clamps and upgraded processor.
charger=group("charger",-7.7,4.7)
# Set trolley just behind station trigger to leave accessible floor space.
box("Charger cart base",charger,(0,.27,.17),(.86,.64,.17),charcoal,.04)
for x in (-.34,.34):
 for y in (.07,.47):
    cyl("Castor wheel",charger,(x,y,.11),.105,.07,rubber,'x',12)
    cyl("Castor axle",charger,(x,y,.11),.039,.078,steel,'x',8)
box("Charger casing",charger,(0,.27,.54),(.72,.54,.60),navy,.045)
box("Upper lid",charger,(0,.27,.87),(.75,.57,.10),yellow,.025)
panel(charger,(0,-.016,.63),(.56,.08,.28),black,steel)
box("Charging meter",charger,(0,-.066,.68),(.31,.022,.09),screen,.008)
status_lights(charger,-.18,-.071,.55)
for x in (-.27,.27):
    for j in range(4): box("Cooling slit",charger,(x,.01,.40+j*.055),(.09,.025,.02),rubber,.002)
tube("Cart grab handle",charger,[(-.29,.48,.86),(-.29,.48,1.08),(-.29,.66,1.13),(.29,.66,1.13),(.29,.48,1.08),(.29,.48,.86)],.035,steel)
for x,m in ((-.21,red),(.21,black)):
    tube("Battery charging lead",charger,[(x,.12,.43),(x*1.8,-.10,.34),(x*2.2,-.20,.12),(x*2,-.33,.16),(x*2,-.44,.2)],.026,rubber)
    box("Clamp insulated jaw",charger,(x*2,-.47,.22),(.09,.17,.08),m,.010)
    box("Clamp copper jaw",charger,(x*2,-.57,.22),(.07,.08,.04),steel,.004)
charger_pro=group("upgrade_charger",-7.7,4.7)
box("Rapid charge power stack",charger_pro,(0,.30,1.02),(.67,.46,.24),yellow,.030)
panel(charger_pro,(0,.07,1.03),(.50,.055,.16),black,steel)
box("Pro mode blue display",charger_pro,(0,.029,1.03),(.29,.018,.065),screen,.004)
for x in (-.20,.20):
    cyl("Charge status LED",charger_pro,(x,.027,1.03),.029,.025,green_glow,'y')

# 4. Workstation: wall-adjacent desk, slim machine body, monitor, keyboard, receipts.
order=group("order",7.8,-5.6)
# y positive = toward rear of workshop.
box("Worktop",order,(0,.60,.92),(1.60,.78,.095),steel,.032)
for x in (-.62,.62):
    for y in (.32,.90): box("Desk leg",order,(x,y,.47),(.11,.11,.86),charcoal,.008)
    box("Desk side brace",order,(x,.60,.22),(.08,.70,.08),charcoal,.006)
box("Lower PC enclosure",order,(-.43,.68,.51),(.36,.49,.59),navy,.045)
for j in range(5): box("PC vent",order,(-.43,.416,.32+j*.055),(.21,.02,.018),black,.003)
cyl("Power button",order,(-.43,.411,.70),.023,.027,green_glow,'y')
box("Monitor foot",order,(0,.72,.993),(.42,.29,.045),charcoal,.014)
box("Monitor neck",order,(0,.74,1.19),(.12,.12,.35),steel,.008)
box("Monitor back",order,(0,.68,1.43),(.91,.13,.57),charcoal,.04)
box("Terminal display",order,(0,.607,1.44),(.82,.020,.49),screen,.015)
# Subtle dark list rows, status header and green order indicators.
box("Terminal menu strip",order,(0,.589,1.608),(.76,.015,.075),navy,.004)
for j in range(3):
    box("Terminal order row",order,(-.07,.59,1.49-j*.075),(.58,.013,.043),charcoal,.004)
    box("Terminal order dot",order,(.31,.585,1.49-j*.075),(.066,.016,.042),green_glow,.003)
box("Keyboard",order,(0,.23,1.006),(.65,.23,.035),charcoal,.012)
for row in range(3):
 for col in range(9): box("Key",order,(-.26+col*.065,.15+row*.061,1.029),(.05,.042,.012),rubber,.002)
box("Receipt printer",order,(.56,.64,1.07),(.30,.38,.20),ivory,.025)
box("Paper exit slit",order,(.56,.443,1.10),(.22,.024,.035),black,.005)
box("Receipt",order,(.56,.404,1.085),(.19,.080,.014),ivory,.001)
courier=group("upgrade_courier",7.8,-5.6)
box("Express parcel terminal",courier,(-.61,.62,1.10),(.36,.42,.29),green,.030)
panel(courier,(-.61,.40,1.10),(.27,.042,.19),screen,steel)
cyl("Express status LED",courier,(-.61,.37,1.19),.029,.02,green_glow,'y')

# 5. Real open-top scrap bin. Front lip low enough for the overhead camera.
scrap=group("scrap",8.1,5.1)
box("Scrap container bottom",scrap,(0,0,.11),(2.07,1.65,.15),rust,.035)
for x in (-1.0,1.0):
    box("Bin side wall",scrap,(x,0,.49),(.13,1.65,.85),rust,.03)
    box("Side rolled steel lip",scrap,(x,0,.92),(.21,1.71,.12),charcoal,.04)
    for y in (-.58,-.12,.34,.64): box("Bin pressed rib",scrap,(x+(.07 if x>0 else -.07),y,.46),(.10,.10,.65),steel,.01)
for y,h in ((.77,.82),(-.77,.40)):
    box("Bin end panel",scrap,(0,y,h*.5+.08),(2.0,.13,h),rust,.03)
    box("End rolled lip",scrap,(0,y,h+.09),(2.07,.21,.11),charcoal,.035)
for x in (-.66,0,.66):
    box("Rear vertical rib",scrap,(x,.864,.49),(.10,.10,.62),steel,.018)
for x in (-.69,.69):
    box("Forklift slot",scrap,(x,-.78,.18),(.39,.15,.19),charcoal,.025)
    box("Forklift slot opening",scrap,(x,-.866,.18),(.25,.024,.105),black,.004)
# yellow stripes are geometric decals, not labels obscuring pickup.
for j in range(8):
    box("Scrap hazard marking",scrap,(-.78+j*.22,-.854,.37),(.105,.019,.20),yellow,.001,rot=.0)

# 6. Portable-tool compressor behind its gameplay pickup point; tank horizontal.
compressor=group("compressor",6.5,2.1)
cx=.30; cy=.38
box("Compressor chassis",compressor,(cx,cy,.16),(1.13,.64,.12),charcoal)
for x in (cx-.45,cx+.45):
  for y in (cy-.30,cy+.30):
    cyl("Compressor castor",compressor,(x,y,.11),.10,.075,rubber,'y',12)
# 3-section pressure vessel with rounded ends.
cyl("Compressor pressure tank",compressor,(cx,cy,.46),.30,.82,red,'x',24)
sphere("Left tank end",compressor,(cx-.41,cy,.46),(.19,.30,.30),red)
sphere("Right tank end",compressor,(cx+.41,cy,.46),(.19,.30,.30),red)
for x in (cx-.30,cx+.30): ring("Tank reinforcing strap",compressor,(x,cy,.46),.306,.025,charcoal,'x')
box("Compressor motor foot",compressor,(cx,cy,.785),(.65,.36,.065),steel,.014)
cyl("Compressor motor",compressor,(cx-.09,cy,.93),.13,.46,navy,'x')
for x in [cx-.27+i*.074 for i in range(6)]: ring("Motor cooling fin",compressor,(x,cy,.93),.14,.012,steel,'x')
cyl("Motor fan housing",compressor,(cx+.17,cy,.93),.16,.11,charcoal,'x')
for j in range(6):
    a=j*math.tau/6
    box("Fan grill",compressor,(cx+.233,cy+math.cos(a)*.075,.93+math.sin(a)*.075),(.018,.04,.055),steel,.003)
rod("Air distribution pipe",compressor,(cx-.27,cy,.91),(cx-.29,cy-.24,.77),.036,steel)
for x in (cx-.26,cx-.06):
    cyl("Gauge casing",compressor,(x,cy-.25,.90),.075,.046,steel,'y')
    cyl("Gauge face",compressor,(x,cy-.279,.90),.060,.013,ivory,'y')
    rod("Gauge needle",compressor,(x,cy-.290,.9),(x+.037,cy-.29,.929),.008,red,8)
# Coiled hose on the side. Several turns are enough to read as real hardware.
hx=cx+.61; hy=cy-.06
pts=[]
for i in range(61):
    a=math.tau*i/20; pts.append((hx+.018*i/20,hy+.185*math.cos(a),.62+.185*math.sin(a)))
tube("Coiled air hose",compressor,pts,.024,rubber)
tube("Air hose nozzle",compressor,[pts[-1],(hx+.1,hy-.23,.42),(hx+.07,hy-.43,.26),(hx-.13,hy-.48,.16)],.024,rubber)
rod("Hose quick coupler",compressor,(hx-.13,hy-.48,.16),(hx-.24,hy-.50,.14),.036,steel)
box("Tank data plate",compressor,(cx,cy-.304,.46),(.35,.020,.15),ivory,.003)

# 7. Generator: small rugged engine skid frame. Matching service green.
generator=group("upgrade_generator",-8.2,-3.0)
box("Skid undertray",generator,(0,0,.13),(1.28,.94,.13),charcoal,.035)
feet(generator,1.04,.71)
for x in (-.57,.57):
    tube("Generator roll cage",generator,[(x,-.41,.2),(x,-.41,.86),(x,-.25,1.04),(x,.30,1.04),(x,.43,.85),(x,.43,.20)],.045,steel)
for y in (-.27,.30): rod("Cross frame",generator,(-.57,y,1.04),(.57,y,1.04),.038,charcoal)
box("Engine body",generator,(-.07,.08,.46),(.68,.57,.59),navy,.046)
box("Fuel tank",generator,(0,.02,.88),(.98,.68,.19),green,.045)
cyl("Fuel cap",generator,(-.23,-.04,1.00),.078,.06,black)
box("Generator terminal block",generator,(.38,-.16,.5),(.36,.53,.55),ivory,.025)
panel(generator,(.37,-.43,.55),(.29,.04,.39),black,steel)
status_lights(generator,.28,-.46,.65)
for x in (.29,.45): cyl("Power socket",generator,(x,-.464,.43),.060,.030,rubber,'y')
for j in range(5): box("Engine cooling slots",generator,(-.14,-.223,.35+j*.067),(.32,.025,.025),black,.002)
rod("Exhaust pipe",generator,(-.42,.24,.63),(-.49,.46,.73),.062,steel)

# 8. Robotic floor vacuum: distinct low-profile disk with bumper and brush.
vacuum=group("upgrade_vacuum",-7,5.6)
cyl("Vacuum rubber bumper",vacuum,(0,0,.13),.50,.19,rubber,verts=24)
cyl("Vacuum green lid",vacuum,(0,0,.27),.46,.14,green,verts=24)
cyl("Vacuum steel top ring",vacuum,(0,0,.35),.29,.035,steel,verts=24)
cyl("Vacuum sensor tower",vacuum,(.03,.04,.41),.13,.10,charcoal)
box("Vacuum display",vacuum,(0,-.21,.354),(.25,.13,.022),screen,.006)
for x in (-.29,.29):
    cyl("Vacuum track wheel",vacuum,(x,0,.09),.13,.10,rubber,'x')
for j in range(3):
    a=j*math.tau/3
    rod("Vacuum side brush",vacuum,(.29,-.25,.075),(.29+math.cos(a)*.22,-.25+math.sin(a)*.22,.065),.019,yellow,8)

# 9. Coffee machine in its upgrade station.
coffee=group("upgrade_coffee",8.0,1.0)
box("Coffee unit plinth",coffee,(0,.18,.10),(.98,.69,.18),charcoal,.03)
box("Coffee cabinet",coffee,(0,.18,.54),(.84,.59,.78),navy,.04)
box("Cabinet inset door",coffee,(0,-.126,.54),(.65,.055,.59),charcoal,.02)
box("Cabinet pull",coffee,(.24,-.166,.60),(.05,.07,.22),steel,.006)
box("Counter",coffee,(0,.18,.95),(.98,.73,.11),steel,.025)
box("Espresso brewer body",coffee,(0,.25,1.30),(.72,.51,.59),ivory,.04)
box("Coffee black face",coffee,(0,-.015,1.34),(.66,.035,.43),charcoal,.02)
box("Coffee screen",coffee,(0,-.043,1.48),(.27,.015,.10),screen,.007)
for x in (-.22,.22): cyl("Coffee mode button",coffee,(x,-.055,1.46),.035,.021,amber_glow,'y')
box("Coffee drip tray",coffee,(0,-.14,1.02),(.68,.30,.055),steel,.022)
for i in range(7): box("Drip tray channels",coffee,(-.26+i*.085,-.14,1.049),(.034,.23,.007),black,.001)
for x in (-.15,.15):
    rod("Espresso nozzle",coffee,(x,-.087,1.28),(x,-.087,1.18),.028,steel)
cyl("Coffee cup",coffee,(.15,-.16,1.116),.071,.12,ivory,verts=12)
cyl("Coffee top",coffee,(.15,-.16,1.177),.060,.014,rust,verts=12)
ring("Coffee mug handle",coffee,(.235,-.16,1.12),.048,.013,ivory,'y')
box("Coffee bean hopper",coffee,(.12,.18,1.65),(.30,.28,.13),black,.025)
box("Hopper lid",coffee,(.12,.18,1.729),(.32,.30,.045),steel,.010)

# Batch mesh objects by material within each independently movable named group.
# Preserve each group's origin and transforms. Joined components get one draw
# call per group/material, while lift_arms and individual upgrade nodes remain
# independently controllable.
for name,g in GROUPS.items():
    by={}
    for o in list(g.children):
        if o.type=='MESH':
            key=o.data.materials[0].name if len(o.data.materials) else "none"
            by.setdefault(key,[]).append(o)
    for key,objects in by.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects: o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        if len(objects)>1: bpy.ops.object.join()
        ob=bpy.context.object
        ob.name=f"{name}_{key}"
        for poly in ob.data.polygons:
            if len(poly.vertices)>4: poly.use_smooth=False
        # Preserve UVs and local transforms; triangulate explicit for predictable mobile budget.
        mod=ob.modifiers.new("Export triangulation","TRIANGULATE")
        bpy.ops.object.modifier_apply(modifier=mod.name)

tri=0
for ob in bpy.data.objects:
    if ob.type=='MESH':
        ob.data.calc_loop_triangles()
        tri+=len(ob.data.loop_triangles)
print("EQUIPMENT GROUPS",list(GROUPS.keys()),"TRIANGLES",tri,"MESHES",sum(o.type=='MESH' for o in bpy.data.objects))
# No camera or lights in runtime asset. glTF converts Blender Z-up to Y-up.
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',export_apply=True,export_yup=True,export_image_format='AUTO',export_jpeg_quality=85,export_materials='EXPORT',export_cameras=False,export_lights=False)
print("EQUIPMENT GLB",OUT,OUT.stat().st_size)
