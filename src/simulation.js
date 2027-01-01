import {blankTools,stepLifeSupport,lifeSupportContext,lifeSupportAction} from './life-support.js?v=050';
import {habitatSafe,storageAccess,moduleBlocked,moduleContext,buildingAction,starterSafe} from './building.js?v=050';
import {blankPack,makeSurvival,floorAltitude,depthAt,maxOxygen,suitRating,survivalContext,survivalAction,REEF_ROCKS} from './survival.js?v=050';
export const VERSION='0.5.0', TAU=Math.PI*2;
const V=(x,y,z)=>({x,y,z}),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const loc=Object.freeze({base:V(0,3,7),rack:V(0,3,4),valve0:V(-3.1,3,-30.5),valve1:V(3.1,3,-30.5),recorder:V(0,2.4,-45),door:V(0,3,-32)});
export const BASE_SHIFT=33;
export const WRECK_SHIFT=Object.freeze({x:-13,y:0,z:-8});
const offsetPoint=(p,offset=WRECK_SHIFT)=>V(p.x+offset.x,p.y+offset.y,p.z+offset.z);
const survivalLoc=Object.freeze({...loc,base:V(loc.base.x,loc.base.y+BASE_SHIFT,loc.base.z),rack:V(loc.rack.x,loc.rack.y+BASE_SHIFT,loc.rack.z),valve0:offsetPoint(loc.valve0),valve1:offsetPoint(loc.valve1),recorder:offsetPoint(loc.recorder),door:offsetPoint(loc.door)});
export const worldLocations=s=>s.survival?survivalLoc:loc;
export const oldWreckArea=p=>p&&p.x>=-5.7&&p.x<=5.7&&p.z>=-53.8&&p.z<=-29.5&&p.y<8.5;
export const migrateWreckPoint=p=>{
 if(oldWreckArea(p))return offsetPoint(p);
 if(p&&Math.abs(p.x)<4.2&&p.z>=3&&p.z<=11.4&&p.y<6.2)return V(p.x,p.y+BASE_SHIFT,p.z);
 if(p&&Number.isFinite(p.y))return V(p.x,Math.max(p.y,floorAltitude(p.x,p.z)+1.55),p.z);
 return p;
};
// Natural reef clusters, shared by collision and renderer. The starting view is not a corridor.
export {REEF_ROCKS};
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const near=(a,b,r=2.6)=>dist(a,b)<=r;
const makePlayer=(id,kind='tutorial')=>({id,x:id==='p1'?-1.1:1.1,y:kind==='survival'?survivalLoc.base.y:loc.base.y,z:7,yaw:0,pitch:0,o2:100,hp:100,down:false,connected:true,light:true,lampTier:0,carrying:false,bag:blankPack(),suit:0,hunger:100,hydration:100,tools:blankTools()});
export function createWorld({practice=false,kind='tutorial'}={}){return {version:VERSION,practice,kind,survival:kind==='survival'?makeSurvival():null,status:'active',time:0,players:{p1:makePlayer('p1',kind)},valves:[null,null],doorOpen:false,recorder:{...(kind==='survival'?survivalLoc.recorder:loc.recorder),attached:[],delivered:false},event:'Expedícia začala',eventId:0,revision:0}}
const event=(s,msg)=>{s.event=msg;s.eventId++;s.revision++};
export function join(s,id){if(!['p1','p2'].includes(id)||s.practice&&id==='p2')return false;if(!s.players[id])s.players[id]=makePlayer(id,s.kind);s.players[id].connected=true;event(s,id==='p1'?'Hostiteľ je pripravený':'Druhý potápač pripojený');return true}
export function disconnect(s,id){const p=s.players[id];if(!p)return;p.connected=false;s.valves=s.valves.map(v=>v?.id===id?null:v);release(s);event(s,'Spojenie prerušené. Čakáme na návrat.')}
export function reset(s){let old=s.players,practice=s.practice,kind=s.kind;Object.assign(s,createWorld({practice,kind}));for(let id of Object.keys(old)){s.players[id]=makePlayer(id,s.kind);s.players[id].connected=old[id].connected}event(s,'Expedícia obnovená')}
export const baseSafe=(p,s)=>s?.survival?(starterSafe(p)||habitatSafe(s,p)):Math.abs(p.x)<4&&p.z>=3&&p.z<=11&&p.y>=1.2&&p.y<5.7;
export const online=s=>s.practice||!!(s.players.p1?.connected&&s.players.p2?.connected);
export const alive=p=>p&&p.connected&&!p.down;
const solids=[
 // submarine shell: back and sides with open bay forward (z=3)
 {min:V(-4.1,.1,3),max:V(-3.7,6,11.4)},{min:V(3.7,.1,3),max:V(4.1,6,11.4)},{min:V(-4.1,.1,11),max:V(4.1,6,11.4)},
 {min:V(-4.1,.05,3),max:V(4.1,1.05,11.4)},{min:V(-4.1,5.75,3),max:V(4.1,6.15,11.4)},
 // wreck inside shell; front split sides + lintel and bottom; roof closes bypass.
 {min:V(-5.3,.1,-53),max:V(-4.85,7.8,-32)},{min:V(4.85,.1,-53),max:V(5.3,7.8,-32)},
 {min:V(-5.3,.1,-53.4),max:V(5.3,7.8,-53)},
 {min:V(-5.3,.1,-53),max:V(5.3,1.05,-32)},{min:V(-5.3,7.35,-53),max:V(5.3,7.8,-32)},
 {min:V(-5.3,.1,-32.35),max:V(-1.6,7.7,-31.85)},{min:V(1.6,.1,-32.35),max:V(5.3,7.7,-31.85)},
 {min:V(-1.6,5.9,-32.35),max:V(1.6,7.7,-31.85)},{min:V(-1.6,.1,-32.35),max:V(1.6,1.0,-31.85)},
 // interior machinery, passage left and right
 {min:V(-4.2,1.05,-40),max:V(-2.2,3.8,-37.4)},{min:V(2.2,1.05,-43.1),max:V(4.3,4.2,-40.3)},
];
export const collisionBoxes=solids;
const doorBox={min:V(-1.65,1.03,-32.34),max:V(1.65,5.95,-31.86)};
export function blocked(s,p,r=.31){if(p.x< -24||p.x>24||p.z< -64||p.z>15||p.y<(floorAltitude(p.x,p.z,!!s.survival)+1.38)||p.y>(s.survival?40:13))return true;
 const hit=(b,q)=>q.x+r>b.min.x&&q.x-r<b.max.x&&q.y+r>b.min.y&&q.y-r<b.max.y&&q.z+r>b.min.z&&q.z-r<b.max.z;
 if(!s.survival)return [...solids,...(s.doorOpen?[]:[doorBox])].some(b=>hit(b,p));
 const q=V(p.x-WRECK_SHIFT.x,p.y-WRECK_SHIFT.y,p.z-WRECK_SHIFT.z);
 return moduleBlocked(s,p,r)||solids.slice(0,5).some(b=>hit(b,V(p.x,p.y-BASE_SHIFT,p.z)))||[...solids.slice(5),...(s.doorOpen?[]:[doorBox])].some(b=>hit(b,q))||REEF_ROCKS.some(a=>((p.x-a.x)/(a.rx+r))**2+((p.y-a.y-floorAltitude(a.x,a.z))/(a.ry+r))**2+((p.z-a.z)/(a.rz+r))**2<1)}
const finite=(x,d=0)=>Number.isFinite(x)?x:d;
export function movePlayer(s,id,input,dt){const p=s.players[id];if(!alive(p)||s.status!=='active'||!online(s))return;dt=clamp(finite(dt),0,.1);
 p.yaw=finite(input.yaw,p.yaw)%TAU;p.pitch=clamp(finite(input.pitch,p.pitch),-1.22,1.22);
 let f=clamp(finite(input.forward),-1,1),h=clamp(finite(input.strafe),-1,1),v=clamp(finite(input.vertical),-1,1);
 let x=-Math.sin(p.yaw)*Math.cos(p.pitch)*f+Math.cos(p.yaw)*h,y=Math.sin(p.pitch)*f+v,z=-Math.cos(p.yaw)*Math.cos(p.pitch)*f-Math.sin(p.yaw)*h;
 const n=Math.max(1,Math.hypot(x,y,z)),speed=p.carrying?2.45:(input.sprint?5.0:3.5)*(p.tools?.fins?1.25:1);const delta={x:x/n*speed*dt,y:y/n*speed*dt,z:z/n*speed*dt};
 for(const k of ['x','y','z']){let q={...p,[k]:p[k]+delta[k]};if(!blocked(s,q))p[k]=q[k]}
}
const release=s=>{for(let p of Object.values(s.players))p.carrying=false;s.recorder.attached=[]}
export function context(s,id){const p=s.players[id];if(!alive(p)||s.status!=='active'||!online(s))return null;const peer=s.players[id==='p1'?'p2':'p1'];
 if(peer?.connected&&near(p,peer,2.6)){if(peer.down&&p.o2>=16)return {id:'revive',label:'ZACHRÁNIŤ PARTNERA'};if(!peer.down&&peer.o2<78&&p.o2>37)return {id:'share',label:'ZDIEĽAŤ KYSLÍK'}}
 if(s.survival&&!p.carrying){const c=moduleContext(s,p)||lifeSupportContext(s,p)||survivalContext(s,p,q=>storageAccess(s,q));if(c)return c;}
 if(p.carrying)return {id:'recorder',label:'PUSTIŤ SCHRÁNKU'};
 if(!s.doorOpen){for(let i=0;i<2;i++)if(near(p,worldLocations(s)['valve'+i],2.65))return {id:'valve'+i,label:s.valves[i]?.id===id?'PODRŽ POLOHU':'AKTIVOVAŤ VENTIL'};}
 if(s.doorOpen&&!s.recorder.delivered&&near(p,s.recorder,2.7))return {id:'recorder',label:'UCHOPIŤ SCHRÁNKU'};
 return null}
export function action(s,id,what){let p=s.players[id];if(!alive(p)||!online(s)||s.status!=='active')return false;let peer=s.players[id==='p1'?'p2':'p1'];
 if(s.survival&&typeof what==='string'&&(/^(eat(?::meal|:fish)?|give:(?:water|meal|fish)|drink|cook|water:collect|scan:[a-z]+|craft:(?:scanner|cutter|fins))$/.test(what)))return lifeSupportAction(s,p,what,q=>baseSafe(q,s),event);
 if(s.survival&&typeof what==='string'&&/^(build|remove|enter|exit):/.test(what))return buildingAction(s,p,what,blocked,event);
 if(s.survival&&typeof what==='string'&&(what==='deposit'||what==='eat'||what.startsWith('take:')||what.startsWith('catch:')||what.startsWith('gather:')||what.startsWith('craft:')))return survivalAction(s,p,what,q=>baseSafe(q,s),event,q=>storageAccess(s,q));
 if(what==='light'){p.light=!p.light;return true}
 if(what==='revive'&&peer?.connected&&peer.down&&near(p,peer,2.6)&&p.o2>=16){p.o2-=12;peer.down=false;peer.hp=55;peer.o2=25;event(s,'Partner zachránený');return true}
 if(what==='share'&&alive(peer)&&near(p,peer,2.6)&&p.o2>37&&peer.o2<78){let amt=Math.min(18,p.o2-24,maxOxygen(peer)-peer.o2);p.o2-=amt;peer.o2+=amt;event(s,'Kyslík zdieľaný');return true}
 if(/^valve[01]$/.test(what)&&!s.doorOpen){let i=Number(what.at(-1)),o=1-i;if(!near(p,worldLocations(s)[what],2.65)||s.valves[o]?.id===id)return false;
  s.valves[i]={id,until:s.time+8};if(s.practice||s.valves[o]&&s.valves[o].until>=s.time&&alive(s.players[s.valves[o].id])&&near(s.players[s.valves[o].id],worldLocations(s)['valve'+o],2.65)){s.doorOpen=true;event(s,'Oba ventily aktívne. Vrak otvorený!')}else event(s,'Ventil aktívny – partner, aktivuj druhý!');return true}
 if(what==='recorder'&&s.doorOpen&&!s.recorder.delivered){
  if(p.carrying){release(s);event(s,'Schránka položená');return true}
  if(!near(p,s.recorder,2.7))return false;
  if(!s.recorder.attached.includes(id))s.recorder.attached.push(id);p.carrying=true;event(s,s.practice||s.recorder.attached.length===2?'Spoločný transport – späť na základňu':'Partner musí uchopiť druhú stranu');return true}
 return false}
export function step(s,dt){if(s.status!=='active'||!online(s))return;dt=clamp(finite(dt),0,1);s.time+=dt;
 stepLifeSupport(s,dt);
 for(let p of Object.values(s.players)){
  if(!p.connected||p.down)continue;
  const safe=baseSafe(p,s),surface=s.survival&&p.y>=39.2;
  if(s.survival){p.hunger=Math.max(0,p.hunger-.12*dt);p.hydration=Math.max(0,p.hydration-.10*dt);}
  if(safe||surface){p.o2=Math.min(maxOxygen(p),p.o2+18*dt);if(safe&&(!s.survival||p.hunger>0&&p.hydration>0))p.hp=Math.min(100,p.hp+4*dt)}
  else{p.o2=Math.max(0,p.o2-(p.carrying?.39:.30)*dt);if(p.o2===0)p.hp=Math.max(0,p.hp-9*dt);if(s.survival&&depthAt(p.y)>suitRating(p))p.hp=Math.max(0,p.hp-(3+Math.min(14,(depthAt(p.y)-suitRating(p))*.55))*dt)}
  if(s.survival&&(p.hunger===0||p.hydration===0))p.hp=Math.max(0,p.hp-(p.hunger===0?2:0)*dt-(p.hydration===0?3:0)*dt);
  if(p.hp===0){p.down=true;release(s);event(s,'Potápač potrebuje pomoc!')}
 }
 for(let i=0;i<2;i++)if(s.valves[i]&&(!alive(s.players[s.valves[i].id])||s.valves[i].until<s.time||!near(s.players[s.valves[i].id],worldLocations(s)['valve'+i],2.65)))s.valves[i]=null;
 const a=s.recorder.attached.map(id=>s.players[id]);if(a.some(p=>!alive(p))){release(s)}else if(a.length){if(a.length===1&&!s.practice){if(dist(a[0],s.recorder)>3.1)release(s)}else if(a.length===2&&dist(a[0],a[1])>4.5){release(s);event(s,'Držte sa bližšie pri sebe')}else{
  let q=V(a.reduce((sum,p)=>sum+p.x,0)/a.length,a.reduce((sum,p)=>sum+p.y,0)/a.length-.40,a.reduce((sum,p)=>sum+p.z,0)/a.length);
  // 0.3m recorder radius is blocked by same shell; players must take opening together.
  if(!blocked(s,q,.25)){Object.assign(s.recorder,q)}
  if(near(s.recorder,worldLocations(s).rack,3.0)&&a.every(p=>baseSafe(p,s))){s.recorder.delivered=true;if(!s.survival)s.status='complete';release(s);event(s,'Schránka zachránená! '+(s.survival?'Odomknutý plán hlbinného svetla.':'Expedícia úspešná.'))}
 }}
 if(Object.values(s.players).every(p=>p.down)){if(s.survival){for(const p of Object.values(s.players)){p.x=p.id==='p1'?-1.1:1.1;p.y=worldLocations(s).base.y;p.z=7;p.hp=100;p.o2=maxOxygen(p);p.hunger=Math.max(p.hunger,25);p.hydration=Math.max(p.hydration,25);p.down=false;}event(s,'Núdzová evakuácia na základňu');}else{s.status='failed';event(s,'Obaja potápači vyradení')}}
}
export function objective(s,id){if(s.survival){const p=s.players[id];if(!online(s))return 'Čaká sa na partnera';if(p?.down)return 'Partner musí pomôcť';if(!baseSafe(p,s)&&depthAt(p.y)>suitRating(p))return 'NEBEZPEČNÝ TLAK – stúpaj!';if(p.hydration<20)return 'NÍZKA HYDRATÁCIA – doplň pitnú vodu';if(p.o2<20)return 'NÍZKY KYSLÍK – vynor sa alebo nájdi úkryt';if(p.suit===0)return 'Nazbieraj suroviny a vyrob tlakový oblek';if(p.suit===1)return 'Preskúmaj hlbinnú priekopu';return 'Objavuj oceán vlastným tempom';}if(s.status==='complete')return 'Výskumná schránka doručená';if(s.status==='failed')return 'Expedícia zlyhala';if(!online(s))return 'Čaká sa na partnera';if(!s.doorOpen){let v=s.valves.findIndex(x=>x?.id===id);return v>=0?'Zostaň pri ventile. Partner: druhý ventil!':'Aktivujte oba ventily pri vraku'}if(!s.recorder.attached.length)return 'Nájdite výskumnú schránku vo vraku';if(s.recorder.attached.length===1&&!s.practice)return 'Obaja uchopte schránku';return 'Spoločne dopravte schránku na základňu'}
