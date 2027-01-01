"""DVOJ-SERVIS portable tools and replacement parts, mobile-ready GLB.
Run from anywhere: blender -b -t 2 --python tools/blender/props.py
Blender x/y/z -> glTF x/z/-y. Each item is an origin-centered template.
"""
from pathlib import Path
import bpy, math, sys
from mathutils import Vector
from math import sin, cos, pi
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(Path(__file__).resolve().parent))
import common

# Shared palette. Metallic surfaces receive the same detail maps wherever possible.
# common.py material factory is initialized below.

def material(name,color,rough=.45,metal=.0,profile='paint',emission=0,alpha=1):
    return common.mat(name,color,rough,metal,kind={'cloth':'fabric'}.get(profile,profile),size=512,emission=emission,alpha=alpha,texture=name in {'Props_BrushedSteel','Props_DarkSteel','Props_Rubber','Props_SafetyRed','Props_IndustrialBlue','Props_Polymer','Props_Cardboard','Props_MopTextile','Props_DisplayLED'})


def init():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global M
    M={
      'steel':material('Props_BrushedSteel','#aab5bc',.34,.9,'metal'),
      'darksteel':material('Props_DarkSteel','#37444c',.41,.84,'metal'),
      'chrome':material('Props_MachinedAlloy','#d3d9db',.26,.9,'metal'),
      'rubber':material('Props_Rubber','#20252a',.91,0,'rubber'),
      'tread':material('Props_Tread','#262b2f',.94,0,'rubber'),
      'graphite':material('Props_Polymer','#26333b',.59,0,'paint'),
      'red':material('Props_SafetyRed','#d44732',.37,.35,'paint'),
      'blue':material('Props_IndustrialBlue','#3479b7',.36,.3,'paint'),
      'orange':material('Props_AmberOrange','#d78325',.44,.18,'paint'),
      'yellow':material('Props_SafetyYellow','#e7ba39',.45,.12,'paint'),
      'green':material('Props_ServiceGreen','#3b9b69',.43,.2,'paint'),
      'white':material('Props_Label','#e6e2d7',.64,0,'paint'),
      'coolant':material('Props_CoolantCyan','#39a6b0',.46,.06,'paint'),
      'cardboard':material('Props_Cardboard','#9d7951',.88,0,'cloth'),
      'tape':material('Props_PackingTape','#d4b481',.36,0,'paint'),
      'cloth':material('Props_MopTextile','#a6b9b0',.93,0,'cloth'),
      'screen':material('Props_Display','#12272b',.3,0,'paint'),
      'glow':material('Props_DisplayLED','#5ce5a4',.27,0,'paint',2.2),
      'glass':material('Props_TintedGlass','#7ca2ad',.07,.15,'paint',0,.82),
      'lens':material('Props_HeadlightLens','#c4dce4',.08,.12,'paint',0,.88),
    }

parent=None
parts=[]

def begin(name):
    global parent,parts
    parent=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(parent); parent.empty_display_size=.15
    parts=[]
    return parent


def finish(name):
    # Collapse static detail by shared material so cloning templates is inexpensive.
    mats={}
    for ob in parts:
        mat=ob.data.materials[0]
        mats.setdefault(mat,[]).append(ob)
    for mat,obs in mats.items():
        bpy.ops.object.select_all(action='DESELECT')
        for ob in obs: ob.select_set(True)
        bpy.context.view_layer.objects.active=obs[0]
        if len(obs)>1: bpy.ops.object.join()
        ob=obs[0]; ob.name=name+'__'+mat.name.removeprefix('Props_')
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.select_all(action='DESELECT')


def register(ob,mat,bevel=0,smooth=False):
    ob.parent=parent;ob.data.materials.append(M[mat]);parts.append(ob)
    if bevel:
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=ob.modifiers.new('Micro bevel','BEVEL');mod.width=bevel;mod.segments=1;mod.limit_method='ANGLE'
        bpy.context.view_layer.objects.active=ob;bpy.ops.object.modifier_apply(modifier=mod.name)
        normal=ob.modifiers.new('Weighted normals','WEIGHTED_NORMAL');normal.keep_sharp=True
        bpy.ops.object.modifier_apply(modifier=normal.name)
    if smooth:
        for p in ob.data.polygons:p.use_smooth=True
    return ob


def box(mat,pos,dims,bevel=.012,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos,rotation=rot)
    o=bpy.context.object;o.scale=dims
    return register(o,mat,min(bevel,min(dims)*.3))


def cyl(mat,pos,r,h,rot=(0,0,0),n=20,r2=None):
    if r2 is None:bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=pos,rotation=rot)
    else:bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r2,depth=h,location=pos,rotation=rot)
    return register(bpy.context.object,mat,0,True)


def tor(mat,pos,major,minor,rot=(0,0,0),n=24,m=8):
    bpy.ops.mesh.primitive_torus_add(major_segments=n,minor_segments=m,location=pos,rotation=rot,major_radius=major,minor_radius=minor)
    return register(bpy.context.object,mat,0,True)


def tube(mat,points,r=.014,sides=8):
    # A low-sided ring mesh along a 3D polyline with continuous UV, without heavyweight curves.
    pts=[Vector(p) for p in points]; verts=[]; faces=[]; uv=[]
    for i,p in enumerate(pts):
        d=(pts[min(len(pts)-1,i+1)]-pts[max(0,i-1)]).normalized()
        up=Vector((0,0,1)) if abs(d.z)<.92 else Vector((1,0,0)); a=d.cross(up).normalized(); b=d.cross(a).normalized()
        for j in range(sides):verts.append(tuple(p+r*(a*cos(2*pi*j/sides)+b*sin(2*pi*j/sides))))
    for i in range(len(pts)-1):
        for j in range(sides):
            k=(j+1)%sides;faces.append((i*sides+j,i*sides+k,(i+1)*sides+k,(i+1)*sides+j));uv.append(((j/sides,i*.12),((j+1)/sides,i*.12),((j+1)/sides,(i+1)*.12),(j/sides,(i+1)*.12)))
    mesh=bpy.data.meshes.new('tube');mesh.from_pydata(verts,[],faces);mesh.update()
    u=mesh.uv_layers.new(name='UVMap')
    for p,coords in zip(mesh.polygons,uv):
      for li,c in zip(p.loop_indices,coords):u.data[li].uv=c
    ob=bpy.data.objects.new('tube',mesh);bpy.context.scene.collection.objects.link(ob)
    return register(ob,mat,0,True)

AX=(0,pi/2,0); AY=(pi/2,0,0)


def wrench():
    begin('wrench')
    # Cordless impact gun, hex socket, vented metal gearbox and textured grip.
    box('graphite',(0,.04,.055),(.27,.29,.25),.045)
    box('orange',(0,-.08,.055),(.285,.11,.25),.028)
    cyl('darksteel',(0,.205,.07),.115,.20,AY,18)
    cyl('chrome',(0,.325,.07),.062,.11,AY,12)
    cyl('darksteel',(0,.39,.07),.075,.055,AY,6)
    box('graphite',(0,-.02,-.11),(.14,.14,.23),.023,rot=(.22,0,0))
    box('orange',(0,-.055,-.225),(.22,.235,.09),.02)
    for i in range(3):box('rubber',(0,-.055,-.06-i*.045),(.145,.15,.018),.005)
    box('red',(0,.067,-.025),(.06,.029,.045),.009)
    for s in [-1,1]:
        for i in range(3):box('darksteel',(s*.137,-.035+i*.047,.10),(.012,.025,.08),.002)
    finish('wrench')


def obd():
    begin('obd')
    box('graphite',(0,0,0),(.48,.35,.095),.035)
    box('yellow',(0,0,.013),(.45,.32,.11),.027)
    box('darksteel',(0,0,.075),(.346,.232,.021),.015)
    box('screen',(0,.012,.09),(.315,.18,.011),.01)
    for y,h in [(0,.010),(.04,.010),(.08,.010)]:box('glow',(-.045,y-.045,.098),(.16,h,.003),.001)
    for x in [-.09,0,.09]:box('graphite',(x,-.127,.075),(.06,.031,.023),.008)
    for s in [-1,1]:
        box('rubber',(s*.224,0,.009),(.032,.31,.095),.01)
    tube('rubber',[(0,.176,.02),(0,.22,.02),(.045,.252,.02),(.09,.23,.02)],.018)
    finish('obd')


def extinguisher():
    begin('extinguisher')
    cyl('red',(0,0,.01),.132,.40,n=24)
    cyl('red',(0,0,.235),.131,.075,n=24,r2=.073)
    cyl('darksteel',(0,0,-.201),.142,.032,n=24)
    tor('steel',(0,0,-.17),.129,.008,n=24)
    cyl('steel',(0,0,.294),.05,.07,n=12)
    box('graphite',(.03,0,.333),(.175,.057,.03),.009)
    box('darksteel',(.03,0,.367),(.175,.035,.02),.006,rot=(0,.08,0))
    cyl('chrome',(-.072,-.02,.292),.037,.018,AY,16)
    cyl('white',(-.072,-.033,.292),.028,.009,AY,16)
    box('red',(-.067,-.039,.292),(.006,.006,.036),.001,rot=(0,-.6,0))
    tube('rubber',[(.06,0,.296),(.15,.024,.263),(.19,.035,.13),(.19,.03,-.03),(.14,.04,-.085)],.023)
    cyl('darksteel',(.14,.04,-.095),.032,.065,rot=(0,-.35,0),n=12)
    box('white',(0,-.133,.06),(.115,.008,.17),.003)
    for i in range(3):box('graphite',(0,-.138,.09-i*.043),(.073,.004,.014),.001)
    finish('extinguisher')


def hammer():
    begin('hammer')
    cyl('chrome',(0,0,.02),.038,.47,n=12)
    cyl('graphite',(0,0,-.13),.052,.23,n=14)
    for i in range(5):tor('rubber',(0,0,-.22+.04*i),.048,.008,n=12,m=6)
    box('steel',(0,0,.255),(.38,.125,.13),.022)
    box('darksteel',(-.197,0,.255),(.06,.15,.15),.012)
    box('steel',(.195,0,.255),(.047,.112,.10),.011)
    box('orange',(0,0,-.247),(.10,.10,.045),.012)
    finish('hammer')


def welder():
    begin('welder')
    box('orange',(0,0,.01),(.40,.29,.31),.028)
    box('graphite',(0,.15,.01),(.38,.025,.27),.01)
    box('darksteel',(0,-.15,.01),(.37,.02,.27),.01)
    for z in [-.08,-.035,.01,.055,.10]:box('rubber',(0,.165,z),(.23,.012,.014),.002)
    box('screen',(-.07,-.165,.075),(.12,.012,.075),.008)
    box('glow',(-.07,-.173,.075),(.074,.006,.018),.002)
    for x in [-.07,.07]:cyl('graphite',(x,-.174,-.03),.038,.035,AY,12)
    tube('darksteel',[(-.10,0,.165),(-.10,0,.218),(.10,0,.218),(.10,0,.165)],.024)
    tube('rubber',[(.14,-.16,-.09),(.24,-.20,-.06),(.30,-.10,.01),(.29,.06,.02)],.017)
    cyl('chrome',(.292,.09,.028),.03,.095,AY,12)
    for x in [-.13,.13]:box('rubber',(x,0,-.163),(.09,.23,.035),.006)
    finish('welder')


def tray(name,old=False):
    begin(name)
    mat='darksteel' if old else 'steel'
    box(mat,(0,0,-.19),(.52,.37,.075),.022)
    for x in [-.24,.24]:box(mat,(x,0,-.125),(.045,.37,.10),.012)
    for y in [-.166,.166]:box(mat,(0,y,-.125),(.49,.04,.10),.012)
    if old:
      for y in [-.10,0,.10]:box('steel',(0,y,-.14),(.40,.025,.024),.005)
      cyl('chrome',(.2,-.12,-.125),.035,.029,n=12)
      for x in [-.19,.19]:
       for y in [-.119,.119]:cyl('darksteel',(x,y,-.06),.022,.023,n=8)
    else:
      for side in [-1,1]:tube('steel',[(side*.155,side*.17,-.1),(side*.155,side*.24,-.1),(side*-.155,side*.24,-.1),(side*-.155,side*.17,-.1)],.014)
    finish(name)


def mop():
    begin('mop')
    cyl('chrome',(0,0,.114),.028,.57,n=12)
    cyl('green',(0,0,.348),.037,.135,n=12)
    box('green',(0,0,-.199),(.30,.115,.07),.017)
    for i in range(7):
      x=(i-3)*.039
      tube('cloth',[(x,0,-.215),(x,-.07,-.24),(x,-.13,-.24)],.021,6)
      tube('cloth',[(x,0,-.215),(x,.055,-.24),(x,.125,-.24)],.021,6)
    finish('mop')


def compressor():
    begin('compressor')
    cyl('blue',(0,0,-.074),.124,.37,AX,20)
    cyl('blue',(.204,0,-.074),.124,.045,AX,20,r2=.081)
    cyl('blue',(-.204,0,-.074),.081,.045,AX,20,r2=.124)
    for x in [-.13,.13]:box('rubber',(x,0,-.209),(.09,.18,.04),.01)
    box('darksteel',(-.025,0,.081),(.22,.18,.17),.027)
    for x in [-.087,-.045,0,.045,.087]:box('steel',(x,0,.172),(.017,.14,.02),.004)
    cyl('chrome',(.12,-.02,.09),.042,.045,AY,16)
    cyl('white',(.12,-.048,.09),.034,.009,AY,16)
    box('red',(.12,-.055,.09),(.008,.003,.035),.001,rot=(0,-.5,0))
    tube('rubber',[(.185,0,.015),(.27,.04,.04),(.28,.11,-.04),(.17,.18,-.07),(.03,.16,-.06),(.04,.1,-.005)],.02)
    tube('darksteel',[(-.12,0,.16),(-.12,0,.23),(.08,0,.23),(.08,0,.16)],.016)
    finish('compressor')


def spray(name,paint):
    begin(name)
    cyl(paint,(0,0,-.028),.086,.25,n=20)
    tor('chrome',(0,0,-.154),.075,.009,n=20,m=6)
    cyl('chrome',(0,0,.119),.085,.045,n=20,r2=.048)
    cyl('graphite',(0,0,.158),.042,.04,n=16)
    cyl('white',(0,-.040,.164),.016,.01,AY,8)
    # Wrap-around light band as the printed manufacturer sleeve.
    cyl('white',(0,0,-.048),.088,.043,n=20)
    finish(name)


def tire_profile():
    prof=[(-.132,.235),(-.145,.285),(-.126,.336),(-.092,.361),(.092,.361),(.126,.336),(.145,.285),(.132,.235)]
    n=28; vs=[]; fs=[]; uvs=[]
    for x,r in prof:
      for j in range(n):a=2*pi*j/n;vs.append((x,r*cos(a),r*sin(a)+.11))
    for k in range(len(prof)):
      l=(k+1)%len(prof)
      for j in range(n):
       jp=(j+1)%n;fs.append((k*n+j,k*n+jp,l*n+jp,l*n+j));uvs.append(((j/n,k/len(prof)),((j+1)/n,k/len(prof)),((j+1)/n,(k+1)/len(prof)),(j/n,(k+1)/len(prof))))
    mesh=bpy.data.meshes.new('TireProfile');mesh.from_pydata(vs,[],fs);mesh.update();uv=mesh.uv_layers.new(name='UVMap')
    for p,coords in zip(mesh.polygons,uvs):
      for li,c in zip(p.loop_indices,coords):uv.data[li].uv=c
    ob=bpy.data.objects.new('TireProfile',mesh);bpy.context.scene.collection.objects.link(ob);register(ob,'rubber',0,True)


def wheel():
    begin('wheel');tire_profile()
    # Shallow chevron lugs on both shoulders; central contact tread mapped in UV.
    for row in [-1,1]:
      for i in range(14):
       a=2*pi*(i+.22*row)/14; pos=(row*.067,.362*cos(a),.11+.362*sin(a))
       box('tread',pos,(.087,.049,.015),0,rot=(a-pi/2,0,row*.19))
    # Exposed alloy rim lips, recessed inner barrel and spoke geometry.
    cyl('darksteel',(0,0,.11),.229,.22,AX,24)
    for side in [-1,1]:
      tor('chrome',(side*.146,0,.11),.226,.016,AX,28,8)
      cyl('steel',(side*.145,0,.11),.086,.035,AX,18)
      for i in range(5):
       a=2*pi*i/5; box('chrome',(side*.15,.142*cos(a),.11+.142*sin(a)),(.033,.15,.052),.009,rot=(a,0,0))
       cyl('darksteel',(side*.166,.052*cos(a),.11+.052*sin(a)),.013,.018,AX,8)
    finish('wheel')


def brake():
    begin('brake')
    cyl('darksteel',(0,0,.04),.256,.055,AX,28)
    cyl('chrome',(.033,0,.04),.250,.027,AX,28)
    cyl('chrome',(-.033,0,.04),.250,.027,AX,28)
    cyl('steel',(0,0,.04),.107,.11,AX,18)
    for side in [-1,1]:
      for i in range(8):
       a=i*pi/4; box('darksteel',(side*.048,.185*cos(a),.04+.185*sin(a)),(.006,.084,.013),0,rot=(a+.25,0,0))
      for i in range(5):
       a=i*pi*2/5;cyl('darksteel',(side*.065,.071*cos(a),.04+.071*sin(a)),.012,.013,AX,8)
    box('red',(0,.199,.095),(.176,.115,.20),.034,rot=(.30,0,0))
    box('darksteel',(0,.24,.085),(.115,.025,.13),.008,rot=(.30,0,0))
    finish('brake')


def shock():
    begin('shock')
    cyl('blue',(0,0,-.065),.071,.35,n=20)
    cyl('chrome',(0,0,.20),.035,.30,n=16)
    for z in [-.223,.281]:cyl('darksteel',(0,0,z),.106,.037,n=18)
    pts=[(.104*cos(a),.104*sin(a),-.19+(i/60)*.435) for i in range(61) for a in [i/60*2*pi*5]]
    tube('blue',pts,.027,8)
    cyl('chrome',(0,0,.32),.040,.043,n=12)
    tor('darksteel',(0,0,-.263),.037,.016,AY,n=12,m=6)
    finish('shock')


def belt():
    begin('belt')
    tor('rubber',(0,0,-.20),.195,.044,n=24,m=6)
    for i in range(20):
      a=i*2*pi/20;box('tread',(.154*cos(a),.154*sin(a),-.20),(.035,.044,.058),0,rot=(0,0,a))
    finish('belt')


def canister(name,col):
    begin(name)
    box(col,(0,0,-.043),(.285,.175,.365),.025)
    box(col,(-.072,0,.18),(.135,.175,.08),.016)
    box(col,(.075,0,.158),(.085,.175,.075),.016)
    box(col,(.014,0,.236),(.165,.060,.045),.012)
    cyl('graphite',(-.075,0,.246),.061,.046,n=16)
    for i in range(3):box('darksteel',(-.07+i*.07,-.09,-.165),(.029,.008,.037),.004)
    box('white',(0,-.091,-.04),(.187,.012,.149),.008)
    box(col,(0,-.099,-.005),(.152,.005,.046),.004)
    box('graphite',(0,-.099,-.073),(.101,.005,.018),.002)
    finish(name)


def fuse():
    begin('fuse')
    box('orange',(0,0,-.003),(.19,.105,.17),.012)
    box('white',(0,0,.09),(.15,.083,.045),.01)
    for x in [-.053,.053]:box('chrome',(x,0,-.13),(.046,.025,.105),.002)
    box('darksteel',(0,-.055,.002),(.083,.012,.055),.006)
    finish('fuse')


def alternator():
    begin('alternator')
    cyl('steel',(0,0,0),.15,.26,AX,24)
    cyl('darksteel',(.14,0,0),.11,.03,AX,18)
    cyl('chrome',(.183,0,0),.101,.065,AX,20)
    for x in [.158,.18,.204]:tor('darksteel',(x,0,0),.103,.011,AX,20,6)
    for i in range(10):
      a=i*2*pi/10;box('darksteel',(-.01,.151*cos(a),.151*sin(a)),(.155,.055,.012),0,rot=(a-pi/2,0,0))
    for y,z in [(.15,-.095),(-.15,-.095)]:
      cyl('steel',(-.045,y,z),.045,.14,AX,12)
      cyl('darksteel',(.028,y,z),.022,.013,AX,10)
    box('graphite',(-.14,-.038,.10),(.068,.095,.075),.012)
    finish('alternator')


def windshield():
    begin('glass')
    # Tapered laminated replacement panel, protected with black edge seal.
    verts=[(-.355,-.22,-.065),(.355,-.22,-.065),(.295,.22,.09),(-.295,.22,.09),(-.355,-.22,-.041),(.355,-.22,-.041),(.295,.22,.114),(-.295,.22,.114)]
    mesh=bpy.data.meshes.new('Laminated windshield');mesh.from_pydata(verts,[],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]);mesh.update()
    uv=mesh.uv_layers.new(name='UVMap')
    for p in mesh.polygons:
      for l,c in zip(p.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):uv.data[l].uv=c
    ob=bpy.data.objects.new('Windshield',mesh);bpy.context.scene.collection.objects.link(ob);register(ob,'glass')
    tube('rubber',[verts[i] for i in [4,5,6,7,4]],.016,6)
    finish('glass')


def headlight():
    begin('light')
    box('darksteel',(0,0,-.042),(.35,.225,.15),.025)
    box('chrome',(0,0,.029),(.32,.204,.044),.018)
    for x in [-.082,.04]:
      cyl('chrome',(x,0,.061),.071,.029,n=16)
      cyl('white',(x,0,.079),.052,.014,n=16)
    box('orange',(.139,0,.065),(.045,.169,.029),.008)
    box('lens',(0,0,.095),(.32,.20,.024),.02)
    finish('light')


def battery(name,indicator):
    begin(name)
    box('graphite',(0,0,-.072),(.38,.27,.25),.018)
    box('darksteel',(0,0,.073),(.39,.28,.05),.012)
    box('white',(0,-.14,-.065),(.26,.012,.116),.006)
    box(indicator,(0,-.149,-.04),(.21,.006,.045),.005)
    for x,col in [(-.12,'red'),(.12,'chrome')]:
      cyl(col,(x,0,.126),.034,.066,n=12)
      cyl('chrome',(x,0,.162),.027,.023,n=12)
    for x in [-.15,.15]:box('graphite',(x,.11,.107),(.06,.047,.03),.007)
    tube('graphite',[(-.11,.048,.105),(-.11,.048,.145),(.11,.048,.145),(.11,.048,.105)],.014,6)
    box(indicator,(0,-.08,.105),(.115,.043,.018),.005)
    finish(name)


def package():
    begin('package')
    box('cardboard',(0,0,-.018),(.45,.36,.33),.009)
    box('tape',(0,0,.149),(.075,.36,.011),.002)
    box('tape',(0,-.182,-.018),(.075,.009,.33),.002)
    box('tape',(0,.182,-.018),(.075,.009,.33),.002)
    box('white',(.115,-.07,.152),(.13,.116,.008),.003,rot=(0,0,.05))
    for i in range(7):box('graphite',(.08+i*.011,-.082,.157),(.004,.052,.003),0)
    finish('package')


def main():
    init();wrench();obd();extinguisher();hammer();welder();tray('pan');mop();compressor()
    for name,color in [('paint-red','red'),('paint-blue','blue'),('paint-green','green'),('paint-yellow','yellow')]:spray(name,color)
    wheel();brake();shock();belt();canister('oil','yellow');canister('coolant','coolant');tray('oilpan',True);fuse();alternator();windshield();headlight()
    for name,m in [('battery','green'),('battery-flat','orange'),('battery-charged','glow')]:battery(name,m)
    package()
    filepath=ROOT/'assets'/'props.glb';filepath.parent.mkdir(exist_ok=True)
    common.export_glb(filepath)
    print('PROPS_EXPORT',filepath,filepath.stat().st_size)
    print('PROPS_TEMPLATES',len([o for o in bpy.data.objects if o.type=='EMPTY']),[o.name for o in bpy.data.objects if o.type=='EMPTY'])
    tris=0
    for o in bpy.data.objects:
      if o.type=='MESH':o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
    print('PROPS_TRIS',tris,'MESHES',len([o for o in bpy.data.objects if o.type=='MESH']))

if __name__=='__main__':main()
