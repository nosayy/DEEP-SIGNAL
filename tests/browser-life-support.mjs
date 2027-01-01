import {chromium} from 'playwright-core';import {WebSocketServer} from 'ws';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const root=process.cwd(),port=8769;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
const server=http.createServer((req,res)=>{let p=path.join(root,new URL(req.url,'http://localhost').pathname==='/ '?'index.html':decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0]==='/')p=path.join(root,'index.html');if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end('not found');return;}res.setHeader('content-type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)});
server.listen(port,'127.0.0.1');const ws=new WebSocketServer({server,path:'/fixture'}), peers=new Map(),conns=new Map();
const tx=(s,m)=>{if(s?.readyState===1)s.send(JSON.stringify(m))};
ws.on('connection',sock=>{sock.on('message',raw=>{let m=JSON.parse(raw);switch(m.type){case 'register':if(peers.has(m.id))return tx(sock,{type:'error',reason:'unavailable-id'});sock.id=m.id;peers.set(m.id,sock);tx(sock,{type:'registered'});break;
case 'connect':{let remote=peers.get(m.remote);if(!remote)return tx(sock,{type:'error',reason:'peer-unavailable'});conns.set(m.cid,[sock,remote]);tx(remote,{type:'connection',remote:sock.id,cid:m.cid,metadata:m.metadata});tx(sock,{type:'connected',cid:m.cid});break}
case 'data':{let a=conns.get(m.cid);if(a)tx(a[0]===sock?a[1]:a[0],{type:'data',cid:m.cid,data:m.data});break}
case 'disconnect':{let a=conns.get(m.cid);if(a){tx(a[0]===sock?a[1]:a[0],{type:'disconnect',cid:m.cid});conns.delete(m.cid)}break}}});sock.on('close',()=>{peers.delete(sock.id);for(let [cid,a] of conns)if(a.includes(sock)){tx(a[0]===sock?a[1]:a[0],{type:'disconnect',cid});conns.delete(cid)}})});
const chrome=process.env.CHROME||'../service-v2/node_modules/.remotion/chrome-headless-shell/159.0.8154.112/linux64/chrome-headless-shell-linux64/chrome-headless-shell';
const browser=await chromium.launch({executablePath:path.resolve(chrome),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns']});
const errors=[];const contexts=[];fs.mkdirSync('qa',{recursive:true});
async function page(name){const c=await browser.newContext({viewport:{width:794,height:375},isMobile:true,hasTouch:true,deviceScaleFactor:1});contexts.push(c);const p=await c.newPage();await p.route('https://cdn.jsdelivr.net/npm/**',async r=>{let u=r.request().url();if(u.includes('three@0.170.0'))await r.fulfill({path:'node_modules/three/build/three.module.js',contentType:'text/javascript'});else if(u.includes('peerjs@1.5.4'))await r.fulfill({path:'tests/peer-fixture.js',contentType:'text/javascript'});else await r.continue()});p.on('pageerror',e=>errors.push(name+': '+e.message));p.on('console',m=>{if(m.type()==='error')errors.push(name+': '+m.text())});await p.goto('http://127.0.0.1:'+port+'/?local=1&debug=1');await p.waitForFunction(()=>window.__deep&&document.getElementById('fatal').classList.contains('hidden'));return p}
const wait=(p,fn)=>p.waitForFunction(fn,{},{timeout:20000});
const state=p=>p.evaluate(()=>window.__deep.state);



try{
 const a=await page('host');await a.click('#host');await a.waitForFunction(()=>document.getElementById('lobby-status').textContent.includes('čakám na partnera'));
 const code=(await a.locator('#room-display').textContent()).trim();const b=await page('guest');await b.fill('#room-code',code);await b.click('#join');
 await wait(a,()=>window.__deep.mode==='play'&&window.__deep.state.survival&&window.__deep.state.players.p2?.connected);await wait(b,()=>window.__deep.mode==='play');
 await a.evaluate(()=>{window.__deep.state.players.p1.hydration=35;window.__deep.state.players.p2.hydration=35;window.__deep.snapshot()});
 for(const p of [a,b]){await p.click('#inventory');await p.click('[data-craft-tab=food]');await p.waitForFunction(()=>!document.getElementById('collect-water').disabled);await p.click('#collect-water');await p.waitForFunction(()=>!document.getElementById('drink').disabled)}
 await wait(a,()=>window.__deep.state.survival.podWater.stock===0&&window.__deep.state.players.p1.bag.water===1&&window.__deep.state.players.p2.bag.water===1);
 await a.click('#drink');await wait(a,()=>window.__deep.state.players.p1.hydration>70&&window.__deep.state.players.p1.bag.water===0);
 await b.click('#give-water');await wait(a,()=>window.__deep.state.players.p1.bag.water===1&&window.__deep.state.players.p2.bag.water===0);await a.screenshot({path:'qa/05-food-water.png'});
 await a.click('#close-inventory');await b.click('#close-inventory');console.log('starter water and partner transfer synced');
 // Real UI collection of a live fish, followed by station cooking.
 await a.evaluate(async()=>{let m=await import('/src/survival.js');let s=window.__deep.state;const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 let i=Array.from({length:m.FISH_COUNT},(_,i)=>i).find(i=>m.RESOURCE_NODES.every(n=>d(m.fishPosition(i,s.time),n)>3.2));if(i===undefined)throw Error('No isolated edible fish');let q=m.fishPosition(i,s.time);window.__deep.hostTeleport('p1',q.x,q.y,q.z)});
 await wait(a,()=>window.__deep.actionId?.startsWith('catch:'));await a.click('#interact');await wait(a,()=>window.__deep.state.players.p1.bag.fish===1);
 await a.evaluate(()=>{const q=window.__deep.locations.base;window.__deep.hostTeleport('p1',q.x,q.y,q.z);window.__deep.state.players.p1.hunger=35});
 await a.click('#inventory');await a.click('[data-craft-tab=food]');await wait(a,()=>!document.getElementById('cook').disabled);await a.click('#cook');await wait(a,()=>window.__deep.state.players.p1.bag.meal===1);await a.click('#eat');await wait(a,()=>window.__deep.state.players.p1.bag.meal===0&&window.__deep.state.players.p1.hunger>75);await a.click('#close-inventory');console.log('fish cooking and consumption');
 const ore=await a.evaluate(async()=>{const {RESOURCE_NODES}=await import('/src/survival.js');return RESOURCE_NODES.filter(n=>n.material==='ore')});
 for(let i=0;i<5;i++){let n=ore[i];await a.evaluate(n=>window.__deep.hostTeleport('p1',n.x,n.y,n.z),n);await a.waitForFunction(id=>window.__deep.actionId==='gather:'+id&&!document.getElementById('interact').disabled,n.id);await a.click('#interact');await a.waitForFunction(id=>window.__deep.state.survival.collected[id],n.id)}
 await a.evaluate(()=>{const q=window.__deep.locations.base;window.__deep.hostTeleport('p1',q.x,q.y,q.z)});
 await a.click('#inventory');await a.click('#deposit');await wait(a,()=>window.__deep.state.survival.storage.ore===5);await a.click('[data-craft-tab=tools]');
 await a.click('#craft-scanner');await wait(a,()=>window.__deep.state.players.p1.tools.scanner);await a.click('#craft-cutter');await wait(a,()=>window.__deep.state.players.p1.tools.cutter);await a.click('#close-inventory');
 await a.click('#scanner-toggle');
 const points=await a.evaluate(async()=>{const {scanTargets}=await import('/src/life-support.js');return scanTargets(window.__deep.state).filter(q=>['reef','kelp','mineral'].includes(q.category))});
 for(const q of points){await a.evaluate(q=>window.__deep.hostTeleport('p1',q.x,q.y,q.z),q);await a.waitForFunction(id=>window.__deep.actionId==='scan:'+id&&!document.getElementById('interact').disabled,q.category);await a.click('#interact');await a.waitForFunction(id=>window.__deep.state.survival.scans[id],q.category);await b.waitForFunction(id=>window.__deep.state.survival.scans[id],q.category)}
 await a.screenshot({path:'qa/05-scanner.png'});await a.click('#scanner-toggle');console.log('shared research unlocks three categories');
 const fibers=await a.evaluate(async()=>{const {RESOURCE_NODES}=await import('/src/survival.js');return RESOURCE_NODES.filter(n=>n.material==='fiber')});
 await a.evaluate(n=>window.__deep.hostTeleport('p2',n.x,n.y,n.z),fibers[0]);await b.waitForFunction(id=>window.__deep.actionId==='gather:'+id&&document.getElementById('interact').disabled,fibers[0].id);
 for(const n of fibers.slice(0,2)){await a.evaluate(n=>window.__deep.hostTeleport('p1',n.x,n.y,n.z),n);await a.waitForFunction(id=>window.__deep.actionId==='gather:'+id&&!document.getElementById('interact').disabled,n.id);await a.click('#interact');await a.waitForFunction(id=>window.__deep.state.survival.collected[id],n.id)}
 await a.evaluate(()=>{const q=window.__deep.locations.base;window.__deep.hostTeleport('p1',q.x,q.y,q.z)});await a.click('#inventory');await a.click('#deposit');await wait(a,()=>window.__deep.state.survival.storage.fiber===2);await a.click('[data-craft-tab=tools]');await wait(a,()=>!document.getElementById('craft-fins').disabled);await a.click('#craft-fins');await wait(a,()=>window.__deep.state.players.p1.tools.fins);await wait(b,()=>window.__deep.state.players.p1.tools.fins);await a.screenshot({path:'qa/05-tools.png'});
 assert.equal((await state(a)).players.p2.tools.fins,false);assert.deepEqual(errors,[]);console.log('ALL LIFE SUPPORT BROWSER CHECKS PASS');
}catch(e){console.error(e);console.error(errors);for(let i=0;i<contexts.length;i++){try{await contexts[i].pages()[0].screenshot({path:'qa/05-failure'+i+'.png'})}catch{}}process.exitCode=1}
finally{await browser.close();server.close();ws.close();setTimeout(()=>process.exit(process.exitCode||0),100)}
