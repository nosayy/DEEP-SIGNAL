"""DVOJ-SERVIS garage: reproducible mobile architectural asset.
Blender z-up; glTF y-up rotates (x,y,z)->(x,z,-y). Garage floor aligns
with the game's 21x15-unit playfield; contextual interaction locations
are intentionally unchanged by the visual replacement.
"""
from pathlib import Path
import math
import sys
import bpy
from mathutils import Vector

BASE=Path(__file__).resolve().parent
sys.path.insert(0,str(BASE))
import common
from common import mat, reset, export_glb
import numpy as np

# Rasterize isotropic, periodic concrete mottling to avoid visible directional
# striping under a broad top-down camera. All images still packed by common.py.
_original_noise=common._noise
def garage_noise(kind,n):
    if kind != "concrete": return _original_noise(kind,n)
    rng=np.random.default_rng(2027); yy,xx=np.mgrid[0:n,0:n]/n
    def value(k):
        a=rng.normal(0,1,(k,k)).astype(np.float32);u=xx*k;v=yy*k;i=u.astype(int);j=v.astype(int);f=u-i;g=v-j;f=f*f*(3-2*f);g=g*g*(3-2*g)
        return (a[j%k,i%k]*(1-f)+a[j%k,(i+1)%k]*f)*(1-g)+(a[(j+1)%k,i%k]*(1-f)+a[(j+1)%k,(i+1)%k]*f)*g
    cloud=.55*value(5)+.22*value(13)+.11*value(36)+.045*value(94)
    fine=rng.normal(0,1,(n,n)).astype(np.float32)
    seam=np.maximum(np.exp(-((xx-.5)*n/1.5)**2),np.exp(-((yy-.5)*n/1.5)**2))
    height=.055*cloud+.026*fine-.34*seam;shade=1+.09*cloud+.027*fine-.10*seam
    return height.astype(np.float32),shade.astype(np.float32),(cloud+.18*fine).astype(np.float32)
common._noise=garage_noise

# Geometry is grouped by surface material - one scene draw per material.
# Plan coordinates use game x/z, with h up; transform only on mesh insertion.
class Batch:
    def __init__(self): self.data={}
    def face(self,mat,points,uv=None):
        d=self.data.setdefault(mat,{'v':[],'f':[],'uv':[]}); base=len(d['v'])
        d['v'].extend([(x,-z,h) for x,z,h in points]);d['f'].append(tuple(range(base,base+len(points))))
        d['uv'].append(uv or [(0,0),(1,0),(1,1),(0,1)][:len(points)])
    def quad(self,mat,p,uv=None):self.face(mat,p,uv)
    def box(self,mat,x,z,h,w,l,t,uvscale=1):
        a,b=x-w/2,x+w/2;c,d=z-l/2,z+l/2;e,f=h-t/2,h+t/2
        # All faces are wound CCW when viewed from the exterior.
        for p,u,v in [([(a,c,f),(a,d,f),(b,d,f),(b,c,f)],l,w), ([(a,d,e),(a,c,e),(b,c,e),(b,d,e)],l,w),
              ([(a,c,e),(a,c,f),(b,c,f),(b,c,e)],t,w), ([(b,d,e),(b,d,f),(a,d,f),(a,d,e)],t,w),
              ([(a,d,e),(a,d,f),(a,c,f),(a,c,e)],t,l), ([(b,c,e),(b,c,f),(b,d,f),(b,d,e)],t,l)]:
            self.face(mat,p,[(0,0),(u*uvscale,0),(u*uvscale,v*uvscale),(0,v*uvscale)])
    def flat(self,mat,x,z,w,l,h=.013):
        self.face(mat,[(x-w/2,z-l/2,h),(x-w/2,z+l/2,h),(x+w/2,z+l/2,h),(x+w/2,z-l/2,h)],[(0,0),(0,1),(1,1),(1,0)])
    def cylinder(self,mat,x,z,h,r,depth,n=10,axis='h'):
        def p(a,t):
            u,v=r*math.cos(a),r*math.sin(a)
            if axis=='h': return (x+u,z-v,h+t)
            if axis=='z': return (x+u,z+t,h+v)
            return (x+t,z+u,h+v)
        am=[2*math.pi*i/n for i in range(n)]
        for i in range(n):
            j=(i+1)%n
            self.face(mat,[p(am[i],-depth/2),p(am[j],-depth/2),p(am[j],depth/2),p(am[i],depth/2)])
        for t in [-depth/2,depth/2]:
            pts=[p(a,t) for a in (am[::-1] if t<0 else am)]
            self.face(mat,pts,[(.5+.5*math.cos(a),.5+.5*math.sin(a)) for a in (am[::-1] if t<0 else am)])
    def bar(self,mat,a,b,width=.045,depth=.045):
        # Mesh cross section oriented perpendicular to endpoints; no per-item draw overhead.
        A=Vector((a[0],-a[1],a[2]));B=Vector((b[0],-b[1],b[2]));n=(B-A).normalized();side=n.cross(Vector((0,0,1)))
        if side.length<1e-5:side=Vector((1,0,0))
        side.normalize();up=n.cross(side).normalized();o=[side*width/2+up*depth/2,-side*width/2+up*depth/2,-side*width/2-up*depth/2,side*width/2-up*depth/2]
        cv=lambda p:(p.x,-p.y,p.z)
        for i in range(4):j=(i+1)%4;self.face(mat,[cv(A+o[i]),cv(A+o[j]),cv(B+o[j]),cv(B+o[i])])
        self.face(mat,[cv(A+q) for q in reversed(o)]);self.face(mat,[cv(B+q) for q in o])
    def export_objects(self):
        for mat,d in self.data.items():
            mesh=bpy.data.meshes.new(mat.name+'_geo');mesh.from_pydata(d['v'],[],d['f']);mesh.update()
            uv=mesh.uv_layers.new(name='UVMap')
            for i,poly in enumerate(mesh.polygons):
                for j,loop_id in enumerate(poly.loop_indices):uv.data[loop_id].uv=d['uv'][i][j]
            obj=bpy.data.objects.new('Garage_'+mat.name,mesh);bpy.context.scene.collection.objects.link(obj);mesh.materials.append(mat)
            obj['static']=True

# Material wrapper. Shared common helper supplies embedded baked detail.
def materials():
    return {
        "concrete":mat("Garage_Concrete", "#515a60", .80, 0, "concrete", 1024),
        "plinth":mat("Garage_Plinth", "#252d33", .80, 0, texture=False),
        "seam":mat("Garage_ExpansionJoint", "#20282c", .78, 0, texture=False),
        "wall":mat("Garage_Wall", "#7d8b8b", .80, 0, "concrete", 1024),
        "sokl":mat("Garage_PaintedSteel", "#29424d", .56, .48, "paint", 512),
        "steel":mat("Garage_IndustrialMetal", "#546a73", .38, .88, "brushed", 512),
        "silver":mat("Garage_BrushedSteel", "#90999e", .35, .9, texture=False),
        "yellow":mat("Garage_HazardEnamel", "#dda922", .48, .18, texture=False),
        "dark":mat("Garage_Graphite", "#202a30", .70, .12, texture=False),
        "glass":mat("Garage_Glass", "#4d899f", .07, .08, alpha=.68, texture=False),
        "wood":mat("Garage_WorktopWood", "#8f5e3b", .71, 0, "wood", 512),
        "white":mat("Garage_WarmEnamel", "#c2cac5", .56, .11, texture=False),
        "red":mat("Garage_RedSafetyLever", "#9c2427", .45, .2, texture=False),
        "led":mat("LED_Main", "#f6fcff", .22, 0, emission=4.5, texture=False),
        "emer":mat("LED_Emergency", "#ff3137", .3, 0, emission=4.0, texture=False),
        "breaker":mat("Breaker_Indicator", "#4cde85", .28, 0, emission=1.5, texture=False),
        "rust":mat("Garage_PegboardAndCardboard", "#6e5948", .76, .0, texture=False),
    }

def garage():
    g=Batch()
    M=materials()
    # glTF clearcoat default is zero; avoid an unnecessary physical-material extension.
    for material in M.values():
        material.node_tree.nodes.get('Principled BSDF').inputs['Coat Roughness'].default_value=0.0
        material.use_backface_culling=True
        # Hex constants describe sRGB; glTF color factors are linear. JPEG
        # material maps are already encoded in sRGB by the common pipeline.
        node=material.node_tree.nodes.get('Principled BSDF')
        lin=lambda x: x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
        for field in ('Base Color','Emission Color'):
            socket=node.inputs[field]
            if not socket.is_linked:
                rgba=socket.default_value[:];socket.default_value=(*[lin(x) for x in rgba[:3]],rgba[3])
    concrete=M['concrete'];plinth=M['plinth'];seam=M['seam'];wall=M['wall'];sokl=M['sokl'];steel=M['steel'];silver=M['silver'];yellow=M['yellow'];dark=M['dark'];glass=M['glass'];wood=M['wood'];white=M['white'];red=M['red'];led=M['led'];emer=M['emer'];breaker=M['breaker'];rust=M['rust']
    B=g.box;F=g.flat
    # Raised slab with a black rubber bumper around the three exposed edges.
    B(plinth,0,0,-.17,21.5,15.4,.28,.8);B(concrete,0,0,-.055,21,15,.11,.44)
    for z in [-6,-3,0,3,6]:F(seam,0,z,20.98,.023,.013)
    for x in [-9,-6,-3,0,3,6,9]:F(seam,x,0,.022,14.98,.015)
    # perimeter blue-gray curb at sides, low enough to preserve cutaway sightlines.
    for x in [-10.45,10.45]:B(sokl,x,0,.19,.20,15.1,.38);B(silver,x,0,.39,.2,15.1,.035)
    B(sokl,0,7.44,.08,21.0,.13,.16)
    # Workshop's marked central bay - zebra safety frame around the lift.
    bayx=2.15;bayz=3.10
    for z in [-bayz,bayz]:
        F(dark,0,z,4.5,.20,.021)
        n=15;pos=-2.2
        for i in range(n):
            x=pos+i*.30;g.face(yellow,[(x-.065,z-.10,.025),(x+.065,z+.10,.025),(x+.205,z+.10,.025),(x+.075,z-.10,.025)])
    for x in [-bayx,bayx]:
        F(dark,x,0,.20,6.2,.021)
        for i in range(20):
            z=-3+i*.30;g.face(yellow,[(x-.10,z-.065,.025),(x-.10,z+.075,.025),(x+.10,z+.205,.025),(x+.10,z+.065,.025)])
    # Two dashed storage lanes / aisle markings, subtle industrial enamel.
    for x in [-4.25,4.0]:
        for z in [-5.5,-3.9,-2.3,-.7,.9,2.5,4.1,5.7]:F(white,x,z,.042,1.05,.021)
    # Shallow trench drains with grate slats.
    for x in [-3.45,3.55]:
        F(dark,x,4.86,.26,2.75,.026)
        for i in range(20):F(silver,x,3.58+i*.134,.24,.046,.029)
    # Lower wall base, three roller door bays set into rear wall and frame.
    bz=-7.20
    # Main rear wall leaves roller aperture and is interrupted by steel columns.
    for x,w in [(-7.3,6.0),(7.2,6.3)]:
        B(wall,x,bz,1.55,w,.24,3.1,.75);B(sokl,x,bz+.13,.30,w,.08,.57,.75)
        B(silver,x,bz+.15,.605,w,.04,.045,.75)
    B(wall,0,bz,2.91,8.5,.24,.38,.7)
    # Roller door segment panels and metal jambs. Glass uses one shared material.
    doorx=.02;doorz=bz+.09;doorW=7.6;doorH=2.60
    B(dark,doorx,doorz+.03,1.32,doorW,.12,doorH)
    for i in range(13):
        h=.12+i*.198
        if i in (9,10):
            B(steel,doorx,doorz+.11,h,doorW,.043,.19)
            if i==10:
                for j in range(5):
                    x=-2.85+j*1.40;B(dark,x,doorz+.141,h-.08,1.03,.026,.29);B(glass,x,doorz+.16,h-.08,.91,.023,.22)
        else:
            B(steel,doorx,doorz+.11,h,doorW,.050,.185)
        B(silver,doorx,doorz+.14,h+.088,doorW,.024,.021)
    for x in [-3.86,3.86]:
        B(dark,x,bz+.15,1.45,.16,.22,2.9);B(silver,x,bz+.29,1.45,.065,.028,2.9)
    B(steel,doorx,bz+.15,2.69,8.0,.31,.23)
    B(dark,doorx,bz+.19,.07,7.55,.14,.12)
    # Door center bottom handle, side motor with belt cover.
    B(dark,0,bz+.2,.45,.28,.07,.07);B(silver,0,bz+.23,.45,.22,.025,.032)
    B(steel,4.15,bz+.35,2.53,.39,.30,.39);B(dark,4.15,bz+.53,2.53,.28,.04,.26)
    # Steel I-beam exposed columns with flanges and feet, structural overhead strip at rear.
    for x in [-10.0,-4.15,4.15,10.0]:
        B(dark,x,bz+.33,.09,.58,.54,.12); B(steel,x,bz+.31,1.55,.13,.39,3.04)
        for o in [-.20,.20]: B(steel,x,bz+.31+o,1.55,.39,.085,3.05)
        for ox in [-.20,.20]:
            for oz in [-.18,.18]:g.cylinder(silver,x+ox,bz+.34+oz,.17,.045,.05,8)
    B(steel,0,bz+.30,3.02,20.7,.18,.24);B(steel,0,bz+.3,2.86,20.7,.42,.08);B(steel,0,bz+.3,3.16,20.7,.42,.08)
    # Side architectural wing walls (back 2 m only). Lower perimeter otherwise open.
    for x in [-10.35,10.35]:
        B(wall,x,-6.12,1.34,.18,2.25,2.68)
        B(sokl,x+(.11 if x<0 else -.11),-6.12,.33,.06,2.25,.62)
        B(steel,x,-4.98,1.43,.30,.26,2.86)
    # Utility conduits, clips and rain gutters.
    for x in [-8.1,-7.95,-7.8,8.45,8.60]:
        B(silver,x,bz+.21,2.2,.038,.045,1.23)
        for h in [1.73,2.35,2.7]:B(dark,x,bz+.23,h,.105,.055,.05)
    for z in [-6.4,-5.7]:
        # rear-fixed articulated LED support bars; do not obstruct open bay above players
        for x in [-7.3,0,7.3]:
            if z==-5.7:
                g.bar(steel,(x,bz+.21,2.91),(x,z,2.91),.075,.075)
                B(dark,x,z,2.87,2.45,.27,.12)
                B(led,x,z,2.79,2.26,.17,.035)
                B(silver,x,z,2.91,2.49,.28,.045)
    # Emergency red lamps with grilles - near rear corners on wall.
    for x in [-9.3,9.3]:
        B(dark,x,bz+.32,2.30,.50,.23,.26);B(emer,x,bz+.47,2.30,.38,.09,.16)
        for j in range(5):B(silver,x-.16+j*.08,bz+.53,2.30,.023,.02,.19)
    # Large rear pegboard bench. Tools for gameplay remain on open floor in front.
    bx=-6.22;zz=-6.57
    for x in [-8.15,-7.00,-5.45,-4.35]:
        B(dark,x,zz,.44,.10,.69,.88)
        B(silver,x,zz,.075,.23,.76,.05)
    B(wood,bx,zz,.92,4.22,.81,.13,.8)
    B(dark,bx,zz+.33,.75,4.15,.095,.15)
    # Two banks of drawers with handles / ventilated lower lockers.
    for x in [-7.65,-4.83]:
        B(steel,x,zz-.025,.47,1.02,.58,.70)
        for k in range(3):
            h=.24+k*.22;B(sokl,x,zz+.29,h,.94,.045,.195);B(silver,x,zz+.33,h+.032,.48,.06,.032)
    B(rust,bx,bz+.25,1.78,4.22,.11,1.45,.75)
    # Real punched hole appearance in cheap merged micro-geometries; 15 x 7.
    for i in range(15):
        for j in range(7):
            x=bx-1.93+i*.275;h=1.19+j*.19
            g.cylinder(dark,x,bz+.319,h,.023,.012,6,'z')
    # Pegboard frame and steel clips / mounted tool silhouettes.
    for x in [bx-2.14,bx+2.14]:B(steel,x,bz+.30,1.78,.075,.10,1.55)
    for h in [1.04,2.53]:B(steel,bx,bz+.30,h,4.36,.1,.075)
    for x in [-7.9,-7.4,-6.9,-6.4,-5.9,-5.4]:
        B(silver,x,bz+.38,2.28,.09,.13,.055)
        B(silver,x,bz+.41,1.93,.040,.048,.53)
        g.cylinder(silver,x,bz+.43,1.65,.095,.045,8,'z');g.cylinder(dark,x,bz+.46,1.65,.051,.015,8,'z')
    # Permanent bench vise with sliding screw.
    B(steel,-4.62,zz+.05,1.055,.43,.33,.13);B(dark,-4.62,zz+.05,1.19,.31,.23,.20)
    for x in [-4.8,-4.44]: B(silver,x,zz+.05,1.31,.055,.25,.095)
    g.cylinder(silver,-4.62,zz+.23,1.18,.045,.32,10,'z')
    g.bar(silver,(-4.81,zz+.41,1.18),(-4.42,zz+.41,1.18),.037,.037)
    # Rear right three-tier industrial parts racks accessible from their front.
    for rx in [5.55,8.28]:
        for x in [rx-.95,rx+.95]:
            for z in [-6.90,-6.23]:
                B(steel,x,z,1.07,.085,.085,2.12)
                B(dark,x,z,.055,.18,.15,.06)
        for h in [.17,.90,1.62,2.12]:
            B(sokl,rx,-6.55,h,2.01,.75,.105);B(steel,rx,-6.17,h+.045,2.02,.046,.14)
            for x in [rx-.70,rx,rx+.70]:B(white,x,-6.14,h+.045,.21,.019,.075)
        # high storage boxes; leave live parts at floor locations untouched
        for i in range(3):
            x=rx-.65+i*.65;h=1.90;B(rust,x,-6.55,h,.53,.49,.43)
            B(sokl,x,-6.56,h+.19,.54,.50,.045);B(white,x,-6.29,h,.22,.012,.095)
        # Shelf side diagonal cross brace.
        for x in [rx-.98,rx+.98]:
            g.bar(silver,(x,-6.92,.17),(x,-6.22,2.12),.045,.045)
            g.bar(silver,(x,-6.22,.17),(x,-6.92,2.12),.045,.045)
    # Breaker stand at authoritative world target (-8.5,-5.5).
    bx=-8.5;bz=-5.85
    B(dark,bx,bz,.12,.52,.30,.20);B(steel,bx,bz,.61,.12,.14,.90)
    B(steel,bx,bz,1.18,.70,.30,.76);B(sokl,bx,bz+.17,1.18,.62,.045,.68)
    B(dark,bx,bz+.206,1.28,.22,.025,.39);B(silver,bx,bz+.24,1.22,.086,.055,.23)
    g.bar(red,(bx,bz+.26,1.29),(bx,bz+.35,1.44),.10,.10)
    B(breaker,bx-.22,bz+.23,1.44,.09,.032,.09)
    B(yellow,bx+.18,bz+.224,1.17,.16,.025,.21)
    # Stylized high-voltage icon built from black polygon, no font geometry.
    g.face(dark,[(bx+.15,bz+.241,1.26),(bx+.22,bz+.241,1.26),(bx+.17,bz+.241,1.18),(bx+.23,bz+.241,1.18),(bx+.13,bz+.241,1.07),(bx+.16,bz+.241,1.16),(bx+.12,bz+.241,1.16)],[(0,0)]*7)
    # Wheel stop blocks and rubber bollards in rear loading corners.
    for x in [-9.4,9.4]:
        for z in [-5.8,-4.6]:
            g.cylinder(dark,x,z,.06,.23,.12,12)
            g.cylinder(yellow,x,z,.37,.11,.56,12)
            g.cylinder(dark,x,z,.35,.113,.11,12)
            g.cylinder(dark,x,z,.55,.113,.10,12)
    g.export_objects()

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    garage()
    out=BASE.parent.parent/'assets'/'garage.glb'
    export_glb(out)
    print('Garage asset exported:',out, out.stat().st_size)
