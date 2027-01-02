import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,joinGame,startCampaign,dispatch as rawDispatch,tick,remainingFaults,installOrder,ORDERS,neededParts,context} from '../src/carLogic.js';
import {spawnItem,STATIONS,TARGETS,WHEELS,heldItem,movePlayer} from '../src/player.js';
import {UPGRADES,PARTS,partPrice} from '../src/shop.js';
import {sanitizeCommand} from '../src/network.js';
const dispatch=(s,id,cmd)=>{const clean=sanitizeCommand(cmd);assert.ok(clean,'network rejects '+JSON.stringify(cmd));return rawDispatch(s,id,clean)};
const fresh=()=>{let s=newGame(11);joinGame(s,'p2');startCampaign(s);return s};
const at=(s,id,q)=>Object.assign(s.players[id],{x:q.x,z:q.z,vx:0,vz:0});
function advance(s,seconds){for(let i=0;i<Math.ceil(seconds/.05);i++)tick(s,.05)}
function drop(s,id){if(s.players[id].held)assert.equal(dispatch(s,id,{type:'pickup'}),true)}
function act(s,id,key,q,seconds=2){
 at(s,id,q);assert.equal(dispatch(s,id,{type:'use',id:key}),true,key+' · '+s.event+' · '+JSON.stringify(context(s,id)));
 advance(s,seconds);
}
function power(s,id){if(!s.power){at(s,id,STATIONS.breaker);act(s,id,'breaker',STATIONS.breaker,.8)}}
function hold(s,id,type){
 const p=s.players[id];if(heldItem(s,p)?.type===type)return;drop(s,id);
 let it=s.items.find(i=>i.type===type&&i.state==='ground');
 if(!it&&PARTS[type]){
  let pack=s.items.find(i=>i.state==='package'&&i.contained===type);
  if(!pack){at(s,id,STATIONS.order);assert.equal(dispatch(s,id,{type:'order-part',part:type}),true,'BUY '+type+' cash='+s.cash);advance(s,4.1);pack=s.items.find(i=>i.state==='package'&&i.contained===type)}
  assert.ok(pack,'package '+type);at(s,id,pack);assert.equal(dispatch(s,id,{type:'pickup',itemId:pack.id}),true);it=pack;
 }
 assert.ok(it,'missing '+type);at(s,id,it);assert.equal(dispatch(s,id,{type:'pickup',itemId:it.id}),true,'pickup '+type);
}
function fire(s,id){if(s.car.fire){hold(s,id,'extinguisher');act(s,id,'extinguish',TARGETS.engine,2.7)}}
function repair(s,id,key,q,type,seconds=2){
 for(let attempt=0;attempt<4;attempt++){power(s,id);if(['belt','oilpan','oil','coolant','battery-install','fuse','alternator','exhaust','drain-oil'].includes(key))fire(s,id);hold(s,id,type);at(s,id,q);
  if(dispatch(s,id,{type:'use',id:key})){advance(s,seconds);if(s.players[id].job)advance(s,1);if(s.power||!['exhaust','inflate'].includes(key))return}
 }throw Error('Repair failed '+key+' '+s.event+' '+JSON.stringify(context(s,id)));
}
function solveOrder(s,second='p2'){
 let c=s.car;power(s,'p1');if(c.fire)fire(s,'p1');
 hold(s,'p1','obd');act(s,'p1','scan',TARGETS.obd,2.2);
 if(!c.hood){drop(s,'p1');act(s,'p1','hood',TARGETS.hood,.05)}
 if(c.faults.oil&&!c.oilDrained)repair(s,'p1','drain-oil',TARGETS.engine,'pan',1.3);
 for(const k of ['oilpan','belt','oil','coolant','alternator','fuse'])if(c.faults[k])repair(s,'p1',k,k==='fuse'?TARGETS.fuse:k==='alternator'?TARGETS.alternator:TARGETS.engine,k,1.8);
 if(c.faults.battery){fire(s,'p1');drop(s,'p1');act(s,'p1','battery-remove',TARGETS.battery,.8);power(s,'p1');act(s,'p1','charge',STATIONS.charger,.05);
  for(let n=0;n<10&&!s.items.some(i=>i.type==='battery-charged'&&i.state==='ground');n++){power(s,second);advance(s,1)}
  hold(s,'p1','battery-charged');act(s,'p1','battery-install',TARGETS.battery,1.1)}
 if(c.wheels.some(w=>w.needsWheel||w.needsPressure)){power(s,second);drop(s,second);if(!c.lift)act(s,second,'lift',STATIONS.lift,.75);
  for(let i=0;i<4;i++){const w=c.wheels[i],q=WHEELS[i];
   if(w.needsWheel){if(w.installed)repair(s,second,'remove-wheel:'+i,q,'wrench',1.5);
    if(w.needsBrake)repair(s,second,'brake:'+i,q,'brake',1.2);
    if(w.needsShock)repair(s,second,'shock:'+i,q,'shock',1.2);
    if(!w.installed)repair(s,second,'install-wheel:'+i,q,'wheel',1.5)}
   if(w.needsPressure){for(let a=0;a<3&&w.needsPressure;a++){power(s,second);hold(s,second,'compressor');at(s,second,q);assert.equal(dispatch(s,second,{type:'use',id:'inflate:'+i}),true);
    for(let n=0;n<80&&w.pressure<96&&s.players[second].job;n++)advance(s,.05);
    if(s.players[second].job)dispatch(s,second,{type:'use',id:'stop-job'})}assert.ok(!w.needsPressure,'pressure')}
  }
 }
 for(const k of ['glass','lightL','lightR'])if(c.faults[k])repair(s,'p1',k,k==='glass'?TARGETS.windshield:TARGETS[k],k==='glass'?'glass':'light',1.4);
 if(c.faults.exhaust){power(s,'p1');fire(s,'p1');repair(s,'p1','exhaust',TARGETS.exhaust,'welder',1.8)}
 if(c.faults.bumper){hold(s,'p1','hammer');for(let i=0;i<3;i++)act(s,'p1','bumper',TARGETS.bumper,.5)}
 if(c.faults.paint)repair(s,'p1','paint',TARGETS.paint,'paint-'+c.color,1.1);
 if(c.fire)fire(s,'p1');
 // Fire spread may have added repair needs while we were working.
 for(const k of ['coolant','fuse'])if(c.faults[k])repair(s,'p1',k,k==='fuse'?TARGETS.fuse:TARGETS.engine,k,1.4);
 drop(s,'p1');drop(s,second);if(c.hood)act(s,'p1','hood',TARGETS.hood,.05);power(s,second);if(c.lift)act(s,second,'lift',STATIONS.lift,.8);
 assert.deepEqual(remainingFaults(s),[],'remaining '+s.day+' '+s.car.name);
 at(s,'p1',STATIONS.start);assert.equal(dispatch(s,'p1',{type:'use',id:'finish'}),true,'Finish '+s.event);advance(s,2.3);
}
test('all seven days and boss complete through validated repair actions and purchases, win and endless',()=>{
 const s=fresh();
 for(let n=0;n<24&&s.phase!=='won'&&s.phase!=='lost';n++){
  if(s.phase==='shop'){for(const k of ['turbo','obd','charger','generator','coffee'])if(!s.upgrades[k]&&s.cash>UPGRADES[k].price+400)dispatch(s,'p1',{type:'buy-upgrade',key:k});dispatch(s,'p1',{type:'ready'});dispatch(s,'p2',{type:'ready'});continue}
  assert.equal(s.phase,'active');solveOrder(s);
 }
 assert.equal(s.phase,'won',s.resultReason);assert.equal(s.day,7);assert.equal(s.debt,0);assert.equal(s.stats.jobs,13);assert.ok(['S','A','B','C'].includes(s.grade));
 assert.equal(dispatch(s,'p2',{type:'endless'}),true);assert.equal(s.endless,true);assert.equal(s.day,8);assert.equal(s.phase,'active');
});
test('wrong color does not repair and unsafe drain spills; fire spreads after 10s',()=>{
 const s=fresh();installOrder(s,ORDERS[2][0]);s.car.scanned=true;s.car.hood=true;advance(s,10.05);assert.equal(s.car.fire,2);fire(s,'p1');
 hold(s,'p1','wrench');act(s,'p1','drain-oil',TARGETS.engine,1.3);assert.ok(s.stats.spills>0);
 installOrder(s,ORDERS[4][1]);s.car.scanned=true;hold(s,'p1','paint-blue');act(s,'p1','paint',TARGETS.paint,1.1);assert.equal(s.car.faults.paint,true);assert.equal(s.car.paintApplied,'blue');
 hold(s,'p1','paint-red');act(s,'p1','paint',TARGETS.paint,1.1);assert.equal(s.car.faults.paint,false);
});
test('night outage, breaker and generator upgrade, timeout and boss failure',()=>{
 const s=fresh();installOrder(s,ORDERS[4][0]);s.outageAt=.1;advance(s,.2);assert.equal(s.power,false);power(s,'p1');assert.equal(s.power,true);
 s.upgrades.generator=true;installOrder(s,ORDERS[4][0]);advance(s,25);assert.equal(s.power,true);
 s.clock=.1;advance(s,.2);assert.equal(s.stats.failed,1);assert.equal(s.reputation,78);
 s.day=7;installOrder(s,ORDERS[6][0]);s.clock=.1;advance(s,.2);assert.equal(s.phase,'lost');
});
test('all upgrades supported with correct flags and courier price effect',()=>{
 const s=fresh();s.phase='shop';s.cash=10000;
 for(const k of Object.keys(UPGRADES)){assert.equal(dispatch(s,'p1',{type:'buy-upgrade',key:k}),true);assert.ok(s.upgrades[k]);assert.equal(dispatch(s,'p2',{type:'buy-upgrade',key:k}),false)}
 assert.equal(partPrice(s,'wheel'),Math.ceil(PARTS.wheel.price*.8*.9));assert.equal(s.stats.upgrades,11);
});

test('solo completes every campaign order, final debt, endless and restart without p2',()=>{
 const s=newGame(11,{solo:true});
 assert.equal(startCampaign(s),true);
 assert.deepEqual(Object.keys(s.players),['p1']);
 assert.equal(s.maxClock,ORDERS[0][0].patience*2.3);
 for(let n=0;n<24&&s.phase!=='won'&&s.phase!=='lost';n++){
   if(s.phase==='shop'){for(const k of ['turbo','obd','charger','generator','coffee'])if(!s.upgrades[k]&&s.cash>UPGRADES[k].price+400)dispatch(s,'p1',{type:'buy-upgrade',key:k});assert.equal(dispatch(s,'p1',{type:'ready'}),true);continue}
   assert.equal(s.phase,'active');solveOrder(s,'p1');
 }
 assert.equal(s.phase,'won',s.resultReason);assert.equal(s.debt,0);assert.equal(s.stats.jobs,13);assert.equal(s.day,7);
 assert.equal(dispatch(s,'p1',{type:'endless'}),true);assert.equal(s.endless,true);
 s.reputation=0;tick(s,.1);assert.equal(s.phase,'lost');
 assert.equal(dispatch(s,'p1',{type:'restart'}),true);assert.equal(s.solo,true);assert.equal(s.day,1);assert.deepEqual(Object.keys(s.players),['p1']);
});
test('expanded solo campaign still pays debt and wins with both wings purchased',()=>{
 const s=newGame(11,{solo:true});assert.ok(startCampaign(s));
 for(let n=0;n<24&&!['won','lost'].includes(s.phase);n++){
   if(s.phase==='shop'){for(const k of ['warehouse','paintBooth','generator','coffee'])if(!s.upgrades[k]&&s.cash>=UPGRADES[k].price+300)dispatch(s,'p1',{type:'buy-upgrade',key:k});dispatch(s,'p1',{type:'ready'});continue}
   solveOrder(s,'p1');
 }
 assert.equal(s.phase,'won',s.resultReason);assert.equal(s.debt,0);assert.equal(s.stats.jobs,13);assert.ok(s.upgrades.warehouse&&s.upgrades.paintBooth);
});
