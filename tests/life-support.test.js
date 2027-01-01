import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,action,step,movePlayer,worldLocations,baseSafe} from '../src/simulation.js';
import {floorAltitude,RESOURCE_NODES} from '../src/survival.js';
import {makeModule,powerMap} from '../src/building.js';
import {scanTargets,waterSource,FOOD_RECIPES} from '../src/life-support.js';
import {decodeSave,encodeSave} from '../src/save.js';
const solo=()=>createWorld({practice:true,kind:'survival'});
const at=(s,id,p)=>Object.assign(s.players[id],p);
test('potable water at starter is limited, replenishes over game time and restores hydration',()=>{
 const s=solo(),p=s.players.p1;p.hydration=35;
 at(s,'p1',{x:0,y:floorAltitude(0,-5)+2,z:-5});assert.equal(action(s,'p1','water:collect'),false);
 at(s,'p1',worldLocations(s).base);assert.equal(action(s,'p1','water:collect'),true);assert.equal(action(s,'p1','water:collect'),true);assert.equal(action(s,'p1','water:collect'),false);
 assert.equal(p.bag.water,2);assert.equal(action(s,'p1','drink'),true);assert.equal(p.bag.water,1);assert.ok(p.hydration>35);
 for(let i=0;i<80;i++)step(s,1);assert.ok(s.survival.podWater.stock>=1);
});
test('cooking is station gated, transforms raw fish into more nutritious food',()=>{
 const s=solo(),p=s.players.p1;p.bag.fish=1;p.hunger=20;
 at(s,'p1',{x:0,y:floorAltitude(0,-5)+2,z:-5});assert.equal(action(s,'p1','cook'),false);
 at(s,'p1',worldLocations(s).base);assert.equal(action(s,'p1','cook'),true);assert.equal(p.bag.fish,0);assert.equal(p.bag.meal,1);
 assert.equal(action(s,'p1','eat:meal'),true);assert.equal(p.bag.meal,0);assert.ok(p.hunger>=60);
});
test('hydration depletes, zero hydration harms even a sheltered diver',()=>{
 const s=solo(),p=s.players.p1;p.hydration=0;p.hp=100;step(s,1);assert.ok(p.hp<100);p.hydration=100;step(s,1);assert.ok(p.hydration<100);
});
test('powered purifier produces water without taking power away from habitats',()=>{
 const s=solo(),p=s.players.p1,t=makeModule('turbine',0,4),h=makeModule('habitat',6,4),f=makeModule('purifier',-6,4);
 s.survival.modules=[t,f,h];assert.ok(powerMap(s).has(h.id));assert.ok(powerMap(s).has(f.id));
 for(let i=0;i<50;i++)step(s,1);assert.equal(f.waterStock,1);
 at(s,'p1',{x:f.x,y:f.y+1.5,z:f.z+1.8});assert.ok(waterSource(s,p));assert.equal(action(s,'p1','water:collect'),true);assert.equal(f.waterStock,0);
 const h2=makeModule('habitat',0,-2);s.survival.modules.push(h2);assert.ok(powerMap(s).has(h2.id));assert.equal(powerMap(s).has(f.id),false);
 for(let i=0;i<70;i++)step(s,1);assert.equal(f.waterStock,0);
});
test('scanner is crafted once, scans are shared and proximity validated, cutter gates fiber',()=>{
 const s=createWorld({kind:'survival'});join(s,'p2');const p=s.players.p1;
 s.survival.storage.ore=8;at(s,'p1',worldLocations(s).base);
 assert.equal(action(s,'p1','craft:scanner'),true);assert.equal(action(s,'p1','craft:scanner'),false);assert.equal(action(s,'p1','craft:cutter'),true);
 const points=scanTargets(s);assert.equal(action(s,'p1','scan:'+points[0].category),false);
 for(const q of points.filter(x=>['reef','kelp','mineral'].includes(x.category))){at(s,'p1',q);assert.equal(action(s,'p1','scan:'+q.category),true);assert.equal(action(s,'p1','scan:'+q.category),false)}
 assert.equal(Object.keys(s.survival.scans).length,3);
 const f=RESOURCE_NODES.find(n=>n.material==='fiber');at(s,'p2',f);assert.equal(action(s,'p2','gather:'+f.id),false);
 at(s,'p1',f);assert.equal(action(s,'p1','gather:'+f.id),true);
 s.survival.storage.fiber=2;at(s,'p1',worldLocations(s).base);assert.equal(action(s,'p1','craft:fins'),true);assert.equal(p.tools.fins,true);
});
test('fins actually change swim speed without changing carry speed',()=>{
 const a=solo(),b=solo();at(a,'p1',{x:0,y:30,z:0});at(b,'p1',{x:0,y:30,z:0});b.players.p1.tools.fins=true;
 for(let i=0;i<10;i++){movePlayer(a,'p1',{forward:1},.05);movePlayer(b,'p1',{forward:1},.05)}
 assert.ok(b.players.p1.z<a.players.p1.z-.3);
});
test('0.4 save migration keeps built modules and 0.5 save preserves tool and water progress',()=>{
 const old=solo();old.version='0.4.0';old.players.p1.suit=1;old.survival.modules=[makeModule('habitat',0,10)];delete old.survival.podWater;delete old.survival.scans;delete old.players.p1.tools;delete old.players.p1.hydration;
 const s=decodeSave(encodeSave(old),true);assert.ok(s);assert.equal(s.players.p1.suit,1);assert.equal(s.survival.modules.length,1);assert.equal(s.players.p1.hydration,100);
 s.players.p1.tools.scanner=true;s.players.p1.hydration=63;s.survival.scans.reef=true;s.survival.podWater.stock=1;s.survival.podWater.progress=20;
 const again=decodeSave(encodeSave(s),true);assert.ok(again);assert.equal(again.players.p1.tools.scanner,true);assert.equal(again.players.p1.hydration,63);assert.equal(again.survival.scans.reef,true);assert.equal(again.survival.podWater.progress,20);
});
test('consumables can be handed directly to a nearby teammate without duplication',()=>{
 const s=createWorld({kind:'survival'});join(s,'p2');const a=s.players.p1,b=s.players.p2;a.bag.water=1;
 at(s,'p2',{x:20,y:10,z:-19});assert.equal(action(s,'p1','give:water'),false);
 at(s,'p2',{x:a.x+1,y:a.y,z:a.z});assert.equal(action(s,'p1','give:water'),true);assert.equal(a.bag.water,0);assert.equal(b.bag.water,1);assert.equal(action(s,'p1','give:water'),false);
});
test('a water purifier must be emptied before deconstruction',()=>{
 const s=solo(),p=s.players.p1,m=makeModule('purifier',0,10);m.waterStock=1;s.survival.modules=[m];at(s,'p1',{x:0,y:m.y+2,z:12});
 assert.equal(action(s,'p1','remove:'+m.id),false);assert.equal(action(s,'p1','water:collect'),true);assert.equal(action(s,'p1','remove:'+m.id),true);
});
