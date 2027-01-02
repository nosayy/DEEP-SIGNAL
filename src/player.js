export const CLAMP=(n,a,b)=>Math.max(a,Math.min(b,n));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const near=(a,b,r=1.65)=>!!a&&!!b&&distance(a,b)<=r;
export const WORLD={minX:-10,maxX:10,minZ:-7,maxZ:7};
export const STATIONS=Object.freeze({
 lift:{x:2.9,z:0},start:{x:2.9,z:2.8},charger:{x:-7.7,z:4.7},breaker:{x:-8.5,z:-5.5},
 order:{x:7.8,z:-5.6},scrap:{x:8.1,z:5.1},compressor:{x:6.5,z:2.1},paint:{x:-7,z:-3.8},warehouse:{x:14.5,z:-2.7},mixer:{x:-14.5,z:-2.7}
});
// Connected wings extend only the centre-side doorway, not the rear or front edge.
export function insideGarage(s,x,z,r=.34){
 if(Math.abs(x)<=10-r&&Math.abs(z)<=7-r)return true;
 if(z< -3.15||z>4-r)return false;
 return (s.upgrades.warehouse&&x>=9.66&&x<=16-r)||(s.upgrades.paintBooth&&x<=-9.66&&x>=-16+r)||false
}
function itemPosition(s,x,z){if(insideGarage(s,x,z,.3))return{x,z};return{x:CLAMP(x,-9.7,9.7),z:CLAMP(z,-6.7,6.7)}}
export const TARGETS=Object.freeze({
 obd:{x:2.0,z:-.65},hood:{x:0,z:-2.85},engine:{x:0,z:-2.75},battery:{x:1.75,z:-2.1},
 fuse:{x:1.85,z:-1.6},alternator:{x:-1.85,z:-2.1},windshield:{x:-1.75,z:-.65},bumper:{x:0,z:-2.85},
 lightL:{x:-1.0,z:-2.7},lightR:{x:1.0,z:-2.7},exhaust:{x:0,z:2.75},paint:{x:-1.9,z:1.0}
});
export const WHEELS=Object.freeze([{x:-1.55,z:-1.45,label:'Ľavé predné'},{x:1.55,z:-1.45,label:'Pravé predné'},{x:-1.55,z:1.45,label:'Ľavé zadné'},{x:1.55,z:1.45,label:'Pravé zadné'}]);
export const TOOL_POSITIONS=Object.freeze([
 ['wrench',-7.5,-4.2],['obd',-6.1,-4.2],['extinguisher',-4.7,-4.2],['hammer',-7.5,-2.8],['welder',-6.1,-2.8],['pan',-4.7,-2.8],
 ['mop',-7.5,-1.4],['compressor',6.5,2.1],['paint-red',-7.7,1.9],['paint-blue',-6.4,1.9],['paint-green',-5.1,1.9],['paint-yellow',-3.8,1.9]
]);
export function spillAt(s,q,kind='oil'){
 if(s.upgrades.vacuum)return;
 const old=s.puddles.find(x=>near(x,q,1.1));if(old)old.radius=Math.min(1.7,old.radius+.25);
 else s.puddles.push({id:'puddle'+s.nextPuddle++,x:q.x,z:q.z,radius:1.02,kind});
 s.stats.spills++;
}
export const isScrap=t=>typeof t==='string'&&t.startsWith('scrap-');
export const isTool=t=>TOOL_POSITIONS.some(v=>v[0]===t);
export function makePlayer(id){return{id,x:id==='p1'?-3.8:3.8,z:3.8,vx:0,vz:0,facing:0,connected:true,held:null,stun:0,tripCooldown:0,job:null}}
export function spawnItem(s,type,x,z,extra={}){const it={id:'i'+s.nextItem++,type,...itemPosition(s,x,z),y:.3,state:'ground',owner:null,vx:0,vy:0,vz:0,thrower:null,...extra};s.items.push(it);return it}
export const heldItem=(s,p)=>s.items.find(i=>i.id===p.held&&i.state==='held'&&i.owner===p.id)||null;
export function closestPickup(s,p){return s.items.filter(i=>['ground','package'].includes(i.state)&&near(p,i,1.65)).sort((a,b)=>distance(a,p)-distance(b,p)||a.id.localeCompare(b.id))[0]||null}
export function releaseHeld(s,p,throwing=false){
 const it=heldItem(s,p);p.held=null;p.job=null;if(!it)return false;
 const a=p.facing||0,dx=Math.sin(a),dz=-Math.cos(a);
 it.owner=null;let pos=itemPosition(s,p.x+dx*.42,p.z+dz*.42);if(!insideGarage(s,p.x+dx*.42,p.z+dz*.42,.3))pos=itemPosition(s,p.x,p.z);Object.assign(it,pos);it.y=throwing?.92:.3;
 it.state=throwing?'flight':'ground';it.vx=throwing?dx*8.3:0;it.vz=throwing?dz*8.3:0;it.vy=throwing?2.45:0;it.thrower=throwing?p.id:null;it.spilled=false;
 if(throwing)s.stats.throws++;
 return true;
}
export function pickItem(s,p,itemId){if(p.stun>0)return false;if(p.held)return releaseHeld(s,p);const it=itemId?s.items.find(i=>i.id===itemId):closestPickup(s,p);if(!it||!['ground','package'].includes(it.state)||!near(p,it,1.65))return false;
 if(it.state==='package'){it.type=it.contained;delete it.contained;it.state='ground';it.y=.28;s.stats.unpacked++;return true}
 it.state='held';it.owner=p.id;p.held=it.id;return true;
}
export function knockPlayer(s,p,seconds=1.5,dx=0,dz=0){p.job=null;releaseHeld(s,p);p.stun=Math.max(p.stun,seconds);p.vx=dx*3.6;p.vz=dz*3.6;p.tripCooldown=1.6;}
const blocked=(s,x,z)=>!insideGarage(s,x,z)||(Math.abs(x)<1.16&&Math.abs(z)<2.12);
export function movePlayer(s,id,input,dt,{predict=false}={}){
 const p=s.players[id];if(!p||!p.connected||s.phase!=='active')return;dt=CLAMP(dt,0,.1);
 let x=Number.isFinite(input?.x)?CLAMP(input.x,-1,1):0,z=Number.isFinite(input?.z)?CLAMP(input.z,-1,1):0;let mag=Math.hypot(x,z);if(mag>1){x/=mag;z/=mag;mag=1}
 if(p.stun>0){x=z=0;mag=0}
 const slick=!s.upgrades.boots&&s.puddles.some(o=>near(p,o,o.radius+.15));
 const speed=4.8,lerp=p.stun>0?.1:slick?.10:.42;
 p.vx+=(x*speed-p.vx)*lerp;p.vz+=(z*speed-p.vz)*lerp;
 if(mag>.12&&p.stun<=0)p.facing=Math.atan2(x,-z);
 if(mag>.25&&p.job)p.job=null;
 for(const k of ['x','z']){const q={x:p.x,z:p.z};q[k]+=p[k==='x'?'vx':'vz']*dt;if(!blocked(s,q.x,q.z))p[k]=q[k];else p[k==='x'?'vx':'vz']=0}
 if(slick&&mag>.25&&!p.slipping){p.slipping=true;if(!predict)s.stats.slips++}if(!slick)p.slipping=false;
 if(!predict&&p.tripCooldown<=0&&mag>.5&&s.items.some(i=>i.state==='ground'&&isScrap(i.type)&&near(p,i,.42))){knockPlayer(s,p,.45,x,z);s.stats.trips++}
}
export function tickPlayers(s,dt){for(const p of Object.values(s.players)){p.stun=Math.max(0,p.stun-dt);p.tripCooldown=Math.max(0,p.tripCooldown-dt)}}
export function tickItems(s,dt){
 for(const i of s.items){
  if(i.state==='held'){const p=s.players[i.owner];if(p){i.x=p.x+Math.sin(p.facing)*.45;i.z=p.z-Math.cos(p.facing)*.45;i.y=.95}continue}
  if(i.state!=='flight')continue;
  for(const [k,v] of [['x','vx'],['z','vz']]){const next={x:i.x,z:i.z};next[k]+=i[v]*dt;if(insideGarage(s,next.x,next.z,.3))i[k]=next[k];else i[v]*=-.45}i.y+=i.vy*dt;i.vy-=9.8*dt;
  if(isScrap(i.type)&&near(i,STATIONS.scrap,1.15)&&i.y<1.6){i.state='removed';s.stats.scrapped++;continue}
  if(i.y>.22&&i.y<1.85)for(const p of Object.values(s.players)){
    if(!p.connected||p.id===i.thrower||p.stun>0||!near(i,p,.60))continue;
    const len=Math.max(.001,Math.hypot(i.vx,i.vz));knockPlayer(s,p,1.5,i.vx/len,i.vz/len);s.stats.hits++;
    if(i.type.includes('wheel'))s.stats.wheelHits++;
    i.vx*=.20;i.vz*=.20;i.vy=1.2;i.thrower=null;break;
  }
  if(i.y<=.28){if(!i.spilled&&(i.type==='oil'||i.type==='coolant')&&Math.abs(i.vy)>.8){spillAt(s,i,i.type==='oil'?'oil':'water');i.spilled=true}i.y=.28;if(Math.abs(i.vy)>.8){i.vy=-i.vy*.24;i.vx*=.42;i.vz*=.42}else{i.vy=0;i.vx=i.vz=0;i.state='ground';i.thrower=null}}
 }
 s.items=s.items.filter(i=>i.state!=='removed');
}
