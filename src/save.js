import {SCAN_NAMES} from './life-support.js?v=050';
import {restoreModules} from './building.js?v=050';
import {createWorld,join,VERSION,blocked,loc,migrateWreckPoint} from './simulation.js?v=050';
import {MATERIALS,RESOURCE_NODES,FISH_COUNT,SUITS,maxOxygen} from './survival.js?v=050';
const isNum=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
export const encodeSave=s=>JSON.stringify({schema:1,world:s});
export function decodeSave(raw,practice){
 try{
  const data=JSON.parse(raw),w=data.world;
  if(data.schema!==1||!['0.2.0','0.3.0','0.4.0',VERSION].includes(w.version)||w.kind!=='survival'||w.practice!==practice||!w.survival||!w.players?.p1)return null;
  const s=createWorld({practice,kind:'survival'}),migrate=w.version==='0.2.0',point=p=>migrate?migrateWreckPoint(p):p;
  for(const k of MATERIALS){const n=w.survival.storage[k]??0;if(!Number.isInteger(n)||n<0||n>999)return null;s.survival.storage[k]=n;}
  for(const n of RESOURCE_NODES)if(w.survival.collected[n.id]===true)s.survival.collected[n.id]=true;
  for(let i=0;i<FISH_COUNT;i++){let t=w.survival.fishCaught?.['f'+i];if(isNum(t,0,1e9))s.survival.fishCaught['f'+i]=t}
  if(!restoreModules(s,w.survival.modules))return null;
  const pod=w.survival.podWater;if(pod){s.survival.podWater.stock=Number.isInteger(pod.stock)&&pod.stock>=0&&pod.stock<=2?pod.stock:2;s.survival.podWater.progress=isNum(pod.progress,0,74.999)?pod.progress:0}
  for(const k of Object.keys(SCAN_NAMES))if(w.survival.scans?.[k]===true)s.survival.scans[k]=true;
  s.doorOpen=w.doorOpen===true;
  if(isNum(w.time,0,1e9))s.time=w.time;
  if(w.recorder?.delivered===true)s.recorder.delivered=true;
  else if(w.recorder&&['x','y','z'].every(k=>Number.isFinite(w.recorder[k]))&&!blocked(s,point(w.recorder),.25))for(const k of ['x','y','z'])s.recorder[k]=point(w.recorder)[k];
  for(const id of ['p1','p2']){
   if(!w.players[id]||practice&&id==='p2')continue;if(id==='p2')join(s,id);
   const p=s.players[id],old=w.players[id];
   if(!Number.isInteger(old.suit)||!SUITS[old.suit])return null;p.suit=old.suit;p.lampTier=old.lampTier===1?1:0;
   for(const k of MATERIALS){const n=old.bag[k]??0;if(!Number.isInteger(n)||n<0||n>12)return null;p.bag[k]=n}
   if(['x','y','z'].every(k=>Number.isFinite(old[k]))&&!blocked(s,point(old))&&!old.down)for(const k of ['x','y','z'])p[k]=point(old)[k];
   p.o2=isNum(old.o2,1,maxOxygen(p))?old.o2:maxOxygen(p);p.hp=isNum(old.hp,1,100)?old.hp:100;
   p.hunger=isNum(old.hunger,0,100)?old.hunger:100;p.hydration=isNum(old.hydration,0,100)?old.hydration:100;for(const k of ['scanner','cutter','fins'])p.tools[k]=old.tools?.[k]===true;p.connected=id==='p1';p.light=old.light!==false;
  }
  s.event='Svet obnovený';s.revision=Number.isSafeInteger(w.revision)?Math.max(0,w.revision):0;return s;
 }catch{return null}
}
const key=practice=>'deep-signal-world-'+(practice?'solo':'coop');
export function loadWorld(practice){try{return decodeSave(localStorage.getItem(key(practice)),practice)}catch{return null}}
export function saveWorld(s){if(!s.survival)return false;try{localStorage.setItem(key(s.practice),encodeSave(s));return true}catch{return false}}
