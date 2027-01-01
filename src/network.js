import {VERSION,join,disconnect,action,movePlayer,step,reset,online} from './simulation.js?v=040';
const PREFIX='deep-signal-';
export const validCode=s=>/^[A-Z2-9]{6}$/.test(s);
export function roomCode(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=new Uint8Array(6);crypto.getRandomValues(b);return Array.from(b,n=>a[n%a.length]).join('')}
export function sanitizeInput(v){const c=(x,lo,hi,d=0)=>Number.isFinite(x)?Math.max(lo,Math.min(hi,x)):d;return {forward:c(v?.forward,-1,1),strafe:c(v?.strafe,-1,1),vertical:c(v?.vertical,-1,1),yaw:c(v?.yaw,-100,100),pitch:c(v?.pitch,-1.22,1.22),sprint:v?.sprint===true}}
const allowed=new Set(['valve0','valve1','recorder','share','revive','light']);
const allowedAction=v=>typeof v==='string'&&(allowed.has(v)||v==='deposit'||v==='eat'||/^take:(scrap|quartz|alloy|geode|ore|fish)$/.test(v)||/^catch:f(?:[0-9]|1[01])$/.test(v)||/^gather:r\d{1,2}$/.test(v)||/^(build|remove|enter|exit):(habitat|turbine|locker):-?\d{1,2}:-?\d{1,2}$/.test(v)||v==='craft:lamp'||/^craft:suit[12]$/.test(v));
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
function options(){let local=location.hostname==='localhost'||location.hostname==='127.0.0.1';if(local&&new URLSearchParams(location.search).has('local'))return {host:'127.0.0.1',port:9000,path:'/peerjs',secure:false,debug:0,config:{iceServers:[{urls:'turn:127.0.0.1:3478',username:'deep-local-test',credential:'deep-local-test'}],iceTransportPolicy:'relay'}};return {debug:0}}
export class Session{
 constructor({world,onState,onStatus,onConnected}={}){this.world=world;this.onState=onState;this.onStatus=onStatus;this.onConnected=onConnected;this.role=null;this.code=null;this.peer=null;this.conn=null;this.token=null;this.seq=0;this.lastSeq=-1;this.input={};this.remoteInput={};this.lastRemote=0;this.retry=null;this.dead=false;this.lastUpdate=0;this.snapTimer=0}
 message(s){this.onStatus?.(s)}
 send(obj){if(this.conn?.open){try{this.conn.send(obj)}catch{}}}
 host(code=roomCode()){this.role='host';this.code=code;this.message('Vytváram miestnosť…');this.peer=new globalThis.Peer(PREFIX+code,options());this.peer.on('open',()=>this.message('Kód miestnosti: '+code+' · čakám na partnera'));this.peer.on('connection',c=>this.accept(c));this.peer.on('error',e=>this.message('Spojenie: '+(e.type==='unavailable-id'?'miestnosť už existuje, vytvor novú':e.type||e.message)));this.peer.on('disconnected',()=>{if(!this.dead){this.message('Signalizačný server odpojený, obnovujem…');try{this.peer.reconnect()}catch{}}});return code}
 accept(c){if(this.dead){c.close();return}let m=c.metadata||{};c.on('open',()=>{
  if(m.version!==VERSION||typeof m.token!=='string'||!/^[a-f0-9]{32}$/.test(m.token)||this.token&&m.token!==this.token||this.conn?.open){try{c.send({type:'reject',reason:'Miestnosť obsadená alebo nekompatibilná verzia'})}catch{};setTimeout(()=>c.close(),300);return}
  this.token=m.token;this.conn=c;this.lastSeq=-1;this.remoteInput={};this.lastRemote=performance.now();join(this.world,'p2');this.send({type:'welcome',version:VERSION,world:this.world});this.onConnected?.();this.onState?.(this.world);this.message('Partner pripojený · expedícia aktívna');
 });c.on('data',d=>{if(c!==this.conn||!d||typeof d!=='object')return;if(d.type==='input'&&Number.isSafeInteger(d.seq)&&d.seq>this.lastSeq){this.lastSeq=d.seq;this.remoteInput=sanitizeInput(d.input);this.lastRemote=performance.now()}
 else if(d.type==='action'&&Number.isSafeInteger(d.seq)&&d.seq>this.lastSeq&&allowedAction(d.action)){this.lastSeq=d.seq;action(this.world,'p2',d.action);this.snapshot()}
 });c.on('close',()=>{if(this.conn!==c)return;this.conn=null;this.remoteInput={};disconnect(this.world,'p2');this.onState?.(this.world);this.message('Partner odpojený. Expedícia pozastavená.')});c.on('error',()=>{if(this.conn===c)this.message('Dátové spojenie narušené')})}
 guest(code){if(!validCode(code))throw new Error('Zadaj platný šesťmiestny kód');this.role='guest';this.code=code;let key='ds-token-'+code;try{this.token=sessionStorage.getItem(key)||randomToken();sessionStorage.setItem(key,this.token)}catch{this.token=randomToken()}
 this.peer=new globalThis.Peer(undefined,options());this.message('Pripájam sa…');this.peer.on('open',()=>this.connect());this.peer.on('error',e=>{this.message(e.type==='peer-unavailable'?'Miestnosť nenájdená. Skontroluj kód, hostiteľ musí byť online.':'Spojenie: '+(e.type||e.message));this.scheduleRetry()});this.peer.on('disconnected',()=>{if(!this.dead){try{this.peer.reconnect()}catch{}}});}
 connect(){if(this.dead||this.conn?.open)return;try{this.conn?.close()}catch{};const c=this.peer.connect(PREFIX+this.code,{reliable:true,serialization:'json',metadata:{version:VERSION,token:this.token}});this.conn=c;c.on('data',d=>{if(c!==this.conn||!d||typeof d!=='object')return;if(d.type==='reject'){this.message(d.reason);this.dead=true;clearTimeout(this.retry);c.close();return}
 if(d.type==='welcome'&&d.version===VERSION&&d.world?.players?.p2){this.world=d.world;this.onConnected?.();this.onState?.(this.world);this.message('Pripojené · expedícia aktívna')}
 else if(d.type==='snapshot'&&d.world?.version===VERSION){this.world=d.world;this.onState?.(this.world)}
 });c.on('close',()=>{if(c!==this.conn||this.dead)return;this.conn=null;if(this.world?.players?.p1)this.world.players.p1.connected=false;this.onState?.(this.world);this.message('Hostiteľ odpojený. Obnovujem spojenie…');this.scheduleRetry()});c.on('error',()=>{if(c===this.conn){this.message('Nepodarilo sa otvoriť dátový kanál. Skúšam pripojiť…');this.scheduleRetry()}})}
 scheduleRetry(){if(this.dead||this.role!=='guest'||this.retry)return;this.retry=setTimeout(()=>{this.retry=null;if(this.peer?.open&&!this.conn?.open)this.connect()},1800)}
 snapshot(){if(this.role==='host')this.send({type:'snapshot',world:this.world})}
 tick(dt,localInput){if(this.dead)return;this.input=sanitizeInput(localInput);if(this.role==='host'){if(online(this.world)){movePlayer(this.world,'p1',this.input,dt);movePlayer(this.world,'p2',performance.now()-this.lastRemote<450?this.remoteInput:{},dt);step(this.world,dt)}
 this.snapTimer+=dt;if(this.snapTimer>.09){this.snapTimer=0;this.snapshot()}this.onState?.(this.world)}else if(this.role==='guest'){this.snapTimer+=dt;if(this.snapTimer>.05){this.snapTimer=0;this.send({type:'input',seq:++this.seq,input:this.input})}}}
 perform(id){if(!allowedAction(id))return;if(this.role==='host'){action(this.world,'p1',id);this.snapshot();this.onState?.(this.world)}else this.send({type:'action',seq:++this.seq,action:id})}
 restart(){if(this.role==='host'){reset(this.world);this.snapshot();this.onState?.(this.world)}}
 close(){this.dead=true;clearTimeout(this.retry);try{this.conn?.close();this.peer?.destroy()}catch{}}
}
