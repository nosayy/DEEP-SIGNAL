"""DVOJ-SERVIS player asset, reproducible with Blender 4.3+.
Two independent, articulated mechanic templates. Blender +Y is gameplay
forward (glTF -Z). The limbs' empties are pivots, not mesh origins.
"""
from pathlib import Path
import math
import sys
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)

# Geometry is grouped by animation parent; all material slots in a group
# share a mesh object while preserving the hinge's origin.
parts={}
matte_atlas=None
def empty(name, parent=None, pos=(0,0,0)):
    o=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(o)
    o.parent=parent
    o.location=pos
    return o

def attach(o, mat, parent, world):
    # All hinges created under origin-centered roots and translated in rest pose.
    o.parent=parent
    o.location=Vector(world)-parent.matrix_world.translation
    if mat:
        # Consolidate matte solid surfaces into a single vertex-color PBR
        # material per articulated mesh. Texture-backed fabric and glossy
        # hardware retain their individual PBR channels.
        c=tuple(mat.diffuse_color)
        bsdf=mat.node_tree.nodes.get('Principled BSDF') if mat.use_nodes else None
        solid=bsdf and not any(n.type=='TEX_IMAGE' for n in mat.node_tree.nodes) and bsdf.inputs['Roughness'].default_value>=.6
        if solid:
            global matte_atlas
            if matte_atlas is None:
                matte_atlas=bpy.data.materials.new('Mechanic_Matte_VertexTint')
                matte_atlas.use_nodes=True
                n=matte_atlas.node_tree.nodes
                shader=n.get('Principled BSDF')
                shader.inputs['Roughness'].default_value=.85
                tint=n.new('ShaderNodeVertexColor')
                tint.layer_name='SurfaceTint'
                matte_atlas.node_tree.links.new(tint.outputs['Color'],shader.inputs['Base Color'])
            use_mat=matte_atlas
        else:
            c=(1,1,1,1);use_mat=mat
        tint_attr=o.data.color_attributes.new(name='SurfaceTint',type='BYTE_COLOR',domain='POINT')
        for v in tint_attr.data:v.color=c
        o.data.materials.append(use_mat)
    parts.setdefault(parent,[]).append(o)
    return o

def box(name, parent, mat, pos, size, bevel=0.025, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o=bpy.context.object; o.name=name
    o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        mod=o.modifiers.new('Soft manufactured edge','BEVEL');mod.width=bevel;mod.segments=2 if min(size)>.1 else 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
        mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
        try: bpy.ops.object.modifier_apply(modifier=mod.name)
        except RuntimeError: pass
    o.rotation_euler.y=angle
    return attach(o,mat,parent,pos)

def ell(name,parent,mat,pos,sc,segments=12,rings=8,rotation=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments if sc[2]>.1 else min(segments,10),ring_count=rings if sc[2]>.1 else min(rings,6))
    o=bpy.context.object;o.name=name;o.scale=sc
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for f in o.data.polygons:f.use_smooth=True
    o.rotation_euler=rotation
    return attach(o,mat,parent,pos)

def segment(name,parent,mat,a,b,ra,rb=None,vertices=10):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=ra,radius2=rb if rb is not None else ra,depth=(b-a).length)
    o=bpy.context.object;o.name=name
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    for f in o.data.polygons: f.use_smooth=(len(f.vertices)==4)
    return attach(o,mat,parent,(a+b)*.5)

def line(name,parent,mat,a,b,r=.012):
    return segment(name,parent,mat,a,b,r,r,6)

def merge_parts():
    for parent,objects in parts.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects: o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        if len(objects)>1:bpy.ops.object.join()
        o=bpy.context.object;o.name=parent.name+'__mesh'
        # Strip unused duplicate slots using the built-in operator.
        bpy.ops.object.material_slot_remove_unused()
        o.select_set(False)

# Colors below are intentionally linear values. A mechanic is a recognizable
# original character at game distance, not just a recolored dummy.
def make_mechanic(n, palette, materials):
    prefix=f'player_{n}'
    root=empty(prefix)
    body=empty(prefix+'__body',root)
    bpy.context.view_layer.update()
    B=materials
    cloth,shirt,accent,cap=palette
    # Strong overalls silhouette; broad shoulders, tapered waist, rounded shape.
    ell(prefix+'__torso',body,cloth,(0,0,1.055),(.245,.144,.307),16,10)
    ell(prefix+'__pelvis',body,cloth,(0,0,.802),(.218,.142,.156),14,8)
    ell(prefix+'__shoulders',body,shirt,(0,0,1.245),(.270,.149,.119),14,8)
    # Bib, suspenders, front pouch, stitched seams and high-visibility piping.
    box(prefix+'__bib',body,cloth,(0,.125,1.075),(.327,.052,.295),.042)
    box(prefix+'__patch',body,accent,(0,.158,1.17),(.112,.014,.045),.009)
    box(prefix+'__patch_text',body,B['light'],(0,.168,1.174),(.068,.008,.015),.004)
    for x in (-.127,.127):
        box(prefix+'__strap',body,cloth,(x,.135,1.236),(.055,.042,.192),.013)
        box(prefix+'__strap_back',body,cloth,(x,-.128,1.222),(.066,.043,.225),.012)
        box(prefix+'__buckle',body,B['metal'],(x,.167,1.181),(.052,.018,.041),.006)
        box(prefix+'__stitch',body,accent,(x,.159,1.012),(.011,.013,.092),.004)
    box(prefix+'__bib_pocket',body,shirt,(0,.161,1.035),(.179,.023,.104),.016)
    line(prefix+'__pocket_stitch',body,accent,(-.072,.177,1.064),(.072,.177,1.064),.0045)
    box(prefix+'__back_patch',body,accent,(0,-.153,1.18),(.164,.020,.060),.012)
    # Utility belt with buckle, wrench loop and plier pocket.
    box(prefix+'__belt',body,B['leather'],(0,0,.885),(.431,.281,.067),.025)
    box(prefix+'__belt_buckle',body,B['metal'],(0,.151,.886),(.076,.032,.048),.011)
    box(prefix+'__hip_pocket',body,B['leather'],(.206,-.023,.872),(.082,.137,.144),.022)
    box(prefix+'__tool_handle',body,B['metal'],(.223,-.027,.952),(.033,.035,.126),.008)
    # Head, neck, face. Cap brim points in +Y (glTF -Z).
    segment(prefix+'__neck',body,B['skin'],(0,0,1.302),(0,0,1.444),.080,.088,12)
    ell(prefix+'__head',body,B['skin'],(0,.006,1.546),(.173,.147,.194),16,10)
    for x in (-.170,.170):
        ell(prefix+'__ear',body,B['skin'],(x,.006,1.543),(.035,.045,.054),10,6)
    ell(prefix+'__nose',body,B['skin'],(0,.147,1.542),(.029,.033,.044),10,6)
    # Safety glasses: frames & slight glossy lens highlights; face remains warm.
    for x in (-.059,.059):
        box(prefix+'__eye',body,B['eye'],(x,.137,1.579),(.087,.025,.048),.009)
        box(prefix+'__eye_glint',body,B['lens'],(x-.016,.153,1.591),(.025,.008,.010),.002)
        line(prefix+'__eyebrow',body,B['hair'],(x-.033,.139,1.615),(x+.025,.139,1.619),.007)
    line(prefix+'__glasses_bridge',body,B['eye'],(-.019,.151,1.58),(.019,.151,1.58),.008)
    for sign in (-1,1):
        line(prefix+'__glasses_arm',body,B['eye'],(sign*.096,.14,1.58),(sign*.163,.012,1.57),.009)
    if n==2:
        # Distinguishing neat moustache / chin, not overly detailed facial hair.
        ell(prefix+'__mustache',body,B['hair'],(0,.142,1.499),(.049,.016,.018),10,6)
        ell(prefix+'__chin_beard',body,B['hair'],(0,.101,1.433),(.076,.046,.026),10,6)
    else:
        line(prefix+'__smile',body,B['hair'],(-.037,.134,1.477),(.036,.134,1.481),.006)
    cap_z=1.692
    ell(prefix+'__cap_crown',body,cap,(0,-.002,cap_z),(.190,.167,.122),16,8)
    ell(prefix+'__cap_brim',body,cap,(0,.159,cap_z-.065),(.165,.113,.029),14,6)
    ell(prefix+'__cap_button',body,accent,(0,-.005,1.807),(.034,.033,.013),10,6)
    box(prefix+'__cap_logo_patch',body,accent,(0,.151,1.699),(.099,.023,.053),.010)
    box(prefix+'__cap_logo_bar',body,B['light'],(0,.164,1.699),(.053,.010,.017),.003)
    # Each arm is rigid articulated at the shoulder. Runtime can swing and
    # raise the full group without deforming the materials or needing a rig.
    for side,sign in [('left',-1),('right',1)]:
        g=empty(prefix+'__'+side+'_arm',root,(sign*.254,0,1.25));bpy.context.view_layer.update()
        shoulder=(sign*.266,0,1.222);elbow=(sign*.321,.005,1.028);wrist=(sign*.337,.067,.853)
        ell(prefix+'__sleeve_cap',g,shirt,shoulder,(.107,.105,.106),12,8)
        segment(prefix+'__upper',g,shirt,(sign*.278,0,1.20),elbow,.092,.081)
        ell(prefix+'__elbow',g,shirt,elbow,(.082,.080,.086),10,6)
        segment(prefix+'__lower',g,B['skin'],elbow,wrist,.067,.060)
        segment(prefix+'__cuff',g,accent,(sign*.332,.048,.898),wrist,.070,.065)
        ell(prefix+'__glove',g,B['glove'],(sign*.340,.079,.811),(.075,.078,.099),12,8)
        ell(prefix+'__thumb',g,B['glove'],(sign*.295,.118,.838),(.033,.042,.054),10,6)
        box(prefix+'__knuckle',g,B['leather'],(sign*.339,.137,.825),(.083,.022,.053),.009)
    # Hip-pivot groups: trouser folds, knee patches, boot soles/front caps.
    for side,sign in [('left',-1),('right',1)]:
        g=empty(prefix+'__'+side+'_leg',root,(sign*.118,0,.8));bpy.context.view_layer.update()
        thigh=(sign*.121,0,.738);knee=(sign*.136,.008,.466);ankle=(sign*.143,-.006,.210)
        segment(prefix+'__thigh',g,cloth,thigh,knee,.116,.099,12)
        ell(prefix+'__knee',g,cloth,knee,(.101,.100,.099),10,8)
        segment(prefix+'__shin',g,cloth,knee,ankle,.095,.086,12)
        box(prefix+'__kneepad',g,shirt,(sign*.136,.092,.485),(.169,.037,.127),.028)
        box(prefix+'__reflector',g,accent,(sign*.143,.080,.265),(.124,.027,.039),.006)
        ell(prefix+'__boot_collar',g,B['leather'],(sign*.143,0,.195),(.092,.093,.092),10,8)
        box(prefix+'__boot',g,B['leather'],(sign*.143,.065,.116),(.196,.307,.176),.049)
        box(prefix+'__toe_cap',g,B['glove'],(sign*.143,.179,.104),(.190,.105,.111),.023)
        box(prefix+'__sole',g,B['rubber'],(sign*.143,.064,.035),(.205,.327,.055),.015)
        for z in (.12,.15):
            line(prefix+'__lace',g,B['light'],(sign*.143-.051,.087,z),(sign*.143+.051,.087,z+.007),.0045)
    return root

if __name__=='__main__':
    clear()
    # materials/execution configured below
    from common import mat, export_glb
    B={
        'skin':mat('Mechanic_Skin','#C88761',roughness=.69,texture=False),
        'hair':mat('Mechanic_Hair','#2C2020',roughness=.84,texture=False),
        'eye':mat('Mechanic_Goggles','#172229',roughness=.15,metallic=.12,texture=False),
        'lens':mat('Mechanic_Goggle_Glint','#B8D9DF',roughness=.12,metallic=.2,texture=False),
        'light':mat('Mechanic_Stitch_Light','#DDE4DE',roughness=.84,texture=False),
        'metal':mat('Mechanic_Buckle','#929DA2',roughness=.39,metallic=.75,texture=False),
        'leather':mat('Mechanic_Leather','#283638',roughness=.83,texture=False),
        'rubber':mat('Mechanic_Boot_Sole','#171A1D',roughness=.93,texture=False),
        'glove':mat('Mechanic_Glove','#374344',roughness=.9,texture=False),
    }
    blue=(
        mat('Mechanic_Blue_Overall','#274B66',.91,0,'fabric',512),
        mat('Mechanic_Blue_Shirt','#217A91',.92,0,'fabric',512),
        mat('Mechanic_Blue_Accent','#54D5E4',.89,0,texture=False),
        mat('Mechanic_Blue_Cap','#2B7394',.92,0,texture=False),
    )
    orange=(
        mat('Mechanic_Orange_Overall','#753C29',.91,0,'fabric',512),
        mat('Mechanic_Orange_Shirt','#CB5932',.92,0,'fabric',512),
        mat('Mechanic_Orange_Accent','#F2BE5D',.87,0,texture=False),
        mat('Mechanic_Orange_Cap','#C04D2E',.92,0,texture=False),
    )
    p1=make_mechanic(1,blue,B);p2=make_mechanic(2,orange,B)
    merge_parts()
    bpy.context.view_layer.update()
    out=HERE.parent.parent/'assets'/'player_models.glb'
    out.parent.mkdir(parents=True,exist_ok=True)
    export_glb(out)
    # Optional deterministic workbench visual preview (does not alter GLB).
    if '--preview' in sys.argv:
        p1.location.x=-.48;p2.location.x=.48
        scene=bpy.context.scene
        scene.render.engine='BLENDER_WORKBENCH'
        scene.display.shading.light='STUDIO'
        scene.display.shading.color_type='MATERIAL'
        scene.display.shading.show_shadows=True
        scene.display.shading.show_cavity=True
        scene.display.shading.cavity_type='BOTH'
        scene.display.shading.show_specular_highlight=True
        scene.display.shading.background_type='WORLD'
        scene.world.color=(.055,.065,.08)
        bpy.ops.object.camera_add(location=(3,5,3.8))
        cam=bpy.context.object
        cam.rotation_euler=(Vector((0,0,.92))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.type='ORTHO';cam.data.ortho_scale=2.65
        scene.camera=cam
        scene.render.resolution_x=900;scene.render.resolution_y=900;scene.render.resolution_percentage=100
        scene.render.filepath='/tmp/dvoj-player-preview.png'
        bpy.ops.render.render(write_still=True)
