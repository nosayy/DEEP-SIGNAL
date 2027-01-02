import {VERSION,newGame,joinGame,disconnectGame,startCampaign,online,tick,dispatch} from './carLogic.js?v=220';
import {movePlayer,CLAMP} from './player.js?v=220';
import {PARTS,UPGRADES,blankUpgrades} from './shop.js?v=220';
const PREFIX='dvoj-servis-ultra-';
const SAVE='dvoj-servis-host-v100';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const validCode=s=>typeof s==='string'&&/^[A-Z0-9]{6}$/.test(s);
export function roomCode(){const b=new Uint8Array(6);crypto.getRandomValues(b);return Array.from(b,n=>alphabet[n%alphabet.length]).join('')}
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const now=()=>performance.now();
const number=v=>Number.isFinite(v)?CLAMP(v,-1,1):0;
export const sanitizeInput=v=>({x:number(v?.x),z:number(v?.z)});
export function sanitizeCommand(c){
 if(!c||typeof c!=='object')return null;
 switch(c.type){
 case 'pickup':return {type:'pickup',...(typeof c.itemId==='string'&&/^i\d{1,6}$/.test(c.itemId)?{itemId:c.itemId}:{})};
 case 'use':return typeof c.id==='string'&&/^[a-zA-Z0-9:-]{1,36}$/.test(c.id)?{type:'use',id:c.id}:null;
 case 'throw':case 'ready':case 'restart':case 'endless':return{type:c.type};
 case 'order-part':return Object.hasOwn(PARTS,c.part)?{type:c.type,part:c.part}:null;
 case 'buy-upgrade':return Object.hasOwn(UPGRADES,c.key)?{type:c.type,key:c.key}:null;
 case 'pay-debt':return Number.isSafeInteger(c.amount)&&c.amount>0&&c.amount<=10000?{type:c.type,amount:c.amount}:null;
 default:return null;
 }
}
function peerOptions(){const local=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('local');return local?{host:'127.0.0.1',port:9000,path:'/peerjs',secure:false,debug:0,config:{iceServers:[]}}:{debug:0}}
export class Session{
 static savedHost(){try{const x=JSON.parse(sessionStorage.getItem(SAVE));if([VERSION,'2.1.0','2.0.0','1.0.0'].includes(x?.world?.version)&&!x.world.solo&&validCode(x.code)&&x.world.players?.p1&&Array.isArray(x.world.items)){x.world.version=VERSION;x.world.upgrades={...blankUpgrades(),...x.world.upgrades};x.world.players.p1.connected=true;if(x.world.players.p2)disconnectGame(x.world,'p2');return x}}catch{}return null}
 static clearHost(){try{sessionStorage.removeItem(SAVE)}catch{}}
 constructor({world,onState,onStatus,onConnected}={}){this.world=world;this.onState=onState;this.onStatus=onStatus;this.onConnected=onConnected;this.role=null;this.code=null;this.token=null;this.peer=null;this.conn=null;this.dead=false;this.seq=0;this.lastSeq=-1;this.remoteInput={};this.lastRemote=0;this.lastSnapshot=0;this.retry=null;this.snapTimer=0;this.saveTimer=0;this.joinTimer=null;this.isReady=false;}
 message(s){this.onStatus?.(s)}
 send(obj){if(this.conn?.open){try{this.conn.send(obj)}catch{}}}
 host(code=roomCode(),existingToken=null){this.role='host';this.code=code;this.token=existingToken;this.message('Vytváram miestnosť…');this.openHost();return code}
 openHost(){
  if(this.dead)return;this.peer=new globalThis.Peer(PREFIX+this.code,peerOptions());const p=this.peer;
  p.on('open',()=>{if(this.dead||p!==this.peer)return;this.isReady=true;this.message('Kód '+this.code+' · čakám na druhého mechanika');this.save()});
  p.on('connection',c=>this.accept(c));
  p.on('error',e=>{if(this.dead)return;this.message('Signalizácia: '+(e.type==='unavailable-id'?'kód je obsadený, obnovujem spojenie':e.type||e.message));if(e.type==='unavailable-id'&&!this.conn?.open){try{p.destroy()}catch{};clearTimeout(this.retry);this.retry=setTimeout(()=>this.openHost(),1800)}});
  p.on('disconnected',()=>{if(!this.dead){this.message('Signalizácia odpojená · obnovujem');try{p.reconnect()}catch{}}});
 }
 accept(c){
  if(this.dead){c.close();return}const m=c.metadata||{};
  c.on('open',()=>{
   if(this.dead||m.version!==VERSION||typeof m.token!=='string'||!/^[a-f0-9]{32}$/.test(m.token)||this.token&&m.token!==this.token){try{c.send({type:'reject',reason:'Miestnosť obsadená alebo nekompatibilná verzia hry.'})}catch{};setTimeout(()=>c.close(),250);return}
   const previous=this.conn;this.conn=c;this.token=m.token;if(previous&&previous!==c){try{previous.close()}catch{}}
   this.lastSeq=-1;this.remoteInput={};this.lastRemote=now();joinGame(this.world,'p2');if(this.world.phase==='lobby')startCampaign(this.world);
   this.send({type:'welcome',version:VERSION,world:this.world});this.onConnected?.();this.onState?.(this.world);this.message('Mechanik pripojený · dielňa aktívna');this.save();
  });
  c.on('data',d=>{
   if(c!==this.conn||!d||typeof d!=='object'||!Number.isSafeInteger(d.seq)||d.seq<=this.lastSeq)return;
   if(d.type==='input'){this.lastSeq=d.seq;this.remoteInput=sanitizeInput(d.input);this.lastRemote=now()}
   else if(d.type==='action'){const command=sanitizeCommand(d.command);if(!command)return;this.lastSeq=d.seq;this.lastRemote=now();dispatch(this.world,'p2',command);this.snapshot();this.onState?.(this.world);this.save()}
  });
  c.on('close',()=>{if(this.conn!==c)return;this.conn=null;this.remoteInput={};disconnectGame(this.world,'p2');this.onState?.(this.world);this.message('Partner odpojený · hra pozastavená');this.save()});
  c.on('error',()=>{if(c===this.conn)this.message('Dátové spojenie narušené · čakám na obnovu')})
 }
 guest(code){
  if(!validCode(code))throw Error('Zadaj platný šesťmiestny kód');
  this.role='guest';this.code=code;try{const key='dvoj-servis-guest-'+code;this.token=sessionStorage.getItem(key)||token();sessionStorage.setItem(key,this.token)}catch{this.token=token()}
  this.peer=new globalThis.Peer(undefined,peerOptions());this.message('Pripájam sa k hostiteľovi…');
  this.peer.on('open',()=>this.connect());this.peer.on('error',e=>{if(this.dead)return;this.message(e.type==='peer-unavailable'?'Miestnosť nenájdená · over kód, hostiteľ musí byť online':'Signalizácia: '+(e.type||e.message));this.scheduleRetry()});
  this.peer.on('disconnected',()=>{if(!this.dead){try{this.peer.reconnect()}catch{};this.scheduleRetry()}});
 }
 connect(){
  if(this.dead||!this.peer?.open||this.conn?.open)return;
  try{this.conn?.close()}catch{};const c=this.peer.connect(PREFIX+this.code,{reliable:true,serialization:'json',metadata:{version:VERSION,token:this.token}});this.conn=c;clearTimeout(this.joinTimer);
  this.joinTimer=setTimeout(()=>{if(c===this.conn&&!this.isReady){this.message('Dátové pripojenie trvá dlho. Skúšam znova…');try{c.close()}catch{};this.conn=null;this.scheduleRetry()}},12000);
  c.on('data',d=>{if(c!==this.conn||!d||typeof d!=='object')return;
   if(d.type==='reject'){this.message(d.reason||'Miestnosť odmietla spojenie');this.dead=true;clearTimeout(this.retry);clearTimeout(this.joinTimer);c.close();return}
   if(d.type==='welcome'&&d.version===VERSION&&d.world?.players?.p2){clearTimeout(this.joinTimer);this.isReady=true;this.world=d.world;this.lastSnapshot=now();this.onConnected?.();this.onState?.(this.world);this.message('Pripojené · dielňa aktívna')}
   else if(d.type==='snapshot'&&d.world?.version===VERSION){this.world=d.world;this.lastSnapshot=now();this.onState?.(this.world)}
  });
  c.on('close',()=>{if(c!==this.conn||this.dead)return;this.conn=null;this.isReady=false;clearTimeout(this.joinTimer);if(this.world?.players?.p1)this.world.players.p1.connected=false;this.onState?.(this.world);this.message('Hostiteľ odpojený · obnovujem spojenie');this.scheduleRetry()});
  c.on('error',()=>{if(c===this.conn&&!this.dead){this.isReady=false;this.message('Dátový kanál sa nepripojil · obnovujem');try{c.close()}catch{};this.conn=null;this.scheduleRetry()}})
 }
 scheduleRetry(){if(this.dead||this.retry)return;this.retry=setTimeout(()=>{this.retry=null;if(this.peer?.open&&!this.conn?.open)this.connect();else if(!this.isReady)this.scheduleRetry()},1800)}
 snapshot(){if(this.role==='host')this.send({type:'snapshot',world:this.world})}
 perform(command){const c=sanitizeCommand(command);if(!c||this.dead)return false;if(this.role==='host'){const ok=dispatch(this.world,'p1',c);this.snapshot();this.onState?.(this.world);this.save();return ok}this.send({type:'action',seq:++this.seq,command:c});return !!this.conn?.open}
 tick(dt,localInput){
  if(this.dead)return;
  if(this.role==='host'){
   if(this.conn?.open&&this.lastRemote&&now()-this.lastRemote>18000){try{this.conn.close()}catch{}}
   if(online(this.world)){movePlayer(this.world,'p1',sanitizeInput(localInput),dt);movePlayer(this.world,'p2',now()-this.lastRemote<450?this.remoteInput:{},dt);tick(this.world,dt)}
   this.snapTimer+=dt;if(this.snapTimer>.09){this.snapTimer=0;this.snapshot()}this.saveTimer+=dt;if(this.saveTimer>2){this.saveTimer=0;this.save()}this.onState?.(this.world);
  }else if(this.role==='guest'){
   this.snapTimer+=dt;if(this.snapTimer>.05){this.snapTimer=0;this.send({type:'input',seq:++this.seq,input:sanitizeInput(localInput)})}
   if(this.isReady&&now()-this.lastSnapshot>18000){this.isReady=false;try{this.conn?.close()}catch{};this.message('Čakám na hostiteľa…');this.scheduleRetry()}
  }
 }
 save(){if(this.role==='host'&&this.code){try{sessionStorage.setItem(SAVE,JSON.stringify({code:this.code,token:this.token,world:this.world}))}catch{}}}
 close({forget=true}={}){if(!forget)this.save();if(forget&&this.role==='host')Session.clearHost();this.dead=true;clearTimeout(this.retry);clearTimeout(this.joinTimer);try{this.conn?.close();this.peer?.destroy()}catch{}}
}

// Standalone authority: no signaling, no phantom partner, no shared co-op save.
const SOLO_SAVE='dvoj-servis-solo-v1';
const SOLO_SCHEMA=1;
function validSolo(w){return !!(w?.solo===true&&w.players?.p1&&!w.players.p2&&Array.isArray(w.items)&&Array.isArray(w.deliveries)&&Array.isArray(w.puddles)&&w.upgrades&&w.stats&&Number.isFinite(w.cash)&&Number.isFinite(w.debt)&&Number.isInteger(w.day)&&['active','between','shop','won','lost'].includes(w.phase))}
export class SoloSession{
 static inspect(){
  let raw;try{raw=localStorage.getItem(SOLO_SAVE)}catch{return{status:'unavailable'}}
  if(raw==null)return{status:'empty'};
  try{const parsed=JSON.parse(raw);const w=parsed?.schema===SOLO_SCHEMA?parsed.world:parsed?.schema===undefined&&['2.1.0','2.2.0'].includes(parsed?.version)?parsed:null;
   if(!validSolo(w))return{status:'unsupported'};
   w.version=VERSION;w.players.p1.connected=true;w.upgrades={...blankUpgrades(),...w.upgrades};return{status:'ready',world:w};
  }catch{return{status:'unsupported'}}
 }
 static saved(){return SoloSession.inspect().world||null}
 constructor({world=null,onState,onStatus,replace=false}={}){this.world=world||newGame(undefined,{solo:true});this.role='solo';this.onState=onState;this.onStatus=onStatus;this.dead=false;this.isReady=true;this.saveTimer=0;this.replace=replace;this.saveError='';if(this.world.phase==='lobby')startCampaign(this.world)}
 perform(command){const c=sanitizeCommand(command);if(!c||this.dead)return false;const ok=dispatch(this.world,'p1',c);this.snapshot();this.save();return ok}
 tick(dt,localInput){if(this.dead)return;movePlayer(this.world,'p1',sanitizeInput(localInput),dt);tick(this.world,dt);this.snapshot();this.saveTimer+=dt;if(this.saveTimer>=2){this.saveTimer=0;this.save()}}
 snapshot(){this.onState?.(this.world)}
 save(){if(this.dead)return false;const status=SoloSession.inspect().status;
  if((status==='unsupported'&&!this.replace)||status==='unavailable'){this.saveError=status==='unsupported'?'Pôvodné uloženie je chránené.':'Lokálne ukladanie je nedostupné.';this.onStatus?.(this.saveError);return false}
  try{localStorage.setItem(SOLO_SAVE,JSON.stringify({schema:SOLO_SCHEMA,world:this.world}));this.replace=false;this.saveError='';this.onStatus?.('');return true}catch{this.saveError='Uloženie zlyhalo. Hra pokračuje bez uloženia.';this.onStatus?.(this.saveError);return false}
 }
 close({forget=false}={}){if(forget){try{localStorage.removeItem(SOLO_SAVE)}catch{}}else this.save();this.dead=true;this.isReady=false}
}
