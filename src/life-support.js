import {floorAltitude,packCount,fishPosition,fishAvailable,FISH_COUNT} from './survival.js?v=050';
import {modules,powerMap,starterSafe,storageAccess} from './building.js?v=050';
export const FOOD_RECIPES=Object.freeze({raw:12,meal:45,water:45});
export const TOOL_RECIPES=Object.freeze({scanner:{ore:2},cutter:{ore:2},fins:{fiber:2,ore:1}});
export const SCAN_NAMES=Object.freeze({reef:'Útesová kolónia',kelp:'Kelp',mineral:'Minerálne ložisko',fish:'Útesová ryba',wreck:'Výskumný vrak',abyss:'Hlbinná geóda'});
export const blankTools=()=>({scanner:false,cutter:false,fins:false});
export const newPodWater=()=>({stock:2,progress:0});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const point=(category,x,z,above=2.8)=>({category,x,z,y:floorAltitude(x,z)+above});
export function scanTargets(s){
 const points=[point('reef',-.5,-5,2.1),point('kelp',6,-3,3.1),point('mineral',6,-18,2.7),{category:'wreck',x:-13,y:3.2,z:-37.2},point('abyss',21,-46,3.0)];
 for(let i=0;i<FISH_COUNT;i++)if(fishAvailable(s,i))points.push({category:'fish',...fishPosition(i,s.time)});
 return points;
}
export function scanTarget(s,p){if(!s.survival||!p.tools?.scanner)return null;return scanTargets(s).filter(q=>!s.survival.scans[q.category]&&distance(p,q)<=4.0).sort((a,b)=>distance(p,a)-distance(p,b))[0]||null}
export const scansCount=s=>Object.keys(s.survival?.scans||{}).filter(k=>SCAN_NAMES[k]).length;
export function canCraftTool(s,p,tool,baseSafe){
 const recipe=TOOL_RECIPES[tool];return !!(recipe&&s.survival&&!p.tools?.[tool]&&baseSafe(p)&&(tool!=='fins'||scansCount(s)>=3)&&Object.entries(recipe).every(([k,n])=>s.survival.storage[k]>=n));
}
export function waterSource(s,p){
 if(!s.survival)return null;
 if(starterSafe(p))return {kind:'pod',stock:s.survival.podWater.stock,source:s.survival.podWater};
 const m=modules(s).filter(m=>m.type==='purifier'&&distance(p,{x:m.x,y:m.y+1.3,z:m.z})<2.8).sort((a,b)=>distance(p,a)-distance(p,b))[0];
 return m?{kind:'purifier',stock:m.waterStock,source:m}:null;
}
export function stepLifeSupport(s,dt){
 if(!s.survival)return;
 const q=s.survival.podWater;if(q.stock<2){q.progress+=dt;if(q.progress>=75){q.stock++;q.progress-=75}}else q.progress=0;
 const powered=powerMap(s);for(const m of modules(s)){if(m.type!=='purifier'||!powered.has(m.id))continue;
  if(m.waterStock<4){m.waterProgress+=dt;if(m.waterProgress>=45){m.waterStock++;m.waterProgress-=45}}else m.waterProgress=0;
 }
}
export function lifeSupportContext(s,p){
 const q=waterSource(s,p);if(q&&q.kind==='purifier'&&q.stock>0&&packCount(p)<12)return {id:'water:collect',label:'VZIAŤ PITNÚ VODU'};
 return null;
}
export function lifeSupportAction(s,p,what,baseSafe,event){
 if(!s.survival)return false;
 if(/^give:(water|meal|fish)$/.test(what)){const k=what.slice(5),peer=s.players[p.id==='p1'?'p2':'p1'];if(!peer?.connected||distance(p,peer)>2.6||p.bag[k]<1||packCount(peer)>=12)return false;p.bag[k]--;peer.bag[k]++;event(s,'Zásoba podaná partnerovi');return true}
 if(what==='water:collect'){
  const q=waterSource(s,p);if(!q||q.stock<1||packCount(p)>=12)return false;
  if(q.kind==='pod')q.source.stock--;else q.source.waterStock--;p.bag.water++;event(s,'Doplnená pitná voda');return true;
 }
 if(what==='drink'){
  if(p.bag.water<1||p.hydration>=100)return false;p.bag.water--;p.hydration=Math.min(100,p.hydration+FOOD_RECIPES.water);event(s,'Smäd uhasený');return true;
 }
 if(what==='cook'){
  if(!baseSafe(p))return false;
  if(p.bag.fish>0)p.bag.fish--;
  else if(s.survival.storage.fish>0&&packCount(p)<12)s.survival.storage.fish--;
  else return false;
  p.bag.meal++;event(s,'Ryba uvarená');return true;
 }
 if(what==='eat'||what==='eat:meal'||what==='eat:fish'){
  const k=what==='eat'?(p.bag.meal?'meal':'fish'):what.slice(4);
  if(p.bag[k]<1||p.hunger>=100)return false;p.bag[k]--;
  p.hunger=Math.min(100,p.hunger+(k==='meal'?FOOD_RECIPES.meal:FOOD_RECIPES.raw));
  if(k==='fish')p.hydration=Math.max(0,p.hydration-4);event(s,k==='meal'?'Jedlo doplnené':'Surová ryba – menšia výživa');return true;
 }
 if(/^scan:[a-z]+$/.test(what)){
  const category=what.slice(5);if(!p.tools.scanner||!SCAN_NAMES[category]||s.survival.scans[category]||!scanTargets(s).some(q=>q.category===category&&distance(p,q)<=4.0))return false;
  s.survival.scans[category]=true;event(s,'Výskum: '+SCAN_NAMES[category]+(scansCount(s)===3?' · odomknuté plutvy':''));
  return true;
 }
 if(/^craft:(scanner|cutter|fins)$/.test(what)){
  const t=what.slice(6);if(!canCraftTool(s,p,t,baseSafe))return false;for(const [k,n] of Object.entries(TOOL_RECIPES[t]))s.survival.storage[k]-=n;
  p.tools[t]=true;event(s,t==='scanner'?'Skener vyrobený':t==='cutter'?'Rezačka vyrobená':'Výkonné plutvy vyrobené');return true;
 }
 return false;
}
