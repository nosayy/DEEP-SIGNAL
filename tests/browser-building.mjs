import {chromium} from 'playwright-core';import {WebSocketServer} from 'ws';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const root=process.cwd(),port=8768;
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
 const ore=await a.evaluate(async()=>{const {RESOURCE_NODES}=await import('/src/survival.js');return RESOURCE_NODES.filter(n=>n.material==='ore')});
 for(let i=0;i<6;i++){
  const n=ore[i],id=i<4?'p1':'p2',p=i<4?a:b;
  await a.evaluate(({n,id})=>window.__deep.hostTeleport(id,n.x,n.y,n.z),{n,id});
  await p.waitForFunction(id=>{const s=window.__deep.state;const q=s.players[s.players.p2.connected&&window.__deep.session.role==='guest'?'p2':'p1'];return q&&!document.getElementById('interact').disabled&&window.__deep.actionId==='gather:'+id},n.id);
  await p.click('#interact');await a.waitForFunction(id=>window.__deep.state.survival.collected[id],n.id);
 }
 console.log('six building materials collected through UI');
 await a.evaluate(async()=>{const {floorAltitude}=await import('/src/survival.js');window.__deep.hostTeleport('p1',0,floorAltitude(0,6)+2,6);window.__deep.controls.yaw=Math.PI;window.__deep.controls.pitch=-.35});
 await a.click('#build-menu');await a.screenshot({path:'qa/04-builder.png'});await a.click('[data-build=habitat]');
 await wait(a,()=>window.__deep.preview?.ok&&window.__deep.preview.module.id==='habitat:0:10');
 await a.screenshot({path:'qa/04-preview.png'});await a.click('#interact');
 await wait(a,()=>window.__deep.state.survival.modules.length===1&&window.__deep.renderedModules===1);await wait(b,()=>window.__deep.state.survival.modules.length===1&&window.__deep.renderedModules===1);
 await a.evaluate(async()=>{const {floorAltitude}=await import('/src/survival.js');window.__deep.hostTeleport('p2',6,floorAltitude(6,6)+2,6)});await b.evaluate(()=>{window.__deep.controls.yaw=Math.PI;window.__deep.controls.pitch=-.35});
 await b.click('#build-menu');await b.click('[data-build=turbine]');await wait(b,()=>window.__deep.preview?.ok&&window.__deep.preview.module.id==='turbine:6:10');await b.click('#interact');
 await wait(a,()=>window.__deep.state.survival.modules.length===2&&window.__deep.renderedModules===2);await wait(b,()=>window.__deep.state.survival.modules.length===2&&window.__deep.renderedModules===2);console.log('host habitat and guest turbine synchronized');
 await a.evaluate(async()=>{const {floorAltitude}=await import('/src/survival.js');window.__deep.hostTeleport('p1',3.4,floorAltitude(3.4,14)+3,14);window.__deep.controls.yaw=.20;window.__deep.controls.pitch=-.10});await a.waitForTimeout(500);await a.screenshot({path:'qa/04-exterior.png'});
 await a.evaluate(async()=>{const {floorAltitude}=await import('/src/survival.js');window.__deep.hostTeleport('p1',0,floorAltitude(0,13)+2,13);window.__deep.controls.yaw=0;window.__deep.controls.pitch=0});await wait(a,()=>document.getElementById('interact').textContent.includes('VSTÚPIŤ'));
 await a.screenshot({path:'qa/04-habitat.png'});await a.click('#interact');await wait(a,()=>document.getElementById('interact').textContent.includes('VYJSŤ'));
 await a.evaluate(()=>{window.__deep.state.players.p1.o2=60;window.__deep.snapshot()});await wait(a,()=>window.__deep.state.players.p1.o2>65);
 await a.screenshot({path:'qa/04-interior.png'});await a.click('#inventory');await a.waitForFunction(()=>document.getElementById('craft-note').textContent.includes('spoločného skladu'));await a.click('#close-inventory');await a.click('#interact');await wait(a,()=>document.getElementById('interact').textContent.includes('VSTÚPIŤ'));console.log('entry, exit, powered oxygen and crafting access');
 await a.click('#pause');await a.click('#exit');await a.reload();await wait(a,()=>window.__deep.mode==='menu');await a.click('#host');await wait(a,()=>window.__deep.state.survival.modules.length===2);console.log('built modules saved and restored');
 assert.deepEqual(errors,[]);console.log('ALL BUILDING BROWSER CHECKS PASS');
}catch(e){console.error(e);console.error(errors);for(let i=0;i<contexts.length;i++){try{await contexts[i].pages()[0].screenshot({path:'qa/04-failure'+i+'.png'})}catch{}}process.exitCode=1}
finally{await browser.close();server.close();ws.close();setTimeout(()=>process.exit(process.exitCode||0),100)}
