import {VERSION,newGame,online,context,orderChecklist,neededParts,stockCount,dispatch,tick} from './carLogic.js?v=220';
import {Session,SoloSession,validCode} from './network.js?v=220';
import {GarageView,itemName} from './world.js?v=220';
import {PARTS,UPGRADES,partPrice,deliveryLimit} from './shop.js?v=220';
import {movePlayer,heldItem,distance,STATIONS} from './player.js?v=220';
const $=id=>document.getElementById(id);
const show=(id,v)=>$(id).classList.toggle('hidden',!v);
const money=n=>new Intl.NumberFormat('sk-SK',{maximumFractionDigits:0}).format(n)+' €';
let s=newGame(),id='p1',session=null,mode='menu',view=null,overlay=null,ctx={},last=performance.now(),time=0,lastDraw=0,fpsStart=performance.now(),frames=0,eventSeen=-1,eventAt=0,netMessage='Čakáme na spojenie',partsKey='',shopKey='',listKey='',resultKey='';
const keys=new Set();let joy={x:0,z:0,pointer:null};
const localTest=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('local');
const debug=new URLSearchParams(location.search).has('debug');show('debug-info',debug);
function scene(){if(view)return view.assetsReady;try{view=new GarageView($('canvas'));view.ready.then(()=>{$('host').disabled=false;$('join').disabled=false;updateMenu();}).catch(e=>{$('fatal-text').textContent='3D modely sa nepodarilo načítať: '+e.message;show('fatal',true)});return false}catch(e){$('fatal-text').textContent='WebGL sa nepodarilo inicializovať: '+e.message;show('fatal',true);return false}}
function clearInput(){keys.clear();joy={x:0,z:0,pointer:null};$('knob').style.transform='translate(0,0)'}
function setStatus(text){netMessage=text;$('menu-status').textContent=text;$('lobby-status').textContent=text;$('offline-status').textContent=text+' · čas a opravy sú pozastavené.'}
function setOverlay(name){overlay=name;clearInput();show('parts-screen',name==='parts');show('details-screen',name==='details');show('pause-screen',name==='pause');if(name==='parts')partsKey=''}
function enterGame(){if(!scene())return;mode='game';setOverlay(null);show('menu',false);show('lobby',false);show('hud',true);eventSeen=-1;shopKey=resultKey=''}
function updateWorld(w){
 if(!w)return;const old=s?.players?.[id],fresh=w.players?.[id];
 if(session?.role==='guest'&&mode==='game'&&old&&fresh&&!fresh.stun&&!old.stun&&distance(old,fresh)<1.4&&w.phase==='active'&&online(w)){fresh.x=old.x*.60+fresh.x*.40;fresh.z=old.z*.60+fresh.z*.40}
 s=w;
}
function updateMenu(){const info=SoloSession.inspect(),saved=info.world;$('solo').disabled=false;$('solo').textContent=saved?'POKRAČOVAŤ SÓLO · DEŇ '+saved.day:info.status==='unsupported'||info.status==='unavailable'?'HRAŤ SÓLO BEZ ULOŽENIA':'HRAŤ SÓLO';show('solo-new',!!saved||info.status==='unsupported');setStatus(info.status==='unsupported'?'Neznáme uloženie je chránené. Nová kampaň ho prepíše iba po potvrdení.':info.status==='unavailable'?'Ukladanie je nedostupné, hru možno hrať bez neho.':Session.savedHost()?'Uložená CO-OP dielňa je dostupná · Vytvoriť hru ju obnoví.':'Hraj sólo alebo vytvor miestnosť pre dvoch.')}
function startSolo(resume=true){if(!scene())return;session?.close({forget:false});id='p1';session=new SoloSession({world:resume?SoloSession.saved():null,onState:updateWorld,replace:!resume,onStatus:t=>{$('save-warning').textContent=t;show('save-warning',!!t)}});s=session.world;session.save();enterGame();}
function startHost(){
 if(!globalThis.Peer){setStatus('PeerJS sa nenačítal. Obnov stránku alebo skontroluj internet.');return}if(!scene())return;
 const saved=Session.savedHost();s=saved?.world||newGame();id='p1';session=new Session({world:s,onState:updateWorld,onStatus:setStatus,onConnected:enterGame});mode='lobby';show('menu',false);show('lobby',true);$('lobby-title').textContent='ČAKÁM NA PARTNERA';let code=session.host(saved?.code,saved?.token);$('room-display').textContent=code;show('copy',true);
}
function startGuest(code){
 if(!validCode(code)){setStatus('Zadaj presne 6 písmen alebo číslic.');return}if(!globalThis.Peer){setStatus('PeerJS sa nenačítal. Obnov stránku.');return}if(!scene())return;
 s=newGame();id='p2';session=new Session({world:s,onState:updateWorld,onStatus:setStatus,onConnected:enterGame});mode='lobby';show('menu',false);show('lobby',true);$('lobby-title').textContent='PRIPÁJAM SA';$('room-display').textContent=code;show('copy',false);session.guest(code);
}
function menu({forget=false}={}){
 session?.close({forget});session=null;mode='menu';id='p1';s=newGame();show('save-warning',false);setOverlay(null);clearInput();show('menu',true);for(const n of ['hud','lobby','result-screen','shop-screen','offline-screen'])show(n,false);
 updateMenu();
}
$('solo').onclick=()=>startSolo(true);$('solo-new').onclick=()=>{if(confirm('Začať novú sólo kampaň? Aktuálna sólo hra sa prepíše.'))startSolo(false)};$('host').onclick=startHost;$('join-form').onsubmit=e=>{e.preventDefault();startGuest($('room-code').value.trim().toUpperCase())};
$('room-code').addEventListener('input',e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6));
let room=new URLSearchParams(location.search).get('room');if(room&&validCode(room.toUpperCase()))$('room-code').value=room.toUpperCase();
$('copy').onclick=async()=>{if(!session?.code)return;const url=new URL(location.href);url.searchParams.set('room',session.code);try{await navigator.clipboard.writeText(url.href);setStatus('Pozvánka skopírovaná · '+session.code)}catch{setStatus('Kód pre partnera: '+session.code)}};
$('cancel').onclick=()=>menu({forget:true});$('leave').onclick=()=>menu();$('result-menu').onclick=()=>menu({forget:!s.solo});$('shop-menu').onclick=()=>menu();$('offline-menu').onclick=()=>menu();
$('pause').onclick=()=>{$('pause-description').textContent=s.solo?'Sólo hra je pozastavená. Postup sa priebežne ukladá.':'Ak je partner pripojený, kampaň pokračuje aj počas tohto menu.';setOverlay('pause');session?.save()};$('resume').onclick=()=>setOverlay(null);$('close-parts').onclick=()=>setOverlay(null);$('close-details').onclick=()=>setOverlay(null);$('order-details').onclick=()=>setOverlay('details');
function send(command){const ok=session?.perform(command);if(localTest)window.__lastAction={command,ok,at:performance.now()};return ok}
function inputEnabled(){return mode==='game'&&s.phase==='active'&&online(s)&&!overlay&&!!s.players[id]&&!s.players[id].stun}
function doPickup(){if(!inputEnabled())return;const a=context(s,id).pickup;if(a)send({type:'pickup',itemId:a.itemId})}
function doUse(){if(!inputEnabled())return;const a=context(s,id).use;if(!a)return;if(a.id==='order-menu'){setOverlay('parts');return}send({type:'use',id:a.id})}
function doThrow(){if(inputEnabled()&&ctx.throw)send({type:'throw'})}
$('pickup').onclick=doPickup;$('use').onclick=doUse;$('throw').onclick=doThrow;
$('parts-list').onclick=e=>{let b=e.target.closest('[data-part]');if(b&&!b.disabled)send({type:'order-part',part:b.dataset.part})};
$('upgrade-list').onclick=e=>{let b=e.target.closest('[data-upgrade]');if(b&&!b.disabled)send({type:'buy-upgrade',key:b.dataset.upgrade})};
document.querySelectorAll('[data-pay]').forEach(b=>b.onclick=()=>send({type:'pay-debt',amount:Number(b.dataset.pay)}));$('ready').onclick=()=>send({type:'ready'});$('restart').onclick=()=>send({type:'restart'});$('endless').onclick=()=>send({type:'endless'});
const stick=$('stick'),knob=$('knob');
function stickMove(e){const b=stick.getBoundingClientRect(),rx=(e.clientX-b.left-b.width/2)/(b.width*.36),rz=(e.clientY-b.top-b.height/2)/(b.height*.36),n=Math.max(1,Math.hypot(rx,rz));joy.x=rx/n;joy.z=rz/n;const a=b.width*.29;knob.style.transform='translate('+joy.x*a+'px,'+joy.z*a+'px)'}
stick.addEventListener('pointerdown',e=>{if(!inputEnabled()||joy.pointer!==null)return;e.preventDefault();joy.pointer=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)});
stick.addEventListener('pointermove',e=>{if(joy.pointer===e.pointerId)stickMove(e)});
for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{if(joy.pointer===e.pointerId){joy={x:0,z:0,pointer:null};knob.style.transform='translate(0,0)'}});
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||!inputEnabled())return;
 if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE','KeyF','KeyG'].includes(e.code))e.preventDefault();
 keys.add(e.code);if(!e.repeat){if(e.code==='KeyE')doPickup();if(e.code==='KeyF')doUse();if(e.code==='KeyG')doThrow()}
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();session?.save()}});window.addEventListener('pagehide',()=>session?.save());
function input(){if(!inputEnabled())return{x:0,z:0};const x=joy.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),z=joy.z+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0);const n=Math.max(1,Math.hypot(x,z));return{x:x/n,z:z/n}}
function renderParts(){
 const needed=s.car?.scanned?neededParts(s):{},counts=Object.fromEntries(Object.keys(PARTS).map(k=>[k,stockCount(s,k)]));const key=JSON.stringify([s.cash,s.deliveries.length,s.upgrades.courier,s.upgrades.warehouse,needed,counts]);if(key===partsKey)return;partsKey=key;
 $('parts-cash').textContent='Hotovosť '+money(s.cash)+' · kuriér '+(s.upgrades.courier?'1,5 s':'4 s')+' · čaká '+s.deliveries.length+'/'+deliveryLimit(s)+(s.upgrades.warehouse?' · sklad −10 %':'');
 $('parts-list').innerHTML=Object.entries(PARTS).map(([k,p])=>'<div class="part-card"><b>'+p.name+'</b><small>V dielni / na ceste: '+counts[k]+(needed[k]?' · treba '+needed[k]:'')+'</small><button data-part="'+k+'" '+(s.cash<partPrice(s,k)||s.deliveries.length>=deliveryLimit(s)?'disabled':'')+'>OBJEDNAŤ · '+money(partPrice(s,k))+'</button></div>').join('');
}
function renderShop(){
 const key=JSON.stringify([s.day,s.cash,s.debt,s.reputation,s.upgrades,s.ready,s.endless,s.solo]);if(key===shopKey)return;shopKey=key;
 $('shop-title').textContent='DEŇ '+s.day+' SKONČIL';$('shop-summary').textContent='Dielňa '+(1+Number(!!s.upgrades.warehouse)+Number(!!s.upgrades.paintBooth))+'/3 krídla · Hotovosť '+money(s.cash)+' · dlh '+money(s.debt)+' · reputácia '+s.reputation+'%';
 document.querySelectorAll('[data-pay]').forEach(b=>b.disabled=s.cash<=0||s.debt<=0);
 $('upgrade-list').innerHTML=Object.entries(UPGRADES).sort((a,b)=>Number(!!b[1].expansion)-Number(!!a[1].expansion)).map(([k,u])=>'<div class="upgrade-card '+(u.expansion?'expansion-card':'')+'"><b>'+u.name+'</b><small>'+u.desc+'</small><button data-upgrade="'+k+'" '+(s.upgrades[k]||s.cash<u.price?'disabled':'')+'>'+(s.upgrades[k]?'KÚPENÉ ✓':money(u.price))+'</button></div>').join('');
 $('ready-status').textContent=s.solo?'Sólo dielňa · pokračuj, keď budeš pripravený.':'Hráč 1 '+(s.ready.p1?'✓ pripravený':'čaká')+' · Hráč 2 '+(s.ready.p2?'✓ pripravený':'čaká');$('shop-hint').textContent=s.solo?'Ďalší deň otvoríš sám. Na konci kampane sa zostatok dlhu automaticky strhne z hotovosti.':'Keď sú pripravení obaja, otvorí sa ďalší deň. Na konci kampane sa zostatok dlhu automaticky strhne z hotovosti.';$('ready').textContent=s.ready[id]?'ZRUŠIŤ PRIPRAVENOSŤ':'PRIPRAVENÝ NA ĎALŠÍ DEŇ';
}
function renderResult(){
 const key=JSON.stringify([s.phase,s.grade,s.resultReason,s.stats,s.debt,s.cash,s.solo]);if(key===resultKey)return;resultKey=key;
 $('result-title').textContent=s.phase==='won'?'MAJSTRI SERVISU':'GAME OVER';$('grade').textContent=s.phase==='won'?s.grade||'C':'✕';
 $('result-text').textContent=s.phase==='won'?(s.solo?'Hypercar je hotový a dlh splatený. Získal si licenciu!':'Hypercar je hotový a dlh splatený. Získali ste licenciu!'):s.resultReason;
 const st=s.stats,rows=[['Opravené autá',st.jobs],['Odmietnuté zákazky',st.failed],['Reputácia',s.reputation+'%'],['Hotovosť',money(s.cash)],['Dlh',money(s.debt)],['Trafený kolega',st.hits],['Zásahy pneumatikou',st.wheelHits],['Výbuchy kolies',st.explosions],['Rozliate mláky',st.spills],['Potknutia',st.trips],['Sabotáž zdviháka',st.sabotage],['Šrot v kontajneri',st.scrapped],['Opravy',st.repairs],['Čas',Math.floor(st.seconds/60)+':'+String(Math.floor(st.seconds%60)).padStart(2,'0')]];
 $('result-stats').innerHTML=rows.filter(([k])=>!s.solo||!['Trafený kolega','Zásahy pneumatikou','Sabotáž zdviháka'].includes(k)).map(([k,v])=>'<div><span>'+k+'</span><b>'+v+'</b></div>').join('');show('endless',s.phase==='won');
}
function screens(){
 if(mode!=='game')return;
 if(s.phase!=='active'&&s.phase!=='between'&&overlay)setOverlay(null);
 show('shop-screen',s.phase==='shop');if(s.phase==='shop')renderShop();
 const finished=s.phase==='won'||s.phase==='lost';show('result-screen',finished);if(finished)renderResult();
 show('offline-screen',!online(s)&&s.phase!=='lobby');
 if(!online(s)&&overlay)setOverlay(null);
}
function setAction(key,a,fallback){const b=$(key);b.disabled=!a||!inputEnabled();b.querySelector('b').textContent=a?.label||fallback}
function hud(now){
 const p=s.players[id],car=s.car;if(!p)return;
 $('day').textContent=s.endless?'∞ '+s.day:s.day+'/7';$('cash').textContent=money(s.cash);$('debt').textContent=money(s.debt);$('debtbar').style.width=Math.max(0,Math.min(100,(10000-s.debt)/100))+'%';$('reputation').textContent=s.reputation+'%';const sec=Math.max(0,Math.ceil(s.clock||0));$('timer').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');$('timebar').style.width=(s.maxClock?Math.max(0,100*s.clock/s.maxClock):0)+'%';$('timebar').style.background=s.clock/s.maxClock<.2?'#f47772':'#f0ca4a';
 $('order-name').textContent=car?.name||'Čaká sa';$('order-reason').textContent=car?.reason||'';$('order-count').textContent=s.endless?'∞':(s.orderIndex+1)+'/'+(s.day===7?1:2);
 const list=orderChecklist(s),key=list.join('|');if(key!==listKey){listKey=key;$('checklist').innerHTML=(list.length?list.slice(0,4):['Všetky chyby opravené']).map(k=>'<li>'+k+'</li>').join('')+(list.length>4?'<li>+'+(list.length-4)+' ďalších</li>':'');$('detail-list').innerHTML=(list.length?list:['Všetky chyby opravené.']).map(k=>'<li>'+k+'</li>').join('');}
 $('detail-reason').textContent=car?.reason||'';$('network-status').textContent=s.solo?'● SÓLO':online(s)?'● CO-OP':'○ ODPOJENÉ';$('wing-status').textContent='DIELŇA '+(1+Number(!!s.upgrades.warehouse)+Number(!!s.upgrades.paintBooth))+'/3';let partner=s.players[id==='p1'?'p2':'p1'];$('partner').textContent=s.solo?'1 MECHANIK':partner?.connected?'KOLEGA '+Math.round(distance(p,partner))+' m'+(partner.stun>0?' · KO':''):'KOLEGA ODPOJENÝ';$('power').textContent=s.power?'⚡ PRÚD OK':'⚠ VÝPADOK PRÚDU';$('power').classList.toggle('warn',!s.power);let battery=s.items.find(i=>i.state==='charging');$('charge-info').textContent=(battery?'BATÉRIA '+Math.max(0,battery.remaining).toFixed(1)+' s':'')+(s.deliveries.length?' · KURIÉR '+s.deliveries.length:'');
 let held=heldItem(s,p);$('held-info').textContent=held?itemName(held.type):'PRÁZDNA RUKA';show('knockout',p.stun>.03);
 ctx=context(s,id);
 setAction('pickup',ctx.pickup,held?'POLOŽIŤ':'ZDVIHNÚŤ');setAction('use',ctx.use,'POUŽIŤ');setAction('throw',ctx.throw,'HODIŤ');
 if(p.job){show('job-panel',true);$('job-label').textContent=p.job.label;let j=p.job;if(j.kind==='inflate'){let w=car.wheels[Number(j.id.split(':')[1])],pct=Math.round(w.pressure);$('job-bar').style.width=Math.min(100,pct)+'%';$('job-bar').style.background=pct>=90?'#6de59a':'#f0ca4a';$('job-detail').textContent=pct+'% · ZASTAV PRI 90–100 %!';$('use').querySelector('b').textContent='STOP '+pct+'%'}
  else{$('job-bar').style.width=Math.max(0,100*(1-j.remaining/j.total))+'%';$('job-bar').style.background='#62d59b';$('job-detail').textContent=Math.max(0,j.remaining).toFixed(1)+' s'}}
 else show('job-panel',false);
 if(s.eventId!==eventSeen){eventSeen=s.eventId;eventAt=now}
 $('event').textContent=s.phase==='between'?'Zákazka uzavretá · ďalšie auto…':now-eventAt<6500?s.event:'';
 if(debug)$('debug-info').textContent=VERSION+' · '+id+'\nPOS '+p.x.toFixed(2)+' '+p.z.toFixed(2)+'\nPHASE '+s.phase+' · D'+s.day+'\nDC '+view?.renderer.info.render.calls+' TRI '+view?.renderer.info.render.triangles+'\nJOB '+(p.job?.id||'-')+' · USE '+(ctx.use?.id||'-');
 if(overlay==='parts')renderParts();
}
function frame(now){
 requestAnimationFrame(frame);let dt=Math.min(.10,(now-last)/1000);last=now;time+=dt;if(!view)return;
 if(mode==='game'){
  const inp=input();if(!s.solo||(!overlay&&!document.hidden))session?.tick(dt,inp);
  if(session?.role==='guest'&&inputEnabled())movePlayer(s,id,inp,dt,{predict:true});
  if(now-lastDraw>=1000/60-.2){const gap=now-lastDraw;lastDraw=gap>100?now:Math.min(now,lastDraw+1000/60);screens();hud(now);view.render(s,id,dt,time);frames++}
 }else if(now-lastDraw>=115){lastDraw=now;view.render(s,'p1',dt,time)}
 if(now-fpsStart>=1000){$('fps').textContent=Math.round(frames*1000/(now-fpsStart))+' FPS · '+VERSION;frames=0;fpsStart=now}
}
requestAnimationFrame(frame);scene();
if(localTest)window.__garage={get state(){return s},get mode(){return mode},get session(){return session},get context(){return ctx},get view(){return view},get input(){return input()},teleport(pid,x,z,yaw){if(!['host','solo'].includes(session?.role)||!s.players[pid])return;Object.assign(s.players[pid],{x,z,vx:0,vz:0,...(Number.isFinite(yaw)?{facing:yaw}:{})});session.snapshot()},act(cmd){return send(cmd)},snapshot(){session?.snapshot()},advance(seconds){if(!['host','solo'].includes(session?.role))return;for(let i=0;i<Math.ceil(seconds/.05);i++)tick(s,.05);session.snapshot()},st:STATIONS};
