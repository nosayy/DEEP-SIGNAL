import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,joinGame,startCampaign,dispatch,tick,context,remainingFaults,installOrder,ORDERS} from '../src/carLogic.js';
import {spawnItem,STATIONS,TARGETS,WHEELS,movePlayer} from '../src/player.js';
import {UPGRADES} from '../src/shop.js';
const setup=()=>{let s=newGame(42);joinGame(s,'p2');startCampaign(s);return s};
const at=(s,id,p)=>Object.assign(s.players[id],{x:p.x,z:p.z,vx:0,vz:0});
const ticks=(s,seconds)=>{for(let i=0;i<Math.ceil(seconds/.05);i++)tick(s,.05)};
function give(s,id,type){const p=s.players[id];if(p.held)dispatch(s,id,{type:'pickup'});const it=spawnItem(s,type,p.x,p.z);assert.equal(dispatch(s,id,{type:'pickup',itemId:it.id}),true);return it}
function use(s,id,action,p,duration=2){at(s,id,p);assert.equal(dispatch(s,id,{type:'use',id:action}),true,action);ticks(s,duration)}
test('lobby requires two, diagnosis reveals hidden faults, guest cannot complete unfinished car',()=>{
 const s=newGame(1);assert.equal(startCampaign(s),false);joinGame(s,'p2');assert.equal(startCampaign(s),true);assert.ok(s.car&&!s.car.scanned);
 at(s,'p1',TARGETS.obd);give(s,'p1','obd');use(s,'p1','scan',TARGETS.obd,2.1);assert.equal(s.car.scanned,true);
 at(s,'p2',STATIONS.start);assert.equal(dispatch(s,'p2',{type:'use',id:'finish'}),false);assert.equal(s.day,1);
});
test('lift sabotage cancels coworker wheel operation and pressure overfill creates a genuine explosion',()=>{
 const s=setup();installOrder(s,ORDERS[0][1]);at(s,'p1',STATIONS.lift);use(s,'p1','lift',STATIONS.lift,1);assert.equal(s.car.lift,true);
 s.car.scanned=true;at(s,'p2',WHEELS[0]);give(s,'p2','wrench');assert.equal(dispatch(s,'p2',{type:'use',id:'remove-wheel:0'}),true);
 at(s,'p1',STATIONS.lift);dispatch(s,'p1',{type:'use',id:'lift'});assert.equal(s.players.p2.job,null);assert.ok(s.stats.sabotage>0);
 ticks(s,1);use(s,'p1','lift',STATIONS.lift,1);s.car.wheels[0].pressure=99;s.car.wheels[0].needsPressure=true;s.car.wheels[0].needsWheel=false;s.car.wheels[0].installed=true;
 at(s,'p2',WHEELS[0]);give(s,'p2','compressor');assert.equal(dispatch(s,'p2',{type:'use',id:'inflate:0'}),true);ticks(s,.3);assert.equal(s.stats.explosions,1);assert.ok(s.players.p1.stun>0&&s.players.p2.stun>0);
});
test('charging a removed flat battery is independent work, takes 6s, then installs charged part',()=>{
 const s=setup();installOrder(s,ORDERS[0][1]);s.car.scanned=true;s.car.hood=true;
 use(s,'p1','battery-remove',TARGETS.battery,1);assert.equal(s.items.find(x=>x.id===s.players.p1.held).type,'battery-flat');
 use(s,'p1','charge',STATIONS.charger,5.5);assert.equal(s.items.some(x=>x.type==='battery-charged'),false);ticks(s,.6);assert.equal(s.items.some(x=>x.type==='battery-charged'),true);
 at(s,'p1',STATIONS.charger);let charged=s.items.find(x=>x.type==='battery-charged');assert.equal(dispatch(s,'p1',{type:'pickup',itemId:charged.id}),true);
 use(s,'p1','battery-install',TARGETS.battery,1.3);assert.equal(s.car.faults.battery,false);
});
test('objects thrown at a teammate apply KO and wheel hit is recorded',()=>{
 const s=setup();at(s,'p1',{x:-5,z:0});at(s,'p2',{x:-2,z:0});give(s,'p1','wheel');s.players.p1.facing= Math.PI/2;
 assert.equal(dispatch(s,'p1',{type:'throw'}),true);ticks(s,.6);assert.ok(s.players.p2.stun>0);assert.equal(s.stats.wheelHits,1);
});
test('payment, shop upgrades, game over and endless/restart are rule driven',()=>{
 const s=setup();s.phase='shop';s.cash=3000;
 assert.equal(dispatch(s,'p1',{type:'buy-upgrade',key:'turbo'}),true);assert.equal(s.upgrades.turbo,true);
 assert.equal(dispatch(s,'p1',{type:'buy-upgrade',key:'turbo'}),false);
 assert.equal(dispatch(s,'p2',{type:'pay-debt',amount:1000}),true);assert.equal(s.debt,9000);
 s.reputation=0;s.phase='active';tick(s,.1);assert.equal(s.phase,'lost');
 assert.equal(dispatch(s,'p2',{type:'restart'}),true);assert.equal(s.day,1);assert.equal(s.debt,10000);
});

test('two mechanics cannot consume duplicate parts or complete the same operation twice',()=>{
 const s=setup();s.car.scanned=true;at(s,'p1',TARGETS.windshield);at(s,'p2',TARGETS.windshield);
 give(s,'p1','glass');give(s,'p2','glass');
 assert.equal(dispatch(s,'p1',{type:'use',id:'glass'}),true);
 assert.equal(dispatch(s,'p2',{type:'use',id:'glass'}),false);
 ticks(s,1.3);assert.equal(s.car.faults.glass,false);assert.ok(s.players.p2.held);
 assert.equal(s.stats.repairs,1);
});
test('client pause and reconnect preserve authority and freeze the campaign clock',()=>{
 const s=setup(),clock=s.clock;
 s.players.p2.connected=false;ticks(s,3);assert.equal(s.clock,clock);
 assert.equal(dispatch(s,'p1',{type:'use',id:'finish'}),false);
 joinGame(s,'p2');ticks(s,1);assert.ok(s.clock<clock);
});
test('network command sanitizer preserves valid left/right light actions',async()=>{
 const {sanitizeCommand}=await import('../src/network.js');
 assert.deepEqual(sanitizeCommand({type:'use',id:'lightL'}),{type:'use',id:'lightL'});
 assert.deepEqual(sanitizeCommand({type:'use',id:'lightR'}),{type:'use',id:'lightR'});
 assert.equal(sanitizeCommand({type:'use',id:'../../bad'}),null);
});
test('thrown fluid canisters spill on impact and boots eliminate slip',()=>{
 const s=setup();at(s,'p1',{x:-6,z:0});give(s,'p1','coolant');s.players.p1.facing=0;
 dispatch(s,'p1',{type:'throw'});ticks(s,1.3);
 assert.ok(s.puddles.some(p=>p.kind==='water'));assert.ok(s.stats.spills>0);
 const q=s.puddles[0];at(s,'p1',q);s.upgrades.boots=true;const n=s.stats.slips;movePlayer(s,'p1',{x:1,z:0},.1);assert.equal(s.stats.slips,n);
});
test('delivery packages land clear of existing shelf items and one another',()=>{
 const s=setup();at(s,'p1',STATIONS.order);
 assert.equal(dispatch(s,'p1',{type:'order-part',part:'wheel'}),true);
 assert.equal(dispatch(s,'p1',{type:'order-part',part:'light'}),true);
 ticks(s,4.2);const packs=s.items.filter(i=>i.state==='package');assert.equal(packs.length,2);
 for(const p of packs)assert.ok(s.items.every(i=>i.id===p.id||Math.hypot(i.x-p.x,i.z-p.z)>.55));
});
test('visual upgrade migrates existing v1 host save while preserving campaign',async()=>{
 const {Session}=await import('../src/network.js');const s=setup();s.version='1.0.0';s.day=3;s.cash=2222;
 const old=globalThis.sessionStorage;globalThis.sessionStorage={getItem:()=>JSON.stringify({code:'ABC123',token:'abc123',world:s})};
 try{const saved=Session.savedHost();assert.equal(saved.world.version,'2.1.0');assert.equal(saved.world.day,3);assert.equal(saved.world.cash,2222);assert.equal(saved.world.players.p2.connected,false);assert.equal(saved.world.players.p1.connected,true)}finally{globalThis.sessionStorage=old}
});
test('solo authority starts without Peer, saves separately, and resumes with one player',async()=>{
 const {SoloSession,Session}=await import('../src/network.js');
 const store=new Map([['dvoj-servis-host-v100','untouched']]);
 const old=globalThis.localStorage;globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 try{
  let q=new SoloSession();assert.equal(q.role,'solo');assert.equal(q.world.phase,'active');assert.equal(q.world.solo,true);
  assert.equal(joinGame(q.world,'p2'),false);assert.equal(q.world.players.p2,undefined);
  const c=q.world.clock,x=q.world.players.p1.x;q.tick(.1,{x:1,z:0});assert.ok(q.world.clock<c);assert.ok(q.world.players.p1.x>x);
  q.world.cash=765;q.close();const saved=SoloSession.saved();assert.equal(saved.cash,765);assert.equal(saved.clock,q.world.clock);
  q=new SoloSession({world:saved});q.world.phase='shop';assert.equal(q.perform({type:'ready'}),true);assert.equal(q.world.day,2);
  q.close({forget:true});assert.equal(SoloSession.saved(),null);assert.equal(store.get('dvoj-servis-host-v100'),'untouched');
 }finally{if(old===undefined)delete globalThis.localStorage;else globalThis.localStorage=old}
});
test('2.0 co-op saves migrate into 2.1 without solo or changes to cooperative timing',async()=>{
 const {Session}=await import('../src/network.js');const s=setup();s.version='2.0.0';delete s.solo;const old=globalThis.sessionStorage;
 globalThis.sessionStorage={getItem:()=>JSON.stringify({code:'ABC123',token:'abc123',world:s})};
 try{const saved=Session.savedHost();assert.equal(saved.world.version,'2.1.0');assert.ok(!saved.world.solo);assert.equal(saved.world.maxClock,ORDERS[0][0].patience);assert.equal(saved.world.players.p2.connected,false)}finally{globalThis.sessionStorage=old}
});
