import {floorAltitude,depthAt,suitRating,RESOURCE_NODES,REEF_ROCKS,packCount,FOOTPRINTS} from './survival.js?v=050';
export const MODULE_LIMIT=24;
export const BUILD_GRID=2;
export const MODULE_TYPES=Object.freeze({
 habitat:Object.freeze({name:'Tlakový habitat',cost:4,radius:FOOTPRINTS.habitat,height:3.3,depth:100}),
 turbine:Object.freeze({name:'Prúdová turbína',cost:2,radius:FOOTPRINTS.turbine,height:3.1,depth:100}),
 locker:Object.freeze({name:'Vodotesný sklad',cost:1,radius:FOOTPRINTS.locker,height:1.25,depth:100}),
 purifier:Object.freeze({name:'Odsoľovač vody',cost:3,radius:FOOTPRINTS.purifier,height:1.85,depth:100})
});
export const moduleId=(type,x,z)=>type+':'+x+':'+z;
export const modules=s=>s.survival?.modules||[];
export const makeModule=(type,x,z)=>({id:moduleId(type,x,z),type,x,z,y:floorAltitude(x,z)+.08,...(type==='purifier'?{waterStock:0,waterProgress:0}:{})});
export const starterSafe=p=>Math.abs(p.x)<4&&p.z>=3&&p.z<=11&&p.y>=34.2&&p.y<38.7;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const planar=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function insideHabitat(p,m){return m.type==='habitat'&&planar(p,m)<MODULE_TYPES.habitat.radius-.45&&p.y>m.y+.4&&p.y<m.y+MODULE_TYPES.habitat.height-.30}
export const habitatAt=(s,p)=>modules(s).find(m=>insideHabitat(p,m));
export function powerMap(s){
 let active=new Set(),sources=modules(s).filter(m=>m.type==='turbine').sort((a,b)=>a.id.localeCompare(b.id)).map(m=>({m,left:2}));
 for(const h of [...modules(s).filter(m=>m.type==='habitat'),...modules(s).filter(m=>m.type==='purifier')]){
   const source=sources.filter(a=>a.left>0&&planar(h,a.m)<=10&&Math.abs(h.y-a.m.y)<=6).sort((a,b)=>planar(h,a.m)-planar(h,b.m)||a.m.id.localeCompare(b.m.id))[0];
   if(source){active.add(h.id);source.left--}
 }return active;
}
export const habitatPowered=(s,m)=>!!m&&powerMap(s).has(m.id);
export const habitatSafe=(s,p)=>habitatPowered(s,habitatAt(s,p));
export function storageAccess(s,p){return !!s.survival&&(starterSafe(p)||habitatSafe(s,p)||modules(s).some(m=>m.type==='locker'&&distance(p,{x:m.x,y:m.y+.8,z:m.z})<2.6))}
export const hatchPoint=m=>({x:m.x,y:floorAltitude(m.x,m.z+MODULE_TYPES.habitat.radius+.65)+1.85,z:m.z+MODULE_TYPES.habitat.radius+.65});
export const insidePoint=m=>({x:m.x,y:m.y+1.75,z:m.z});
const bad=(reason)=>({ok:false,reason});
const good=m=>({ok:true,module:m});
export function siteCheck(s,type,x,z,{restore=false}={}){
 const t=MODULE_TYPES[type];
 if(!s.survival||!t||!Number.isInteger(x)||!Number.isInteger(z)||x%BUILD_GRID||z%BUILD_GRID||Math.abs(x)>21||z< -60||z>10)return bad('Mimo stavebnej oblasti');
 const m=makeModule(type,x,z),r=t.radius;
 if(depthAt(m.y)>t.depth)return bad('Príliš veľká hĺbka');
 let heights=[m.y-.08];for(let i=0;i<8;i++){let a=i*Math.PI/4;heights.push(floorAltitude(x+Math.cos(a)*r,z+Math.sin(a)*r))}
 if(Math.max(...heights)-Math.min(...heights)>.78)return bad('Príliš strmý terén');
 if(modules(s).length>=MODULE_LIMIT)return bad('Limit modulov');
 if(modules(s).some(o=>planar(o,m)<MODULE_TYPES[o.type].radius+r+.65))return bad('Moduly sa prekrývajú');
 // Existing wreck, rock formations and uncollected nodes cannot be buried.
 if(x+r>-19&&x-r< -7&&z+r> -63&&z-r< -37)return bad('Vrak');
 if(REEF_ROCKS.some(a=>Math.hypot(x-a.x,z-a.z)<Math.max(a.rx,a.rz)+r+.4))return bad('Skala');
 if(!restore&&RESOURCE_NODES.some(n=>!s.survival.collected[n.id]&&Math.hypot(x-n.x,z-n.z)<r+.7))return bad('Ložisko surovín');
 if(type==='habitat'&&modules(s).some(o=>planar(o,hatchPoint(m))<MODULE_TYPES[o.type].radius+.7))return bad('Zablokovaný vstup');
 if(modules(s).some(o=>o.type==='habitat'&&planar(m,hatchPoint(o))<r+.7))return bad('Zablokovaný vstup');
 if(Object.values(s.players).some(p=>p.connected&&planar(p,m)<r+.32&&p.y>m.y-.4&&p.y<m.y+t.height+.4))return bad('Potápač v mieste stavby');
 return good(m);
}
export function canPlace(s,p,type,x,z){
 const result=siteCheck(s,type,x,z);if(!result.ok)return result;const m=result.module,t=MODULE_TYPES[type];
 if(!p||!p.connected||p.down||p.carrying||habitatAt(s,p))return bad('Stavaj z vody');
 if(distance(p,{x,y:m.y+1.4,z})>6.2)return bad('Priblíž sa k dnu a stavbe');
 if(depthAt(m.y+1.4)>suitRating(p))return bad('Nedostatočný tlakový oblek');
 if(p.bag.ore<t.cost)return bad('Nedostatok stavebného minerálu');
 return result;
}
export function buildTarget(p,yaw,type){
 const x=Math.round((p.x-Math.sin(yaw)*4.5)/BUILD_GRID)*BUILD_GRID,z=Math.round((p.z-Math.cos(yaw)*4.5)/BUILD_GRID)*BUILD_GRID;
 return makeModule(type,x,z);
}
export function moduleBlocked(s,p,r=.31){
 return modules(s).some(m=>{const t=MODULE_TYPES[m.type],d=planar(p,m);if(d>t.radius+r||p.y+r<m.y||p.y-r>m.y+t.height)return false;
  if(m.type!=='habitat')return true;
  return d>t.radius-.22-r||p.y-r<m.y+.18||p.y+r>m.y+t.height-.15;
 });
}
export function moduleContext(s,p){
 const h=habitatAt(s,p);if(h)return {id:'exit:'+h.id,label:'VYJSŤ Z HABITATU'};
 const nearest=modules(s).filter(m=>m.type==='habitat'&&distance(p,hatchPoint(m))<=2.1).sort((a,b)=>distance(p,hatchPoint(a))-distance(p,hatchPoint(b)))[0];
 if(nearest)return {id:'enter:'+nearest.id,label:'VSTÚPIŤ DO HABITATU'};
 return null;
}
export const removeTarget=(s,p)=>modules(s).filter(m=>distance(p,{x:m.x,y:m.y+1.4,z:m.z})<=6.2).sort((a,b)=>distance(p,a)-distance(p,b))[0];
export function canRemove(s,p,m){
 if(!m||!p||!p.connected||p.down||p.carrying||distance(p,{x:m.x,y:m.y+1.4,z:m.z})>6.2)return bad('Priblíž sa k modulu');
 if(packCount(p)+MODULE_TYPES[m.type].cost>12)return bad('Nedostatok miesta v batohu');
 if(m.type==='purifier'&&m.waterStock>0)return bad('Najprv vyprázdni zásobník vody');
 if(m.type==='habitat'&&Object.values(s.players).some(q=>insideHabitat(q,m)))return bad('Habitat obsadený');
 if(m.type==='turbine'){
  const reduced={...s,survival:{...s.survival,modules:modules(s).filter(o=>o.id!==m.id)}};
  if(Object.values(s.players).some(q=>q.connected&&habitatSafe(s,q)&&!habitatSafe(reduced,q)))return bad('Turbína zásobuje obsadený habitat');
 }
 return good(m);
}
export function buildingAction(s,p,what,blocked,event){
 if(!s.survival||typeof what!=='string')return false;
 const match=/^(build|remove|enter|exit):(habitat|turbine|locker|purifier):(-?\d{1,2}):(-?\d{1,2})$/.exec(what);
 if(!match)return false;
 const [,verb,type,xx,zz]=match,x=Number(xx),z=Number(zz),id=moduleId(type,x,z);
 if(verb==='build'){
  const q=canPlace(s,p,type,x,z);if(!q.ok){event(s,q.reason);return false}
  p.bag.ore-=MODULE_TYPES[type].cost;s.survival.modules.push(q.module);event(s,'Postavené: '+MODULE_TYPES[type].name);return true
 }
 const m=modules(s).find(v=>v.id===id);if(!m)return false;
 if(verb==='remove'){
  const q=canRemove(s,p,m);if(!q.ok){event(s,q.reason);return false}
  s.survival.modules=s.survival.modules.filter(v=>v.id!==id);p.bag.ore+=MODULE_TYPES[type].cost;event(s,'Modul demontovaný');return true
 }
 if(type!=='habitat'||p.carrying)return false;
 if(verb==='enter'){
  if(habitatAt(s,p)||distance(p,hatchPoint(m))>2.1)return false;
  const q=insidePoint(m);if(blocked(s,q))return false;Object.assign(p,q);event(s,habitatPowered(s,m)?'Habitat napájaný':'Habitat bez napájania');return true;
 }
 if(verb==='exit'&&insideHabitat(p,m)){const q=hatchPoint(m);if(blocked(s,q))return false;Object.assign(p,q);event(s,'Opustil si habitat');return true;}
 return false;
}
export function restoreModules(s,list){
 if(list===undefined)return true;if(!Array.isArray(list)||list.length>MODULE_LIMIT)return false;
 for(const item of list){if(!item||!MODULE_TYPES[item.type]||!Number.isInteger(item.x)||!Number.isInteger(item.z)||item.id!==moduleId(item.type,item.x,item.z))return false;
  // Validate persisted footprint, not player proximity or current bag.
  const neutral={...s,players:{},survival:{...s.survival,modules:s.survival.modules}};
  const q=siteCheck(neutral,item.type,item.x,item.z,{restore:true});if(!q.ok)return false;if(item.type==='purifier'){q.module.waterStock=Number.isInteger(item.waterStock)&&item.waterStock>=0&&item.waterStock<=4?item.waterStock:0;q.module.waterProgress=Number.isFinite(item.waterProgress)&&item.waterProgress>=0&&item.waterProgress<45?item.waterProgress:0}s.survival.modules.push(q.module);
 }return true
}
