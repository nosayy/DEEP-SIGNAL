const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
export const depthAt=y=>Math.max(0,41-y);
// Continuous eastern shelf: no invisible depth walls; the shelf turns into a trench.
export function floorAltitude(x,z,survival=true){
 const east=smooth((x-8)/12), north=smooth((-z-3)/10),lower=smooth((-z-32)/12)*smooth((z+64)/7);
 const shelf=survival?26*smooth((z+23)/22)*(1-smooth((Math.abs(x)-8)/12)):0;return shelf-24*east*north-24*east*lower;
}
export const MATERIALS=Object.freeze(['scrap','quartz','alloy','geode','fish']);
export const MATERIAL_NAMES={scrap:'Kovový šrot',quartz:'Kryštál',alloy:'Hlbinná zliatina',geode:'Abyssová geóda',fish:'Jedlá ryba'};
export const SUITS=[{name:'Prieskumný',depth:44,oxygen:100},{name:'Tlakový Mk I',depth:70,oxygen:135},{name:'Hlbinný Mk II',depth:100,oxygen:170}];
export const RECIPE_COSTS={1:{scrap:3,quartz:2},2:{alloy:2,quartz:1}};
export const blankPack=()=>({scrap:0,quartz:0,alloy:0,geode:0,fish:0});
const spots=[['scrap',-5,0],['quartz',6,1],['scrap',-6,-6],['quartz',5,-7],['scrap',-7,-11],['scrap',6,-12],['quartz',-5,-17],['scrap',4,-19],['quartz',-7,-24],['scrap',7,-25],['scrap',-7,-29],['quartz',-6,-4],['scrap',5,-2],['quartz',-5,-9],['alloy',19,-15],['alloy',21,-20],['alloy',18,-25],['alloy',22,-24],['geode',21,-49],['geode',23,-53]];
export const RESOURCE_NODES=Object.freeze(spots.map(([material,x,z],i)=>Object.freeze({id:'r'+i,material,x,y:floorAltitude(x,z)+1.8,z})));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const FISH_COUNT=12;
export function fishPosition(i,time){const phase=i*1.77+time*.36;
 const x=(i%2?1:-1)*(3.9+Math.sin(phase)*2.1),z=-3-i*2.1+Math.cos(phase)*1.5;return {x,y:floorAltitude(x,z)+3.6+Math.sin(phase*.74)*.7,z};
}
export const fishAvailable=(s,i)=>(s.survival.fishCaught['f'+i]||0)<=s.time;
export const nearFish=(s,p)=>Array.from({length:FISH_COUNT},(_,i)=>({id:i,...fishPosition(i,s.time)})).filter(n=>fishAvailable(s,n.id)&&distance(p,n)<=2.15).sort((a,b)=>distance(p,a)-distance(p,b))[0];
export const nearResource=(s,p)=>RESOURCE_NODES.filter(n=>!s.survival.collected[n.id]&&distance(p,n)<=2.65).sort((a,b)=>distance(p,a)-distance(p,b))[0];
export const packCount=p=>MATERIALS.reduce((a,k)=>a+(p.bag?.[k]||0),0);
export const makeSurvival=()=>({storage:blankPack(),collected:{},fishCaught:{}});
export const maxOxygen=p=>SUITS[p.suit||0]?.oxygen||100;
export const suitRating=p=>SUITS[p.suit||0]?.depth||44;
export const canCraftLamp=(s,p,baseSafe)=>!!(s.survival&&s.recorder.delivered&&!p.lampTier&&baseSafe(p)&&s.survival.storage.scrap>=1&&s.survival.storage.geode>=1);
export const canCraft=(s,p,tier,baseSafe)=>!!(s.survival&&baseSafe(p)&&tier===(p.suit||0)+1&&RECIPE_COSTS[tier]&&Object.entries(RECIPE_COSTS[tier]).every(([k,n])=>s.survival.storage[k]>=n));
export function survivalContext(s,p,baseSafe){
 if(baseSafe(p)&&packCount(p)>0)return {id:'deposit',label:'ULOŽIŤ SUROVINY'};
 const n=nearResource(s,p);
 if(n&&packCount(p)<12)return {id:'gather:'+n.id,label:'ZOBRAŤ '+MATERIAL_NAMES[n.material].toUpperCase()};
 const fish=nearFish(s,p);if(fish&&packCount(p)<12)return {id:'catch:f'+fish.id,label:'CHYTIŤ RYBU'};
 return null;
}
export function survivalAction(s,p,what,baseSafe,event){
 if(!s.survival)return false;
 if(what==='eat'){if(p.bag.fish<1||p.hunger>=100)return false;p.bag.fish--;p.hunger=Math.min(100,p.hunger+28);event(s,'Doplnená energia');return true;}
 if(what==='take:fish'){if(!baseSafe(p)||s.survival.storage.fish<1||packCount(p)>=12)return false;s.survival.storage.fish--;p.bag.fish++;event(s,'Ryba vybratá zo skladu');return true}
 if(/^catch:f(?:[0-9]|1[01])$/.test(what)){const i=Number(what.slice(7));if(!fishAvailable(s,i)||distance(p,fishPosition(i,s.time))>2.15||packCount(p)>=12)return false;s.survival.fishCaught['f'+i]=s.time+120;p.bag.fish++;event(s,'Ryba chytená');return true}
 if(what==='deposit'){
  if(!baseSafe(p)||packCount(p)===0)return false;
  for(const k of MATERIALS){s.survival.storage[k]+=p.bag[k];p.bag[k]=0}
  event(s,'Suroviny uložené v spoločnom sklade');return true;
 }
 if(what.startsWith('gather:')){
  const n=RESOURCE_NODES.find(v=>v.id===what.slice(7));
  if(!n||s.survival.collected[n.id]||distance(p,n)>2.65||packCount(p)>=12)return false;
  s.survival.collected[n.id]=true;p.bag[n.material]++;event(s,'Získané: '+MATERIAL_NAMES[n.material]);return true;
 }
 if(what==='craft:lamp'){if(!canCraftLamp(s,p,baseSafe))return false;s.survival.storage.scrap--;s.survival.storage.geode--;p.lampTier=1;event(s,'Vyrobené hlbinné svetlo');return true}
 if(/^craft:suit[12]$/.test(what)){
  const tier=Number(what.at(-1));if(!canCraft(s,p,tier,baseSafe))return false;
  for(const [k,n] of Object.entries(RECIPE_COSTS[tier]))s.survival.storage[k]-=n;
  p.suit=tier;event(s,'Vyrobený oblek: '+SUITS[tier].name);return true;
 }
 return false;
}
