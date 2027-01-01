import {VERSION,createWorld,join,step,movePlayer,action,context,objective,online,loc,worldLocations,dist,reset,baseSafe} from './simulation.js?v=050';
import {DiveWorld} from './world.js?v=050';
import {Session,validCode} from './network.js?v=050';
import {Controls} from './controls.js?v=050';
import {UnderwaterAudio} from './audio.js?v=050';
import {MATERIALS,MATERIAL_NAMES,SUITS,RECIPE_COSTS,packCount,canCraft,canCraftLamp,suitRating,maxOxygen,depthAt} from './survival.js?v=050';
import {MODULE_TYPES,modules,powerMap,habitatAt,habitatPowered,storageAccess,buildTarget,canPlace,removeTarget,canRemove,hatchPoint} from './building.js?v=050';
import {TOOL_RECIPES,SCAN_NAMES,scanTarget,scansCount,canCraftTool,waterSource} from './life-support.js?v=050';
import {loadWorld,saveWorld} from './save.js?v=050';
const $=id=>document.getElementById(id);const show=(id,v)=>$(id).classList.toggle('hidden',!v);
let s=createWorld({practice:true}),id='p1',mode='menu',session=null,paused=false,view=null,ctxAction=null,time=0,frameCount=0,statStart=performance.now(),last=performance.now(),eventSeen=-1,eventAt=0,displayPos=null;
let inventoryOpen=false,buildOpen=false,buildMode=null,buildPreview=null,lastSave=0,inventoryKey='',scannerMode=false,invTab='materials',craftTab='gear';
const tutorialTest=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('tutorial');
const loadOrCreate=practice=>loadWorld(practice)||createWorld({practice,kind:'survival'});
const persist=()=>{if(s.survival&&session?.role!=='guest')saveWorld(s)};
let graphics='balanced';try{graphics=localStorage.getItem('ds-graphics')||'balanced'}catch{}$('graphics').value=graphics;
const audio=new UnderwaterAudio();const controls=new Controls($('hud'),{onInteract:()=>{if(mode!=='play'||paused||inventoryOpen||buildOpen||!ctxAction||$('interact').disabled)return;const command=ctxAction.id;if(session)session.perform(command);else action(s,id,command);if(/^(build|remove):/.test(command))cancelBuild();audio.tone(530,.11)},onLight:()=>{if(mode!=='play'||paused)return;if(session)session.perform('light');else action(s,id,'light');audio.tone(340,.08)}});
function status(msg){$('menu-status').textContent=msg;$('lobby-status').textContent=msg;$('network-status').textContent=mode==='play'?(online(s)?'● CO-OP':'○ ODPOJENÉ'):msg}
function scene(){if(view)return true;try{view=new DiveWorld($('canvas'),graphics);return true}catch(e){$('fatal-text').textContent='WebGL 2 nie je dostupné alebo sa nepodarilo inicializovať: '+e.message;show('fatal',true);return false}}
function enter(){if(!scene())return;mode='play';paused=false;inventoryOpen=false;buildOpen=false;cancelBuild();cancelScanner();show('builder-screen',false);show('inventory-screen',false);show('menu',false);show('lobby',false);show('result',false);show('pause-screen',false);show('hud',true);controls.clear();if(s.survival){controls.yaw=0;controls.pitch=-.24}controls.active=true;displayPos=null;eventSeen=-1;audio.start()}
function updateWorld(w){if(!w)return;const old=s?.players?.[id];if(session?.role==='guest'&&old&&w.players[id]&&mode==='play'&&dist(old,w.players[id])<1.6&&!old.down&&!w.players[id].down&&w.status==='active'&&online(w)){const n=w.players[id];n.x=.60*old.x+.40*n.x;n.y=.60*old.y+.40*n.y;n.z=.60*old.z+.40*n.z}s=w;if(mode==='play'&&s.status==='active'&&!paused&&!inventoryOpen&&!buildOpen){show('result',false);controls.active=true}}
function startHost(){if(!globalThis.Peer){status('Sieťový modul sa nenačítal. Obnov stránku.');return}if(!scene())return;audio.start();s=tutorialTest?createWorld():loadOrCreate(false);id='p1';session=new Session({world:s,onConnected:()=>{if(mode==='lobby')enter()},onState:updateWorld,onStatus:status});mode='lobby';show('menu',false);show('lobby',true);$('lobby-title').textContent='ČAKÁM NA PARTNERA';let code=session.host();$('room-display').textContent=code;show('copy',true);}
function startGuest(code){if(!validCode(code)){status('Zadaj šesť znakov kódu.');return}if(!globalThis.Peer){status('Sieťový modul sa nenačítal.');return}if(!scene())return;audio.start();id='p2';s=createWorld();session=new Session({world:s,onConnected:()=>{if(mode==='lobby')enter()},onState:updateWorld,onStatus:status});mode='lobby';show('menu',false);show('lobby',true);$('lobby-title').textContent='PRIPÁJAM SA K PARTNEROVI';$('room-display').textContent=code;show('copy',false);session.guest(code)}
function toMenu(){persist();inventoryOpen=false;buildOpen=false;cancelBuild();cancelScanner();show('builder-screen',false);show('inventory-screen',false);session?.close();session=null;mode='menu';id='p1';s=createWorld({practice:true});controls.clear();controls.active=false;controls.yaw=0;controls.pitch=0;paused=false;try{document.exitPointerLock()}catch{}show('menu',true);for(let n of ['hud','lobby','result','pause-screen'])show(n,false)}
$('host').onclick=startHost;$('join-form').onsubmit=e=>{e.preventDefault();startGuest($('room-code').value.trim().toUpperCase())};$('room-code').addEventListener('input',e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6));
let roomParam=new URLSearchParams(location.search).get('room');if(roomParam&&validCode(roomParam.toUpperCase()))$('room-code').value=roomParam.toUpperCase();
$('solo').onclick=()=>{session?.close();session=null;id='p1';s=loadOrCreate(true);controls.yaw=0;controls.pitch=0;enter()};
$('practice').onclick=()=>{session?.close();session=null;id='p1';s=createWorld({practice:true});controls.yaw=0;controls.pitch=0;enter()};
$('copy').onclick=async()=>{if(!session?.code)return;let u=new URL(location.href);u.searchParams.set('room',session.code);try{await navigator.clipboard.writeText(u.href);status('Pozvánka skopírovaná. Pošli ju partnerovi.')}catch{status('Kód miestnosti: '+session.code)}};
$('cancel').onclick=toMenu;$('exit').onclick=toMenu;$('result-exit').onclick=toMenu;
$('graphics').onchange=e=>{graphics=e.target.value;try{localStorage.setItem('ds-graphics',graphics)}catch{}view?.setQuality(graphics)};
$('sound').onclick=()=>{$('sound').textContent=audio.toggle()?'🔊':'🔇'};
function restart(){if(session?.role==='guest'||s.survival)return;if(session)session.restart();else reset(s);controls.yaw=0;controls.pitch=0;eventSeen=-1;paused=false;show('result',false);show('pause-screen',false);controls.active=true}
$('restart').onclick=restart;$('again').onclick=restart;
$('pause').onclick=()=>{if(mode!=='play')return;paused=true;controls.clear();controls.active=false;try{document.exitPointerLock()}catch{};show('pause-screen',true);$('restart').disabled=session?.role==='guest';show('restart',!s.survival);$('pause-note').textContent=s.survival?(s.practice?'Svet pozastavený. Priebeh sa automaticky ukladá.':'Svet sa automaticky ukladá u hostiteľa.'):(s.practice?'Tréning pozastavený.':'CO-OP misia pokračuje, kým je partner pripojený.')};
$('resume').onclick=()=>{paused=false;controls.active=true;show('pause-screen',false)};
function cancelScanner(){scannerMode=false;view?.setScannerMode(false,null);$('scanner-toggle').classList.remove('selected')}
function cancelBuild(){buildMode=null;buildPreview=null;view?.setBuildPreview(null);show('build-hint',false);$('build-menu').classList.remove('selected');}
function closeBuilder(){buildOpen=false;show('builder-screen',false);controls.active=true;}
$('build-menu').onclick=()=>{if(!s.survival||paused||inventoryOpen)return;if(buildMode){cancelBuild();return}cancelScanner();buildOpen=true;controls.clear();controls.active=false;try{document.exitPointerLock()}catch{}$('build-materials').textContent='Stavebný minerál v batohu: '+s.players[id].bag.ore+' · moduly: '+modules(s).length+'/24';show('builder-screen',true)};
$('close-builder').onclick=closeBuilder;
document.querySelectorAll('[data-build]').forEach(btn=>btn.onclick=()=>{buildMode=btn.dataset.build;closeBuilder();$('build-menu').classList.add('selected')});
$('remove-module').onclick=()=>{buildMode='remove';closeBuilder();$('build-menu').classList.add('selected')};
function performSurvival(what){if(session)session.perform(what);else action(s,id,what);persist();renderInventory()}
function renderInventory(){const p=s.players[id];if(!s.survival||!p)return;
 const water=waterSource(s,p),peer=s.players[id==='p1'?'p2':'p1'],peerNear=!!peer?.connected&&dist(p,peer)<=2.6&&packCount(peer)<12;
 const key=JSON.stringify([p.suit,p.lampTier,p.tools,s.recorder.delivered,p.bag,s.survival.storage,baseSafe(p,s),storageAccess(s,p),online(s),Math.floor(p.hunger),Math.floor(p.hydration),s.survival.scans,water?.stock,peerNear,invTab,craftTab]);if(key===inventoryKey)return;inventoryKey=key;
 const gear=SUITS[p.suit];$('suit-status').textContent=gear.name+' · bezpečná hĺbka '+gear.depth+' m · O₂ '+gear.oxygen;
 const foods=['fish','meal','water'],keys=MATERIALS.filter(k=>invTab==='food'?foods.includes(k):!foods.includes(k));
 $('resource-table').innerHTML='<div class="resource-row heading"><span>Materiál</span><span>Batoh</span><span>Sklad</span><span>Vziať</span></div>'+keys.map(k=>'<div class="resource-row"><span>'+MATERIAL_NAMES[k]+'</span><b>'+p.bag[k]+'</b><b>'+s.survival.storage[k]+'</b><button class="take-item" data-take="'+k+'" aria-label="Vziať '+MATERIAL_NAMES[k]+'" '+(!storageAccess(s,p)||s.survival.storage[k]<1||packCount(p)>=12||!online(s)?'disabled':'')+'>+</button></div>').join('');
 $('craft-note').textContent=baseSafe(p,s)?'Výroba čerpá zo spoločného skladu.':storageAccess(s,p)?'Sklad je dostupný. Výroba v napájanom habitate.':'Výroba a vykladanie iba v úkryte alebo pri sklade.';
 $('deposit').disabled=!storageAccess(s,p)||packCount(p)===0||!online(s);
 const lamp=$('lamp-upgrade');lamp.disabled=!online(s)||!canCraftLamp(s,p,q=>baseSafe(q,s));lamp.textContent=p.lampTier?'HLBINNÉ SVETLO ✓':s.recorder.delivered?'HLBINNÉ SVETLO | 1× Kovový šrot, 1× Abyssová geóda':'HLBINNÉ SVETLO · PLÁN VO VRAKU';
 for(const t of [1,2]){const btn=$('suit'+t);btn.disabled=!online(s)||!canCraft(s,p,t,q=>baseSafe(q,s));btn.textContent=SUITS[t].name.toUpperCase()+' · '+SUITS[t].depth+' M | '+Object.entries(RECIPE_COSTS[t]).map(([k,n])=>n+'× '+MATERIAL_NAMES[k]).join(', ')+(p.suit>=t?' ✓':'');}
 $('research-status').textContent='Spoločný výskum '+scansCount(s)+'/3 pre plutvy · '+(Object.keys(s.survival.scans).map(k=>SCAN_NAMES[k]).join(', ')||'bez objavov');
 for(const [t,name] of [['scanner','SKENER'],['cutter','REZAČKA'],['fins','VÝKONNÉ PLUTVY']]){const btn=$('craft-'+t);btn.disabled=!online(s)||!canCraftTool(s,p,t,q=>baseSafe(q,s));btn.textContent=name+(p.tools[t]?' ✓':' | '+Object.entries(TOOL_RECIPES[t]).map(([k,n])=>n+'× '+MATERIAL_NAMES[k]).join(', ')+(t==='fins'&&scansCount(s)<3?' · 3 SKENY':'') )}
 $('food-status').textContent='Hlad '+Math.round(p.hunger)+'% · voda '+Math.round(p.hydration)+'% · '+(water?'zásobník: '+water.stock:'mimo zásobníka');
 $('cook').disabled=!online(s)||!baseSafe(p,s)||!(p.bag.fish>0||s.survival.storage.fish>0&&packCount(p)<12);
 $('eat').disabled=!online(s)||p.hunger>=100||!p.bag.fish&&!p.bag.meal;$('eat').textContent=p.bag.meal?'ZJESŤ VARENÚ RYBU':'ZJESŤ SUROVÚ RYBU';
 $('drink').disabled=!online(s)||p.hydration>=100||!p.bag.water;
 $('collect-water').disabled=!online(s)||!water?.stock||packCount(p)>=12;$('collect-water').textContent='VZIAŤ VODU'+(water?' ('+water.stock+')':'');
 $('give-water').disabled=!online(s)||!peerNear||!p.bag.water;$('give-food').disabled=!online(s)||!peerNear||!p.bag.fish&&!p.bag.meal;
 for(const btn of document.querySelectorAll('[data-inv]'))btn.classList.toggle('selected',btn.dataset.inv===invTab);
 for(const btn of document.querySelectorAll('[data-craft-tab]'))btn.classList.toggle('selected',btn.dataset.craftTab===craftTab);
 for(const name of ['gear','tools','food'])show(name+'-pane',name===craftTab);
}
$('resource-table').onclick=e=>{const b=e.target.closest('[data-take]');if(b&&!b.disabled)performSurvival('take:'+b.dataset.take)};
document.querySelectorAll('[data-inv]').forEach(btn=>btn.onclick=()=>{invTab=btn.dataset.inv;inventoryKey='';renderInventory()});
document.querySelectorAll('[data-craft-tab]').forEach(btn=>btn.onclick=()=>{craftTab=btn.dataset.craftTab;if(craftTab==='food')invTab='food';inventoryKey='';renderInventory()});
$('inventory').onclick=()=>{if(!s.survival||paused||buildOpen)return;cancelBuild();cancelScanner();inventoryOpen=true;inventoryKey='';controls.clear();controls.active=false;try{document.exitPointerLock()}catch{}show('inventory-screen',true);renderInventory()};
$('close-inventory').onclick=()=>{inventoryOpen=false;controls.active=true;show('inventory-screen',false)};
$('scanner-toggle').onclick=()=>{if(!s.survival||!s.players[id]?.tools.scanner||paused||inventoryOpen||buildOpen)return;cancelBuild();scannerMode=!scannerMode;$('scanner-toggle').classList.toggle('selected',scannerMode);if(!scannerMode)view?.setScannerMode(false,null)};
$('eat').onclick=()=>performSurvival('eat');$('cook').onclick=()=>performSurvival('cook');$('drink').onclick=()=>performSurvival('drink');$('collect-water').onclick=()=>performSurvival('water:collect');
$('give-water').onclick=()=>performSurvival('give:water');$('give-food').onclick=()=>performSurvival('give:'+(s.players[id].bag.meal?'meal':'fish'));
$('deposit').onclick=()=>performSurvival('deposit');$('suit1').onclick=()=>performSurvival('craft:suit1');$('suit2').onclick=()=>performSurvival('craft:suit2');$('lamp-upgrade').onclick=()=>performSurvival('craft:lamp');
for(const t of ['scanner','cutter','fins'])$('craft-'+t).onclick=()=>performSurvival('craft:'+t);
window.addEventListener('pagehide',persist);document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});
function renderHUD(now){let p=s.players[id];if(!p)return;let peer=s.players[id==='p1'?'p2':'p1'];const oxy=100*p.o2/maxOxygen(p);$('o2-value').textContent=Math.round(oxy)+'%';$('hp-value').textContent=Math.round(p.hp)+'%';$('o2-bar').style.width=oxy+'%';$('hp-bar').style.width=p.hp+'%';$('o2-bar').style.background=p.o2<25?'#ff8b67':'#6ce4d0';
 $('objective').textContent=objective(s,id);$('valve-indicator').textContent=s.doorOpen?'◆ ◆':s.valves.map(v=>v?'◆':'◇').join(' ');$('partner').textContent=s.practice?(s.survival?'SOLO SVET':'TRÉNING · ASISTENCIA'):peer?.connected?'PARTNER '+Math.round(dist(p,peer))+' m'+(peer.down?' · SOS':''):'PARTNER ODPOJENÝ';$('network-status').textContent=s.practice?'● OFFLINE':online(s)?'● CO-OP':'○ ČAKÁM';
 show('hunger',!!s.survival);$('hunger-value').textContent=Math.round(p.hunger)+'%';$('hunger-bar').style.width=p.hunger+'%';show('hydration',!!s.survival);$('hydration-value').textContent=Math.round(p.hydration)+'%';$('hydration-bar').style.width=p.hydration+'%';show('scanner-toggle',!!s.survival&&p.tools.scanner);show('inventory',!!s.survival);show('build-menu',!!s.survival);$('objective-type').textContent=s.survival?'PRIESKUM':'AKTÍVNA ÚLOHA';show('valve-indicator',!s.survival);if(inventoryOpen)renderInventory();
 let target=s.survival?worldLocations(s).base:!s.doorOpen?(s.valves[0]?.id===id?loc.valve0: s.valves[1]?.id===id?loc.valve1:dist(p,loc.valve0)<dist(p,loc.valve1)?loc.valve0:loc.valve1):s.recorder.attached.length>=(s.practice?1:2)?loc.rack:s.recorder;
 let targetName='ZÁKLADŇA';if(s.survival){const power=powerMap(s);for(const h of modules(s)){if(h.type==='habitat'&&power.has(h.id)){const q=hatchPoint(h);if(dist(p,q)<dist(p,target)){target=q;targetName='HABITAT'}}}}
 let bearing=Math.atan2(-(target.x-p.x),-(target.z-p.z))-controls.yaw;let angle=Math.atan2(Math.sin(bearing),Math.cos(bearing));$('direction-arrow').style.transform='rotate('+(-angle*180/Math.PI)+'deg)';$('direction-text').textContent=s.survival?targetName+(target.y-p.y>2?' ↑':target.y-p.y< -2?' ↓':''):s.doorOpen?(s.recorder.attached.length>=(s.practice?1:2)?'ZÁKLADŇA':'SCHRÁNKA'):'VRAK';$('range').textContent=Math.round(dist(p,target))+' m k cieľu · '+(baseSafe(p,s)?'DOPĹŇANIE O₂':'VO VODE');$('depth').innerHTML='HĹBKA <b>'+Math.round(depthAt(p.y))+' m</b>'+(s.survival?' / LIMIT '+suitRating(p)+' m':'');
 ctxAction=context(s,id);
 if(buildMode&&s.survival&&!buildOpen&&!inventoryOpen&&!paused){let m,q;if(buildMode==='remove'){m=removeTarget(s,p);q=canRemove(s,p,m)}else{m=buildTarget(p,controls.yaw,buildMode);q=canPlace(s,p,buildMode,m.x,m.z)}
  if(!online(s))q={ok:false,reason:'Čaká sa na partnera'};
  buildPreview={module:m||null,ok:q.ok};view?.setBuildPreview(m||null,q.ok&&buildMode!=='remove');
  ctxAction=q.ok&&m?{id:(buildMode==='remove'?'remove:':'build:')+m.id,label:buildMode==='remove'?'DEMONTOVAŤ':'POSTAVIŤ'}:null;
  $('build-hint').textContent=(m?MODULE_TYPES[m.type].name:'DEMONTÁŽ')+' · '+(q.ok?(buildMode==='remove'?'Vrátenie minerálu':'Pripravené na stavbu'):q.reason);
  $('build-hint').classList.toggle('invalid',!q.ok);show('build-hint',true);
 }else{buildPreview=null;view?.setBuildPreview(null);show('build-hint',false)}
 if(scannerMode&&s.survival&&!paused&&!inventoryOpen&&!buildOpen){const q=scanTarget(s,p);ctxAction=q&&online(s)?{id:'scan:'+q.category,label:'SKENOVAŤ'}:null;view?.setScannerMode(true,q);$('build-hint').textContent=q?'SKENER · '+SCAN_NAMES[q.category]:'SKENER · priblíž sa k živému alebo minerálnemu objektu';$('build-hint').classList.toggle('invalid',!q);show('build-hint',true)}
 else view?.setScannerMode(false,null);
 $('interact').disabled=!ctxAction||!!ctxAction.blocked||paused;$('interact').querySelector('b').textContent=ctxAction?.label||'INTERAKCIA';
 document.body.classList.toggle('danger',oxy<20||s.survival&&p.hydration<15||p.down||s.survival&&!baseSafe(p,s)&&depthAt(p.y)>suitRating(p));
 if(s.eventId!==eventSeen){eventSeen=s.eventId;eventAt=now;audio.event(s)}$('event').textContent=p.down?'POTÁPAČ VYRADENÝ · PARTNER MUSÍ POMÔCŤ':!online(s)?'Čakáme na partnera. Expedícia pozastavená.':now-eventAt<6500?s.event:'';
 if(s.status!=='active'){show('result',true);controls.active=false;controls.clear();$('result-title').textContent=s.status==='complete'?'MISIA SPLNENÁ':'EXPEDÍCIA ZLYHALA';$('result-desc').textContent=s.status==='complete'?'Výskumná schránka je bezpečne na základni. Čas '+Math.floor(s.time/60)+':'+String(Math.floor(s.time%60)).padStart(2,'0')+'.':'Obaja potápači potrebujú záchranu.';$('again').disabled=session?.role==='guest';$('again').textContent=session?.role==='guest'?'ČAKÁM NA HOSTITEĽA':'NOVÁ EXPEDÍCIA'}
 if(debug){$('debug-info').textContent=VERSION+' · '+mode+' '+id+'\nPOS '+[p.x,p.y,p.z].map(v=>v.toFixed(2)).join(' / ')+'\nDC '+view?.renderer.info.render.calls+' TRI '+view?.renderer.info.render.triangles+'\nVALVES '+JSON.stringify(s.valves)+'\nCARRY '+s.recorder.attached.join(',');}
}
const debug=new URLSearchParams(location.search).has('debug');show('debug-info',debug);
let lastRender=0;const localTest=new URLSearchParams(location.search).has("local")&&["localhost","127.0.0.1"].includes(location.hostname);
function frame(now){requestAnimationFrame(frame);let dt=Math.min(.10,(now-last)/1000);last=now;time+=dt;if(!view){return}if(mode==='play'){
 let inp=controls.input();if(!controls.active){inp={forward:0,strafe:0,vertical:0,yaw:controls.yaw,pitch:controls.pitch}}
 if(session){session.tick(dt,inp);if(session.role==='guest'&&!paused&&!inventoryOpen&&!buildOpen&&s.status==='active')movePlayer(s,id,inp,dt)}else if(!paused&&!inventoryOpen&&!buildOpen){movePlayer(s,id,inp,dt);step(s,dt)}
 if(now-lastSave>2000){lastSave=now;persist()}
 if(s.players[id]&&now-lastRender>=(localTest?41:15.5)){lastRender=now;renderHUD(now);view.update(s,id,controls,time,dt);frameCount++;}if(now-statStart>1000){$('fps').textContent=Math.round(frameCount*1000/(now-statStart))+' FPS';frameCount=0;statStart=now;}
 }else if((mode==='lobby'||mode==='menu')&&now-lastRender>150){lastRender=now;let p=s.players.p1;if(p){view.configureLayout(true);view.camera.position.set(-1.3,36.8,7.6);view.camera.rotation.y=Math.sin(time*.13)*.14;view.camera.rotation.x=-.24;view.renderer.render(view.scene,view.camera);}}
}
requestAnimationFrame(frame);
scene();
if(['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('local'))window.__deep={get state(){return s},get mode(){return mode},get session(){return session},get controls(){return controls},get locations(){return worldLocations(s)},get preview(){return buildPreview},get actionId(){return ctxAction?.id||null},get renderedModules(){return view?.moduleModels.size||0},get layout(){return {wreckX:view?.wreckRoot.position.x, wreckZ:view?.wreckRoot.position.z,beacons:view?.trainingRoute.visible,reef:view?.reefRoot.visible}},teleport(x,y,z){if(!s.players[id])return;Object.assign(s.players[id],{x,y,z});if(session?.role==='host')session.snapshot()},hostTeleport(player,x,y,z){if(session?.role==='guest')return;Object.assign(s.players[player],{x,y,z});session?.snapshot()},action(what){if(session)session.perform(what);else action(s,id,what)},snapshot(){session?.snapshot()},restart,loc};
