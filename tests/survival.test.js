import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,join,step,action,loc,blocked,worldLocations} from '../src/simulation.js';
import {RESOURCE_NODES,depthAt,floorAltitude,RECIPE_COSTS} from '../src/survival.js';
const at=(s,id,p)=>Object.assign(s.players[id],p);
const solo=()=>createWorld({practice:true,kind:'survival'});
test('resource collection uses proximity and is atomic across divers',()=>{
 const s=createWorld({kind:'survival'});join(s,'p2');const n=RESOURCE_NODES[0];
 assert.equal(action(s,'p1','gather:'+n.id),false);
 at(s,'p1',n);at(s,'p2',n);
 assert.equal(action(s,'p1','gather:'+n.id),true);
 assert.equal(action(s,'p2','gather:'+n.id),false);
 assert.equal(s.players.p1.bag[n.material],1);
 assert.equal(s.players.p2.bag[n.material],0);
});
test('deposit transfers resources once, craft is base-only and consumes shared materials',()=>{
 const s=solo(),p=s.players.p1;
 Object.assign(p.bag,RECIPE_COSTS[1]);at(s,'p1',{x:0,y:3,z:-8});
 assert.equal(action(s,'p1','deposit'),false);
 at(s,'p1',worldLocations(s).base);assert.equal(action(s,'p1','deposit'),true);
 assert.equal(action(s,'p1','deposit'),false);
 at(s,'p1',{x:0,y:3,z:-8});assert.equal(action(s,'p1','craft:suit1'),false);
 at(s,'p1',worldLocations(s).base);assert.equal(action(s,'p1','craft:suit1'),true);
 assert.equal(p.suit,1);
 assert.equal(action(s,'p1','craft:suit1'),false);
 assert.equal(s.survival.storage.scrap,0);
});
test('trench is physically deeper and upgraded pressure suit tolerates it',()=>{
 const s=solo(),p=s.players.p1;
 const x=21,z=-19,y=-16;assert.ok(floorAltitude(x,z)<-19);assert.equal(blocked(s,{x,y,z}),false);
 assert.ok(depthAt(y)>44);at(s,'p1',{x,y,z});step(s,1);assert.ok(p.hp<100);
 p.hp=100;p.suit=1;step(s,1);assert.equal(p.hp,100);
});
test('optional wreck delivery leaves survival world active',()=>{
 const s=solo();s.doorOpen=true;at(s,'p1',worldLocations(s).recorder);action(s,'p1','recorder');at(s,'p1',worldLocations(s).rack);
 Object.assign(s.recorder,worldLocations(s).rack);step(s,.05);assert.equal(s.recorder.delivered,true);assert.equal(s.status,'active');
});
test('saved survival world preserves gear and collection, but clears connection and attached state',async()=>{
 const {encodeSave,decodeSave}=await import('../src/save.js');
 const s=createWorld({kind:'survival'});join(s,'p2');s.players.p1.suit=1;s.survival.collected.r0=true;s.survival.storage.scrap=3;
 s.recorder.attached=['p1'];s.players.p1.carrying=true;
 const restored=decodeSave(encodeSave(s),false);
 assert.equal(restored.players.p1.suit,1);
 assert.equal(restored.survival.storage.scrap,3);
 assert.equal(restored.survival.collected.r0,true);
 assert.equal(restored.players.p2.connected,false);
 assert.equal(restored.players.p1.carrying,false);
 assert.deepEqual(restored.recorder.attached,[]);
 assert.equal(decodeSave('not-json',false),null);
 assert.equal(decodeSave(encodeSave(s),true),null);
});
test('swimming fish can be caught only nearby once, eaten and restocked from base storage',async()=>{
 const {fishPosition}=await import('../src/survival.js');const s=solo(),p=s.players.p1;
 assert.equal(action(s,'p1','catch:f0'),false);
 at(s,'p1',fishPosition(0,s.time));assert.equal(action(s,'p1','catch:f0'),true);
 assert.equal(action(s,'p1','catch:f0'),false);assert.equal(p.bag.fish,1);
 p.hunger=35;assert.equal(action(s,'p1','eat'),true);assert.ok(p.hunger>35);assert.equal(p.bag.fish,0);
 at(s,'p1',worldLocations(s).base);s.survival.storage.fish=1;assert.equal(action(s,'p1','take:fish'),true);assert.equal(s.survival.storage.fish,0);assert.equal(p.bag.fish,1);
 const hunger=p.hunger;step(s,1);assert.ok(p.hunger<hunger);
});
test('survival wreck is discovered off the training corridor and collisions follow relocated shell',async()=>{
 const {worldLocations}=await import('../src/simulation.js');
 const s=solo(),t=createWorld({practice:true});
 const w=worldLocations(s),old=worldLocations(t);
 assert.ok(w.door.x< -10&&w.door.z<old.door.z);
 assert.equal(blocked(s,old.door),false);
 assert.equal(blocked(s,w.door),true);
 at(s,'p1',old.valve0);assert.equal(action(s,'p1','valve0'),false);
 at(s,'p1',w.valve0);assert.equal(action(s,'p1','valve0'),true);
 assert.equal(blocked(s,w.door),false);
 assert.equal(s.recorder.x,w.recorder.x);
});
test('0.2 save migrates wreck and keeps existing inventory and gear',async()=>{
 const {worldLocations}=await import('../src/simulation.js');const {decodeSave,encodeSave}=await import('../src/save.js');
 const s=solo();s.version='0.2.0';s.players.p1.suit=1;s.players.p1.bag.scrap=2;
 at(s,'p1',loc.recorder);Object.assign(s.recorder,loc.recorder);
 const n=decodeSave(encodeSave(s),true);assert.ok(n);
 assert.equal(n.players.p1.suit,1);assert.equal(n.players.p1.bag.scrap,2);
 assert.equal(n.recorder.x,worldLocations(n).recorder.x);
 assert.equal(n.players.p1.x,worldLocations(n).recorder.x);
});
test('Mk II suit opens the lower fault while Mk I takes pressure damage',()=>{
 const s=solo(),p=s.players.p1,x=22,z=-50,y=floorAltitude(x,z)+2;
 assert.ok(depthAt(y)>70&&depthAt(y)<100);assert.equal(blocked(s,{x,y,z}),false);
 p.suit=1;at(s,'p1',{x,y,z});step(s,1);assert.ok(p.hp<100);
 p.hp=100;p.suit=2;step(s,1);assert.equal(p.hp,100);
});
test('survival starts at a surface refuge above a shallow reef, not on the deep seabed',()=>{
 const s=solo(),p=s.players.p1,home=worldLocations(s).base;
 assert.ok(depthAt(home.y)<10);assert.ok(floorAltitude(0,0)>20);
 assert.equal(p.y,home.y);assert.equal(blocked(s,p),false);
 assert.ok(depthAt(floorAltitude(0,0)+2)<20);
 p.o2=60;step(s,1);assert.ok(p.o2>60);
});
test('optional recovered recorder unlocks a deep-light blueprint and crafting consumes rare materials',()=>{
 const s=solo(),p=s.players.p1;at(s,'p1',worldLocations(s).base);s.survival.storage.scrap=1;s.survival.storage.geode=1;
 assert.equal(action(s,'p1','craft:lamp'),false);
 s.recorder.delivered=true;assert.equal(action(s,'p1','craft:lamp'),true);
 assert.equal(p.lampTier,1);assert.equal(s.survival.storage.geode,0);assert.equal(s.survival.storage.scrap,0);
 assert.equal(action(s,'p1','craft:lamp'),false);
});
