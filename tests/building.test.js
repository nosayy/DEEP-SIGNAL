import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,action,step,baseSafe,blocked,context,worldLocations} from '../src/simulation.js';
import {floorAltitude} from '../src/survival.js';
import {canPlace,makeModule,habitatPowered,storageAccess,moduleId} from '../src/building.js';
import {decodeSave,encodeSave} from '../src/save.js';
const solo=()=>createWorld({practice:true,kind:'survival'});
const at=(s,id,x,z,y=floorAltitude(x,z)+2)=>Object.assign(s.players[id],{x,y,z});
test('construction is range checked, costs personal mineral once, rejects overlap',()=>{
 const s=solo(),p=s.players.p1;p.bag.ore=8;
 assert.equal(action(s,'p1','build:habitat:0:10'),false);
 at(s,'p1',0,6);assert.equal(canPlace(s,p,'habitat',0,10).ok,true);
 assert.equal(action(s,'p1','build:habitat:0:10'),true);
 assert.equal(p.bag.ore,4);assert.equal(s.survival.modules.length,1);
 assert.equal(action(s,'p1','build:habitat:0:10'),false);
 assert.equal(action(s,'p1','build:turbine:2:10'),false);
 assert.equal(p.bag.ore,4);
});
test('habitat needs nearby turbine, hatch is local, powered interior refills oxygen',()=>{
 const s=solo(),p=s.players.p1;p.bag.ore=6;
 at(s,'p1',0,6);assert.equal(action(s,'p1','build:habitat:0:10'),true);
 const h=s.survival.modules[0];
 assert.equal(action(s,'p1','enter:'+h.id),false);
 at(s,'p1',0,13);assert.equal(context(s,'p1').id,'enter:'+h.id);assert.equal(action(s,'p1','enter:'+h.id),true);
 assert.equal(baseSafe(p,s),false);p.o2=60;step(s,1);assert.ok(p.o2<60);
 assert.equal(action(s,'p1','exit:'+h.id),true);
 at(s,'p1',6,7);assert.equal(action(s,'p1','build:turbine:6:10'),true);assert.equal(habitatPowered(s,h),true);
 at(s,'p1',0,13);assert.equal(action(s,'p1','enter:'+h.id),true);p.o2=60;step(s,1);assert.ok(p.o2>60);
 assert.equal(blocked(s,{x:h.x+2.35,y:h.y+1.6,z:h.z}),true);
 assert.equal(action(s,'p1','remove:'+h.id),false);
 assert.equal(action(s,'p1','exit:'+h.id),true);
});
test('shared locker grants storage without oxygen and can be safely deconstructed',()=>{
 const s=solo(),p=s.players.p1;p.bag.ore=3;
 at(s,'p1',-6,7);assert.equal(action(s,'p1','build:locker:-6:10'),true);
 at(s,'p1',-6,12);assert.equal(storageAccess(s,p),true);assert.equal(baseSafe(p,s),false);
 assert.equal(action(s,'p1','deposit'),true);assert.equal(s.survival.storage.ore,2);
 assert.equal(action(s,'p1','take:ore'),true);assert.equal(p.bag.ore,1);
 assert.equal(action(s,'p1','remove:'+moduleId('locker',-6,10)),true);assert.equal(p.bag.ore,2);
 assert.equal(action(s,'p1','remove:'+moduleId('locker',-6,10)),false);
});
test('module geometry, power and inventory persist across save and old 0.3 migration',()=>{
 const s=solo(),p=s.players.p1;p.bag.ore=6;at(s,'p1',0,6);action(s,'p1','build:habitat:0:10');at(s,'p1',6,7);action(s,'p1','build:turbine:6:10');
 const n=decodeSave(encodeSave(s),true);assert.ok(n);assert.equal(n.survival.modules.length,2);assert.equal(habitatPowered(n,n.survival.modules[0]),true);
 const old=createWorld({practice:true,kind:'survival'});old.version='0.3.0';old.players.p1.suit=1;delete old.survival.modules;delete old.players.p1.bag.ore;
 const migrated=decodeSave(encodeSave(old),true);assert.ok(migrated);assert.equal(migrated.players.p1.suit,1);assert.equal(migrated.players.p1.bag.ore,0);
});
test('two diver construction is authoritative and cannot duplicate a placement',()=>{
 const s=createWorld({kind:'survival'});join(s,'p2');for(const id of ['p1','p2']){at(s,id,0,6);s.players[id].bag.ore=4}
 assert.equal(action(s,'p1','build:habitat:0:10'),true);assert.equal(action(s,'p2','build:habitat:0:10'),false);assert.equal(s.players.p2.bag.ore,4);
});
test('one turbine supplies at most two habitats and cannot starve an occupied room by removal',()=>{
 const s=createWorld({kind:'survival'});join(s,'p2');const p=s.players.p1;
 const generator=makeModule('turbine',0,4),h1=makeModule('habitat',-6,4),h2=makeModule('habitat',6,4),h3=makeModule('habitat',0,-2);
 s.survival.modules=[generator,h1,h2,h3];
 assert.equal([h1,h2,h3].filter(h=>habitatPowered(s,h)).length,2);
 const powered=[h1,h2,h3].find(h=>habitatPowered(s,h));at(s,'p2',powered.x,powered.z,powered.y+1.75);
 at(s,'p1',0,7);assert.equal(action(s,'p1','remove:'+generator.id),false);
 at(s,'p2',10,10);assert.equal(action(s,'p1','remove:'+generator.id),true);
 assert.equal([h1,h2,h3].some(h=>habitatPowered(s,h)),false);
});
test('unsafe save module geometry is rejected rather than loading corrupted state',()=>{
 const s=solo();s.survival.modules=[{id:'habitat:0:999',type:'habitat',x:0,z:999,y:0}];assert.equal(decodeSave(encodeSave(s),true),null);
});
test('new habitat cannot steal existing power merely due to its coordinate sorting order',()=>{
 const s=solo(),t=makeModule('turbine',0,4),a=makeModule('habitat',6,4),b=makeModule('habitat',0,-2),c=makeModule('habitat',-6,4);
 s.survival.modules=[t,a,b];assert.equal(habitatPowered(s,a),true);assert.equal(habitatPowered(s,b),true);
 s.survival.modules.push(c);assert.equal(habitatPowered(s,a),true);assert.equal(habitatPowered(s,b),true);assert.equal(habitatPowered(s,c),false);
});
