import * as T from 'three';
import {STATIONS,TARGETS,WHEELS,TOOL_POSITIONS,isScrap} from './player.js?v=100';
import {COLORS,VERSION} from './carLogic.js?v=100';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const color=(c)=>new T.Color(c);
const material=(c,rough=.75,metal=.12)=>new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal});
const glow=(c,int=1)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:int,roughness:.65});
const group=(root,x=0,y=0,z=0)=>{let g=new T.Group();g.position.set(x,y,z);root.add(g);return g};
const mesh=(root,geo,mat,x=0,y=0,z=0)=>{let v=new T.Mesh(geo,mat);v.position.set(x,y,z);root.add(v);return v};
const box=(g,w,h,d,m,x=0,y=0,z=0)=>mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);
const cyl=(g,r,h,m,x=0,y=0,z=0,r2=r,n=16)=>mesh(g,new T.CylinderGeometry(r,r2,h,n),m,x,y,z);
const sphere=(g,r,m,x=0,y=0,z=0)=>mesh(g,new T.SphereGeometry(r,12,8),m,x,y,z);
const torus=(g,r,t,m,x=0,y=0,z=0)=>mesh(g,new T.TorusGeometry(r,t,8,20),m,x,y,z);
function label(text,w=2.2,h=.5,bg='#11232d',fg='#ffffff'){
 const c=document.createElement('canvas');c.width=512;c.height=128;let q=c.getContext('2d');q.fillStyle=bg;q.fillRect(0,0,512,128);q.strokeStyle='#7fa3a9';q.lineWidth=4;q.strokeRect(4,4,504,120);q.fillStyle=fg;q.font='bold 54px system-ui';q.textAlign='center';q.textBaseline='middle';q.fillText(text,256,64,480);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:true}));sp.scale.set(w,h,1);return sp;
}
const names={wrench:'UŤAHOVÁK',obd:'OBD',extinguisher:'HASIČÁK',hammer:'KLADIVO',welder:'ZVÁRAČKA',pan:'ZÁCHYTNÁ VAŇA',mop:'MOP',compressor:'KOMPRESOR',wheel:'KOLESO',brake:'BRZDA',shock:'TLMIČ',belt:'REMEŇ',oil:'OLEJ',coolant:'CHLADIACA',oilpan:'OLEJ. VAŇA',fuse:'POISTKA',alternator:'ALTERNÁTOR',glass:'SKLO',light:'SVETLO',battery:'BATÉRIA','battery-flat':'VYBITÁ','battery-charged':'NABITÁ','paint-red':'ČERVENÁ','paint-blue':'MODRÁ','paint-green':'ZELENÁ','paint-yellow':'ŽLTÁ',package:'BALÍK'};
export const itemName=t=>names[t]||(isScrap(t)?'ŠROT '+(names[t.slice(6)]||t.slice(6).toUpperCase()):String(t).toUpperCase());
const itemColors={wrench:'#909caa',obd:'#f1d447',extinguisher:'#f44d4e',hammer:'#b7bac2',welder:'#df7e28',pan:'#9aa3ae',mop:'#45b46c',compressor:'#318fd9',wheel:'#20252b',brake:'#e84c50',shock:'#398ee5',belt:'#37383d',oil:'#dfad39',coolant:'#35b5d4',oilpan:'#656d75',fuse:'#f28f40',alternator:'#aab1b7',glass:'#9bdbeb',light:'#f8d76e',battery:'#42ac70','battery-flat':'#806650','battery-charged':'#4cda83',package:'#be9c68'};
const partPalette=(t)=>isScrap(t)?'#98644e':t.startsWith('paint-')?COLORS[t.slice(6)]:itemColors[t]||'#b9c9d0';
export class GarageView{
 constructor(canvas){this.canvas=canvas;this.scene=new T.Scene();this.scene.background=color('#18222b');this.scene.fog=new T.Fog('#18222b',34,64);this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.45));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.NoToneMapping;
  this.camera=new T.OrthographicCamera(-12,12,7,-7,.1,80);this.camCenter=V(0,0,0);
  this.hemi=new T.HemisphereLight('#e5f5ff','#59616a',2.2);this.sun=new T.DirectionalLight('#fff1dc',2.4);this.sun.position.set(-5,12,5);this.scene.add(this.hemi,this.sun);
  this.root=group(this.scene);this.mats={floor:material('#59636b'),wall:material('#46515c'),metal:material('#abb6bd'),dark:material('#303a42'),rubber:material('#15191f'),yellow:material('#efc83b'),red:material('#e54d58'),blue:material('#3998ed'),green:material('#50d287'),white:material('#d9e3e7'),chrome:material('#b8cbd3',.35,.65),brown:material('#ae8355')};
  this.itemModels=new Map();this.playerModels=new Map();this.puddleModels=new Map();this.stationLabels=[];this.upgradeModels={};this.buildGarage();this.buildCar();this.resize();window.addEventListener('resize',()=>this.resize())
 }
 resize(){const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight,asp=w/h,span=asp<1?14:13.6;this.camera.left=-span*asp/2;this.camera.right=span*asp/2;this.camera.top=span/2;this.camera.bottom=-span/2;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.aspect=asp}
 sign(root,text,x,y,z,w=2.2){let sp=label(text,w,.48);sp.position.set(x,y,z);root.add(sp);return sp}
 station(text,q,mat=this.mats.dark){let g=group(this.root,q.x,0,q.z);box(g,.9,.45,.9,mat,0,.22,0);this.sign(g,text,0,1.6,0,2.0);return g}
 buildGarage(){
  let r=this.root,m=this.mats;box(r,21,.14,15,m.floor,0,-.08,0);
  // Floor grid and distinct work zones.
  const grid=new T.GridHelper(20,20,'#657981','#657981');grid.position.y=.008;grid.scale.z=.70;r.add(grid);
  for(let x of [-10.2,10.2])box(r,.18,.4,14.4,m.wall,x,.2,0);
  box(r,20.5,1.8,.22,m.wall,0,.9,-7.2);
  for(let x of [-7,-2,3,8])box(r,.08,.08,14,m.yellow,x,.035,0);
  box(r,3.8,.018,6.1,m.dark,0,.011,0);for(let z of [-3.1,3.1])box(r,4.0,.03,.095,m.yellow,0,.026,z);
  for(let x of [-2.15,2.15]){box(r,.38,3.35,.6,m.blue,x,1.65,0);box(r,.82,.16,.9,m.yellow,x,.08,0);box(r,.26,.2,3.3,m.dark,x,.24,0)}
  this.station('ZDVIHÁK',STATIONS.lift,m.yellow);this.station('ŠTART',STATIONS.start,m.green);
  let charge=this.station('NABÍJAČKA',STATIONS.charger,m.blue);box(charge,.65,.38,.55,m.dark,0,.57,0);box(charge,.49,.11,.08,glow('#5acaff',1.2),0,.62,.31);
  this.upgradeModels.charger=group(charge);box(this.upgradeModels.charger,.76,.22,.59,m.yellow,0,.88,0);this.sign(this.upgradeModels.charger,'V2 / 2s',0,1.18,0,1.5);
  let breaker=this.station('ISTIČ',STATIONS.breaker,m.red);box(breaker,.52,1.3,.24,m.metal,0,.85,0);this.breakerLamp=box(breaker,.22,.23,.12,glow('#76f6a0',1),0,1.3,.15);
  let order=this.station('DIELY / KURIÉR',STATIONS.order,m.brown);box(order,1.45,.65,.8,m.dark,0,.55,-.05);box(order,.65,.37,.09,m.white,0,1.0,.25);
  this.upgradeModels.courier=group(order);box(this.upgradeModels.courier,.8,.55,.55,m.green,0,.53,.9);this.sign(this.upgradeModels.courier,'EXPRES',0,1.3,.9,1.6);
  let scrap=this.station('ŠROT',STATIONS.scrap,m.brown);box(scrap,2.1,.14,1.75,m.dark,0,.1,0);for(let x of [-1,1])box(scrap,.12,.95,1.8,m.brown,x,.52,0);for(let z of [-.85,.85])box(scrap,2.0,.95,.12,m.brown,0,.52,z);
  let gen=this.upgradeModels.generator=group(r,-8.2,0,-3.0);box(gen,1.2,.9,.9,m.green,0,.45,0);for(let i=0;i<4;i++)box(gen,.05,.38,.12,m.dark,-.35+i*.24,.43,.48);this.sign(gen,'GENERÁTOR',0,1.45,0,2);
  const coffee=this.upgradeModels.coffee=group(r,8.0,0,1.0);box(coffee,1,.9,.75,m.white,0,.45,0);box(coffee,.45,.5,.5,m.dark,.06,1.12,0);cyl(coffee,.13,.24,m.brown,.1,.76,.32);this.sign(coffee,'KÁVA +30%',0,1.8,0,1.75);
  const vacuum=this.upgradeModels.vacuum=group(r,-7,0,5.6);cyl(vacuum,.52,.24,m.green,0,.14,0);cyl(vacuum,.18,.15,m.dark,0,.32,0);this.sign(vacuum,'VYSÁVAČ',0,1,0,1.6);
  // Tool and supply benches, kept behind portable pickup locations.
  box(r,4.8,.75,.85,m.brown,-6.2,.38,-6.3);this.sign(r,'NÁRADIE',-6.2,1.5,-6.3,2.5);
  box(r,3.4,.7,.45,m.dark,6.1,.35,-6.5);this.sign(r,'SKLAD DIELOV',6.1,1.5,-6.5,2.6);
  box(r,3.8,.12,1.1,m.brown,-5.7,.07,2.8);this.sign(r,'LAK',-5.7,1.35,2.9,1.4);
  for(const [k,g] of Object.entries(this.upgradeModels))g.visible=false;
 }
 buildCar(){
  const m=this.mats,g=this.carRoot=group(this.root,0,0,0);this.carColor=material(COLORS.red,.45,.25);this.body=box(g,1.9,.54,4.15,this.carColor,0,.68,0);box(g,1.66,.35,1.55,this.carColor,0,1.1,.43);
  this.glassMat=material('#b4dce8',.34,.1);this.windshield=box(g,1.45,.38,.08,this.glassMat,0,1.3,-.31);this.windshield.rotation.x=-.30;
  this.hood=group(g,0,1.0,-.67);box(this.hood,1.85,.12,1.4,this.carColor,0,0,-.70);box(g,1.72,.12,1.22,m.dark,0,.75,-1.45);
  this.engine=group(g,0,0,0);box(this.engine,.88,.36,.78,m.metal,-.13,.97,-1.5);this.beltMesh=torus(this.engine,.19,.04,m.dark.clone(),-.35,1.15,-1.90);
  this.batteryMesh=box(this.engine,.52,.34,.48,m.green.clone(),.56,1.0,-1.53);this.coolantMesh=cyl(this.engine,.18,.30,m.blue.clone(),.55,1.02,-1.98);this.fuseMesh=box(this.engine,.21,.17,.22,m.yellow.clone(),.54,1.05,-.98);
  this.bumper=box(g,2.0,.23,.20,m.dark,0,.52,-2.16);this.rear=box(g,1.9,.24,.18,m.dark,0,.52,2.17);
  this.headlights=[];for(let x of [-.69,.69]){let h=box(g,.47,.23,.12,glow('#fff2a1',.9),x,.84,-2.11);this.headlights.push(h)}
  this.exhaust=cyl(g,.11,.55,m.metal.clone(),-.58,.27,2.0);this.exhaust.rotation.x=Math.PI/2;
  this.wheelModels=[];for(const w of WHEELS){let q=group(g,w.x*.85,.45,w.z);const tire=group(q);let rubber=cyl(tire,.45,.31,m.rubber,0,0,0,.45,20);rubber.rotation.z=Math.PI/2;let disc=cyl(tire,.30,.34,m.metal,0,0,0,.30,16);disc.rotation.z=Math.PI/2;for(let a of [-1,1]){let ring=torus(tire,.34,.045,m.dark,a*.16,0,0);ring.rotation.y=Math.PI/2}
   let brake=cyl(q,.31,.06,m.red.clone(),0,0,0,.31,18);brake.rotation.z=Math.PI/2;let shock=cyl(q,.08,.50,m.blue.clone(),0,.25,.12);
   this.wheelModels.push({tire,brake,shock,root:q});
  }
  this.flames=[];for(let i=0;i<9;i++){let f=group(g,(i%3-1)*.38,1.04,-1.6+Math.floor(i/3)*.65);let outer=mesh(f,new T.ConeGeometry(.24,.85,7),glow('#ff6329',2.3),0,.45,0);let inner=mesh(f,new T.ConeGeometry(.12,.48,6),glow('#ffd63c',2.8),0,.25,.03);this.flames.push(f)}
 }
 makePlayerModel(id){
  const g=group(this.root),m=this.mats,paint=material(id==='p1'?'#36bed1':'#f1a744');const body=group(g);cyl(body,.29,.72,paint,0,.94,0,.28);sphere(body,.23,m.white,0,1.5,0);box(body,.26,.14,.12,m.dark,0,1.48,-.20);
  for(const x of [-.14,.14]){cyl(body,.11,.35,m.dark,x,.39,0);box(body,.23,.15,.37,m.dark,x,.16,-.07)}
  for(const x of [-.36,.36])cyl(body,.095,.46,paint,x,.85,0);
  let arrow=mesh(body,new T.ConeGeometry(.13,.25,3),m.white,0,.17,-.50);arrow.rotation.x=-Math.PI/2;
  const sp=label(id==='p1'?'HRÁČ 1':'HRÁČ 2',1.6,.38,id==='p1'?'#074254':'#624114');sp.position.y=2.0;g.add(sp);
  return{g,body,sp,first:true}
 }
 makeItemModel(it){
  const g=group(this.root),t=it.type,m=this.mats,mat=material(partPalette(t),.67,.17),plain=isScrap(t)?t.slice(6):t;
  if(plain==='wheel'){let a=cyl(g,.39,.26,isScrap(t)?mat:m.rubber,0,.06,0,.39,18);a.rotation.z=Math.PI/2;let b=cyl(g,.25,.29,m.metal,0,.06,0,.25,16);b.rotation.z=Math.PI/2}
  else if(plain==='brake'){let a=cyl(g,.30,.12,mat,0,.08,0,.30,16);a.rotation.z=Math.PI/2;let b=torus(g,.16,.035,m.dark,0,.08,0);b.rotation.y=Math.PI/2}
  else if(plain==='shock'){cyl(g,.12,.60,mat,0,.20,0,.12,12);cyl(g,.07,.35,m.chrome,0,.65,0)}
  else if(plain==='extinguisher'){cyl(g,.17,.58,mat,0,.22,0);cyl(g,.09,.13,m.dark,0,.55,0);box(g,.22,.05,.09,m.dark,.09,.62,0)}
  else if(plain==='wrench'){box(g,.12,.12,.55,mat,0,.05,0);torus(g,.13,.05,mat,0,.05,-.30).rotation.x=Math.PI/2}
  else if(plain==='hammer'||plain==='mop'){cyl(g,.055,.65,mat,0,.18,0);box(g,plain==='mop'?.4:.32,.13,.18,plain==='mop'?m.white:m.metal,0,.49,0)}
  else if(plain==='belt'){let a=torus(g,.23,.055,mat,0,.14,0);a.rotation.x=Math.PI/2}
  else if(plain==='pan'||plain==='oilpan'){box(g,.52,.10,.41,mat,0,.06,0);for(let x of [-.23,.23])box(g,.07,.17,.41,m.dark,x,.12,0)}
  else if(plain==='glass'){box(g,.66,.42,.045,mat,0,.19,0)}
  else if(plain.startsWith('paint-')){cyl(g,.13,.37,mat,0,.16,0);cyl(g,.075,.09,m.dark,0,.39,0)}
  else if(plain==='oil'||plain==='coolant'){box(g,.32,.5,.24,mat,0,.23,0);cyl(g,.07,.10,m.dark,.08,.53,0)}
  else if(plain==='package'){box(g,.48,.42,.42,mat,0,.18,0);box(g,.055,.43,.44,m.yellow,0,.18,0)}
  else if(plain==='obd'){box(g,.46,.31,.12,mat,0,.09,0);box(g,.31,.21,.025,m.dark,0,.09,-.071)}
  else if(plain==='welder'||plain==='compressor'){box(g,.38,.31,.3,mat,0,.11,0);cyl(g,.045,.30,m.dark,.18,.26,0).rotation.z=Math.PI/2}
  else if(plain==='alternator'){let a=cyl(g,.23,.42,mat,0,.15,0);a.rotation.z=Math.PI/2}
  else{box(g,.38,.28,.31,mat,0,.12,0);if(plain.startsWith('battery'))for(let x of [-.1,.1])cyl(g,.05,.08,m.metal,x,.3,0)}
  const sp=label(it.state==='package'?itemName(it.contained):itemName(t),isScrap(t)?1.35:1.55,.35,isScrap(t)?'#593626':'#233b44');sp.position.y=.93;g.add(sp);
  return{g,sp,type:t,contained:it.contained,first:true}
 }
 syncItems(s,id,dt){const ids=new Set(s.items.map(x=>x.id));for(let [key,model] of this.itemModels)if(!ids.has(key)||s.items.find(x=>x.id===key)?.type!==model.type){this.root.remove(model.g);model.g.traverse(o=>{o.geometry?.dispose();if(o.material?.map)o.material.map.dispose()});this.itemModels.delete(key)}
  let local=s.players[id];for(let it of s.items){if(it.state==='removed')continue;let model=this.itemModels.get(it.id);if(!model){model=this.makeItemModel(it);this.itemModels.set(it.id,model)}
   let pos=V(it.x,it.y,it.z);if(it.state==='held'){let p=s.players[it.owner],pm=this.playerModels.get(it.owner);if(p&&pm){pos.set(pm.g.position.x+Math.sin(p.facing)*.52,.98,pm.g.position.z-Math.cos(p.facing)*.52);model.g.rotation.y=p.facing}}
   if(model.first||model.g.position.distanceTo(pos)>3){model.g.position.copy(pos);model.first=false}else model.g.position.lerp(pos,Math.min(1,dt*15));
   if(it.state==='flight'){model.g.rotation.x+=dt*8;model.g.rotation.z+=dt*5}else if(it.state!=='held'){model.g.rotation.x=0;model.g.rotation.z=0}
   const d=local?Math.hypot(local.x-it.x,local.z-it.z):99;model.sp.visible=it.state!=='held'&&(d<4.4||it.state==='charging');model.g.visible=true;
  }
 }
 syncPlayers(s,id,dt){for(const [pid,p] of Object.entries(s.players)){let v=this.playerModels.get(pid);if(!v){v=this.makePlayerModel(pid);this.playerModels.set(pid,v)}v.g.visible=p.connected;
   const dest=V(p.x,0,p.z);if(v.first||v.g.position.distanceTo(dest)>3){v.g.position.copy(dest);v.first=false}else v.g.position.lerp(dest,Math.min(1,dt*14));
   v.body.rotation.y=p.facing;v.body.rotation.z=T.MathUtils.lerp(v.body.rotation.z,p.stun>0?Math.PI*.48:0,Math.min(1,dt*10));v.body.position.y=p.stun>0?-.2:0
  }}
 syncPuddles(s){const ids=new Set(s.puddles.map(p=>p.id));for(const [id,m] of this.puddleModels)if(!ids.has(id)){this.root.remove(m);m.geometry.dispose();m.material.dispose();this.puddleModels.delete(id)}
  for(const p of s.puddles){let m=this.puddleModels.get(p.id);if(!m){m=mesh(this.root,new T.CircleGeometry(1,22),new T.MeshBasicMaterial({color:p.kind==='water'?'#599ed0':'#303028',transparent:true,opacity:.7,depthWrite:false}),p.x,.025,p.z);m.rotation.x=-Math.PI/2;this.puddleModels.set(p.id,m)}m.scale.set(p.radius,p.radius*.78,1)}
 }
 render(s,id,dt,time){
  dt=Math.min(.1,dt||.016);this.syncPlayers(s,id,dt);this.syncItems(s,id,dt);this.syncPuddles(s);
  this.carRoot.visible=!!s.car;
  if(s.car){let c=s.car;this.carColor.color.set(COLORS[c.paintApplied||c.color]||COLORS.red);this.carRoot.position.y=T.MathUtils.lerp(this.carRoot.position.y,c.lift?1.12:0,Math.min(1,dt*6));
   this.hood.rotation.x=T.MathUtils.lerp(this.hood.rotation.x,c.hood?1.02:0,Math.min(1,dt*8));this.bumper.rotation.z=c.faults.bumper?.22:0;this.windshield.material.color.set(c.faults.glass?'#de7f87':'#b4dce8');
   for(let i=0;i<2;i++){let fault=c.faults[i?'lightR':'lightL'];this.headlights[i].material.color.set(fault?'#933b40':'#fff2a1');this.headlights[i].material.emissive.set(fault?'#852b31':'#ffce67')}
   this.batteryMesh.visible=!c.batteryOut;this.batteryMesh.material.color.set(c.faults.battery?'#927046':'#50d287');this.beltMesh.material.color.set(c.faults.belt?'#d36063':'#303a42');this.coolantMesh.material.color.set(c.faults.coolant?'#db7860':'#3998ed');this.fuseMesh.material.color.set(c.faults.fuse?'#d34249':'#efc83b');
   for(let i=0;i<4;i++){const w=c.wheels[i],a=this.wheelModels[i];a.tire.visible=w.installed;a.brake.visible=!w.installed;a.shock.visible=!w.installed;a.brake.material.color.set(w.needsBrake?'#e54d58':'#abb6bd');a.shock.material.color.set(w.needsShock?'#398ee5':'#abb6bd');a.tire.scale.set(1,1,CLAMP01(w.pressure/90)*.18+.82)}
   this.exhaust.material.color.set(c.faults.exhaust?'#b2734b':'#abb6bd');
   for(let i=0;i<this.flames.length;i++){let f=this.flames[i];f.visible=c.fire>0&&i<c.fire*3;f.scale.setScalar(.85+Math.sin(time*8+i*1.7)*.23)}
  }
  this.hemi.intensity=s.power?2.2:.26;this.sun.intensity=s.power?2.4:.20;this.scene.background.set(s.power?'#18222b':'#291a22');this.scene.fog.color.copy(this.scene.background);this.breakerLamp.material.color.set(s.power?'#76f6a0':'#ff5262');this.breakerLamp.material.emissive.set(s.power?'#76f6a0':'#ff5262');
  for(let [k,g] of Object.entries(this.upgradeModels))g.visible=!!s.upgrades[k];
  let p=s.players[id],x=p?.x||0,z=p?.z||0;if(this.aspect>1.3){x=T.MathUtils.clamp(x*.45,-3,3);z=T.MathUtils.clamp(z*.4,-2,2)}
  this.camCenter.lerp(V(x,0,z),Math.min(1,dt*5));this.camera.position.set(this.camCenter.x,15,this.camCenter.z+12);this.camera.lookAt(this.camCenter.x,0,this.camCenter.z);
  this.renderer.render(this.scene,this.camera)
 }
}
const CLAMP01=v=>Math.max(0,Math.min(1,v));
