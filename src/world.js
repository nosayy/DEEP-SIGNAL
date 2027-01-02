import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {STATIONS,TARGETS,WHEELS,isScrap} from './player.js?v=220';
import {COLORS} from './carLogic.js?v=220';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp;
const modelURL=f=>new URL('../assets/'+f+'.glb?v='+(f==='expansions'?220:200),import.meta.url).href;
const names={wrench:'UŤAHOVÁK',obd:'OBD',extinguisher:'HASIČÁK',hammer:'KLADIVO',welder:'ZVÁRAČKA',pan:'ZÁCHYTNÁ VAŇA',mop:'MOP',compressor:'KOMPRESOR',wheel:'KOLESO',brake:'BRZDA',shock:'TLMIČ',belt:'REMEŇ',oil:'OLEJ',coolant:'CHLADIACA',oilpan:'OLEJ. VAŇA',fuse:'POISTKA',alternator:'ALTERNÁTOR',glass:'SKLO',light:'SVETLO',battery:'BATÉRIA','battery-flat':'VYBITÁ','battery-charged':'NABITÁ','paint-red':'ČERVENÁ','paint-blue':'MODRÁ','paint-green':'ZELENÁ','paint-yellow':'ŽLTÁ',package:'BALÍK'};
export const itemName=t=>names[t]||(isScrap(t)?'ŠROT '+(names[t.slice(6)]||t.slice(6).toUpperCase()):String(t).toUpperCase());
const files=['garage','equipment','cars','props','player_models','expansions'];
const sides=['fl','fr','rl','rr'];
const PAINT_TONES={red:'#ba202e',blue:'#1558ad',green:'#218253',yellow:'#d8a224'};
const glbTemplate=(root,name)=>{const o=root.getObjectByName(name);if(!o)throw Error('Chýba GLB uzol '+name);return o};
const getPart=(root,key)=>root.getObjectByName(root.name+'__'+key)||root.getObjectByName(key)||(()=>{let o;root.traverse(v=>{if(!o&&v.name.endsWith('__'+key))o=v});return o})();
function group(root,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);root.add(g);return g}
function label(text,w=1.5,bg='#172a32',fg='#ffffff'){
 const c=document.createElement('canvas');c.width=256;c.height=64;const q=c.getContext('2d');q.fillStyle=bg;q.beginPath();q.roundRect(2,2,252,60,8);q.fill();q.fillStyle='#ffcb60';q.fillRect(4,4,4,56);q.fillStyle=fg;q.font='bold 30px system-ui';q.textAlign='center';q.textBaseline='middle';q.fillText(text,132,32,236);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));sp.scale.set(w,.37,1);sp.renderOrder=10;return sp;
}
function cloneWithMaterials(template){const root=template.clone(true);const mats=new Map();root.traverse(o=>{if(o.isMesh){o.material=Array.isArray(o.material)?o.material.map(m=>clone(m)):clone(o.material)}});function clone(m){if(!mats.has(m))mats.set(m,m.clone());return mats.get(m)}return root}
const templatesForCar=(c)=>c.boss?'hypercar':c.vip?'sports':/dodávka|vrak|veterán|van/i.test(c.name)?'van':'sedan';
const modMat=(node,fn)=>node?.traverse(o=>{if(o.isMesh)(Array.isArray(o.material)?o.material:[o.material]).forEach(fn)});
function setGlow(node,col,intensity){modMat(node,m=>{if(m.emissive){m.emissive.set(col);m.emissiveIntensity=intensity}})}
function contactShadow(root,r=1){const c=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),g=q.createRadialGradient(32,32,5,32,32,31);g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(0,0,64,64);const tex=new T.CanvasTexture(c);const m=new T.Mesh(new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));m.rotation.x=-Math.PI/2;m.position.y=.018;root.add(m);return m}
class Effects{
 constructor(scene){this.n=160;this.i=0;this.slots=Array.from({length:this.n},()=>({life:0,max:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,r:1,g:1,b:1,gravity:0}));this.positions=new Float32Array(this.n*3);this.colors=new Float32Array(this.n*3);this.sizes=new Float32Array(this.n);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(this.positions,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(this.colors,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('aSize',new T.BufferAttribute(this.sizes,1).setUsage(T.DynamicDrawUsage));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,uniforms:{scale:{value:1}},vertexShader:'attribute float aSize; varying vec3 vColor; varying float vSize; uniform float scale; void main(){vColor=color;vSize=aSize;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=max(1.0,aSize*scale);}',fragmentShader:'varying vec3 vColor; varying float vSize; void main(){float d=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.15,1.,d);if(vSize<.1)discard;gl_FragColor=vec4(vColor,a*.84);}'});this.points=new T.Points(geo,mat);this.points.frustumCulled=false;scene.add(this.points);this.emitCarry=0;this.eventId=-1;this.lastJobs=0;this.lastExplosions=0;this.lastRepairs=0}
 emit(x,y,z,c,size,life,vx=0,vy=0,vz=0,gravity=0){const p=this.slots[this.i++%this.n],col=new T.Color(c);Object.assign(p,{x,y,z,life,max:life,vx,vy,vz,r:col.r,g:col.g,b:col.b,size,gravity})}
 burst(x,y,z,colors,num=20){for(let i=0;i<num;i++){const a=Math.random()*6.283,s=1+Math.random()*2.9;this.emit(x,y,z,colors[i%colors.length],6+Math.random()*5,.8+Math.random()*.6,Math.cos(a)*s,1+Math.random()*3,Math.sin(a)*s,3)}}
 update(s,dt,time,ratio){
  this.emitCarry+=dt;const active=s.phase==='active',c=s.car;
  if(this.emitCarry>=.07){this.emitCarry=0;if(active&&c){if(c.fire){for(let i=0;i<c.fire;i++)this.emit((Math.random()-.5)*.8,1.0+(c.lift?1.12:0),-1.6,'#25272c',18+Math.random()*15,1.5,(Math.random()-.5)*.4,1.2,(Math.random()-.5)*.4,-.17)}
   for(const p of Object.values(s.players)){const j=p.job;if(!j)continue;const q=j.target||p;const y=.95+(c.lift?1.12:0);if(j.id==='extinguish'){for(let i=0;i<5;i++){const f=Math.random();this.emit(lerp(p.x,q.x,f),1.2+Math.random()*.3,lerp(p.z,q.z,f),'#e7f6ff',10,.55,(q.x-p.x)*1.5,.4,(q.z-p.z)*1.5,.4)}}
   if(j.id==='exhaust'||j.id==='fuse'||j.id==='battery-install'){for(let i=0;i<4;i++)this.emit(q.x,y,q.z,'#ffb13b',4,.45,(Math.random()-.5)*3,1+Math.random()*3,(Math.random()-.5)*3,5)}
   if(j.id==='paint'){const it=s.items.find(i=>i.id===p.held);this.emit(q.x,y,q.z,COLORS[it?.type?.slice(6)]||'#f1c15f',11,.6,(Math.random()-.5)*.6,.6,(Math.random()-.5)*.6,.1)}
  }}}
  if(s.stats.explosions>this.lastExplosions)this.burst(c?.wheels?0:0,.75,0,['#f8e6ab','#4a4845','#ef933b'],28);
  if(s.stats.repairs>this.lastRepairs&&s.stats.jobs===this.lastJobs){for(let j=0;j<7;j++)this.emit((Math.random()-.5)*.8,1.5+(c?.lift?1.12:0),-.4,['#f0ca4a','#65d5a5','#f1f1f1'][j%3],4,.5,(Math.random()-.5)*1.6,1+Math.random(),(Math.random()-.5)*1.6,4)}this.lastRepairs=s.stats.repairs;
  if(s.stats.jobs>this.lastJobs)this.burst(0,2,0,['#e2cb5e','#6dd9af','#64c8f5','#ee875d'],38);
  this.lastExplosions=s.stats.explosions;this.lastJobs=s.stats.jobs;
  for(let i=0;i<this.n;i++){const p=this.slots[i],k=i*3;if(p.life>0){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=p.gravity*dt;this.positions[k]=p.x;this.positions[k+1]=p.y;this.positions[k+2]=p.z;this.colors[k]=p.r;this.colors[k+1]=p.g;this.colors[k+2]=p.b;this.sizes[i]=p.size*Math.min(1,p.life/.22)}else this.sizes[i]=0}
  this.points.material.uniforms.scale.value=ratio;for(const k of ['position','color','aSize'])this.points.geometry.attributes[k].needsUpdate=true;
 }
}
export class GarageView{
 constructor(canvas){
  this.canvas=canvas;this.scene=new T.Scene();this.scene.background=new T.Color('#141c24');this.scene.fog=new T.Fog('#141c24',36,65);
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});this.maxDpr=Math.min(window.devicePixelRatio||1,1.5);this.renderer.setPixelRatio(this.maxDpr);this.perf={seconds:0,frames:0,good:0,bad:0,shadowInterval:.055,lastFrame:0};this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.0;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.shadowMap.autoUpdate=false;
  this.camera=new T.OrthographicCamera(-12,12,7,-7,.1,80);this.camCenter=V();this.root=group(this.scene);this.hemi=new T.HemisphereLight('#d4edff','#50505f',2.2);this.sun=new T.DirectionalLight('#fff0d6',2.8);this.sun.position.set(-6,13,5);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);Object.assign(this.sun.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:1,far:35});this.sun.shadow.bias=-.00015;this.sun.shadow.normalBias=.025;this.sun.shadow.radius=2;
  this.emergency=new T.PointLight('#ff3e42',14,17,1.6);this.emergency.position.set(-5,3,-5);this.emergency.visible=false;this.scene.add(this.hemi,this.sun,this.emergency);
  const pmrem=new T.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.envTarget=pmrem.fromScene(room,.06);this.scene.environment=this.envTarget.texture;this.scene.environmentIntensity=.85;room.dispose();pmrem.dispose();
  this.itemModels=new Map();this.playerModels=new Map();this.puddleModels=new Map();this.labelTex=new Map();this.assetsReady=false;this.lastShadow=-1;this.lastPower=null;this.carKind=null;this.carRoot=null;this.equipment={};this.stationLabels=[];this.effects=new Effects(this.scene);this.resize();window.addEventListener('resize',()=>this.resize());
  this.ready=this.loadAssets().then(()=>{this.assetsReady=true;this.renderer.shadowMap.needsUpdate=true});
 }
 async loadAssets(){const loader=new GLTFLoader(),sets=await Promise.all(files.map(f=>loader.loadAsync(modelURL(f))));this.templates=Object.fromEntries(files.map((f,i)=>[f,sets[i].scene]));
  const replacements=new Map();for(const root of Object.values(this.templates))root.traverse(o=>{if(!o.isMesh)return;const simplify=m=>{if(!m.userData.colorCalibrated){m.userData.colorCalibrated=true;if(m.name==='Props_Tread')m.color.set('#20242a');if(m.name==='Props_Rubber'||m.name==='Eq_Rubber')m.color.multiplyScalar(.62)}if(!m.isMeshPhysicalMaterial||m.clearcoat>0||m.transmission>0||m.sheen>0||m.iridescence>0||m.anisotropy>0)return m;if(!replacements.has(m))replacements.set(m,new T.MeshStandardMaterial().copy(m));return replacements.get(m)};o.material=Array.isArray(o.material)?o.material.map(simplify):simplify(o.material)});
  for(const kind of ['sedan','van','sports','hypercar']){const car=glbTemplate(this.templates.cars,kind);for(const k of ['body','hood','bumper','windshield','headlight_l','headlight_r','exhaust','battery','belt','coolant','fuse','alternator','oilpan',...sides.flatMap(a=>['wheel_'+a,'brake_'+a,'shock_'+a])])if(!getPart(car,k))throw Error('Chýba autodiel '+kind+' '+k)}
  for(const name of ['player_1','player_2'])glbTemplate(this.templates.player_models,name);
  const garage=this.templates.garage;this.root.add(garage);garage.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=false}});
  // Clip the original full-length low side curb only when its matching wing is unlocked.
  this.wingCurbs=[];for(const m of garage.children){if(!m.isMesh||!/(PaintedSteel|BrushedSteel)$/.test(m.name)||!m.geometry.index)continue;
   const source=m.geometry,idx=source.index.array,positions=source.attributes.position;const variants=[source];
   for(let mask=1;mask<4;mask++){const list=[];for(let i=0;i<idx.length;i+=3){const ids=[idx[i],idx[i+1],idx[i+2]],right=ids.every(j=>positions.getX(j)>10.28&&positions.getY(j)<.43),left=ids.every(j=>positions.getX(j)<-10.28&&positions.getY(j)<.43);if((right&&(mask&1))||(left&&(mask&2)))continue;list.push(...ids)}const g=source.clone();g.setIndex(list);variants.push(g)}
   this.wingCurbs.push({mesh:m,variants});
  }
  this.wingRoots={};this.wingLabels={};const ext=this.templates.expansions;this.root.add(ext);
  for(const [key,text,station,side] of [['warehouse','SKLAD / KURIÉR',STATIONS.warehouse,1],['paintBooth','MIEŠANIE FARIEB',STATIONS.mixer,-1]]){
   const wing=glbTemplate(ext,key);wing.visible=false;wing.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});
   const sp=label(text,2.4);sp.position.set(station.x,1.9,station.z);wing.add(sp);const mat=garage.getObjectByName('Garage_Garage_PaintedSteel')?.material||new T.MeshStandardMaterial({color:'#29424d'});
   for(const z of [-5.75,5.75]){const curb=new T.Mesh(new T.BoxGeometry(.20,.38,3.5),mat);curb.position.set(side*10.45,.19,z);wing.add(curb)}
   this.wingRoots[key]=wing;
  }
  const eq=this.templates.equipment;this.root.add(eq);eq.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=false}});
  for(const key of ['lift','lift_arms','start','charger','order','scrap','compressor','upgrade_charger','upgrade_courier','upgrade_generator','upgrade_vacuum','upgrade_coffee'])this.equipment[key]=glbTemplate(eq,key);
  this.armY=this.equipment.lift_arms.position.y;
  for(const k of Object.keys(this.equipment))if(k.startsWith('upgrade_'))this.equipment[k].visible=false;
  for(const [text,k] of [['ZDVIHÁK','lift'],['ŠTART','start'],['NABÍJAČKA','charger'],['ISTIČ','breaker'],['DIELY / KURIÉR','order'],['ŠROT','scrap'],['KOMPRESOR','compressor']]){const p=STATIONS[k];const sp=label(text,1.8);sp.position.set(p.x,1.65,p.z);this.root.add(sp);this.stationLabels.push(sp)}
  this.carShadow=contactShadow(this.root,3.0);this.carShadow.scale.set(.55,1,1);this.carShadow.visible=false;this.loadCar({name:'Mestský sedan'});this.carRoot.visible=true;this.carShadow.visible=true;this.carRoot.position.y=0;
 }
 resize(){const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight,asp=w/h,span=asp<1?14:12.8;this.camera.left=-span*asp/2;this.camera.right=span*asp/2;this.camera.top=span/2;this.camera.bottom=-span/2;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.aspect=asp}
 loadCar(c){const kind=templatesForCar(c);if(kind===this.carKind&&this.carRoot)return;if(this.carRoot){this.root.remove(this.carRoot);const mats=new Set();this.carRoot.traverse(o=>{if(o.isMesh)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m))});mats.forEach(m=>m.dispose())}
  const template=glbTemplate(this.templates.cars,kind);this.carRoot=cloneWithMaterials(template);this.carRoot.position.set(0,0,0);this.root.add(this.carRoot);this.carKind=kind;this.carParts={};for(const k of ['body','hood','bumper','windshield','headlight_l','headlight_r','exhaust','battery','belt','coolant','fuse','alternator','oilpan',...sides.flatMap(a=>['wheel_'+a,'brake_'+a,'shock_'+a])]){const node=getPart(this.carRoot,k);if(!node)throw Error('Chýba autodiel '+kind+' '+k);this.carParts[k]=node}this.carRoot.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});for(const k of ['windshield','headlight_l','headlight_r','battery','belt','coolant','fuse','alternator','oilpan','exhaust']){const map=new Map();const unique=m=>{if(!map.has(m))map.set(m,m.clone());return map.get(m)};this.carParts[k].traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(unique):unique(o.material)})}
  this.initialBumper=this.carParts.bumper.rotation.z;this.initialHood=this.carParts.hood.rotation.x;this.carMaterialKey='';this.paintMats=new Set();this.carRoot.traverse(o=>{if(o.isMesh)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m.name.startsWith('CarPaint'))this.paintMats.add(m)})});this.carShadow.visible=true;
 }
 syncCar(s,dt,time){let c=s.car;if(!c){this.loadCar({name:'Mestský sedan'});this.carRoot.visible=true;this.carShadow.visible=true;this.carRoot.position.y=0;this.carParts.hood.rotation.x=this.initialHood;this.carParts.bumper.rotation.z=this.initialBumper;for(const k of sides){this.carParts['wheel_'+k].visible=true;this.carParts['brake_'+k].visible=false;this.carParts['shock_'+k].visible=false}this.equipment.lift_arms.position.y=this.armY;if(this.fire)this.fire.visible=false;for(const m of this.paintMats)m.color.set(PAINT_TONES.red);this.carMaterialKey='';return}this.loadCar(c);let a=this.carParts;this.carRoot.visible=true;this.carShadow.visible=true;this.carRoot.position.y=lerp(this.carRoot.position.y,c.lift?1.12:0,Math.min(1,dt*6));this.equipment.lift_arms.position.y=this.armY+this.carRoot.position.y;
  a.hood.rotation.x=lerp(a.hood.rotation.x,this.initialHood+(c.hood?1.02:0),Math.min(1,dt*8));a.bumper.rotation.z=this.initialBumper+(c.faults.bumper?.20:0);
  const materialKey=JSON.stringify([c.paintApplied,c.color,c.faults,c.batteryOut]);if(this.carMaterialKey!==materialKey){this.carMaterialKey=materialKey;
  for(const m of this.paintMats)m.color.set(PAINT_TONES[c.paintApplied||c.color]||'#ba202e');
  modMat(a.windshield,m=>m.color.set(c.faults.glass?'#95868b':'#b8dce2'));
  setGlow(a.headlight_l,c.faults.lightL?'#762b2d':'#fff3c8',c.faults.lightL?.24:2.5);
  setGlow(a.headlight_r,c.faults.lightR?'#762b2d':'#fff3c8',c.faults.lightR?.24:2.5);
  a.battery.visible=!c.batteryOut;for(const k of ['battery','belt','coolant','fuse','alternator','oilpan','exhaust'])modMat(a[k],m=>{if(!m.userData.baseColor)m.userData.baseColor=m.color.clone();m.color.copy(m.userData.baseColor);if(c.faults[k])m.color.lerp(new T.Color('#cf674e'),.48)});}
  for(let i=0;i<4;i++){const w=c.wheels[i],key=sides[i],wheel=a['wheel_'+key],brake=a['brake_'+key],shock=a['shock_'+key];wheel.visible=w.installed;brake.visible=!w.installed;shock.visible=!w.installed;wheel.scale.z=.82+.18*T.MathUtils.clamp(w.pressure/90,0,1)}
  this.flameLight(c,dt,time);
 }
 flameLight(c,dt,time){
  if(!this.fire){this.fire=new T.Group();this.root.add(this.fire);const mat=new T.MeshBasicMaterial({color:'#ff6a20',transparent:true,opacity:.65,depthWrite:false,blending:T.AdditiveBlending});for(let i=0;i<7;i++){const m=new T.Mesh(new T.ConeGeometry(.15,.55,7),mat);m.position.set((i%3-1)*.25,1.15,-1.7+Math.floor(i/3)*.33);this.fire.add(m)}}
  this.fire.visible=c.fire>0;this.fire.position.y=this.carRoot.position.y;this.fire.children.forEach((f,i)=>{f.visible=i<c.fire*3;f.scale.set(1,.75+Math.sin(time*10+i)*.3,1);f.rotation.z=Math.sin(time*7+i)*.2});
 }
 makePlayerModel(id){
  const key=id==='p1'?'player_1':'player_2';const root=glbTemplate(this.templates.player_models,key).clone(true);root.position.set(0,0,0);this.root.add(root);const body=root;
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});const sp=label(id==='p1'?'HRÁČ 1':'HRÁČ 2',1.45,id==='p1'?'#104153':'#6a391c');sp.position.y=2.09;root.add(sp);
  const limbs={};for(const k of ['left_leg','right_leg','left_arm','right_arm']){const v=getPart(root,k);if(v)limbs[k]={node:v,rot:v.rotation.x}}
  return{g:root,body,sp,limbs,first:true}
 }
 makeItemModel(it){
  let type=isScrap(it.type)?it.type.slice(6):it.type;if(type==='battery-charged')type='battery-charged';let template=this.templates.props.getObjectByName(type);if(!template)template=glbTemplate(this.templates.props,'package');
  const g=template.clone(true);g.position.set(0,0,0);this.root.add(g);g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});
  const text=it.state==='package'?itemName(it.contained):itemName(it.type);const sp=label(text,isScrap(it.type)?1.35:1.55,isScrap(it.type)?'#593626':'#203943');sp.position.y=.79;g.add(sp);
  return{g,sp,type:it.type,contained:it.contained,first:true}
 }
 syncItems(s,id,dt){const byId=new Map(s.items.map(x=>[x.id,x]));for(const [key,model] of this.itemModels)if(!byId.has(key)||byId.get(key).type!==model.type){this.root.remove(model.g);model.sp.material.map.dispose();model.sp.material.dispose();this.itemModels.delete(key)}
  let local=s.players[id];for(let it of s.items){if(it.state==='removed')continue;let model=this.itemModels.get(it.id);if(!model){model=this.makeItemModel(it);this.itemModels.set(it.id,model)}
   let pos=V(it.x,it.y,it.z);if(it.state==='held'){let p=s.players[it.owner],pm=this.playerModels.get(it.owner);if(p&&pm){pos.set(pm.g.position.x+Math.sin(p.facing)*.52,.98,pm.g.position.z-Math.cos(p.facing)*.52);model.g.rotation.y=p.facing}}
   if(model.first||model.g.position.distanceTo(pos)>3){model.g.position.copy(pos);model.first=false}else model.g.position.lerp(pos,Math.min(1,dt*15));
   if(it.state==='flight'){model.g.rotation.x+=dt*8;model.g.rotation.z+=dt*5}else if(it.state!=='held'){model.g.rotation.x=0;model.g.rotation.z=0}
   const d=local?Math.hypot(local.x-it.x,local.z-it.z):99;model.sp.visible=it.state!=='held'&&(d<3.6||it.state==='charging');model.g.visible=true;
  }
 }
 syncPlayers(s,id,dt,time){for(const [pid,v] of this.playerModels)if(!s.players[pid])v.g.visible=false;for(const [pid,p] of Object.entries(s.players)){let v=this.playerModels.get(pid);if(!v){v=this.makePlayerModel(pid);this.playerModels.set(pid,v)}v.g.visible=p.connected;
   const dest=V(p.x,0,p.z);if(v.first||v.g.position.distanceTo(dest)>3){v.g.position.copy(dest);v.first=false}else v.g.position.lerp(dest,Math.min(1,dt*14));
   v.body.rotation.y=p.facing;v.body.rotation.z=lerp(v.body.rotation.z,p.stun>0?Math.PI*.48:0,Math.min(1,dt*10));v.body.position.y=p.stun>0?.16:0;
   const speed=Math.min(1,Math.hypot(p.vx||0,p.vz||0)/4),swing=Math.sin(time*11)*speed*.55;
   for(const [key,o] of Object.entries(v.limbs)){const sign=key.startsWith('left')?1:-1;const a=key.endsWith('arm')?-sign:sign;const held=key.endsWith('arm')&&p.held;const goal=o.rot+(held?-.65:swing*a);o.node.rotation.x=lerp(o.node.rotation.x,goal,Math.min(1,dt*15))}
  }}
 syncPuddles(s){const ids=new Set(s.puddles.map(p=>p.id));for(const [id,m] of this.puddleModels)if(!ids.has(id)){this.root.remove(m);m.geometry.dispose();m.material.dispose();this.puddleModels.delete(id)}
  for(const p of s.puddles){let m=this.puddleModels.get(p.id);if(!m){m=new T.Mesh(new T.CircleGeometry(1,28),new T.MeshStandardMaterial({color:p.kind==='water'?'#456e84':'#111316',roughness:p.kind==='water'?.12:.08,metalness:.1,transparent:true,opacity:.82,depthWrite:false}));m.position.set(p.x,.032,p.z);m.rotation.x=-Math.PI/2;this.root.add(m);this.puddleModels.set(p.id,m)}m.scale.set(p.radius,p.radius*.78,1)}
 }
 power(s,time){const on=s.power;this.hemi.intensity=on?1.5:.26;this.sun.intensity=on?2.1:.28;this.scene.environmentIntensity=on?.66:.15;this.emergency.visible=!on;this.emergency.intensity=on?0:15+Math.sin(time*3)*2.2;
  if(this.lastPower!==on){this.lastPower=on;this.templates.garage.traverse(o=>{if(o.isMesh)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(m.name.startsWith('LED_Main'))m.emissiveIntensity=on?4.5:0;if(m.name.startsWith('LED_Emergency'))m.emissiveIntensity=on?0:4;if(m.name.startsWith('Breaker_Indicator')&&m.emissive)m.emissive.set(on?'#63e199':'#ff343c')})})}
 }
 adapt(dt,s){const p=this.perf,n=performance.now()/1000,elapsed=p.lastFrame?Math.min(1,n-p.lastFrame):dt;p.lastFrame=n;if(s.phase!=='active'||dt<=0)return;p.seconds+=elapsed;p.frames++;if(p.seconds<2.5)return;const fps=p.frames/p.seconds;p.seconds=0;p.frames=0;let dpr=this.renderer.getPixelRatio();if(fps<53){p.good=0;p.shadowInterval=.10;if(fps<44&&++p.bad>=2)this.renderer.shadowMap.enabled=false;if(dpr>1.0)this.renderer.setPixelRatio(Math.max(1,dpr-.15))}else if(fps>=58){p.bad=0;if(++p.good>=3){p.good=0;p.shadowInterval=.055;this.renderer.shadowMap.enabled=true;if(dpr<this.maxDpr)this.renderer.setPixelRatio(Math.min(this.maxDpr,dpr+.1))}}else{p.good=0;p.bad=0}}
 render(s,id,dt,time){
  dt=Math.min(.1,Math.max(.001,this.renderTime===undefined?dt||.016:time-this.renderTime));this.renderTime=time;this.adapt(dt,s);if(this.assetsReady){this.syncPlayers(s,id,dt,time);this.syncItems(s,id,dt);this.syncPuddles(s);this.syncCar(s,dt,time);this.power(s,time);
   for(const [k,g] of Object.entries(this.equipment))if(k.startsWith('upgrade_'))g.visible=!!s.upgrades[k.slice(8)];
   const mask=(s.upgrades.warehouse?1:0)|(s.upgrades.paintBooth?2:0);if(this.wingMask!==mask){this.wingMask=mask;for(const row of this.wingCurbs)row.mesh.geometry=row.variants[mask];for(const [k,g] of Object.entries(this.wingRoots))g.visible=!!s.upgrades[k];this.renderer.shadowMap.needsUpdate=true;}
   this.effects.update(s,dt,time,this.renderer.getPixelRatio());if(s.car&&time-this.lastShadow>this.perf.shadowInterval){this.renderer.shadowMap.needsUpdate=true;this.lastShadow=time}}
  let p=s.players[id],x=p?.x||0,z=p?.z||0;if(this.aspect>1.3){x=Math.abs(x)>8?Math.sign(x)*(2.88+(Math.abs(x)-8)*.88):T.MathUtils.clamp(x*.36,-3,3);z=T.MathUtils.clamp(z*.34,-2,2)}
  this.camCenter.lerp(V(x,0,z),Math.min(1,dt*5));this.camera.position.set(this.camCenter.x,13,this.camCenter.z+15);this.camera.lookAt(this.camCenter.x,0,this.camCenter.z);this.renderer.render(this.scene,this.camera)
 }
}
