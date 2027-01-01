"""Shared Blender 4.3 material pipeline. Procedural surface detail is rasterized
inside Blender Python into embedded JPEG image textures, never unsupported noise nodes.
ORM is packed G=roughness, B=metalness. Geometry and colors are original.
"""
import bpy, math, os, tempfile, hashlib
import numpy as np
from pathlib import Path
_DIR=Path(tempfile.mkdtemp(prefix="dvoj_pbr_"))
_CACHE={}
_MATS={}
def _rgb(c):
    if isinstance(c,str):
        c=c.lstrip('#'); return tuple(int(c[i:i+2],16)/255 for i in (0,2,4))
    return tuple(c[:3])
def _noise(kind,n):
    r=np.random.default_rng(int(hashlib.sha256(kind.encode()).hexdigest()[:8],16))
    y,x=np.mgrid[0:n,0:n]/n
    fine=r.normal(0,1,(n,n)).astype(np.float32)
    wave=np.zeros_like(fine)
    for k in (3,7,17,37):wave+=np.sin((x*(k+1)+y*(k-1))*math.tau+r.random()*math.tau)*(.9/k)**.40
    noise=.45*wave+.22*fine
    if kind=='concrete':
        seams=np.maximum(np.exp(-((x-.5)*n/1.6)**2),np.exp(-((y-.5)*n/1.6)**2))
        h=noise*.17-seams*.7; shade=1+noise*.11-seams*.24
    elif kind in ('metal','brushed','brake'):
        scratch=(np.sin(y*n*1.6+r.normal(0,.14,(n,n)))+.25*fine)
        h=scratch*.06+noise*.1;shade=1+scratch*.055+noise*.08
    elif kind in ('rubber','tire'):
        tread=np.exp(-((np.sin((x+y*.22)*math.tau*10))*4)**2)*.75 + np.exp(-((np.sin(y*math.tau*7))*5)**2)*.24
        h=noise*.08-tread*.5; shade=1+noise*.065-tread*.13
    elif kind in ('rust','rusty'):
        rust=np.clip((wave-.1)*1.5,0,1);h=noise*.25+rust*.42;shade=1+noise*.17-rust*.32
    elif kind=='fabric':
        thread=np.sin(x*n*.7)*np.sin(y*n*.7);h=thread*.09+noise*.08;shade=1+thread*.025+noise*.065
    elif kind=='wood':
        grain=np.sin((y*25+.4*np.sin(x*9))*math.tau);h=grain*.1+noise*.08;shade=1+grain*.115+noise*.07
    elif kind=='paint':
        h=noise*.015;shade=1+noise*.026
    else:
        h=noise*.07;shade=1+noise*.06
    return h.astype(np.float32),shade.astype(np.float32),noise.astype(np.float32)
def _image(key,arr,noncolor=False):
    if key in _CACHE:return _CACHE[key]
    n=arr.shape[0]; a=np.ones((n,n,4),dtype=np.float32);a[:,:,:3]=np.clip(arr,0,1)
    name=hashlib.sha256(str(key).encode()).hexdigest()[:14]
    im=bpy.data.images.new(name,width=n,height=n,alpha=False); im.colorspace_settings.name='Non-Color' if noncolor else 'sRGB'
    im.pixels.foreach_set(a.ravel());im.filepath_raw=str(_DIR/(name+'.jpg'));im.file_format='JPEG';im.save();im.pack()
    _CACHE[key]=im;return im
def material(name,color,roughness=.7,metallic=0.,kind='generic',size=512,coat=0.,coat_roughness=.05,emission=0.,alpha=1.,texture=True,**kwargs):
    # Aliases accepted for concise geometry scripts.
    roughness=kwargs.get('rough',roughness);metallic=kwargs.get('metal',metallic);kind=kwargs.get('style',kind);size=kwargs.get('res',size)
    col=_rgb(color)
    if name in _MATS:return _MATS[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*col,alpha)
    nd=m.node_tree.nodes;ln=m.node_tree.links; p=nd.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=roughness;p.inputs['Metallic'].default_value=metallic
    p.inputs['Coat Weight'].default_value=coat
    if coat>0:p.inputs['Coat Roughness'].default_value=coat_roughness
    p.inputs['Alpha'].default_value=alpha
    if alpha<1:m.surface_render_method='DITHERED'
    def tex(im):
        t=nd.new('ShaderNodeTexImage');t.image=im;t.interpolation='Linear';return t
    if texture:
        n=int(size); h,shade,noise=_noise(kind,n)
        arr=np.ones((n,n,3),dtype=np.float32)*np.array(col,dtype=np.float32)*shade[:,:,None]
        if kind in ('rust','rusty'):
            mask=np.clip((1-shade)*2.1,0,.70)[...,None];arr=arr*(1-mask)+np.array([.40,.17,.075],np.float32)*mask
        b=tex(_image(('base',kind,n,col),arr));ln.new(b.outputs['Color'],p.inputs['Base Color'])
        dy,dx=np.gradient(h);norm=np.stack([-dx*1.8,-dy*1.8,np.ones_like(h)],axis=2);norm/=np.linalg.norm(norm,axis=2,keepdims=True)
        a=tex(_image(('normal',kind,n),norm*.5+.5,True));normal=nd.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.65;ln.new(a.outputs['Color'],normal.inputs['Color']);ln.new(normal.outputs['Normal'],p.inputs['Normal'])
        orm=np.ones((n,n,3),dtype=np.float32);orm[:,:,1]=np.clip(roughness+noise*.025,0,1);orm[:,:,2]=metallic
        o=tex(_image(('orm',kind,n,roughness,metallic),orm,True));sep=nd.new('ShaderNodeSeparateColor');ln.new(o.outputs['Color'],sep.inputs['Color']);ln.new(sep.outputs['Green'],p.inputs['Roughness']);ln.new(sep.outputs['Blue'],p.inputs['Metallic'])
    if emission:
        p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emission
        if texture:ln.new(b.outputs['Color'],p.inputs['Emission Color'])
    _MATS[name]=m;return m
mat=material
def reset():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def export_glb(filepath):
    bpy.ops.export_scene.gltf(filepath=str(filepath),export_format='GLB',export_image_format='AUTO',export_jpeg_quality=85,export_yup=True,export_apply=True,export_texcoords=True,export_normals=True,export_materials='EXPORT',export_animations=False)
