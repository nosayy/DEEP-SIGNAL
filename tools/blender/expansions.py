"""Original mobile garage side wings. World coords x,z,h as in garage.py."""
import bpy,sys
from pathlib import Path
BASE=Path(__file__).resolve().parent
sys.path.insert(0,str(BASE))
from garage import Batch
from common import mat,export_glb
bpy.ops.wm.read_factory_settings(use_empty=True)
M={
 'floor':mat('Wing_Concrete','#515a60',.8,0,'concrete',512),
 'steel':mat('Wing_Steel','#29424d',.56,.48,'paint',512),
 'wall':mat('Wing_Wall','#7d8b8b',.8,0,'concrete',512),
 'metal':mat('Wing_Metal','#929a9e',.38,.85,texture=False),
 'dark':mat('Wing_Dark','#202a30',.7,.1,texture=False),
 'yellow':mat('Wing_Hazard','#dda922',.48,.18,texture=False),
 'white':mat('Wing_White','#c2cac5',.56,.11,texture=False),
 'card':mat('Wing_Cardboard','#9a7954',.9,0,texture=False),
 'glass':mat('Wing_Glass','#4d899f',.11,.1,alpha=.72,texture=False),
 'led':mat('Wing_LED','#d8f6ff',.3,0,emission=2.2,texture=False),
}
def wing(name,side):
 g=Batch()
 def B(k,x,z,h,w,l,t):g.box(M[k],side*x,z,h,w,l,t,.55)
 def F(k,x,z,w,l,h=.012):g.flat(M[k],side*x,z,w,l,h)
 # Seamless floor edge and walk-through opening; rear equipment above the walkable area.
 B('dark',13.25,0,-.17,6.1,8.1,.28);B('floor',13.25,0,-.055,6.1,8,.11)
 for z in [-2,0,2]:F('dark',13.25,z,6.05,.026)
 for x in [11.4,13.4,15.4]:F('dark',x,0,.026,7.98)
 B('wall',13.25,-3.93,1.35,6.1,.14,2.7);B('steel',13.25,-3.83,.24,6.1,.11,.44)
 B('steel',16.26,0,.18,.16,8,.36);B('steel',13.25,3.98,.08,6.1,.13,.16)
 for x in [10.55,13.3,16.05]:
  B('steel',x,-3.68,1.42,.19,.25,2.84);B('metal',x,-3.56,2.8,.33,.15,.13)
 B('steel',13.3,-3.68,2.75,5.6,.24,.28);B('led',13.3,-3.48,2.58,4.6,.13,.08)
 for i in range(9):F('yellow',10.63,-3.48+i*.87,.24,.40,.022)
 if name=='warehouse':
  # Back wall industrial shelving, pallet bays on floor, physical delivery terminal.
  for x in [11.0,12.7,14.4,16.0]:B('steel',x,-3.57,1.16,.11,.48,2.32)
  for h in [.66,1.28,1.93]:B('metal',13.5,-3.57,h,5.1,.46,.075)
  for i in range(8):
   x=11.3+(i%4)*1.23;h=.94+(i//4)*.64;B('card',x,-3.58,h,.49,.39,.45);B('dark',x,-3.35,h,.04,.025,.40)
  for x in [11.0,12.15,13.3,14.45]:
   for z in [-2.6,-1.38,-.16,1.06,2.28]:
    F('white',x,z-.43,.78,.045,.02);F('white',x,z+.43,.78,.045,.02)
  B('steel',14.5,-3.36,.63,.74,.28,1.25);B('dark',14.5,-3.14,1.18,.65,.13,.47);B('glass',14.5,-3.06,1.18,.50,.025,.34)
 else:
  # Glass isolation screen, extraction fan housings, mixer bench and pigment tanks.
  for x in [11.1,15.9]:
   B('steel',x,-3.1,1.08,.12,1.55,2.1);B('glass',x,-3.1,1.02,.04,1.22,1.7)
  B('steel',14.5,-3.36,.62,1.42,.45,1.24);B('metal',14.5,-3.34,1.28,1.58,.64,.12)
  B('dark',14.5,-3.58,1.63,.88,.36,.56);B('glass',14.5,-3.38,1.64,.72,.035,.40)
  for i,color in enumerate(['#c3363a','#2e75bb','#3a9964','#ddb53a']):
   m=mat('Wing_Pigment_'+str(i),color,.44,.2,texture=False);g.cylinder(m,side*(11.7+i*.62),-3.44,1.1,.22,.75,12);g.cylinder(M['metal'],side*(11.7+i*.62),-3.44,1.52,.17,.1,12)
  for x in [12.4,15.2]:
   B('dark',x,-3.78,2.12,.96,.08,.56)
   for i in range(6):B('metal',x,-3.72,1.89+i*.085,.84,.025,.033)
  F('white',13.3,.0,4,.065);F('white',13.3,2.6,4,.065)
  for z in [0,2.6]:
   for x in [11.3,15.3]:F('yellow',x,z,.24,.2,.027)
 before=set(bpy.data.objects);g.export_objects();objects=set(bpy.data.objects)-before
 root=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(root)
 for o in objects:o.parent=root;o.name=name+'__'+o.name
wing('warehouse',1);wing('paintBooth',-1)
out=BASE.parent.parent/'assets'/'expansions.glb';export_glb(out);print(out,out.stat().st_size)
