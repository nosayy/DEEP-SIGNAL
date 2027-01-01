"""Original, low/mid poly, articulated workshop vehicles. Blender Z-up -> glTF Y-up.
Run: blender -b -t 2 --python tools/blender/cars.py
All maps are rasterized from deterministic procedural fields in Blender's Python
and embedded as JPEG images; no runtime Blender shader procedural dependencies.
"""
import bpy, bmesh, math, os, sys, tempfile
import numpy as np
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi, sqrt
from collections import defaultdict

HERE=Path(__file__).resolve().parent
OUT=HERE.parent.parent/'assets'/'cars.glb'
OUT.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for mat in list(bpy.data.materials): bpy.data.materials.remove(mat)
for img in list(bpy.data.images): bpy.data.images.remove(img)
TMP=Path(tempfile.mkdtemp(prefix='ds-car-bakes-'))
rng=np.random.default_rng(20270101)

def field(n,s):
    rnd=rng.random((s,s)).astype(np.float32)
    lin=np.linspace(0,s-1,n)
    i=np.minimum(lin.astype(int),s-2);f=lin-i
    i2=i+1
    a=rnd[i[:,None],i[None,:]]*(1-f[None,:])+rnd[i[:,None],i2[None,:]]*f[None,:]
    b=rnd[i2[:,None],i[None,:]]*(1-f[None,:])+rnd[i2[:,None],i2[None,:]]*f[None,:]
    return a*(1-f[:,None])+b*f[:,None]

def img(name,rgb,data=False):
    arr=np.clip(np.asarray(rgb,dtype=np.float32),0,1);n=arr.shape[0]
    if arr.ndim==2:arr=np.repeat(arr[...,None],3,axis=-1)
    rgba=np.ones((n,n,4),dtype=np.float32);rgba[:,:,:3]=arr
    tex=bpy.data.images.new(name,n,n,alpha=False)
    if data:tex.colorspace_settings.name='Non-Color'
    tex.pixels.foreach_set(rgba.ravel())
    tex.filepath_raw=str(TMP/(name+'.jpg'));tex.file_format='JPEG'
    tex.save()
    path=tex.filepath_raw
    bpy.data.images.remove(tex)
    tex=bpy.data.images.load(path,check_existing=False);tex.name=name
    if data:tex.colorspace_settings.name='Non-Color'
    tex.pack()
    return tex

def normal(name,h,strength=18):
    dy,dx=np.gradient(h)
    v=np.stack((-dx*strength,-dy*strength,np.ones_like(h)),-1)
    v/=np.linalg.norm(v,axis=-1,keepdims=True)
    return img(name,v*.5+.5,True)

def bake_surface(name,n,mode):
    f=field(n,20);g=field(n,80);fine=field(n,220)
    y,x=np.mgrid[0:n,0:n]/float(n)
    if mode=='paint':
        scratches=np.maximum(0,np.sin(2*pi*(x*104+y*3+g*.14))-.98)*.38
        h=.024*g+.018*fine+scratches
        val=.90+.064*f+.025*g-.20*scratches
        base=np.stack([val,val,val],-1);rough=.15+.085*f+.04*scratches;metal=.43+.11*g
    elif mode=='rust':
        mask=np.clip((.7*f+.3*g-.55)*6,0,1)
        pock=np.clip((fine-.63)*2,0,.7)
        rust=np.stack([.50+.16*g,.23+.08*g,.095+.06*g],-1)
        clean=np.stack([.76+.06*f,.78+.05*f,.70+.06*f],-1)
        base=clean*(1-mask[...,None])+rust*mask[...,None]
        base-=pock[...,None]*.08;rough=.66+.16*mask;metal=.22+.40*(1-mask)
        h=.20*mask+.08*g+.10*pock
    elif mode=='rubber':
        tread=np.abs(np.sin((x*13+np.abs(np.mod(y*7,1)-.5)*.8)*pi))
        line=np.minimum(np.abs(np.sin(y*18*pi)),tread)
        groove=(line<.20).astype(np.float32)
        h=.13*(1-groove)+.055*g
        val=.095+.028*g-.025*groove
        base=np.stack([val,val,val*1.03],-1);rough=.88+.06*f;metal=np.zeros_like(f)
    elif mode=='steel':
        grain=.5+.5*np.sin(x*2*pi*190+g*.8)
        scratches=np.maximum(0,np.sin((x*280+g*.15)*2*pi)-.985)
        val=.68+.11*f+.06*grain+.07*scratches
        base=np.stack([val*.98,val*.99,val],-1)
        rough=.29+.13*g;metal=.85+.08*f
        h=.022*grain+.11*scratches+.02*g
    else: raise ValueError(mode)
    orm=np.stack([np.ones_like(rough),rough,metal],-1)
    return img(name+'_BaseColor',base),img(name+'_ORM',orm,True),normal(name+'_Normal',h,22)

# Four shared material atlases, only two 1024px ones per car.
paint=bake_surface('AutoPaint_1024',1024,'paint')
patina=bake_surface('VanPatina_1024',1024,'rust')
rubber=bake_surface('RubberTread_512',512,'rubber')
steel=bake_surface('BrushedAlloy_512',512,'steel')
def mat(name, color=(.5,.5,.5), rough=.5, metallic=.0, maps=None, coat=0, emission=None, alpha=1):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,alpha);m.use_nodes=True
    nd=m.node_tree.nodes;lk=m.node_tree.links;bs=nd.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,alpha);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metallic
    bs.inputs['Coat Weight'].default_value=coat;bs.inputs['Coat Roughness'].default_value=.05
    bs.inputs['Alpha'].default_value=alpha
    if alpha<1:m.surface_render_method='DITHERED'
    if emission:
        ec,strength=emission
        bs.inputs['Emission Color'].default_value=(*ec,1);bs.inputs['Emission Strength'].default_value=strength
    if maps:
        base,orm,norm=maps
        t=nd.new('ShaderNodeTexImage');t.name='Baked Base Color';t.image=base;lk.new(t.outputs['Color'],bs.inputs['Base Color'])
        t=nd.new('ShaderNodeTexImage');t.name='Baked ORM';t.image=orm
        sep=nd.new('ShaderNodeSeparateColor');lk.new(t.outputs['Color'],sep.inputs['Color']);lk.new(sep.outputs['Green'],bs.inputs['Roughness']);lk.new(sep.outputs['Blue'],bs.inputs['Metallic'])
        t=nd.new('ShaderNodeTexImage');t.name='Baked Normal';t.image=norm;nm=nd.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.30 if coat else .55
        lk.new(t.outputs['Color'],nm.inputs['Color']);lk.new(nm.outputs['Normal'],bs.inputs['Normal'])
    return m

gloss=mat('CarPaint_Gloss',(.8,.8,.8),.2,.5,paint,1)
rust=mat('CarPaint_Patina',(.62,.54,.42),.72,.35,patina,.06)
rub=mat('Tyre_Rubber_Normal',(.04,.04,.04),.92,0,rubber)
alloy=mat('Alloy_Brushed',(.68,.7,.74),.31,.91,steel)
dark=mat('Dark_Trim',(.033,.043,.05),.37,.18)
black=mat('Carbon_Trim',(.067,.080,.09),.27,.55)
interior=mat('Interior_Graphite',(.045,.054,.062),.87,.0)
glass=mat('GlassWindshield',(.19,.35,.42),.05,.08,alpha=.72)
sideglass=mat('GlassSide',(.09,.18,.24),.07,.15,alpha=.54)
lens=mat('HeadlampGlow',(.71,.86,.98),.10,.28,emission=((.68,.84,1),2.3))
rear=mat('BrakeLight_Red',(.48,.015,.025),.24,.15,emission=((.8,.025,.028),.85))
yellow=mat('Indicator_Amber',(.88,.33,.06),.2,.2,emission=((1,.25,.02),.7))
caliper=mat('Caliper_RacingRed',(.65,.023,.025),.32,.22)
shockblue=mat('Shock_Blue',(.035,.31,.72),.33,.55)
batblue=mat('BatteryBlue',(.025,.16,.29),.52,.04)
batteryred=mat('TerminalRed',(.72,.035,.024),.55,.09)
coolblue=mat('Coolant_Teal',(.025,.49,.59),.34,.0)
fuseyellow=mat('Fuse_Amber',(.88,.54,.04),.36,.0)
plate=mat('Plate_OffWhite',(.67,.74,.72),.62,.02)

ROOTS=[];groupobjs=[];prefix=''
def origin(o): return Vector(o.get('_template_origin',(0,0,0))) if o else Vector((0,0,0))
def group(name,parent=None,pos=(0,0,0)):
    o=bpy.data.objects.new((prefix+'__'+name) if parent else name,None)
    bpy.context.collection.objects.link(o);o.empty_display_size=.12
    if parent:o.parent=parent
    o.location=Vector(pos)-origin(parent);o['_template_origin']=pos
    if parent:groupobjs.append(o)
    else:ROOTS.append(o)
    return o

def attach(o,p,at):
    o.parent=p;o.location=Vector(at)-origin(p)
    return o

def uvmesh(o):
    mesh=o.data
    uv=mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        n=poly.normal;axis=max(range(3),key=lambda j:abs(n[j]))
        axes=([1,2],[0,2],[0,1])[axis]
        for lid in poly.loop_indices:
            v=mesh.vertices[mesh.loops[lid].vertex_index].co
            uv.data[lid].uv=(v[axes[0]]*.78+.5,v[axes[1]]*.78+.5)

def mesh(p,name,verts,faces,material,bevel=0,smooth=False):
    v=[tuple(Vector(a)-origin(p)) for a in verts]
    me=bpy.data.meshes.new(prefix+'_'+name+'_mesh');me.from_pydata(v,[],faces);me.update()
    o=bpy.data.objects.new(prefix+'_'+name,me);bpy.context.collection.objects.link(o);o.parent=p
    o.data.materials.append(material)
    if bevel:
        bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        es=[e for e in bm.edges if e.is_manifold and e.calc_face_angle(0)>.24]
        if es:
            try:bmesh.ops.bevel(bm,geom=es,offset=bevel,segments=2,affect='EDGES',profile=.5,clamp_overlap=True)
            except Exception:pass
        bm.to_mesh(me);bm.free();me.update()
    uvmesh(o)
    if smooth:
        for poly in me.polygons:poly.use_smooth=True
    return o

def box(p,name,at,dims,ma,bevel=.02,rot=(0,0,0)):
    # Direct rounded box topology: central planar faces, narrow edge bevels
    # and corner triangles. No Blender operator/depsgraph per primitive.
    from mathutils import Euler
    hx,hy,hz=(d/2 for d in dims)
    r=min(bevel,hx*.45,hy*.45,hz*.45)
    if r<=0:
        local=[(x*hx,y*hy,z*hz) for x,y,z in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    else:
        # Create 3 vertices per corner, one on each face, and connect faces.
        local=[];ids={};hs=[hx,hy,hz]
        for x in (-1,1):
            for y in (-1,1):
                for z in (-1,1):
                    sign=(x,y,z)
                    for a in range(3):
                        ids[(sign,a)]=len(local)
                        local.append(tuple(sign[j]*(hs[j] if j==a else hs[j]-r) for j in range(3)))
        faces=[]
        for a in range(3):
            other=[j for j in range(3) if j!=a]
            for sign in (-1,1):
                vs=[]
                for b,c in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                    k=[0,0,0];k[a]=sign;k[other[0]]=b;k[other[1]]=c
                    vs.append(ids[(tuple(k),a)])
                faces.append(tuple(vs))
        for a,b in [(0,1),(0,2),(1,2)]:
            c=3-a-b
            for sa in (-1,1):
                for sb in (-1,1):
                    x=[0,0,0];x[a]=sa;x[b]=sb;x[c]=-1;y=x.copy();y[c]=1
                    faces.append((ids[(tuple(x),a)],ids[(tuple(y),a)],ids[(tuple(y),b)],ids[(tuple(x),b)]))
        for sign in [(x,y,z) for x in (-1,1) for y in (-1,1) for z in (-1,1)]:
            faces.append(tuple(ids[(sign,a)] for a in range(3)))
    m=Euler(rot).to_matrix();verts=[tuple(m@Vector(v)+Vector(at)) for v in local]
    return mesh(p,name,verts,faces,ma)

def oriented_cylinder(p,name,at,r,l,ma,axis,verts=16,r2=None):
    if r2 is None:r2=r
    d=Vector(axis).normalized();u=d.cross(Vector((0,0,1) if abs(d.z)<.90 else (0,1,0))).normalized();v=d.cross(u).normalized()
    at=Vector(at)
    points=[]
    for z,rad in [(-l*.5,r),(l*.5,r2)]:
        points.extend(tuple(at+d*z+u*(rad*cos(2*pi*k/verts))+v*(rad*sin(2*pi*k/verts))) for k in range(verts))
    faces=[tuple(reversed(range(verts))),tuple(range(verts,2*verts))]+[(i,(i+1)%verts,(i+1)%verts+verts,i+verts) for i in range(verts)]
    o=mesh(p,name,points,faces,ma)
    for face in o.data.polygons:face.use_smooth=(len(face.vertices)==4)
    return o

def cylinder(p,name,at,r,l,ma,axis='z',verts=16,r2=None):
    return oriented_cylinder(p,name,at,r,l,ma,{'x':(1,0,0),'y':(0,1,0),'z':(0,0,1)}[axis],verts,r2)

def line(p,name,a,b,r,ma,verts=8):
    a=Vector(a);b=Vector(b);d=b-a
    return oriented_cylinder(p,name,(a+b)*.5,r,d.length,ma,d,verts)
def tube(p,name,points,r,ma,n=8):
    for i in range(len(points)-1):line(p,name+str(i),points[i],points[i+1],r,ma,n)

def panel(p,name,points,ma,t=.025):
    # Solid panel, softened edges. Glass uses one thin face to avoid sorting.
    if ma in (glass,sideglass):return mesh(p,name,points,[tuple(range(len(points)))],ma)
    verts=list(points)+[(x,y,z-t) for x,y,z in points]
    n=len(points);faces=[tuple(range(n)),tuple(reversed(range(n,n*2)))]
    for j in range(n):faces.append((j,(j+1)%n,(j+1)%n+n,j+n))
    return mesh(p,name,verts,faces,ma,.008)

def loft(p,name,rings,ma,bevel=.0,smooth=False):
    n=len(rings[0]);v=sum(rings,[]);f=[]
    for i in range(len(rings)-1):
        for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    f+=[tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))]
    return mesh(p,name,v,f,ma,bevel,smooth)

def interp(keys,y,idx): 
    for a,b in zip(keys,keys[1:]):
        if a[0]<=y<=b[0]:
            t=(y-a[0])/(b[0]-a[0]);return a[idx]*(1-t)+b[idx]*t
    return (keys[0] if y<keys[0][0] else keys[-1])[idx]

def shell(p,ma,typ,keys):
    ys=sorted(set([k[0] for k in keys]+[round(y,3) for c in (-1.45,1.45) for y in np.linspace(c-.51,c+.51,13) if keys[0][0]<=y<=keys[-1][0]]))
    # inner structural body; no opaque hood top in forward engine bay
    rings=[]
    for y in ys:
        w=interp(keys,y,1);top=interp(keys,y,2)
        top_inner=top-.035 if y<.65 else min(.62,top-.08)
        rings.append([(-w*.74,y,.29),(-w*.73,y,top_inner),(w*.73,y,top_inner),(w*.74,y,.29)])
    loft(p,'central_tub',rings,ma,.035)
    for s in (-1,1):
        rings=[]
        for y in ys:
            w=interp(keys,y,1);top=interp(keys,y,2)
            dist=min(abs(y-1.45),abs(y+1.45))
            low=max(.30,.43+sqrt(max(0,.492**2-dist**2))) if dist<.492 else .30
            low=min(low,top-.065)
            rings.append([(s*w*.73,y,top-.045),(s*(w-.065),y,top),(s*w,y,top*.98-.015),(s*(w-.025),y,low+.02),(s*(w-.10),y,low),(s*w*.74,y,min(top-.035,low+.01))])
        loft(p,'arch_quarter'+str(s),rings,ma,.008,True)
        # sill trim ends short of wheel opening
        box(p,'rocker'+str(s),(s*(interp(keys,0,1)-.012),0,.41),(.10,1.76,.14),black,.025)
        # precise dark wheel lip, just a narrow curve (18 triangles)
        for yc in (-1.45,1.45):
            pts=[]
            for a in np.linspace(0,pi,15):
                y=yc+.493*cos(a);z=.43+.493*sin(a);x=s*(interp(keys,y,1)+.007)
                pts.append((x,y,z))
            tube(p,'wheel_lip',pts,.017,dark,5)

def cabin(p,wg,ma,typ,params):
    # cabin shape with individually formed glazing, structural pillars and real roof
    fbase,fr,rr,rbase,wb,wr,zbase,zroof=params
    # Lower base vertices, roof vertices
    A=(-wb,fbase,zbase);B=(wb,fbase,zbase);C=(-wr,fr,zroof);D=(wr,fr,zroof)
    E=(-wr,rr,zroof-.015);F=(wr,rr,zroof-.015);G=(-wb,rbase,zbase+.025);H=(wb,rbase,zbase+.025)
    panel(wg,'front_glass',[A,B,D,C],glass,.018)
    panel(p,'roof',[C,D,F,E],ma,.052)
    if typ=='van':
        panel(p,'rear_panel',[E,F,H,G],ma,.055)
        panel(p,'rear_window',[(-.50,rbase+.005,zbase+.28),(.50,rbase+.005,zbase+.28),(.50,rr-.005,zroof-.13),(-.50,rr-.005,zroof-.13)],sideglass)
    else:panel(p,'rear_glass',[G,E,F,H],sideglass)
    for s in (-1,1):
        a,b,c,d=(A,C,E,G) if s==-1 else (B,D,F,H)
        if typ=='van':
            # Cab window ending forward of sliding cargo door
            frac=.40
            cr=tuple(Vector(b).lerp(Vector(c),frac));br=tuple(Vector(a).lerp(Vector(d),frac))
            panel(p,'door_glass',[a,b,cr,br],sideglass)
            panel(p,'cargo_panel',[br,cr,c,d],ma,.04)
            box(p,'side_door_line',(s*(wb+.025),-.66,zbase+.10),(.018,.012,.40),dark,.003)
            line(p,'cargo_track',(s*(wb+.01),.2,zbase+.17),(s*(wb+.01),-1.58,zbase+.17),.025,dark)
            line(p,'b_pillar',cr,br,.037,dark)
        else:
            panel(p,'sideglass',[a,b,c,d],sideglass)
            cr=tuple(Vector(b).lerp(Vector(c),.52));br=tuple(Vector(a).lerp(Vector(d),.52));line(p,'B_pillar',cr,br,.027,black)
        line(p,'A_pillar',a,b,.052,ma);line(p,'C_pillar',c,d,.052,ma)
        line(p,'roof_rail',b,c,.040,ma);line(p,'window_sill',a,d,.033,dark)
        # side mirror is distinguishable in top-down perspective
        mx=s*(wb+.12);my=fbase-.14;mz=zbase+.16
        box(p,'mirror',(mx,my,mz),(.24,.25,.135),ma,.052)
        box(p,'mirror_glass',(mx,my-.112,mz),(.17,.014,.080),alloy,.013)
        line(p,'mirror_mount',(s*wb,my,mz-.04),(mx,my,mz),.037,dark)
        # Handle at shoulder, visible lightweight face details
        box(p,'door_handle',(s*(wb+.13),.04,zbase-.065),(.055,.20,.052),alloy,.013)
        if typ=='van':box(p,'sliding_handle',(s*(wb+.12),-.82,zbase+.02),(.045,.22,.07),dark,.014)
    # windshield trim belongs to fixed body rather than replacing cracked glass
    for a,b in [(A,B),(C,D)]:line(p,'glass_gasket',a,b,.026,dark)
    # cabin interior hint through the smoky glazing, no heavy refractive glass
    box(p,'dashboard',(0,fbase-.12,zbase+.05),(1.35,.27,.12),interior,.040)
    for s in (-1,1):box(p,'seat',(s*.36,fr-.30,zbase+.22),(.44,.55,.44),interior,.08)

def hood(p,name,ma,typ,keys):
    # Hinge at x=0, y=.69, z=~top; local X rotation positive raises nose.
    ys=[.67,1.0,1.38,1.78,2.0]
    rings=[]
    for y in ys:
        w=min(.79,interp(keys,y,1)*.77)
        z=interp(keys,y,2)-.026
        # Three segment curved crown across hood, narrow forward edge.
        rings.append([(-w,y,z-.045),(-w*.76,y,z),(0,y,z+.055),(w*.76,y,z),(w,y,z-.045),(w*.94,y,z-.084),(0,y,z-.067),(-w*.94,y,z-.084)])
    loft(p,name,rings,ma,.015,True)
    if typ in ('sports','hypercar'):
        for s in (-1,1):
            for i in range(3):
                y=1.13+i*.16
                box(p,'hood_vent',(s*.48,y,interp(keys,y,2)+.016),(.30,.07,.027),black,.014,rot=(0,0,s*.14))
    if typ=='hypercar':
        # central technical ridge on the wedge nose 
        panel(p,'hood_center_fin',[(-.16,.94,interp(keys,.94,2)+.02),(.16,.94,interp(keys,.94,2)+.02),(.095,1.92,interp(keys,1.92,2)+.06),(-.095,1.92,interp(keys,1.92,2)+.06)],black,.027)

def bumper(p,ma,typ,keys):
    w=interp(keys,2.08,1)
    # curved modular bumper is not part of fuselage 
    rings=[]
    for y,mult in [(1.98,.96),(2.12,1),(2.22,.91)]:
        wi=w*mult
        rings.append([(-wi,y,.49),(-wi*.95,y,.72),(wi*.95,y,.72),(wi,y,.49),(wi*.94,y,.38),(-wi*.94,y,.38)])
    loft(p,'front_fascia',rings,ma,.045)
    box(p,'lower_grille',(0,2.225,.53),(1.22,.035,.26),dark,.036)
    for i in range(6):
        x=-.50+i*.20
        box(p,'intake_slat',(x,2.251,.53),(.025,.025,.20),alloy if typ=='van' else black,.005)
    for s in (-1,1):box(p,'outer_intake',(s*.72,2.18,.52),(.36,.055,.20),black,.035)
    lip=.10 if typ in ('sports','hypercar') else .055
    box(p,'splitter',(0,2.19,.345),(w*1.96,.21,lip),black,.018)
    box(p,'tow_slot',(0.60,2.25,.44),(.13,.027,.072),dark,.014)

def headlight(p,s,typ,top):
    if typ=='van':
        box(p,'headlamp_housing',(s*.70,2.085,.84),(.44,.24,.25),dark,.05)
        box(p,'headlamp_lens',(s*.70,2.199,.84),(.36,.025,.19),lens,.025)
    else:
        z=.80 if typ=='sedan' else .75
        # swept shape following the fender
        coords=[(s*.42,2.13,z-.035),(s*.88,2.065,z-.075),(s*.94,1.91,z+.045),(s*.62,1.89,z+.084)]
        panel(p,'swept_housing',coords,black,.07)
        coords2=[(s*.47,2.129,z-.005),(s*.84,2.05,z-.030),(s*.89,1.93,z+.060),(s*.65,1.93,z+.087)]
        panel(p,'inner_lens',coords2,lens,.024)
        line(p,'DRL',coords2[0],coords2[1],.017,lens,7)
    
def rear_details(p,ma,typ,keys):
    w=interp(keys,-2.05,1)
    box(p,'rear_fascia',(0,-2.10,.61),(w*1.85,.22,.43),ma,.075)
    for s in (-1,1):
        box(p,'taillight_housing',(s*.65,-2.211,.81),(.55,.055,.16),dark,.028)
        box(p,'red_tail_light',(s*.65,-2.244,.81),(.45,.024,.10),rear,.018)
        box(p,'indicator',(s*.86,-2.25,.76),(.085,.028,.045),yellow,.008)
    box(p,'plate_mount',(0,-2.242,.64),(.49,.025,.16),dark,.02)
    box(p,'license_plate',(0,-2.26,.64),(.404,.024,.105),plate,.008)
    for k in range(6):box(p,'plate_mark',(-.145+k*.052,-2.279,.64),(.026,.007,.055),dark,.002)
    if typ in ('sports','hypercar'):
        box(p,'rear_diffuser',(0,-2.18,.37),(1.58,.36,.15),black,.035)
        for k in range(5):box(p,'diffuser_strake',(-.60+k*.30,-2.18,.31),(.032,.39,.13),black,.007)
    if typ=='hypercar':
        for s in (-1,1):
            box(p,'wing_mount',(s*.55,-1.92,1.10),(.12,.22,.32),black,.018)
        box(p,'rear_wing',(0,-2.02,1.30),(2.12,.36,.105),black,.05,rot=(.08,0,0))
        for s in (-1,1):box(p,'wing_endplate',(s*1.03,-2.02,1.30),(.055,.39,.21),ma,.014)

def engine_parts(p,typ,ma):
    # All parts with individual gameplay-facing nodes; hood can conceal this bay.
    box(p,'engine_bay',(0,1.35,.63),(1.56,1.16,.20),dark,.065)
    box(p,'engine_block',(-.03,1.27,.79),(.62,.73,.28),alloy,.08)
    box(p,'engine_cover',(-.03,1.25,.97),(.53,.58,.11),black,.042)
    for i in range(4):box(p,'cover_rib',(-.24+i*.16,1.24,1.032),(.05,.46,.028),alloy,.006)
    line(p,'intake_hose',(-.28,1.52,.89),(-.47,1.82,.81),.072,dark,12)
    box(p,'airbox',(-.47,1.83,.76),(.28,.29,.20),black,.035)
    # battery 
    g=group('battery',p,(.55,1.42,.73))
    box(g,'battery_case',(.55,1.42,.76),(.36,.40,.27),batblue,.04)
    box(g,'battery_lid',(.55,1.42,.905),(.37,.40,.06),dark,.02)
    for s in (-1,1):cylinder(g,'terminal',(.55+s*.115,1.54,.95),.038,.052,batteryred if s==1 else alloy,verts=10)
    # bolt straps
    box(g,'retention_bar',(.55,1.42,.95),(.08,.38,.03),alloy,.007)
    g=group('belt',p,(-.13,1.77,.76))
    for x,z,r in [(-.13,.77,.13),(.10,.82,.078)]:
        cylinder(g,'pulley',(x,1.82,z),r,.065,alloy,axis='y',verts=16)
    # physical belt arc in a plane normal to front
    points=[(-.25,1.875,.77),(-.22,1.875,.90),(-.13,1.875,.93),(.12,1.875,.91),(.19,1.875,.82),(.16,1.875,.735),(-.13,1.875,.64),(-.235,1.875,.67),(-.25,1.875,.77)]
    tube(g,'rubber_drive',points,.021,rub,6)
    g=group('alternator',p,(-.46,1.56,.74))
    cylinder(g,'alternator_case',(-.46,1.56,.76),.135,.19,alloy,axis='y')
    cylinder(g,'alternator_pulley',(-.46,1.68,.76),.08,.055,dark,axis='y',verts=12)
    for i in range(8):
        a=i*pi/4
        line(g,'cooling_fin',(-.46+cos(a)*.10,1.46,.76+sin(a)*.10),(-.46+cos(a)*.10,1.65,.76+sin(a)*.1),.012,black)
    g=group('coolant',p,(.56,1.84,.77))
    box(g,'reservoir',(.56,1.85,.78),(.32,.23,.22),coolblue,.058)
    cylinder(g,'reservoir_cap',(.56,1.87,.925),.066,.07,fuseyellow,verts=10)
    g=group('fuse',p,(.58,.96,.78))
    box(g,'fuse_box',(.58,1.02,.82),(.27,.30,.15),dark,.023)
    for i in range(3):box(g,'fuse_block',(.51+i*.066,1.03,.921),(.044,.075,.05),fuseyellow,.005)
    g=group('oilpan',p,(0,1.15,.28))
    box(g,'oil_sump',(0,1.15,.29),(.67,.83,.20),alloy,.055)
    box(g,'sump_flange',(0,1.15,.405),(.76,.91,.065),dark,.015)
    cylinder(g,'drain_plug',(.14,1.25,.166),.055,.052,alloy,verts=6)

def wheel(p,cx,cy,cz,s,typ):
    # Genuine molded tyre profile + inner wheel trim, 24 radial segments.
    r=.425;wide=.31 if typ=='hypercar' else .285;n=28
    rings=[]
    for dx,rr in [(-wide*.50,.29),(-wide*.50,.35),(-wide*.39,r*.985),(-wide*.26,r), (wide*.26,r),(wide*.39,r*.985),(wide*.50,.35),(wide*.50,.29)]:
        rings.append([(cx+dx,cy+rr*cos(a*2*pi/n),cz+rr*sin(a*2*pi/n)) for a in range(n)])
    v=sum(rings,[]);f=[]
    for i in range(len(rings)):
        j=(i+1)%len(rings)
        for k in range(n):f.append((i*n+k,i*n+(k+1)%n,j*n+(k+1)%n,j*n+k))
    o=mesh(p,'tyre_carcass',v,f,rub,smooth=True)
    # custom cylindrical UV: no planar seams cutting tread blocks
    uv=o.data.uv_layers.active
    for poly in o.data.polygons:
        ks=[o.data.loops[lid].vertex_index%n for lid in poly.loop_indices];wrap=max(ks)-min(ks)>n/2
        for lid in poly.loop_indices:
            vi=o.data.loops[lid].vertex_index;k=vi%n;u=(k+n if wrap and k==0 else k)/n
            uv.data[lid].uv=(u,(vi//n)/7)
    outside=cx+s*.145
    cylinder(p,'rim_barrel',(cx,cy,cz),.294,.245,alloy,axis='x',verts=24)
    cylinder(p,'rim_shadow',(outside,cy,cz),.267,.055,dark,axis='x',verts=24)
    cylinder(p,'rim_center',(outside+s*.042,cy,cz),.082,.04,alloy,axis='x',verts=14)
    # Lightweight angular spoke pattern
    nspoke=5 if typ in ('sedan','van') else 7
    for i in range(nspoke):
        a=i*2*pi/nspoke
        a2=a+(.12 if typ=='hypercar' else .035)
        rad=.216
        pa=(outside+s*.036,cy+.075*cos(a),cz+.075*sin(a))
        pb=(outside+s*.036,cy+rad*cos(a2),cz+rad*sin(a2))
        line(p,'rim_spoke',pa,pb,.031 if typ=='sedan' else .023,alloy,6)
        cylinder(p,'lug',(outside+s*.064,cy+.052*cos(a),cz+.052*sin(a)),.015,.022,black,axis='x',verts=6)

def brake(p,cx,cy,cz,s):
    cylinder(p,'hub',(cx-s*.04,cy,cz),.11,.16,black,axis='x',verts=12)
    cylinder(p,'brake_disc',(cx+s*.02,cy,cz),.27,.075,alloy,axis='x',verts=24)
    cylinder(p,'disc_hat',(cx+s*.07,cy,cz),.12,.07,alloy,axis='x',verts=16)
    for i in range(12):
        a=i*pi/6
        cylinder(p,'vent_hole',(cx+s*.061,cy+.21*cos(a),cz+.21*sin(a)),.018,.012,dark,axis='x',verts=6)
    box(p,'brake_caliper',(cx+s*.07,cy+.22,cz+.035),(.13,.17,.25),caliper,.034)

def shock(p,cx,cy,cz,s):
    x=cx-s*.18;y=cy-.06
    cylinder(p,'shock_body',(x,y,.69),.078,.40,shockblue,verts=12)
    cylinder(p,'shock_rod',(x,y,.91),.046,.34,alloy,verts=10)
    cylinder(p,'spring_seat',(x,y,.48),.143,.047,black,verts=14)
    cylinder(p,'spring_top',(x,y,1.05),.135,.045,black,verts=14)
    # low poly real spring helix mesh swept along the centerline
    turns=4.5;steps=58;rad=.112;th=.021;n=6;v=[];f=[]
    for i in range(steps+1):
        a=turns*2*pi*i/steps;z=.52+.50*i/steps
        for j in range(n):
            b=2*pi*j/n
            v.append((x+(rad+th*cos(b))*cos(a),y+(rad+th*cos(b))*sin(a),z+th*sin(b)))
    for i in range(steps):
        for j in range(n):f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    mesh(p,'coil_spring',v,f,alloy,smooth=True)

CONFIG={
    'sedan':([(-2.10,.86,.88),(-1.83,.97,.99),(-1.10,1.02,.98),(0,.96,.94),(.85,.96,.98),(1.45,1.01,1.00),(1.86,.92,.90),(2.10,.86,.84)],(.72,.05,-.83,-1.35,.79,.64,.98,1.56)),
    'van':([(-2.10,.91,.99),(-1.82,1.02,1.04),(-1.1,1.05,1.04),(0,1.04,1.05),(.85,1.04,1.05),(1.45,1.03,1.03),(1.88,.96,.99),(2.10,.92,.91)],(1.02,.53,-1.83,-1.98,.91,.79,1.06,2.04)),
    'sports':([(-2.10,.91,.80),(-1.83,1.03,.98),(-1.1,1.07,1.01),(0,.99,.84),(.85,.99,.94),(1.45,1.06,.97),(1.86,.96,.78),(2.10,.81,.72)],(.62,.05,-.67,-1.30,.76,.61,.90,1.39)),
    'hypercar':([(-2.10,.90,.76),(-1.83,1.08,.93),(-1.1,1.11,1.00),(0,1.05,.78),(.85,1.05,.88),(1.45,1.10,1.01),(1.84,.99,.79),(2.10,.86,.64)],(.57,-.02,-.58,-1.15,.77,.55,.85,1.30))
}

for typ,(keys,cab) in CONFIG.items():
    print('MODEL',typ,flush=True)
    prefix=typ;root=group(typ)
    pm=rust if typ=='van' else gloss
    body=group('body',root)
    shell(body,pm,typ,keys)
    windshield=group('windshield',root)
    cabin(body,windshield,pm,typ,cab)
    rear_details(body,pm,typ,keys)
    # distinct side details and colorway
    if typ=='van':
        for s in (-1,1):
            box(body,'rubstrip',(s*1.055,-.05,.70),(.055,1.62,.14),black,.022)
            box(body,'cargo_reinforcement',(s*.965,-1.24,1.40),(.04,.85,.58),pm,.026)
        for s in (-1,1):box(body,'roof_rack',(s*.69,-.74,2.11),(.10,1.76,.11),dark,.035)
    if typ in ('sports','hypercar'):
        for s in (-1,1):
            # side cooling ducts at the rear quarter
            panel(body,'side_intake',[ (s*1.045,-.75,.71),(s*1.075,-.25,.70),(s*1.065,-.20,.85),(s*1.08,-.85,.94)],black,.045)
            for i in range(3):box(body,'intake_vane',(s*1.09,-.70+i*.18,.82),(.035,.033,.18),alloy,.008,rot=(0,s*.20,0))
    # no brand marks; distinctive small badge and hood linework
    hoodg=group('hood',root,(0,.67,interp(keys,.67,2)-.02))
    hood(hoodg,'hood_panel',pm,typ,keys)
    bump=group('bumper',root,(0,2.09,.55));bumper(bump,pm,typ,keys)
    for side,s in [('l',-1),('r',1)]:
        g=group('headlight_'+side,root,(s*.70,2.08,.79));headlight(g,s,typ,interp(keys,2.05,2))
    exhaustg=group('exhaust',root,(0,-1.80,.36))
    box(exhaustg,'muffler',(0,-1.75,.34),(.57,.40,.19),alloy,.047)
    tube(exhaustg,'pipe',[(0,-1.53,.32),(.32,-1.70,.32),(.52,-1.90,.32),(.52,-2.19,.37)],.056,alloy,10)
    for s in (-1,1) if typ in ('sports','hypercar') else (1,):
        cylinder(exhaustg,'tailpipe',(s*.52,-2.19,.37),.09,.20,alloy,axis='y',verts=16)
        cylinder(exhaustg,'hollow_tip',(s*.52,-2.293,.37),.062,.018,black,axis='y',verts=14)
    engine_parts(root,typ,pm)
    for side,s in [('l',-1),('r',1)]:
        for row,y in [('f',1.45),('r',-1.45)]:
            k=row+side;x=s*1.10;z=.43
            wg=group('wheel_'+k,root,(x,y,z));wheel(wg,x,y,z,s,typ)
            bg=group('brake_'+k,root,(x,y,z));brake(bg,x,y,z,s)
            sg=group('shock_'+k,root,(x,y,z));shock(sg,x,y,z,s)

# Apply modifiers, recalculate geometric winding for each closed piece, then
# merge meshes by material within each articulated group to reduce draw calls.
# This keeps target node pivots intact and allows independent game visibility.
# Direct bmesh merge: no per-object active changes or selection in large scene.
print('MERGE',len(groupobjs),len(bpy.data.objects),flush=True)
for g in ROOTS+groupobjs:
    buckets=defaultdict(list)
    for o in list(g.children):
        if o.type=='MESH' and len(o.data.materials)==1:buckets[o.data.materials[0].name].append(o)
    for name,objs in buckets.items():
        bm=bmesh.new();material=objs[0].data.materials[0]
        for o in objs:bm.from_mesh(o.data)
        if name not in ('GlassWindshield','GlassSide'):
            bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        me=bpy.data.meshes.new(g.name+'__mesh_'+name)
        bm.to_mesh(me);bm.free();me.materials.append(material);me.update()
        for o in objs:
            old=o.data;bpy.data.objects.remove(o,do_unlink=True)
            if old.users==0:bpy.data.meshes.remove(old)
        active=bpy.data.objects.new(g.name+'__mesh_'+name,me)
        bpy.context.collection.objects.link(active);active.parent=g
for o in bpy.data.objects:
    if '_template_origin' in o:del o['_template_origin']
print('EXPORT',len(bpy.data.objects),flush=True)
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',export_apply=True,export_extras=False,export_yup=True,export_image_format='AUTO',export_jpeg_quality=86,export_materials='EXPORT')
print('CAR_ASSET',OUT,OUT.stat().st_size)

def compact_glb(path):
    """Deduplicate byte-identical attributes/images and mesh accessors without compression extensions."""
    import struct,json,hashlib
    from pathlib import Path
    p=Path(path);b=p.read_bytes()
    assert b[:4]==b'glTF'
    jlen,jtype=struct.unpack_from('<II',b,12)
    d=json.loads(b[20:20+jlen])
    blen,btype=struct.unpack_from('<II',b,20+jlen);buf=b[28+jlen:28+jlen+blen]
    old=d['bufferViews'];new=[];remap={};seen={};binary=bytearray()
    for i,view in enumerate(old):
        v=dict(view);start=v.pop('byteOffset',0);data=buf[start:start+v['byteLength']]
        key=(json.dumps(v,sort_keys=True),hashlib.sha256(data).digest())
        if key in seen:remap[i]=seen[key];continue
        while len(binary)%4:binary.append(0)
        v['byteOffset']=len(binary);binary.extend(data)
        remap[i]=seen[key]=len(new);new.append(v)
    for ac in d['accessors']:
        if 'bufferView' in ac:ac['bufferView']=remap[ac['bufferView']]
    for im in d.get('images',[]):
        if 'bufferView' in im:im['bufferView']=remap[im['bufferView']]
    d['bufferViews']=new;d['buffers'][0]['byteLength']=len(binary)
    accs=[];remap2={};seen2={}
    for i,ac in enumerate(d['accessors']):
        key=json.dumps(ac,sort_keys=True)
        if key in seen2:remap2[i]=seen2[key];continue
        remap2[i]=seen2[key]=len(accs);accs.append(ac)
    for m in d['meshes']:
        for primitive in m['primitives']:
            primitive['attributes']={k:remap2[v] for k,v in primitive['attributes'].items()}
            if 'indices' in primitive:primitive['indices']=remap2[primitive['indices']]
            if 'targets' in primitive:primitive['targets']=[{k:remap2[v] for k,v in target.items()} for target in primitive['targets']]
    d['accessors']=accs
    # identical geometry in separate car templates can share one Three mesh
    meshes=[];remap3={};seen3={}
    for i,m in enumerate(d['meshes']):
        m2=dict(m);m2.pop('name',None);key=json.dumps(m2,sort_keys=True)
        if key in seen3:remap3[i]=seen3[key];continue
        remap3[i]=seen3[key]=len(meshes);meshes.append(m)
    for node in d['nodes']:
        if 'mesh' in node:node['mesh']=remap3[node['mesh']]
    d['meshes']=meshes
    j=json.dumps(d,separators=(',',':'),ensure_ascii=False).encode()
    j+=b' '*((-len(j))%4);binary+=b'\x00'*((-len(binary))%4)
    result=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(binary))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(binary),0x004e4942)+binary
    p.write_bytes(result)
    print('Compact GLB:',len(b),'->',len(result),'bytes;',len(d['meshes']),'meshes')

compact_glb(OUT)
