import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,startCampaign,dispatch,tick,context,VERSION} from '../src/carLogic.js';
import {SoloSession,Session} from '../src/network.js';
import {movePlayer,spawnItem,STATIONS,releaseHeld,heldItem,insideGarage} from '../src/player.js';
import {partPrice,deliveryLimit} from '../src/shop.js';
const fresh=()=>{const s=newGame(7,{solo:true});startCampaign(s);return s};
const at=(s,x,z)=>Object.assign(s.players.p1,{x,z,vx:0,vz:0});
const advance=(s,t)=>{for(let i=0;i<Math.ceil(t/.05);i++)tick(s,.05)};
test('v2.1.0 day four save migrates without losing debt, timer, car, inventory or partner isolation',()=>{
 const s=fresh();s.version='2.1.0';s.day=4;s.debt=3700;s.cash=1700;s.clock=123;s.car.scanned=true;const original=JSON.stringify(s);
 const old=globalThis.localStorage;globalThis.localStorage={getItem:()=>original};
 try{const saved=SoloSession.saved();assert.equal(saved.version,VERSION);assert.equal(saved.day,4);assert.equal(saved.debt,3700);assert.equal(saved.clock,123);assert.equal(saved.car.scanned,true);assert.deepEqual(saved.items,s.items);assert.deepEqual(Object.keys(saved.players),['p1']);assert.equal(saved.upgrades.warehouse,false)}finally{globalThis.localStorage=old}
});
test('newer malformed save cannot be silently replaced and storage errors are visible',()=>{
 const old=globalThis.localStorage;let value=JSON.stringify({schema:99,world:{}});globalThis.localStorage={getItem:()=>value,setItem:(k,v)=>value=v};
 try{const prior=value;assert.equal(SoloSession.inspect().status,'unsupported');const session=new SoloSession();assert.equal(session.save(),false);assert.equal(value,prior);value='bad-json';assert.equal(SoloSession.inspect().status,'unsupported');assert.equal(session.save(),false);globalThis.localStorage={getItem:()=>{throw Error('disabled')},setItem:()=>{throw Error('disabled')}};assert.equal(SoloSession.inspect().status,'unavailable');assert.equal(session.save(),false)}finally{globalThis.localStorage=old}
});
test('warehouse purchase unlocks connected wing, increases delivery capacity, discounts and routes parcels there',()=>{
 const s=fresh();assert.equal(insideGarage(s,12,0),false);s.phase='shop';s.cash=5000;
 assert.ok(dispatch(s,'p1',{type:'buy-upgrade',key:'warehouse'}));assert.equal(s.cash,4400);assert.equal(dispatch(s,'p1',{type:'buy-upgrade',key:'warehouse'}),false);assert.equal(deliveryLimit(s),20);assert.equal(partPrice(s,'wheel'),50);
 s.phase='active';at(s,9,0);for(let n=0;n<20;n++)movePlayer(s,'p1',{x:1,z:0},.1);assert.ok(s.players.p1.x>10.5);assert.equal(insideGarage(s,12,5),false);
 at(s,STATIONS.warehouse.x,STATIONS.warehouse.z);assert.equal(context(s,'p1').use.id,'order-menu');assert.ok(dispatch(s,'p1',{type:'order-part',part:'wheel'}));advance(s,4.2);const pkg=s.items.find(i=>i.state==='package');assert.ok(pkg.x>10.5);
 at(s,pkg.x,pkg.z);assert.ok(dispatch(s,'p1',{type:'pickup',itemId:pkg.id}));assert.ok(dispatch(s,'p1',{type:'pickup',itemId:pkg.id}));assert.ok(releaseHeld(s,s.players.p1));assert.ok(pkg.x>10.5);
});
test('paint wing grants physical mixing, preserves spray id and does not repair remotely',()=>{
 const s=fresh();s.phase='shop';s.cash=5000;assert.ok(dispatch(s,'p1',{type:'buy-upgrade',key:'paintBooth'}));assert.equal(s.cash,4200);
 s.phase='active';at(s,-9,0);for(let n=0;n<20;n++)movePlayer(s,'p1',{x:-1,z:0},.1);assert.ok(s.players.p1.x< -10.5);
 at(s,STATIONS.mixer.x,STATIONS.mixer.z);const p=s.players.p1;const item=spawnItem(s,'paint-blue',p.x,p.z);assert.ok(dispatch(s,'p1',{type:'pickup',itemId:item.id}));assert.equal(context(s,'p1').use.id,'mix-paint');assert.ok(dispatch(s,'p1',{type:'use',id:'mix-paint'}));advance(s,1);assert.equal(heldItem(s,p).id,item.id);assert.equal(heldItem(s,p).type,'paint-red');assert.equal(s.car.faults.paint,true);
});
