import {CLAMP,distance,near,STATIONS,TARGETS,WHEELS,TOOL_POSITIONS,makePlayer,spawnItem,heldItem,closestPickup,pickItem,releaseHeld,knockPlayer,tickPlayers,tickItems,isScrap,spillAt} from './player.js?v=220';
import {PARTS,UPGRADES,blankUpgrades,buyUpgrade,payDebt,purchasePart} from './shop.js?v=220';
export const VERSION='2.2.0';
export const COLORS={red:'#e75e63',blue:'#398ee5',green:'#50b785',yellow:'#f1bf4c'};
export const COLOR_NAMES={red:'Červená',blue:'Modrá',green:'Zelená',yellow:'Žltá'};
export const FAULT_NAMES={bumper:'Preliačený nárazník',paint:'Poškodený lak',glass:'Prasknuté sklo',lightL:'Ľavé svetlo',lightR:'Pravé svetlo',coolant:'Chladiaca kvapalina',belt:'Rozvodový remeň',oilpan:'Olejová vaňa',oil:'Motorový olej',battery:'Vybitá batéria',alternator:'Alternátor',fuse:'Spálená poistka',exhaust:'Deravý výfuk'};
const job=(name,reason,color,payout,patience,faults=[],w=[],extra={})=>({name,reason,color,payout,patience,faults,w,...extra});
export const ORDERS=[
 [job('Mestský hatchback','Havária na parkovisku','red',850,150,['bumper','glass','lightL','coolant']),job('Rodinné kombi','STK & Emisná kontrola','green',950,170,['battery'],[{brake:true},{pressure:true}])],
 [job('Dodávka','Havária na parkovisku','blue',1000,155,['bumper','lightL','lightR'],[{shock:true}]),job('Mestský sedan','STK & Emisná kontrola','yellow',1050,175,['battery','fuse'],[{brake:true},{},{pressure:true},{brake:true}])],
 [job('Diaľničný sedan','Porucha na diaľnici','red',1500,190,['belt','oilpan','oil','coolant','fuse'],[],{fire:1}),job('Dedov vrak','Starý vrak po dedkovi','green',1550,210,['exhaust','bumper'],[{wheel:true,brake:true},{wheel:true},{wheel:true,shock:true},{wheel:true}])],
 [job('Rozbitá dodávka','Porucha na diaľnici','blue',1600,190,['belt','oil','coolant','alternator'],[{pressure:true}],{fire:1}),job('Veterán','Starý vrak po dedkovi','yellow',1650,210,['exhaust','battery','glass'],[{wheel:true},{wheel:true,brake:true},{wheel:true},{wheel:true,shock:true}])],
 [job('Nočný taxík','Nočná zmena / Výpadky prúdu','green',1800,200,['fuse','battery','oil'],[{brake:true},{pressure:true}],{night:true}),job('Športiak GT','VIP Športiak pred pretekmi','red',2000,140,['paint','glass','lightR'],[{wheel:true,shock:true},{pressure:true}],{vip:true})],
 [job('Nočný van','Nočná zmena / Výpadky prúdu','blue',1900,205,['oilpan','belt','oil','alternator','fuse','coolant'],[],{night:true,fire:1}),job('Športiak RS','VIP Športiak pred pretekmi','yellow',2200,155,['paint','glass','lightL','bumper'],[{brake:true},{shock:true},{pressure:true}],{vip:true})],
 [job('BOSS HYPERCAR','Miliardárov zničený Hypercar','red',4500,330,['bumper','paint','glass','lightL','lightR','coolant','belt','oilpan','oil','battery','alternator','fuse','exhaust'],[{wheel:true,brake:true,shock:true},{wheel:true,brake:true},{wheel:true,shock:true},{wheel:true,brake:true,shock:true}],{night:true,vip:true,fire:1,boss:true})]
];
const visibleNames=new Set(['bumper','paint','glass','lightL','lightR']);
const stat=()=>({jobs:0,failed:0,repairs:0,throws:0,hits:0,wheelHits:0,explosions:0,sabotage:0,spills:0,slips:0,trips:0,scrapped:0,unpacked:0,fireSpreads:0,extinguished:0,upgrades:0,revenue:0,partCosts:0,seconds:0,days:0});
const emit=(s,msg)=>{s.event=msg;s.eventId++;s.revision++};
const roll=s=>{s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296};
const both=s=>!!(s.players.p1?.connected&&(s.solo===true||s.players.p2?.connected));
export const online=both;
const makeWheel=(v={})=>({needsWheel:!!(v.wheel||v.brake||v.shock),needsBrake:!!v.brake,needsShock:!!v.shock,needsPressure:!!(v.wheel||v.brake||v.shock||v.pressure),installed:true,pressure:(v.wheel||v.brake||v.shock||v.pressure)?68:96});
const stockPos=i=>({x:4.7+(i%4)*1.02,z:-5.2+Math.floor(i/4)*1.05});
function deliveryPos(s){
 const extra=s.upgrades.warehouse?Array.from({length:20},(_,i)=>({x:11.0+(i%4)*1.15,z:-2.6+Math.floor(i/4)*1.22})):[];
 const spaces=[...extra,...Array.from({length:20},(_,i)=>({x:4.3+(i%5)*1.12,z:-2.3+Math.floor(i/5)*1.02}))];
 const clearance=q=>Math.min(...s.items.filter(i=>i.state!=='removed'&&i.state!=='held').map(i=>distance(q,i)),Infinity);
 return spaces.find(q=>clearance(q)>.72)||spaces.sort((a,b)=>clearance(b)-clearance(a))[0];
}
function starterItems(s){for(const [type,x,z] of TOOL_POSITIONS)spawnItem(s,type,x,z);const types=['wheel','wheel','brake','shock','belt','oil','coolant','oilpan','fuse','alternator','glass','light','light','battery'];types.forEach((type,i)=>{const a=stockPos(i);spawnItem(s,type,a.x,a.z)})}
export function newGame(seed=Date.now()>>>0,{solo=false}={}){const s={version:VERSION,solo:solo===true,seed:seed>>>0,rng:seed>>>0,phase:'lobby',day:1,orderIndex:0,endless:false,cash:650,debt:10000,reputation:100,players:{p1:makePlayer('p1')},items:[],nextItem:1,puddles:[],nextPuddle:1,deliveries:[],upgrades:blankUpgrades(),ready:{},car:null,clock:0,maxClock:0,transition:0,power:true,outageAt:0,grade:null,resultReason:'',event:solo?'Sólo dielňa':'Čaká sa na druhého mechanika',eventId:0,revision:0,stats:stat()};starterItems(s);return s}
export function joinGame(s,id){if(!['p1','p2'].includes(id)||(s.solo&&id==='p2'))return false;if(!s.players[id])s.players[id]=makePlayer(id);s.players[id].connected=true;emit(s,'Mechanik pripojený');return true}
export function disconnectGame(s,id){const p=s.players[id];if(!p)return;p.connected=false;p.vx=p.vz=0;p.job=null;releaseHeld(s,p);s.ready[id]=false;emit(s,'Spojenie prerušené. Čakáme na partnera.')}
function fresh(s){const con=Object.fromEntries(Object.entries(s.players).map(([id,p])=>[id,p.connected]));const n=newGame((s.seed+1)>>>0,{solo:s.solo===true});for(const id of Object.keys(con)){n.players[id]||=(makePlayer(id));n.players[id].connected=con[id]}Object.assign(s,n)}
export function startCampaign(s){if(!both(s))return false;if(s.phase!=='lobby')fresh(s);s.day=1;s.orderIndex=0;s.endless=false;s.stats.days=1;installOrder(s,ORDERS[0][0]);return true}
export function installOrder(s,order){
 const faults=Object.fromEntries(Object.keys(FAULT_NAMES).map(k=>[k,order.faults.includes(k)]));
 if(faults.bumper)faults.paint=true;if(faults.belt||faults.oilpan)faults.oil=true;
 s.car={name:order.name,reason:order.reason,color:order.color,payout:order.payout,boss:!!order.boss,night:!!order.night,vip:!!order.vip,scanned:false,hood:false,lift:false,liftMoving:0,faults,wheels:Array.from({length:4},(_,i)=>makeWheel(order.w[i])),bumperHits:0,paintApplied:null,oilDrained:!faults.oil,batteryOut:false,fire:order.fire||0,fireAge:0};
 s.phase='active';s.maxClock=order.patience*(s.solo?2.3:1)*(s.upgrades.coffee?1.3:1);s.clock=s.maxClock;s.power=true;s.outageAt=order.night&&!s.upgrades.generator?14+Math.floor(roll(s)*12):0;
 for(const p of Object.values(s.players)){p.job=null;p.stun=0;p.vx=p.vz=0}
 emit(s,'Zákazka: '+order.reason);
}
const spawnScrap=(s,type,q)=>spawnItem(s,'scrap-'+type,q.x+(q.x>=0?.42:-.42),q.z+.22);
const consume=(s,p)=>{const it=heldItem(s,p);if(!it)return false;it.state='removed';it.owner=null;p.held=null;return true};
export function remainingFaults(s){
 if(!s.car)return[];let c=s.car,out=[];if(!c.scanned)out.push('OBD diagnostika');
 if(c.fire)out.push('Požiar ('+c.fire+')');
 for(const [k,v] of Object.entries(c.faults))if(v)out.push(FAULT_NAMES[k]);
 c.wheels.forEach((w,i)=>{if(w.needsWheel||!w.installed)out.push(WHEELS[i].label+' · koleso');if(w.needsBrake)out.push(WHEELS[i].label+' · brzda');if(w.needsShock)out.push(WHEELS[i].label+' · tlmič');if(w.needsPressure||w.pressure<90||w.pressure>100)out.push(WHEELS[i].label+' · tlak')});
 return out
}
export function orderChecklist(s){
 if(!s.car)return[];const c=s.car,out=[];if(!c.scanned)out.push('OBD: odhaľ skryté chyby');
 if(c.fire)out.push('🔥 Požiar · úroveň '+c.fire);
 for(const [k,v] of Object.entries(c.faults))if(v&&(c.scanned||visibleNames.has(k)))out.push(k==='paint'?FAULT_NAMES[k]+' · '+COLOR_NAMES[c.color]:FAULT_NAMES[k]);
 c.wheels.forEach((w,i)=>{let labels=[];if(w.needsWheel||!w.installed)labels.push(w.installed?'koleso':'nasadiť koleso');if(c.scanned&&w.needsBrake)labels.push('brzda');if(c.scanned&&w.needsShock)labels.push('tlmič');if(w.needsPressure||w.pressure<90)labels.push('tlak '+Math.round(w.pressure)+'%');if(labels.length)out.push(WHEELS[i].label+': '+labels.join(', '))});
 if(c.lift)out.push('Pred štartom spusti zdvihák');if(c.hood)out.push('Pred štartom zavri kapotu');return out
}
function readyFinish(s){return remainingFaults(s).length===0&&!s.car.hood&&!s.car.lift&&!s.car.liftMoving&&s.power}
const target=(id,label,p,extra={})=>({id,label,target:p,...extra})
function uses(s,id){
 const p=s.players[id],c=s.car;if(!p||!c||p.stun>0||s.phase!=='active'||!both(s))return[];
 if(p.job)return [target('stop-job',p.job.kind==='inflate'?'ZASTAVIŤ HUSTENIE':'PRERUŠIŤ PRÁCU',p)];
 const h=heldItem(s,p),type=h?.type,arr=[];
 const add=(id,label,q,extra={})=>{if(near(p,q,extra.range||1.7))arr.push(target(id,label,q,extra))};
 if(s.power&&!c.liftMoving)add('lift',c.lift?'SPUSTIŤ ZDVIHÁK':'ZDVIHNÚŤ AUTO',STATIONS.lift);
 if(!s.power)add('breaker','NAHODIŤ ISTIČ',STATIONS.breaker,{duration:.7});
 if(!type||!c.hood)add('hood',c.hood?'ZAVRIEŤ KAPOTU':'OTVORIŤ KAPOTU',TARGETS.hood);
 add('finish','NAŠTARTOVAŤ / DOKONČIŤ',STATIONS.start);
 add('order-menu','OBJEDNAŤ DIELY',STATIONS.order);
 if(s.upgrades.warehouse)add('order-menu','OBJEDNAŤ DIELY',STATIONS.warehouse);
 if(s.upgrades.paintBooth&&type?.startsWith('paint-')&&type!=='paint-'+c.color)add('mix-paint','NAMIEŠAŤ '+COLOR_NAMES[c.color],STATIONS.mixer,{duration:.7});
 if(type==='obd'&&!c.scanned)add('scan','SKENOVAŤ OBD',TARGETS.obd,{duration:s.upgrades.obd?.05:2,requiresPower:false});
 if(type==='extinguisher'&&c.fire)add('extinguish','UHASIŤ POŽIAR',TARGETS.engine,{duration:s.upgrades.extinguisher?.05:1.1+c.fire*.45,range:2.1});
 if(type==='mop')for(const q of s.puddles)add('mop:'+q.id,'VYTRIEŤ MLÁKU',q,{duration:.85,range:q.radius+.65});
 if(h&&isScrap(type))add('scrap','VYHODIŤ DO ŠROTU',STATIONS.scrap,{range:2});
 if(type==='battery-flat'&&s.power&&!s.items.some(i=>i.state==='charging'))add('charge','DO NABÍJAČKY',STATIONS.charger,{range:1.8});
 for(let i=0;i<4;i++){const w=c.wheels[i],q=WHEELS[i];
  if(c.scanned&&c.lift&&!c.liftMoving){
   if(type==='wrench'&&w.installed&&w.needsWheel)add('remove-wheel:'+i,'ODSKRUTKOVAŤ KOLESO',q,{duration:s.upgrades.turbo?.65:1.3,requiresLift:true});
   if(!w.installed){
    if(type==='brake'&&w.needsBrake)add('brake:'+i,'VYMENIŤ KOTÚČ',q,{duration:1.0,requiresLift:true});
    if(type==='shock'&&w.needsShock)add('shock:'+i,'VYMENIŤ TLMIČ',q,{duration:1.1,requiresLift:true});
    if(type==='wheel'&&!w.needsBrake&&!w.needsShock)add('install-wheel:'+i,'NASADIŤ NOVÉ KOLESO',q,{duration:s.upgrades.turbo?.65:1.3,requiresLift:true});
   }
  }
  if(type==='compressor'&&s.power&&c.scanned&&c.lift&&!c.liftMoving&&w.installed&&!w.needsWheel&&(w.needsPressure||w.pressure<90||w.pressure<=100))add('inflate:'+i,'HUSTIŤ '+Math.round(w.pressure)+'%',q,{requiresLift:true,requiresPower:true});
 }
 // Engine work is blocked by a live fire; diagnosis and extinguisher still work.
 if(c.scanned&&c.hood&&!c.fire){
  const flags={requiresHood:true,requiresNoFire:true};
  if(c.faults.oil&&!c.oilDrained&&(type==='pan'||type==='wrench'))add('drain-oil','VYPUSTIŤ OLEJ',TARGETS.engine,{...flags,duration:1.2});
  if(c.oilDrained&&type==='oilpan'&&c.faults.oilpan)add('oilpan','VYMENIŤ OLEJOVÚ VAŇU',TARGETS.engine,{...flags,duration:1.1});
  if(c.oilDrained&&type==='belt'&&c.faults.belt)add('belt','VYMENIŤ ROZVODY',TARGETS.engine,{...flags,duration:1.4});
  if(c.oilDrained&&!c.faults.belt&&!c.faults.oilpan&&type==='oil'&&c.faults.oil)add('oil','DOLIAŤ OLEJ',TARGETS.engine,{...flags,duration:1.1});
  if(type==='coolant'&&c.faults.coolant&&!c.faults.oil)add('coolant','DOLIAŤ CHLADIACU',TARGETS.engine,{...flags,duration:1.1});
  if(!type&&c.faults.battery&&!c.batteryOut)add('battery-remove','VYBRAŤ BATÉRIU',TARGETS.battery,{...flags,duration:.65});
  if((type==='battery-charged'||type==='battery')&&c.faults.battery&&c.batteryOut)add('battery-install','NASADIŤ BATÉRIU',TARGETS.battery,{...flags,duration:.9});
  if(type==='fuse'&&c.faults.fuse)add('fuse','VYMENIŤ POISTKU',TARGETS.fuse,{...flags,duration:.65});
  if(type==='alternator'&&c.faults.alternator)add('alternator','VYMENIŤ ALTERNÁTOR',TARGETS.alternator,{...flags,duration:1.5});
 }
 if(type==='glass'&&c.faults.glass)add('glass','VYMENIŤ ČELNÉ SKLO',TARGETS.windshield,{duration:1.2});
 if(type==='light')for(const k of ['lightL','lightR'])if(c.faults[k])add(k,'VYMENIŤ SVETLO',TARGETS[k],{duration:.75});
 if(type==='welder'&&s.power&&c.scanned&&c.faults.exhaust&&!c.fire)add('exhaust','ZVARIŤ VÝFUK',TARGETS.exhaust,{duration:1.65,requiresPower:true,requiresNoFire:true});
 if(type==='hammer'&&c.faults.bumper)add('bumper','VYKLEPAŤ '+c.bumperHits+'/3',TARGETS.bumper,{duration:.40});
 if(type?.startsWith('paint-')&&c.faults.paint&&!c.faults.bumper){
  add('paint','STRIEKAŤ '+(COLOR_NAMES[type.slice(6)]||''),TARGETS.paint,{duration:s.upgrades.paintBooth?.55:.9});add('paint','STRIEKAŤ '+(COLOR_NAMES[type.slice(6)]||''),TARGETS.bumper,{duration:s.upgrades.paintBooth?.55:.9});
 }
 // Prioritize relevant tool work over fixed buttons when both are nearby.
 const generic=new Set(['finish','order-menu','lift','hood']);
 return arr.filter(a=>!Object.values(s.players).some(o=>o.id!==id&&o.job?.id===a.id)).sort((a,b)=>(generic.has(a.id)?1:0)-(generic.has(b.id)?1:0)||distance(p,a.target)-distance(p,b.target));
}
export function context(s,id){
 const p=s.players[id];if(!p||!p.connected||p.stun>0||s.phase!=='active'||!both(s))return {pickup:null,use:null,throw:null};
 const h=heldItem(s,p),pick=closestPickup(s,p);
 return {pickup:h?{label:'POLOŽIŤ'}:pick?{label:pick.state==='package'?'ROZBALIŤ':'ZDVIHNÚŤ',itemId:pick.id}:null,use:uses(s,id)[0]||null,throw:h?{label:'HODIŤ'}:null}
}
function endOrder(s,success){
 let c=s.car;
 if(success){
  const payout=Math.floor(c.payout*(.70+.30*CLAMP(s.clock/s.maxClock,0,1)));s.cash+=payout;s.stats.revenue+=payout;s.reputation=Math.min(100,s.reputation+2);s.stats.jobs++;
  emit(s,'Zákazka hotová! +'+payout+' €');
 }else{s.stats.failed++;s.reputation=Math.max(0,s.reputation-(c.boss?45:22));emit(s,'Zákazník odišiel · reputácia -'+(c.boss?45:22))}
 for(const p of Object.values(s.players))p.job=null;
 if(s.reputation<=0){lose(s,'Stratili ste všetku reputáciu.');return}
 if(c.boss&&!s.endless){
  if(!success){lose(s,'Finálne auto nebolo dokončené.');return}
  const paid=Math.min(s.cash,s.debt);s.cash-=paid;s.debt-=paid;
  if(s.debt>0){lose(s,'Po siedmom dni ostal dlh '+s.debt+' €.');return}
  s.phase='won';s.stats.days=7;
  const score=s.reputation+Math.min(14,s.stats.jobs*1.1)-s.stats.failed*7-s.stats.explosions*4-s.stats.fireSpreads*2;
  s.grade=score>=105?'S':score>=85?'A':score>=60?'B':'C';emit(s,'Majstri Servisu · dlh splatený!');return
 }
 s.phase='between';s.transition=2.2;
}
function lose(s,reason){s.phase='lost';s.resultReason=reason;for(const p of Object.values(s.players))p.job=null;emit(s,reason)}
function nextOrder(s){
 if(s.endless){s.orderIndex++;if(s.orderIndex>=2){s.phase='shop';s.ready={};emit(s,'Koniec zmeny · vylepšite dielňu');return}installOrder(s,ORDERS[2+Math.floor(roll(s)*4)][Math.floor(roll(s)*2)]);return}
 s.orderIndex++;if(s.orderIndex<ORDERS[s.day-1].length){installOrder(s,ORDERS[s.day-1][s.orderIndex]);return}
 s.phase='shop';s.ready={};emit(s,'Deň '+s.day+' skončil. Obchod a splátka dlhu.');
}
function nextDay(s){s.day++;s.stats.days=Math.max(s.stats.days,s.day);s.orderIndex=0;s.ready={};if(s.endless){installOrder(s,ORDERS[2+Math.floor(roll(s)*4)][Math.floor(roll(s)*2)]);return}if(s.day>7){lose(s,'Kampaň skončila.');return}installOrder(s,ORDERS[s.day-1][0])}
function startEndless(s){if(s.phase!=='won')return false;s.endless=true;s.day=8;s.orderIndex=0;s.ready={};installOrder(s,ORDERS[3][0]);emit(s,'Voľná hra · servis pokračuje');return true}
function validJob(s,p,j){
 if(p.stun>0||!p.connected||!near(p,j.target,j.range||1.9))return false;
 if(j.itemId&&heldItem(s,p)?.id!==j.itemId)return false;
 if(j.requiresLift&&(!s.car.lift||s.car.liftMoving))return false;
 if(j.requiresHood&&!s.car.hood||j.requiresNoFire&&s.car.fire||j.requiresPower&&!s.power)return false;
 return true
}
function finishJob(s,p,j){
 const c=s.car,id=j.id,q=j.target,parts=id.split(':'),k=parts[0],i=Number(parts[1]);const w=c.wheels[i];
 switch(k){
 case 'scan':c.scanned=true;break;
 case 'breaker':s.power=true;s.outageAt=c.night&&!s.upgrades.generator?30+Math.floor(roll(s)*16):0;break;
 case 'extinguish':c.fire=0;c.fireAge=0;s.stats.extinguished++;break;
 case 'mop':s.puddles=s.puddles.filter(x=>x.id!==parts[1]);break;
 case 'remove-wheel':w.installed=false;spawnScrap(s,'wheel',q);break;
 case 'brake':consume(s,p);w.needsBrake=false;spawnScrap(s,'brake',q);break;
 case 'shock':consume(s,p);w.needsShock=false;spawnScrap(s,'shock',q);break;
 case 'install-wheel':consume(s,p);w.installed=true;w.needsWheel=false;w.needsPressure=true;w.pressure=65;break;
 case 'drain-oil':c.oilDrained=true;if(heldItem(s,p)?.type!=='pan')spillAt(s,{x:q.x+.4,z:q.z+.45});break;
 case 'battery-remove':{c.batteryOut=true;const it=spawnItem(s,'battery-flat',p.x,p.z);it.state='held';it.owner=p.id;p.held=it.id;break}
 case 'battery-install':consume(s,p);c.faults.battery=false;c.batteryOut=false;break;
 case 'bumper':c.bumperHits++;if(c.bumperHits>=3)c.faults.bumper=false;break;
 case 'mix-paint':{const item=heldItem(s,p);if(item?.type.startsWith('paint-'))item.type='paint-'+c.color;break}
 case 'paint':{const color=heldItem(s,p)?.type.slice(6);c.paintApplied=color;if(color===c.color)c.faults.paint=false;else{c.faults.paint=true;s.clock=Math.max(0,s.clock-4);emit(s,'Nesprávna farba! Potrebuješ '+COLOR_NAMES[c.color]);return}break}
 case 'exhaust':c.faults.exhaust=false;if(s.puddles.some(o=>near(o,q,2))||roll(s)<.25){c.fire=Math.max(1,c.fire);c.fireAge=0;emit(s,'Iskry zo zvárania zapálili auto!');s.stats.repairs++;return}break;
 default:if(Object.hasOwn(c.faults,k)){consume(s,p);c.faults[k]=false;if(!['oil','coolant','fuse'].includes(k))spawnScrap(s,k,q)}break;
 }
 s.stats.repairs++;emit(s,j.label+' · hotovo')
}
function doUse(s,id,requested){
 const p=s.players[id],c=s.car;if(!p||!c||!both(s)||s.phase!=='active'||p.stun>0)return false;
 const a=uses(s,id).find(x=>x.id===requested);if(!a)return false;
 if(requested==='stop-job'){p.job=null;return true}
 if(requested==='lift'){c.lift=!c.lift;c.liftMoving=.65;for(const o of Object.values(s.players))if(o.id!==p.id&&o.job&&Math.abs(o.job.target.x)<3.2&&Math.abs(o.job.target.z)<3.2&&o.job.id!=='scan'){o.job=null;s.stats.sabotage++;emit(s,'Zdvihák prerušil kolegovu opravu!')}return true}
 if(requested==='hood'){c.hood=!c.hood;for(const o of Object.values(s.players))if(!c.hood&&o.job?.requiresHood)o.job=null;return true}
 if(requested==='finish'){if(!readyFinish(s)){emit(s,'Nedokončené: '+(remainingFaults(s)[0]||(c.hood?'zavri kapotu':c.lift?'spusti zdvihák':!s.power?'nahoď istič':'počkaj na zdvihák')));return false}endOrder(s,true);return true}
 if(requested==='order-menu')return true;
 if(requested==='scrap'){consume(s,p);s.stats.scrapped++;emit(s,'Starý diel zošrotovaný');return true}
 if(requested==='charge'){let it=heldItem(s,p);if(!it)return false;it.state='charging';it.owner=null;it.x=STATIONS.charger.x;it.z=STATIONS.charger.z;it.y=.90;it.remaining=s.upgrades.charger?2:6;p.held=null;emit(s,'Nabíjačka pracuje');return true}
 if(requested.startsWith('inflate:')){p.job={...a,kind:'inflate',itemId:p.held};return true}
 if(a.duration!==undefined){p.job={...a,kind:'timed',remaining:a.duration,total:a.duration,itemId:p.held};return true}
 return false
}
export function dispatch(s,id,cmd){
 const p=s.players[id];if(!p?.connected||!cmd||typeof cmd.type!=='string')return false;
 if(cmd.type==='restart'&&(s.phase==='won'||s.phase==='lost')&&both(s))return startCampaign(s);
 if(cmd.type==='endless'&&both(s))return startEndless(s);
 if(s.phase==='shop'&&both(s)){
  if(cmd.type==='buy-upgrade'){const ok=buyUpgrade(s,cmd.key);if(ok)emit(s,'Vylepšenie: '+UPGRADES[cmd.key].name);return ok}
  if(cmd.type==='pay-debt'){const ok=payDebt(s,cmd.amount);if(ok)emit(s,'Dlh splatený čiastočne');return ok}
  if(cmd.type==='ready'){s.ready[id]=!s.ready[id];if(s.ready.p1&&(s.solo||s.ready.p2))nextDay(s);return true}
 }
 if(!both(s)||s.phase!=='active'||p.stun>0)return false;
 if(cmd.type==='pickup'){p.job=null;return pickItem(s,p,cmd.itemId)}
 if(cmd.type==='throw')return releaseHeld(s,p,true);
 if(cmd.type==='use'&&typeof cmd.id==='string')return doUse(s,id,cmd.id);
 if(cmd.type==='order-part'&&(near(p,STATIONS.order,2.1)||s.upgrades.warehouse&&near(p,STATIONS.warehouse,2.1))){const ok=purchasePart(s,cmd.part);if(ok)emit(s,'Objednané: '+PARTS[cmd.part].name);else emit(s,'Nedostatok peňazí alebo plný kuriér');return ok}
 return false
}
export function tick(s,dt){
 dt=CLAMP(dt,0,.1);if(!both(s))return;
 if(s.phase==='between'){s.transition-=dt;if(s.transition<=0)nextOrder(s);return}
 if(s.phase!=='active')return;
 if(s.reputation<=0){lose(s,'Stratili ste všetku reputáciu.');return}
 s.stats.seconds+=dt;s.clock=Math.max(0,s.clock-dt*(s.car.fire>=2?1.35:1));
 const c=s.car;if(c.liftMoving>0)c.liftMoving=Math.max(0,c.liftMoving-dt);
 if(c.fire){c.fireAge+=dt;if(c.fireAge>=(s.solo?20:10)&&c.fire<3){c.fireAge=0;c.fire++;s.stats.fireSpreads++;if(c.fire===2)c.faults.coolant=true;if(c.fire===3)c.faults.fuse=true;emit(s,'Požiar sa rozšíril!')}}
 if(s.outageAt>0&&s.power&&!s.upgrades.generator){s.outageAt-=dt;if(s.outageAt<=0){s.power=false;emit(s,'VÝPADOK PRÚDU · nahodite istič!')}}
 for(const p of Object.values(s.players)){
  const j=p.job;if(!j)continue;if(!validJob(s,p,j)){p.job=null;continue}
  if(j.kind==='inflate'){
   const i=Number(j.id.split(':')[1]),w=c.wheels[i];w.pressure+=19*dt;w.needsPressure=w.pressure<90;
   if(w.pressure>100){w.pressure=0;w.installed=false;w.needsWheel=true;w.needsPressure=true;spawnScrap(s,'wheel',WHEELS[i]);spillAt(s,WHEELS[i],'water');s.stats.explosions++;
    for(const o of Object.values(s.players)){const dx=o.x-WHEELS[i].x,dz=o.z-WHEELS[i].z,n=Math.max(.1,Math.hypot(dx,dz));knockPlayer(s,o,1.5,dx/n,dz/n)}emit(s,'PNEUMATIKA VYBUCHLA!')}
  }else{j.remaining-=dt;if(j.remaining<=0){p.job=null;finishJob(s,p,j)}}
 }
 for(const i of s.items)if(i.state==='charging'&&s.power){i.remaining-=dt;if(i.remaining<=0){i.type='battery-charged';i.state='ground';i.y=.32;delete i.remaining;emit(s,'Batéria nabitá')}}
 for(const d of s.deliveries)d.remaining-=dt;
 const done=s.deliveries.filter(d=>d.remaining<=0);s.deliveries=s.deliveries.filter(d=>d.remaining>0);
 for(const d of done){let q=deliveryPos(s);spawnItem(s,'package',q.x,q.z,{state:'package',contained:d.type});emit(s,'Diel doručený · rozbaľ balík')}
 if(s.upgrades.vacuum&&s.puddles.length)s.puddles=[];
 tickPlayers(s,dt);tickItems(s,dt);
 if(s.clock<=0)endOrder(s,false);
}
export function stockCount(s,type){return s.items.filter(i=>i.type===type||i.state==='package'&&i.contained===type).length+s.deliveries.filter(d=>d.type===type).length}
export function neededParts(s){
 if(!s.car)return{};const c=s.car,r={};const add=(k,n=1)=>r[k]=(r[k]||0)+n;for(const w of c.wheels){if(w.needsWheel||!w.installed)add('wheel');if(w.needsBrake)add('brake');if(w.needsShock)add('shock')}
 for(const k of ['belt','oilpan','oil','coolant','fuse','alternator','glass'])if(c.faults[k])add(k);
 if(c.faults.lightL)add('light');if(c.faults.lightR)add('light');if(c.faults.battery&&!c.batteryOut)add('battery');return r;
}
