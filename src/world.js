import * as T from 'three';
import {loc,collisionBoxes,BASE_SHIFT,WRECK_SHIFT,REEF_ROCKS} from './simulation.js?v=050';
import {MODULE_TYPES,modules,powerMap,habitatAt} from './building.js?v=050';
import {RESOURCE_NODES,nodeAvailable,FISH_COUNT,fishPosition,fishAvailable,floorAltitude,depthAt} from './survival.js?v=050';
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
  this.hemi=new T.HemisphereLight('#a3e4ee','#103e43',1.45);this.scene.add(this.hemi);this.sun=new T.DirectionalLight('#b8e4ed',2.4);this.sun.position.set(-15,30,10);this.scene.add(this.sun);this.shallowColor=C('#24687a');this.legacyColor=C('#123c52');this.deepColor=C('#010812');
  this.root=group(this.scene);this.build();this.initBuilding();this.configureLayout(true);this.light=new T.SpotLight('#d9f9ff',16,23,Math.PI/6,.56,1.3);this.light.position.set(.13,-.10,.03);this.light.target.position.set(.12,-.07,-8);this.camera.add(this.light,this.light.target);
  this.firstPerson();this.setQuality(profile);this.resize();window.addEventListener('resize',()=>this.resize());
 }
 setQuality(p){this.profile=quality[p]?p:'balanced';let q=quality[this.profile];this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,q.ratio));this.scene.fog.density=q.fog;this.dust.geometry.setDrawRange(0,q.particles);this.kelp.count=q.kelp;this.resize()}
 resize(){const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false)}
 build(){const r=this.root;this.terrainInstances=[];const sand=mat('#8d9f96',0,.94,texture('#9aafa0','#c1cbb1',4));sand.map.repeat.set(28,38);
  sand.onBeforeCompile=shader=>{shader.uniforms.diveTime={value:0};this.caustics=shader.uniforms.diveTime;shader.fragmentShader='uniform float diveTime;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec2 p=vMapUv*4.;float a=sin(p.x*3.1+sin(p.y*2.7+diveTime*.25)*1.6+diveTime*.20);float b=sin(p.y*3.4+sin(p.x*2.3-diveTime*.19)*1.8);float c=pow(1.-abs(a*b),12.);diffuseColor.rgb*=.78+c*.29;');};
  const makeFloor=survival=>{let floor=new T.PlaneGeometry(66,104,64,96);let pos=floor.attributes.position;for(let i=0;i<pos.count;i++){let x=pos.getX(i),z=pos.getY(i);pos.setZ(i,floorAltitude(x,-z-23,survival)+.10*Math.sin(x*.45+z*.10)+.11*Math.sin(z*.39)+.04*Math.sin(x*5.2+z*2.7))}floor.computeVertexNormals();let seabed=mesh(r,floor,sand,0,.2,-23);seabed.rotation.x=-Math.PI/2;return seabed};
  this.terrainSurvival=makeFloor(true);this.terrainTutorial=makeFloor(false);
  const rock=mat('#536d68',.04,.96,texture('#7a8a82','#b5a68e',5));let rockGeo=new T.IcosahedronGeometry(1,1);const rockMesh=new T.InstancedMesh(rockGeo,rock,150),rockPositions=[];let dummy=new T.Object3D();for(let i=0;i<150;i++){let sign=i%2?1:-1;let x=sign*(11+rand()*13),z=-58+rand()*68,y=.5+rand()*1.5;if(x<0&&z<-35)z=-31+rand()*38;for(let attempt=0;attempt<8&&RESOURCE_NODES.some(n=>Math.hypot(n.x-x,n.z-z)<4.5);attempt++){z=-57+rand()*66;if(x<0&&z<-35)z=-31+rand()*38;}rockPositions.push([x,z,y]);dummy.position.set(x,floorAltitude(x,z)+y,z);dummy.scale.set(1.0+rand()*3.4,.7+rand()*2.2,1.4+rand()*3.0);dummy.rotation.set(rand(),rand()*6.28,rand()*.5);dummy.updateMatrix();rockMesh.setMatrixAt(i,dummy.matrix);rockMesh.setColorAt(i,C(i%3?'#a1a99e':'#727d74'))}r.add(rockMesh);this.terrainInstances.push({mesh:rockMesh,positions:rockPositions});
  const kgeo=new T.PlaneGeometry(.5,3.8,2,12);let kp=kgeo.attributes.position;for(let i=0;i<kp.count;i++){let y=kp.getY(i)+1.9;kp.setX(i,kp.getX(i)*(1-y/5)+.2*Math.sin(y*2));kp.setY(i,y);kp.setZ(i,.22*Math.sin(y*1.6))}kgeo.computeVertexNormals();
  const kmat=new T.MeshStandardMaterial({color:'#3c9b80',roughness:.92,side:T.DoubleSide});
  kmat.onBeforeCompile=s=>{s.uniforms.diveTime={value:0};this.kelpTime=s.uniforms.diveTime;s.vertexShader='uniform float diveTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += sin(position.y*1.45+diveTime*.8+instanceMatrix[3].z*.27)*position.y*.07;')};
  this.kelp=new T.InstancedMesh(kgeo,kmat,170);const kelpPositions=[];for(let i=0;i<170;i++){let sign=i%2?1:-1;let x=sign*(8+rand()*14),z=-59+rand()*70;if(x<0&&z<-35)z=-31+rand()*38;if(floorAltitude(x,z)<-6)z=-5+rand()*14;kelpPositions.push([x,z,.3]);dummy.position.set(x,floorAltitude(x,z)+.3,z);let scale=.6+rand()*1.2;dummy.scale.set(scale,scale,scale);dummy.rotation.set(0,rand()*6.28,0);dummy.updateMatrix();this.kelp.setMatrixAt(i,dummy.matrix);this.kelp.setColorAt(i,C(i%2?'#79aa81':'#478d77'))}r.add(this.kelp);this.terrainInstances.push({mesh:this.kelp,positions:kelpPositions});
  const shaftMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{color:{value:C('#71d8e6')}},vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 color; varying vec3 n; varying vec3 v; void main(){float a=pow(abs(dot(normalize(n),normalize(v))),2.8)*.036;gl_FragColor=vec4(color,a);}'});
  for(let i=0;i<5;i++){let a=mesh(r,new T.CylinderGeometry(.6,5.3,38,24,1,true),shaftMat,-12+i*6,22,-12-i*5);a.rotation.z=.23;}
  let dustPos=[];for(let i=0;i<500;i++)dustPos.push(-23+rand()*46,1+rand()*39,-65+rand()*80);let dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(dustPos,3));this.dust=new T.Points(dg,new T.PointsMaterial({color:'#a7e4ea',size:.047,opacity:.37,transparent:true,depthWrite:false}));r.add(this.dust);
  this.fish=new T.InstancedMesh(new T.ConeGeometry(.15,.55,6),mat('#6a9c9b',.2,.65),28);r.add(this.fish);this.fishSeeds=Array.from({length:28},()=>[rand()*5,rand()*2,rand()*5,rand()*6.28]);
  const hull=mat('#667c76',.58,.72,texture('#b4b1a2','#76583d',6)),dark=mat('#263e43',.64,.64),steel=mat('#829a98',.75,.48),rust=mat('#916148',.34,.83,texture('#8b6956','#be7950',6)),gold=mat('#c7a360',.4,.56),yellow=mat('#b9a13f',.42,.61),rubber=mat('#23343a',.08,.88);this.mats={dark,steel,gold,yellow,rust,rubber};
  const green=glow('#5bf1bb',2.4),orange=glow('#ffb15e',2.1),blue=glow('#70d3f0',2.1),red=glow('#f0635e',1.6);
  const wr=this.wreckRoot=group(r),br=this.baseRoot=group(r);this.baseWalls=[];this.baseHull=hull;this.podHull=mat('#d4d6c5',.25,.62,texture('#ddd9c5','#aeb6b1',4));
  collisionBoxes.forEach((b,i)=>{let p=V((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,(b.min.z+b.max.z)/2);const wall=box(i<5?br:wr,b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z,i<5?hull:(i>13?dark:rust),...p.toArray());if(i<5)this.baseWalls.push(wall)});
  const sub=group(br,0,0,7);
  for(let z of [-3.6,-.9,1.9,3.7]){let a=torus(sub,3.75,.11,steel,0,3.35,z);a.scale.y=.68;}
  for(let x of [-3.45,3.45]){box(sub,.34,.08,6.6,yellow,x,1.2,.0);pipe(sub,V(x,5.1,-3.6),V(x,5.1,3.7),.12,gold);for(let z of [-2.7,0,2.7]){let p=box(sub,.28,1.03,1.25,dark,x,3.1,z);p.rotation.y=Math.PI/2;box(sub,.25,.12,1.12,blue,x-(Math.sign(x)*.25),3.7,z)}}
  box(sub,5.1,.10,6.8,dark,0,1.11,0);for(let z=-2.6;z<3.0;z+=.54)box(sub,4.7,.018,.032,steel,0,1.18,z);
  for(let x of [-2.3,2.3]){box(sub,1.35,.78,.85,steel,x,2.0,3.3);box(sub,1.16,.52,.06,dark,x,2.48,2.82);for(let i=0;i<4;i++){box(sub,.17,.10,.03,i%2?green:orange,x-.36+i*.24,2.52,2.77)}}
  label(sub,'NEREID / EXPEDITION',3.65,.72,0,4.7,3.76);
  const rack=group(br,0,1.2,loc.rack.z);box(rack,2.5,.20,1.1,yellow,0,.1,0);for(let x of [-1.13,1.13])box(rack,.13,1.1,.13,steel,x,.64,0);for(let x of [-1.14,1.14])box(rack,.13,.09,.65,green,x,1.19,0);
  let baseLight=new T.PointLight('#86e9ec',24,12,1.5);baseLight.position.set(0,4.8,7.4);br.add(baseLight);
  for(let x of [-4.6,4.6]){let a=cyl(sub,.84,7.1,yellow,x,3.1,.3);a.rotation.x=Math.PI/2;for(let z of [-3.35,3.95])sphere(sub,.84,dark,x,3.1,z).scale.set(1,1,.45);torus(sub,.68,.09,steel,x,3.1,3.98)}
  this.podExtras=group(sub);
  const rescueOrange=mat('#e4a95c',.23,.59);
  for(let side of [-1,1]){
    let float=cyl(this.podExtras,.66,6.6,rescueOrange,side*4.4,4,.1,.66,24);float.rotation.x=Math.PI/2;
    for(const z of [-3.2,3.4])sphere(this.podExtras,.66,rescueOrange,side*4.4,4,z).scale.set(1,1,.65);
  }
  for(const z of [-3.4,-1.0,1.4,3.6]){let ring=torus(this.podExtras,3.85,.17,rescueOrange,0,3.35,z);ring.scale.y=.74}
  let upper=cyl(this.podExtras,.2,.9,steel,0,6.2,1.9);sphere(this.podExtras,.17,green,0,6.8,1.9);
  let ship=group(wr,0,0,-42.5);
  this.hullRibs=group(ship);
  for(const z of [-9,-6,-3,0,3,6,9]){const rib=torus(this.hullRibs,5.25,.125,steel,0,3.8,z);rib.scale.y=.74}
  for(let side of [-1,1])for(let i=0;i<5;i++){const panel=box(this.hullRibs,.12,.8,2.2,rust,side*5.31,5.1+Math.sin(i)*.45,-8+i*3.1);panel.rotation.x=(i%2?.1:-.12)}
  for(let i=0;i<5;i++){const z=-9.4+i*4.2;pipe(this.hullRibs,V(-4.3,7.15,z),V(4.3,7.15,z),.14,steel);}

  for(let z of [-9,-5,-1,3,7,10.4]){for(let x of [-5.29,5.29])box(ship,.21,6.4,.14,steel,x,3.8,z);pipe(ship,V(-5.3,7.7,z),V(5.3,7.7,z),.16,steel)}
  for(let side of [-1,1]){for(let y of [2.4,4.8,6.55])pipe(ship,V(side*5.36,y,-10),V(side*5.36,y,10),.075,dark);for(let z of [-7,-2,3,7]){let ring=torus(ship,.50,.09,steel,side*5.54,4.45,z);ring.rotation.y=Math.PI/2;let d=cyl(ship,.43,.07,dark,side*5.6,4.45,z);d.rotation.z=Math.PI/2}}
  for(let x of [-3.4,3.4]){box(ship,2.2,.06,18.3,dark,x,1.14,0);for(let z=-8;z<=8;z+=1.2)box(ship,.028,.025,1.0,steel,x,1.19,z)}
  for(let x of [-4.5,4.5]){pipe(ship,V(x,6.5,-9),V(x,6.5,9),.12,gold);for(let z of [-8,-2,4,8]){let a=torus(ship,.17,.04,steel,x,6.5,z);a.rotation.x=Math.PI/2;box(ship,.5,.16,.41,blue,x,6.87,z)}}
  for(let [x,z] of [[-3.1,-38.7],[3.1,-41.7]]){for(let y of [1.8,2.5,3.2])box(wr,1.62,.10,.12,steel,x,y,z+.45);for(let i=0;i<4;i++)sphere(wr,.066,i%2?orange:red,x-.55+i*.35,3.4,z+.54);}
  for(let i=0;i<14;i++){let z=-33.3-i*1.28;let xy=i%2?-4.1:4.1;box(wr,.42,.45,.33,dark,xy,1.33,z)}
  for(let i=0;i<14;i++){let x=(i%2?1:-1)*(2.9+rand()*1.4),z=-35-rand()*14;let a=box(wr,.2+rand()*.33,.12+rand()*.19,.28+rand()*.5,rust,x,1.25,z);a.rotation.y=rand()*6.28}
  const gate=group(wr,0,0,-32.12);this.gate=gate;box(gate,3.2,4.72,.35,steel,0,3.48,0);for(let x of [-1.17,1.17])box(gate,.18,4.5,.10,yellow,x,3.48,.24);for(let y of [2.0,3.48,5.10])box(gate,2.8,.10,.10,dark,0,y,.24);
  for(let x of [-1.82,1.82])box(wr,.27,5.3,.48,steel,x,3.35,-31.97);box(wr,3.97,.30,.48,steel,0,6.12,-31.97);label(wr,'WRECK / S-17',3.8,.60,0,6.72,-31.7);
  this.valves=[];for(let i=0;i<2;i++){let p=loc['valve'+i],v=group(wr,p.x,p.y,p.z);box(v,1.02,1.30,.30,dark,0,0,-.17);const wheel=group(v,0,0,.09);torus(wheel,.33,.06,i?orange:blue);for(let a of [0,Math.PI/3,Math.PI*2/3]){let d=box(wheel,.57,.055,.07,steel,0,0,0);d.rotation.z=a}cyl(wheel,.09,.11,steel).rotation.x=Math.PI/2;let indicator=box(v,.65,.16,.11,red,0,.58,.12);label(v,i?'VALVE B':'VALVE A',.94,.26,0,-.57,.14);this.valves.push({wheel,indicator})}
  this.green=green;this.red=red;
  this.trainingRoute=group(r);for(let z of [-5,-16,-26]){let b=group(this.trainingRoute,0,.35,z);cyl(b,.20,1.7,yellow,0,.96,0);sphere(b,.23,blue,0,1.88,0);torus(b,.27,.055,steel,0,1.88,0).rotation.x=Math.PI/2;}
  let wlight=new T.PointLight('#55bac8',30,20,1.45);wlight.position.set(0,5.8,-29);wr.add(wlight);let inside=new T.PointLight('#72c4c7',19,14,1.4);inside.position.set(0,5.5,-43.0);wr.add(inside);
  let q=group(r,loc.recorder.x,loc.recorder.y,loc.recorder.z);this.recorder=q;
  let c=cyl(q,.35,1.4,gold,0,0,0,.35,24);c.rotation.z=Math.PI/2;for(let x of [-.7,.7]){let a=cyl(q,.38,.16,dark,x,0,0);a.rotation.z=Math.PI/2;a=torus(q,.30,.065,steel,x*1.32,0,0);a.rotation.y=Math.PI/2;}
  for(let x of [-.47,.47])pipe(q,V(x,.32,-.22),V(x,.32,.22),.05,dark);
  box(q,.41,.13,.16,green,0,.35,0);label(q,'DATA',.5,.19,0,.10,.357);
  this.partner=this.diver(r);
  this.reefRoot=group(r);
  const reefMat=mat('#657d6e',.05,.94,texture('#94a48f','#c4b397',5));
  const roughGeo=new T.IcosahedronGeometry(1,2);
  for(const a of REEF_ROCKS){const m=mesh(this.reefRoot,roughGeo,reefMat,a.x,a.y+floorAltitude(a.x,a.z),a.z);m.scale.set(a.rx,a.ry,a.rz)}
  const coralMat=new T.MeshStandardMaterial({roughness:.82,metalness:0,vertexColors:false});
  const branchGeo=new T.CylinderGeometry(.065,.12,1,7);const coral=new T.InstancedMesh(branchGeo,coralMat,240);
  const colors=['#d9927d','#efb879','#c18cae','#81b7a4','#d4cda1'];let idx=0;
  const patchSites=[[-4,-3],[3.5,-5],[-5.8,-10],[5.3,-13],[-5,-19],[3.5,-26],[-8,-31],[7.2,-28]];
  for(let i=0;i<patchSites.length;i++){let [cx,cz]=patchSites[i];
    for(let j=0;j<6;j++){const x=cx+(rand()-.5)*2.1,z=cz+(rand()-.5)*2.1,y=floorAltitude(x,z)+.35;
      const h=.55+rand()*.65,root=V(x,y,z),tip=V(x+.12,h+y,z+.05);const setBranch=(a,b,color)=>{if(idx>=240)return;const d=b.clone().sub(a);dummy.position.copy(a).lerp(b,.5);dummy.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());dummy.scale.set(1,d.length(),1);dummy.updateMatrix();coral.setMatrixAt(idx,dummy.matrix);coral.setColorAt(idx,C(color));idx++;};
      const color=colors[(i+j)%colors.length];setBranch(root,tip,color);
      for(let k=0;k<4;k++){const a=root.clone().lerp(tip,.42+k*.11),angle=k*2.35+j;const b=a.clone().add(V(Math.cos(angle)*(.24+rand()*.16),.32+rand()*.25,Math.sin(angle)*(.24+rand()*.16)));setBranch(a,b,color)}
    }
  }coral.count=idx;this.reefRoot.add(coral);
  // Tall living kelp establishes a visible landmark below the floating refuge.
  const tallKelp=new T.InstancedMesh(kgeo,kmat,30);
  for(let i=0;i<30;i++){const side=i%2?1:-1,x=side*(4.4+rand()*2.9),z=2-rand()*12,scale=1.6+rand()*.95;dummy.position.set(x,floorAltitude(x,z)+.3,z);dummy.scale.set(scale*.65,scale,scale*.65);dummy.rotation.set(0,rand()*6.28,0);dummy.updateMatrix();tallKelp.setMatrixAt(i,dummy.matrix);tallKelp.setColorAt(i,C(i%2?'#a1c989':'#448e6c'))}this.reefRoot.add(tallKelp);

  this.nodes=RESOURCE_NODES.map(n=>{const g=group(r,n.x,n.y,n.z);
    const metallic=mat('#a3b4ba',.75,.65), crystal=glow('#85ebdc',.35), alloy=glow('#d6a86a',.28),geode=glow('#b283ed',1.1),ore=mat('#d6a86a',.32,.68),fiber=mat('#79a35b',.05,.86);
    if(n.material==='scrap'){for(let i=0;i<3;i++){let b=box(g,.43,.09,.19,metallic,(i-1)*.19,0,0);b.rotation.set(.22,i*.6,.22*i)}let ring=torus(g,.15,.035,rust,0,.10,0);ring.rotation.x=Math.PI/2;}
    else if(n.material==='fiber'){for(let i=0;i<5;i++){const a=mesh(g,new T.CylinderGeometry(.035,.07,.45,6),fiber,(i-2)*.08,.1,0);a.rotation.z=(i-2)*.25}}
    else if(n.material==='ore'){for(let i=0;i<3;i++){let a=mesh(g,new T.IcosahedronGeometry(.28+i*.025,1),ore,(i-1)*.22,0,0);a.scale.set(1,.7+i*.15,.8);a.rotation.set(i,.7*i,.4*i)}}
    else for(let i=0;i<3;i++){const a=mesh(g,new T.OctahedronGeometry(.23+i*.035,0),n.material==='quartz'?crystal:n.material==='geode'?geode:alloy,(i-1)*.19,.06,0);a.scale.set(.65,1.9,.65);a.rotation.z=(i-1)*.29;}
    g.visible=false;return {...n,g};});
  this.foodFish=Array.from({length:FISH_COUNT},(_,i)=>{const g=group(r),skin=mat(i%2?'#c89558':'#5cb9bc',.25,.48),fin=mat('#37767e',.12,.5);sphere(g,.21,skin).scale.set(.7,.75,1.8);const tail=mesh(g,new T.ConeGeometry(.14,.31,3),fin,0,0,.4);tail.rotation.x=Math.PI/2;for(let x of [-.11,.11])sphere(g,.036,dark,x,.045,-.26);g.visible=false;return g;});
  const surface=mesh(r,new T.PlaneGeometry(68,108),new T.MeshStandardMaterial({color:'#78d6e5',metalness:.1,roughness:.5,transparent:true,opacity:.36,side:T.DoubleSide}),0,41,-23);surface.rotation.x=Math.PI/2;

 }
 initBuilding(){
  this.moduleRoot=group(this.root);this.moduleModels=new Map();
  this.buildMats={shell:new T.MeshStandardMaterial({color:'#adc3ba',metalness:.38,roughness:.63,map:texture('#aebbb7','#cdd6cb',2),side:T.DoubleSide}),dark:this.mats.dark,steel:this.mats.steel,trim:mat('#d7a353',.43,.57),glass:new T.MeshStandardMaterial({color:'#5ccae7',transparent:true,opacity:.38,metalness:.22,roughness:.21,side:T.DoubleSide,depthWrite:false}),active:glow('#6eeed2',2.2),inactive:glow('#ef826d',.65)};
  this.previewMat=new T.MeshBasicMaterial({color:'#8bf8c7',transparent:true,opacity:.14,depthWrite:false});
  this.previewEdge=new T.LineBasicMaterial({color:'#abffe3',transparent:true,opacity:.85,depthWrite:false});
  this.previewRoot=group(this.root);this.previewRoot.visible=false;
  this.localHabitatLight=new T.PointLight('#d1ffeb',0,7,1.4);this.scene.add(this.localHabitatLight);
 }
 createModule(m){
  const g=group(this.moduleRoot,m.x,m.y,m.z),t=MODULE_TYPES[m.type],b=this.buildMats;
  let indicator=null,rotor=null;
  if(m.type==='habitat'){
   const r=t.radius,h=t.height;
   // Segmented curved shell with actual transparent panoramic sections.
   for(let i=0;i<8;i++){const arc=Math.PI/4,start=i*arc,win=i===2||i===6;
    if(win){mesh(g,new T.CylinderGeometry(r,r,1.7,8,1,true,start,arc),b.glass,0,1.55,0);
     for(const [height,y] of [[.7,.35],[.9,h-.45]])mesh(g,new T.CylinderGeometry(r,r,height,8,1,true,start,arc),b.shell,0,y,0);
    }else mesh(g,new T.CylinderGeometry(r,r,h,8,1,true,start,arc),b.shell,0,h/2,0);
   }
   cyl(g,r,.18,b.steel,0,.10,0,r,32);cyl(g,r,.20,b.shell,0,h-.10,0,r,32);
   for(const y of [.23,h-.23]){let ring=torus(g,r-.03,.10,b.trim,0,y,0);ring.rotation.x=Math.PI/2}
   for(let i=0;i<8;i++){const a=i*Math.PI/4;let c=cyl(g,.055,h-.4,b.steel,Math.cos(a)*(r-.025),h/2,Math.sin(a)*(r-.025));}
   // Pressure hatch, external ring and interior control console.
   const hatch=cyl(g,.75,.16,b.dark,0,1.57,r);hatch.rotation.x=Math.PI/2;
   torus(g,.78,.085,b.trim,0,1.57,r+.11);torus(g,.70,.04,b.steel,0,1.57,r-.12);
   box(g,.75,.11,.08,b.trim,0,.24,r-.15);indicator=box(g,.38,.15,.13,b.inactive,0,2.52,r+.05);
   const inner=group(g,0,1.3,-r+.16);box(inner,1.18,.54,.27,b.dark);box(inner,.9,.20,.04,b.active,0,.12,.17);
   for(let i=0;i<3;i++)box(inner,.11,.09,.04,b.trim,-.26+i*.26,-.12,.18);
   for(let i=0;i<4;i++){let a=i*Math.PI/2,leg=group(g,Math.cos(a)*(r-.35),0,Math.sin(a)*(r-.35));cyl(leg,.18,.17,b.steel,0,.08,0)}
   let rail=torus(g,r-.13,.035,b.steel,0,2.95,0);rail.rotation.x=Math.PI/2;
   let floorRing=torus(g,r-.22,.035,b.trim,0,.21,0);floorRing.rotation.x=Math.PI/2;
   for(let j=0;j<5;j++){const z=-1.05+j*.42;box(g,2.0,.026,.045,b.steel,0,.21,z)}
   for(let side of [-1,1]){box(g,.65,.065,.12,b.active,side*.95,3.10,0);}

  }else if(m.type==='turbine'){
   cyl(g,1.02,.15,b.steel,0,.1,0,1.02,24);cyl(g,.17,2.7,b.trim,0,1.48,0,.22,14);
   const outer=torus(g,.92,.11,b.steel,0,2.02,0);rotor=group(g,0,2.02,0);cyl(rotor,.16,.30,b.dark).rotation.x=Math.PI/2;
   for(let i=0;i<3;i++){let a=group(rotor);a.rotation.z=i*Math.PI*2/3;let blade=box(a,.23,.7,.12,b.trim,.10,.46,0);blade.rotation.z=.20;}
   indicator=box(g,.22,.12,.12,b.active,0,.48,.22);
  }else if(m.type==='purifier'){
   cyl(g,1.03,.14,b.steel,0,.1,0,1.03,20);cyl(g,.86,1.55,b.shell,0,.86,0,.86,24);
   for(const x of [-.40,.40]){let tank=cyl(g,.22,.85,b.glass,x,.95,.77);cyl(g,.25,.08,b.dark,x,.52,.77);cyl(g,.25,.08,b.steel,x,1.38,.77);}
   indicator=box(g,.43,.12,.08,b.active,0,1.58,.85);
  }else{
   cyl(g,.84,1.05,b.dark,0,.58,0,.9,24);cyl(g,.92,.14,b.trim,0,1.13,0,.92,24);cyl(g,.92,.10,b.steel,0,.05,0,.92,24);
   for(let side of [-1,1])box(g,.12,.3,.25,b.steel,side*.84,.93,0);
   indicator=box(g,.38,.17,.10,b.active,0,.75,.88);
  }
  return {g,indicator,rotor};
 }
 syncModules(s,p,time){
  const list=modules(s),ids=new Set(list.map(m=>m.id)),powered=powerMap(s);
  for(const [id,model] of this.moduleModels)if(!ids.has(id)){this.moduleRoot.remove(model.g);model.g.traverse(o=>{if(o.geometry)o.geometry.dispose()});this.moduleModels.delete(id)}
  for(const m of list){let model=this.moduleModels.get(m.id);if(!model){model=this.createModule(m);this.moduleModels.set(m.id,model)}
   if(model.indicator)model.indicator.material=(m.type==='habitat'||m.type==='purifier')&&!powered.has(m.id)?this.buildMats.inactive:this.buildMats.active;
   if(model.rotor)model.rotor.rotation.z=time*1.6;
  }
  this.moduleRoot.visible=!!s.survival;
  const h=habitatAt(s,p);this.poweredInterior=!!h&&powered.has(h.id);this.localHabitatLight.intensity=this.poweredInterior?7:0;
  if(h)this.localHabitatLight.position.set(h.x,h.y+2.9,h.z);
 }
 setBuildPreview(m,ok){
  if(!m){this.previewRoot.visible=false;return}
  if(this.previewType!==m.type){
   for(const ch of [...this.previewRoot.children]){this.previewRoot.remove(ch);ch.geometry?.dispose()}
   const t=MODULE_TYPES[m.type];const geo=new T.CylinderGeometry(t.radius,t.radius,t.height,24,1);
   const shape=mesh(this.previewRoot,geo,this.previewMat,0,t.height/2,0);
   const outline=new T.LineSegments(new T.EdgesGeometry(geo,25),this.previewEdge);outline.position.y=t.height/2;this.previewRoot.add(outline);const ground=mesh(this.previewRoot,new T.TorusGeometry(t.radius,.035,6,40),this.previewMat,0,.05,0);ground.rotation.x=Math.PI/2;this.previewType=m.type;
  }
  this.previewMat.color.set(ok?'#6cfaac':'#f46b65');this.previewEdge.color.set(ok?'#b8ffe0':'#ffb0ac');
  this.previewRoot.position.set(m.x,m.y+.04,m.z);this.previewRoot.visible=true;
 }
 diver(r){let g=group(r);const s=this.mats;const suit=mat('#344e58',.12,.8),joint=mat('#182e3a',.12,.85),glass=mat('#1e768f',.65,.24),reflect=glow('#d6e5e5',.25);let body=group(g,0,0,0);let chest=sphere(body,.29,suit,0,0,0);chest.scale.set(1.10,1.43,.68);box(body,.43,.56,.11,s.yellow,0,.02,-.16);sphere(body,.23,joint,0,.49,0);let visor=sphere(body,.203,glass,0,.51,-.115);visor.scale.set(1,.8,.69);torus(body,.17,.035,s.steel,0,.51,-.18);for(let x of [-.13,.13]){cyl(body,.11,.73,s.yellow,x,.03,.24,.11,16);cyl(body,.123,.08,s.dark,x,.30,.24);cyl(body,.123,.08,s.dark,x,-.28,.24)}
 const legs=[];for(let side of [-1,1]){let leg=group(body,side*.13,-.31,0);pipe(leg,V(0,0,0),V(side*.02,-.37,.06),.105,suit);let calf=group(leg,side*.02,-.37,.06);pipe(calf,V(0,0,0),V(0,-.35,.03),.088,joint);box(calf,.18,.08,.37,s.yellow,0,-.38,-.13);legs.push(leg)}
 let arms=[];for(let side of [-1,1]){let arm=group(body,side*.29,.16,0);pipe(arm,V(0,0,0),V(side*.12,-.19,-.13),.082,suit);pipe(arm,V(side*.12,-.19,-.13),V(side*.10,-.27,-.32),.072,joint);sphere(arm,.078,joint,side*.10,-.27,-.32);arms.push(arm)}
 sphere(body,.048,reflect,0,.67,0);let lamp=new T.PointLight('#83d9ec',1.8,4,2);lamp.position.set(.24,.26,-.45);g.add(lamp);return {g,body,legs,arms,lamp}}
 firstPerson(){let c=this.camera,s=this.mats;let h=group(c,.35,-.35,-.69);let sleeve=mat('#2a4858',.13,.8);pipe(h,V(.12,-.25,.25),V(.03,-.05,-.03),.105,sleeve);let torch=cyl(h,.085,.38,s.dark,0,.035,-.08);torch.rotation.x=Math.PI/2;torus(h,.083,.012,s.steel,0,.035,-.27);let lens=cyl(h,.068,.025,glow('#bcf7ff',1.4),0,.035,-.27);lens.rotation.x=Math.PI/2;this.fp=h;this.scannerMesh=group(c,.35,-.35,-.66);box(this.scannerMesh,.17,.22,.33,s.dark,0,0,0);box(this.scannerMesh,.13,.15,.025,glow('#7cead1',.6),0,.055,-.17);this.scannerMesh.visible=false;
  this.scanMarker=group(this.root);const ring=torus(this.scanMarker,.26,.025,glow('#8df4dc',.6));this.scanMarker.visible=false;
 }
 setScannerMode(active,target){if(!this.scannerMesh)return;this.scannerMesh.visible=!!active;this.fp.visible=!active;this.scanMarker.visible=!!active&&!!target;if(target){this.scanMarker.position.set(target.x,target.y,target.z);this.scanMarker.quaternion.copy(this.camera.quaternion)}}
 configureLayout(survival){if(this.layoutSurvival===survival)return;this.layoutSurvival=survival;this.wreckRoot.position.set(survival?WRECK_SHIFT.x:0,survival?WRECK_SHIFT.y:0,survival?WRECK_SHIFT.z:0);this.baseRoot.position.y=survival?BASE_SHIFT:0;this.podExtras.visible=survival;for(const wall of this.baseWalls)wall.material=survival?this.podHull:this.baseHull;this.trainingRoute.visible=!survival;this.reefRoot.visible=survival;this.terrainSurvival.visible=survival;this.terrainTutorial.visible=!survival;
  const matrix=new T.Matrix4();for(const t of this.terrainInstances){for(let i=0;i<t.positions.length;i++){const [x,z,y]=t.positions[i];t.mesh.getMatrixAt(i,matrix);matrix.elements[13]=floorAltitude(x,z,survival)+y;t.mesh.setMatrixAt(i,matrix)}t.mesh.instanceMatrix.needsUpdate=true;t.mesh.computeBoundingSphere()}this.scene.background.copy(survival?this.shallowColor:this.legacyColor);this.scene.fog.color.copy(this.scene.background);}
 update(s,id,control,time,dt){let p=s.players[id];if(!p)return;this.configureLayout(!!s.survival);this.syncModules(s,p,time);this.camera.position.set(p.x,p.y+.13,p.z);this.camera.rotation.y=control.yaw;this.camera.rotation.x=control.pitch;const dark=s.survival?T.MathUtils.clamp((depthAt(p.y)-38)/34,0,1):0;this.scene.background.copy(s.survival?this.shallowColor:this.legacyColor).lerp(this.deepColor,dark);this.scene.fog.color.copy(this.scene.background);this.scene.fog.density=quality[this.profile].fog-(s.survival?.005:0)+dark*.04;const shallow=s.survival?T.MathUtils.clamp((26-depthAt(p.y))/22,0,1):0;this.hemi.intensity=(1.45+shallow*.5)*(1-dark*.84);this.sun.intensity=(2.4+shallow*1.1)*(1-dark*.96);for(const n of this.nodes)n.g.visible=!!s.survival&&nodeAvailable(s,n)&&n.g.position.distanceTo(this.camera.position)<(dark>.7?23:43);for(let i=0;i<this.foodFish.length;i++){const f=this.foodFish[i];f.visible=!!s.survival&&fishAvailable(s,i);if(f.visible){const a=fishPosition(i,s.time),b=fishPosition(i,s.time+.1);f.position.set(a.x,a.y,a.z);f.rotation.y=Math.atan2(-(b.x-a.x),-(b.z-a.z));}}this.light.intensity=p.light?(this.poweredInterior?3:p.lampTier?33:16):0;this.light.distance=p.lampTier?38:23;this.fp.rotation.z=.04*Math.sin(time*1.7);this.fp.position.y=-.35+.018*Math.sin(time*2.2);
 this.gate.position.y=T.MathUtils.lerp(this.gate.position.y,s.doorOpen?5.0:0,Math.min(1,dt*3));for(let i=0;i<2;i++){let v=this.valves[i];v.wheel.rotation.z=T.MathUtils.lerp(v.wheel.rotation.z,s.doorOpen||s.valves[i]?Math.PI:0,Math.min(1,dt*4));v.indicator.material=s.doorOpen||s.valves[i]?this.green:this.red}
 this.recorder.visible=!s.recorder.delivered;this.recorder.position.lerp(V(s.recorder.x,s.recorder.y,s.recorder.z),Math.min(1,dt*14));let other=s.players[id==='p1'?'p2':'p1'];let a=this.partner;a.g.visible=!!(other&&other.connected);if(a.g.visible){a.g.position.lerp(V(other.x,other.y-.14,other.z),Math.min(1,dt*12));a.g.rotation.y=other.yaw;a.body.rotation.x=Math.PI*.22+other.pitch*.28;for(let i=0;i<2;i++){a.legs[i].rotation.x=Math.sin(time*5+i*Math.PI)*.34;a.arms[i].rotation.x=.12*Math.sin(time*3+i*Math.PI)}a.lamp.intensity=other.light?2.1:0;if(other.down)a.body.rotation.z=Math.PI*.45;else a.body.rotation.z=0}
 if(this.caustics)this.caustics.value=time;if(this.kelpTime)this.kelpTime.value=time;this.dust.position.y=Math.sin(time*.19)*.26;let d=new T.Object3D();for(let i=0;i<this.fishSeeds.length;i++){let a=this.fishSeeds[i];let x=7+Math.sin(time*.26+a[3])*(6+a[0]),z=-16+a[2]+Math.cos(time*.26+a[3])*7;d.position.set(x,floorAltitude(x,z,!!s.survival)+5+a[1]+Math.sin(time*.6+a[3])*.20,z);d.rotation.set(0,-time*.26-a[3],Math.PI/2);d.updateMatrix();this.fish.setMatrixAt(i,d.matrix)}this.fish.instanceMatrix.needsUpdate=true;
 this.renderer.render(this.scene,this.camera)}
}
