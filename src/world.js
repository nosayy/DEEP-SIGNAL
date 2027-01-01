import * as T from 'three';
import {loc,collisionBoxes} from './simulation.js';
const V=(x,y,z)=>new T.Vector3(x,y,z), C=(hex)=>new T.Color(hex);
let seed=420;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function texture(base,color,scale=3){let c=document.createElement('canvas');c.width=c.height=256;let g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,256,256);for(let i=0;i<6800;i++){g.globalAlpha=.05+rand()*.21;g.fillStyle=rand()<.52?color:'#131e21';g.fillRect(rand()*256,rand()*256,1+rand()*scale,1+rand()*scale)}g.globalAlpha=1;let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
function mat(c,metal=.12,rough=.72,tex=null){return new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,map:tex})}
function glow(c,i=1){return new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.5})}
function mesh(g,geo,m,x=0,y=0,z=0){let a=new T.Mesh(geo,m);a.position.set(x,y,z);g.add(a);return a}
function box(g,w,h,d,m,x=0,y=0,z=0){return mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z)}
function sphere(g,r,m,x=0,y=0,z=0){return mesh(g,new T.SphereGeometry(r,20,12),m,x,y,z)}
function cyl(g,r,h,m,x=0,y=0,z=0,r2=r,n=16){return mesh(g,new T.CylinderGeometry(r,r2,h,n),m,x,y,z)}
function torus(g,r,t,m,x=0,y=0,z=0){return mesh(g,new T.TorusGeometry(r,t,8,32),m,x,y,z)}
function pipe(g,a,b,r,m){let d=b.clone().sub(a);let q=cyl(g,r,d.length(),m,...a.clone().lerp(b,.5).toArray());q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return q}
function group(g,x=0,y=0,z=0){let a=new T.Group();a.position.set(x,y,z);g.add(a);return a}
function label(g,text,w,h,x,y,z,fg='#aeefff',bg='#122b36'){let c=document.createElement('canvas');c.width=512;c.height=128;let q=c.getContext('2d');q.fillStyle=bg;q.fillRect(0,0,512,128);q.strokeStyle=fg;q.lineWidth=4;q.strokeRect(6,6,500,116);q.fillStyle=fg;q.font='bold 54px sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(text,256,64);let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z)}
const quality={low:{ratio:1,fog:.065,particles:160,kelp:70},balanced:{ratio:1.35,fog:.047,particles:320,kelp:120},high:{ratio:1.65,fog:.039,particles:500,kelp:170}};
export class DiveWorld{
 constructor(canvas,profile='balanced'){seed=777;this.canvas=canvas;this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(68,1,.08,135);this.camera.rotation.order='YXZ';this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;this.renderer.outputColorSpace=T.SRGBColorSpace;this.scene.background=C('#123c52');this.scene.fog=new T.FogExp2('#123c52',.047);this.scene.add(this.camera);
  this.scene.add(new T.HemisphereLight('#a3e4ee','#103e43',1.45));let sun=new T.DirectionalLight('#b8e4ed',2.4);sun.position.set(-15,30,10);this.scene.add(sun);
  this.root=group(this.scene);this.build();this.light=new T.SpotLight('#d9f9ff',16,23,Math.PI/6,.56,1.3);this.light.position.set(.13,-.10,.03);this.light.target.position.set(.12,-.07,-8);this.camera.add(this.light,this.light.target);
  this.firstPerson();this.setQuality(profile);this.resize();window.addEventListener('resize',()=>this.resize());
 }
 setQuality(p){this.profile=quality[p]?p:'balanced';let q=quality[this.profile];this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,q.ratio));this.scene.fog.density=q.fog;this.dust.geometry.setDrawRange(0,q.particles);this.kelp.count=q.kelp;this.resize()}
 resize(){const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false)}
 build(){const r=this.root;const sand=mat('#8d9f96',0,.94,texture('#9aafa0','#c1cbb1',4));sand.map.repeat.set(28,38);
  sand.onBeforeCompile=shader=>{shader.uniforms.diveTime={value:0};this.caustics=shader.uniforms.diveTime;shader.fragmentShader='uniform float diveTime;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec2 p=vMapUv*4.;float a=sin(p.x*3.1+sin(p.y*2.7+diveTime*.25)*1.6+diveTime*.20);float b=sin(p.y*3.4+sin(p.x*2.3-diveTime*.19)*1.8);float c=pow(1.-abs(a*b),12.);diffuseColor.rgb*=.78+c*.29;');};
  let floor=new T.PlaneGeometry(66,104,64,96);let pos=floor.attributes.position;for(let i=0;i<pos.count;i++){let x=pos.getX(i),z=pos.getY(i);pos.setZ(i,.10*Math.sin(x*.45+z*.10)+.11*Math.sin(z*.39)+rand()*.10)}floor.computeVertexNormals();let seabed=mesh(r,floor,sand,0,.2,-23);seabed.rotation.x=-Math.PI/2;
  const rock=mat('#536d68',.04,.96,texture('#7a8a82','#b5a68e',5));let rockGeo=new T.IcosahedronGeometry(1,1);const rockMesh=new T.InstancedMesh(rockGeo,rock,150);let dummy=new T.Object3D();for(let i=0;i<150;i++){let sign=i%2?1:-1;let x=sign*(11+rand()*13),z=-58+rand()*68,y=.5+rand()*1.5;dummy.position.set(x,y,z);dummy.scale.set(1.0+rand()*3.4,.7+rand()*2.2,1.4+rand()*3.0);dummy.rotation.set(rand(),rand()*6.28,rand()*.5);dummy.updateMatrix();rockMesh.setMatrixAt(i,dummy.matrix);rockMesh.setColorAt(i,C(i%3?'#a1a99e':'#727d74'))}r.add(rockMesh);
  const kgeo=new T.PlaneGeometry(.5,3.8,2,12);let kp=kgeo.attributes.position;for(let i=0;i<kp.count;i++){let y=kp.getY(i)+1.9;kp.setX(i,kp.getX(i)*(1-y/5)+.2*Math.sin(y*2));kp.setY(i,y);kp.setZ(i,.22*Math.sin(y*1.6))}kgeo.computeVertexNormals();
  const kmat=new T.MeshStandardMaterial({color:'#3c9b80',roughness:.92,side:T.DoubleSide});
  kmat.onBeforeCompile=s=>{s.uniforms.diveTime={value:0};this.kelpTime=s.uniforms.diveTime;s.vertexShader='uniform float diveTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += sin(position.y*1.45+diveTime*.8+instanceMatrix[3].z*.27)*position.y*.07;')};
  this.kelp=new T.InstancedMesh(kgeo,kmat,170);for(let i=0;i<170;i++){let sign=i%2?1:-1;dummy.position.set(sign*(8+rand()*14),.3,-59+rand()*70);let scale=.6+rand()*1.2;dummy.scale.set(scale,scale,scale);dummy.rotation.set(0,rand()*6.28,0);dummy.updateMatrix();this.kelp.setMatrixAt(i,dummy.matrix);this.kelp.setColorAt(i,C(i%2?'#79aa81':'#478d77'))}r.add(this.kelp);
  const shaftMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{color:{value:C('#71d8e6')}},vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 color; varying vec3 n; varying vec3 v; void main(){float a=pow(abs(dot(normalize(n),normalize(v))),2.8)*.036;gl_FragColor=vec4(color,a);}'});
  for(let i=0;i<5;i++){let a=mesh(r,new T.CylinderGeometry(.6,5.3,25,24,1,true),shaftMat,-12+i*6,13,-12-i*5);a.rotation.z=.23;}
  let dustPos=[];for(let i=0;i<500;i++)dustPos.push(-23+rand()*46,1+rand()*16,-65+rand()*80);let dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(dustPos,3));this.dust=new T.Points(dg,new T.PointsMaterial({color:'#a7e4ea',size:.047,opacity:.37,transparent:true,depthWrite:false}));r.add(this.dust);
  this.fish=new T.InstancedMesh(new T.ConeGeometry(.15,.55,6),mat('#6a9c9b',.2,.65),28);r.add(this.fish);this.fishSeeds=Array.from({length:28},()=>[rand()*5,rand()*2,rand()*5,rand()*6.28]);
  const hull=mat('#667c76',.58,.72,texture('#b4b1a2','#76583d',6)),dark=mat('#263e43',.64,.64),steel=mat('#829a98',.75,.48),rust=mat('#916148',.34,.83,texture('#8b6956','#be7950',6)),gold=mat('#c7a360',.4,.56),yellow=mat('#b9a13f',.42,.61),rubber=mat('#23343a',.08,.88);this.mats={dark,steel,gold,yellow,rust,rubber};
  const green=glow('#5bf1bb',2.4),orange=glow('#ffb15e',2.1),blue=glow('#70d3f0',2.1),red=glow('#f0635e',1.6);
  collisionBoxes.forEach((b,i)=>{let p=V((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,(b.min.z+b.max.z)/2);box(r,b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z,i<5?hull:(i>13?dark:rust),...p.toArray())});
  const sub=group(r,0,0,7);
  for(let z of [-3.6,-.9,1.9,3.7]){let a=torus(sub,3.75,.11,steel,0,3.35,z);a.scale.y=.68;}
  for(let x of [-3.45,3.45]){box(sub,.34,.08,6.6,yellow,x,1.2,.0);pipe(sub,V(x,5.1,-3.6),V(x,5.1,3.7),.12,gold);for(let z of [-2.7,0,2.7]){let p=box(sub,.28,1.03,1.25,dark,x,3.1,z);p.rotation.y=Math.PI/2;box(sub,.25,.12,1.12,blue,x-(Math.sign(x)*.25),3.7,z)}}
  box(sub,5.1,.10,6.8,dark,0,1.11,0);for(let z=-2.6;z<3.0;z+=.54)box(sub,4.7,.018,.032,steel,0,1.18,z);
  for(let x of [-2.3,2.3]){box(sub,1.35,.78,.85,steel,x,2.0,3.3);box(sub,1.16,.52,.06,dark,x,2.48,2.82);for(let i=0;i<4;i++){box(sub,.17,.10,.03,i%2?green:orange,x-.36+i*.24,2.52,2.77)}}
  label(sub,'NEREID / EXPEDITION',3.65,.72,0,4.7,3.76);
  const rack=group(r,0,1.2,loc.rack.z);box(rack,2.5,.20,1.1,yellow,0,.1,0);for(let x of [-1.13,1.13])box(rack,.13,1.1,.13,steel,x,.64,0);for(let x of [-1.14,1.14])box(rack,.13,.09,.65,green,x,1.19,0);
  let baseLight=new T.PointLight('#86e9ec',24,12,1.5);baseLight.position.set(0,4.8,7.4);r.add(baseLight);
  for(let x of [-4.6,4.6]){let a=cyl(sub,.84,7.1,yellow,x,3.1,.3);a.rotation.x=Math.PI/2;for(let z of [-3.35,3.95])sphere(sub,.84,dark,x,3.1,z).scale.set(1,1,.45);torus(sub,.68,.09,steel,x,3.1,3.98)}
  let ship=group(r,0,0,-42.5);
  for(let z of [-9,-5,-1,3,7,10.4]){for(let x of [-5.29,5.29])box(ship,.21,6.4,.14,steel,x,3.8,z);pipe(ship,V(-5.3,7.7,z),V(5.3,7.7,z),.16,steel)}
  for(let side of [-1,1]){for(let y of [2.4,4.8,6.55])pipe(ship,V(side*5.36,y,-10),V(side*5.36,y,10),.075,dark);for(let z of [-7,-2,3,7]){let ring=torus(ship,.50,.09,steel,side*5.54,4.45,z);ring.rotation.y=Math.PI/2;let d=cyl(ship,.43,.07,dark,side*5.6,4.45,z);d.rotation.z=Math.PI/2}}
  for(let x of [-3.4,3.4]){box(ship,2.2,.06,18.3,dark,x,1.14,0);for(let z=-8;z<=8;z+=1.2)box(ship,.028,.025,1.0,steel,x,1.19,z)}
  for(let x of [-4.5,4.5]){pipe(ship,V(x,6.5,-9),V(x,6.5,9),.12,gold);for(let z of [-8,-2,4,8]){let a=torus(ship,.17,.04,steel,x,6.5,z);a.rotation.x=Math.PI/2;box(ship,.5,.16,.41,blue,x,6.87,z)}}
  for(let [x,z] of [[-3.1,-38.7],[3.1,-41.7]]){for(let y of [1.8,2.5,3.2])box(r,1.62,.10,.12,steel,x,y,z+.45);for(let i=0;i<4;i++)sphere(r,.066,i%2?orange:red,x-.55+i*.35,3.4,z+.54);}
  for(let i=0;i<14;i++){let z=-33.3-i*1.28;let xy=i%2?-4.1:4.1;box(r,.42,.45,.33,dark,xy,1.33,z)}
  for(let i=0;i<14;i++){let x=(i%2?1:-1)*(2.9+rand()*1.4),z=-35-rand()*14;let a=box(r,.2+rand()*.33,.12+rand()*.19,.28+rand()*.5,rust,x,1.25,z);a.rotation.y=rand()*6.28}
  const gate=group(r,0,0,-32.12);this.gate=gate;box(gate,3.2,4.72,.35,steel,0,3.48,0);for(let x of [-1.17,1.17])box(gate,.18,4.5,.10,yellow,x,3.48,.24);for(let y of [2.0,3.48,5.10])box(gate,2.8,.10,.10,dark,0,y,.24);
  for(let x of [-1.82,1.82])box(r,.27,5.3,.48,steel,x,3.35,-31.97);box(r,3.97,.30,.48,steel,0,6.12,-31.97);label(r,'WRECK / S-17',3.8,.60,0,6.72,-31.7);
  this.valves=[];for(let i=0;i<2;i++){let p=loc['valve'+i],v=group(r,p.x,p.y,p.z);box(v,1.02,1.30,.30,dark,0,0,-.17);const wheel=group(v,0,0,.09);torus(wheel,.33,.06,i?orange:blue);for(let a of [0,Math.PI/3,Math.PI*2/3]){let d=box(wheel,.57,.055,.07,steel,0,0,0);d.rotation.z=a}cyl(wheel,.09,.11,steel).rotation.x=Math.PI/2;let indicator=box(v,.65,.16,.11,red,0,.58,.12);label(v,i?'VALVE B':'VALVE A',.94,.26,0,-.57,.14);this.valves.push({wheel,indicator})}
  this.green=green;this.red=red;
  for(let z of [-5,-16,-26]){let b=group(r,0,.35,z);cyl(b,.20,1.7,yellow,0,.96,0);sphere(b,.23,blue,0,1.88,0);torus(b,.27,.055,steel,0,1.88,0).rotation.x=Math.PI/2;}
  let wlight=new T.PointLight('#55bac8',30,20,1.45);wlight.position.set(0,5.8,-29);r.add(wlight);let inside=new T.PointLight('#72c4c7',19,14,1.4);inside.position.set(0,5.5,-43.0);r.add(inside);
  let q=group(r,loc.recorder.x,loc.recorder.y,loc.recorder.z);this.recorder=q;
  let c=cyl(q,.35,1.4,gold,0,0,0,.35,24);c.rotation.z=Math.PI/2;for(let x of [-.7,.7]){let a=cyl(q,.38,.16,dark,x,0,0);a.rotation.z=Math.PI/2;a=torus(q,.30,.065,steel,x*1.32,0,0);a.rotation.y=Math.PI/2;}
  for(let x of [-.47,.47])pipe(q,V(x,.32,-.22),V(x,.32,.22),.05,dark);
  box(q,.41,.13,.16,green,0,.35,0);label(q,'DATA',.5,.19,0,.10,.357);
  this.partner=this.diver(r);
 }
 diver(r){let g=group(r);const s=this.mats;const suit=mat('#344e58',.12,.8),joint=mat('#182e3a',.12,.85),glass=mat('#1e768f',.65,.24),reflect=glow('#d6e5e5',.25);let body=group(g,0,0,0);let chest=sphere(body,.29,suit,0,0,0);chest.scale.set(1.10,1.43,.68);box(body,.43,.56,.11,s.yellow,0,.02,-.16);sphere(body,.23,joint,0,.49,0);let visor=sphere(body,.203,glass,0,.51,-.115);visor.scale.set(1,.8,.69);torus(body,.17,.035,s.steel,0,.51,-.18);for(let x of [-.13,.13]){cyl(body,.11,.73,s.yellow,x,.03,.24,.11,16);cyl(body,.123,.08,s.dark,x,.30,.24);cyl(body,.123,.08,s.dark,x,-.28,.24)}
 const legs=[];for(let side of [-1,1]){let leg=group(body,side*.13,-.31,0);pipe(leg,V(0,0,0),V(side*.02,-.37,.06),.105,suit);let calf=group(leg,side*.02,-.37,.06);pipe(calf,V(0,0,0),V(0,-.35,.03),.088,joint);box(calf,.18,.08,.37,s.yellow,0,-.38,-.13);legs.push(leg)}
 let arms=[];for(let side of [-1,1]){let arm=group(body,side*.29,.16,0);pipe(arm,V(0,0,0),V(side*.12,-.19,-.13),.082,suit);pipe(arm,V(side*.12,-.19,-.13),V(side*.10,-.27,-.32),.072,joint);sphere(arm,.078,joint,side*.10,-.27,-.32);arms.push(arm)}
 sphere(body,.048,reflect,0,.67,0);let lamp=new T.PointLight('#83d9ec',1.8,4,2);lamp.position.set(.24,.26,-.45);g.add(lamp);return {g,body,legs,arms,lamp}}
 firstPerson(){let c=this.camera,s=this.mats;let h=group(c,.35,-.35,-.69);let sleeve=mat('#2a4858',.13,.8);pipe(h,V(.12,-.25,.25),V(.03,-.05,-.03),.105,sleeve);let torch=cyl(h,.085,.38,s.dark,0,.035,-.08);torch.rotation.x=Math.PI/2;torus(h,.083,.012,s.steel,0,.035,-.27);let lens=cyl(h,.068,.025,glow('#bcf7ff',1.4),0,.035,-.27);lens.rotation.x=Math.PI/2;this.fp=h;}
 update(s,id,control,time,dt){let p=s.players[id];if(!p)return;this.camera.position.set(p.x,p.y+.13,p.z);this.camera.rotation.y=control.yaw;this.camera.rotation.x=control.pitch;this.light.intensity=p.light?16:0;this.fp.rotation.z=.04*Math.sin(time*1.7);this.fp.position.y=-.35+.018*Math.sin(time*2.2);
 this.gate.position.y=T.MathUtils.lerp(this.gate.position.y,s.doorOpen?5.0:0,Math.min(1,dt*3));for(let i=0;i<2;i++){let v=this.valves[i];v.wheel.rotation.z=T.MathUtils.lerp(v.wheel.rotation.z,s.doorOpen||s.valves[i]?Math.PI:0,Math.min(1,dt*4));v.indicator.material=s.doorOpen||s.valves[i]?this.green:this.red}
 this.recorder.visible=!s.recorder.delivered;this.recorder.position.lerp(V(s.recorder.x,s.recorder.y,s.recorder.z),Math.min(1,dt*14));let other=s.players[id==='p1'?'p2':'p1'];let a=this.partner;a.g.visible=!!(other&&other.connected);if(a.g.visible){a.g.position.lerp(V(other.x,other.y-.14,other.z),Math.min(1,dt*12));a.g.rotation.y=other.yaw;a.body.rotation.x=Math.PI*.22+other.pitch*.28;for(let i=0;i<2;i++){a.legs[i].rotation.x=Math.sin(time*5+i*Math.PI)*.34;a.arms[i].rotation.x=.12*Math.sin(time*3+i*Math.PI)}a.lamp.intensity=other.light?2.1:0;if(other.down)a.body.rotation.z=Math.PI*.45;else a.body.rotation.z=0}
 if(this.caustics)this.caustics.value=time;if(this.kelpTime)this.kelpTime.value=time;this.dust.position.y=Math.sin(time*.19)*.26;let d=new T.Object3D();for(let i=0;i<this.fishSeeds.length;i++){let a=this.fishSeeds[i];d.position.set(7+Math.sin(time*.26+a[3])*(6+a[0]),5+a[1]+Math.sin(time*.6+a[3])*.20,-16+a[2]+Math.cos(time*.26+a[3])*7);d.rotation.set(0,-time*.26-a[3],Math.PI/2);d.updateMatrix();this.fish.setMatrixAt(i,d.matrix)}this.fish.instanceMatrix.needsUpdate=true;
 this.renderer.render(this.scene,this.camera)}
}
