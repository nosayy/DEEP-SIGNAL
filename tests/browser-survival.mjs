import {chromium} from 'playwright-core';import {WebSocketServer} from 'ws';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const root=process.cwd(),port=8765;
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
 const points=await a.evaluate(async()=>{const {RESOURCE_NODES}=await import('/src/survival.js');return RESOURCE_NODES});
 console.log('survival host and guest connected (fixture)');
 for(const i of [0,2,4,1,3]){
  const n=points[i];await a.evaluate(n=>window.__deep.hostTeleport('p1',n.x,n.y,n.z),n);
  await wait(a,()=>!document.getElementById('interact').disabled&&document.getElementById('interact').textContent.includes('ZOBRAŤ'));
  await a.click('#interact');await a.waitForFunction(id=>window.__deep.state.survival.collected[id],n.id);
  await b.waitForFunction(id=>window.__deep.state.survival.collected[id],n.id);
 }
 await a.evaluate(()=>window.__deep.hostTeleport('p1',-1.1,window.__deep.locations.base.y,7));
 await a.click('#inventory');await a.waitForFunction(()=>!document.getElementById('deposit').disabled);
 await a.click('#deposit');await wait(a,()=>window.__deep.state.survival.storage.scrap===3);
 await a.waitForFunction(()=>!document.getElementById('suit1').disabled);
 await a.click('#suit1');await wait(a,()=>window.__deep.state.players.p1.suit===1);await wait(b,()=>window.__deep.state.players.p1.suit===1);
 await a.screenshot({path:'qa/survival-inventory.png'});await a.click('#close-inventory');console.log('resource, shared stock and craft synced');
 await a.evaluate(()=>window.__deep.hostTeleport('p1',21,-16,-19));await a.waitForTimeout(600);assert.equal((await state(a)).players.p1.hp,100);
 await a.screenshot({path:'qa/survival-trench.png'});
 await a.evaluate(()=>window.__deep.hostTeleport('p2',21,-16,-19));await wait(a,()=>window.__deep.state.players.p2.hp<99);console.log('depth damage applies only to unprotected diver');
 await a.evaluate(()=>window.__deep.hostTeleport('p1',-1.1,window.__deep.locations.base.y,7));await a.click('#pause');await a.click('#exit');
 await a.reload();await wait(a,()=>window.__deep.mode==='menu');await a.click('#host');await wait(a,()=>window.__deep.state.players.p1.suit===1);console.log('host world persists across reload');
 const c=await page('solo');await c.click('#solo');await wait(c,()=>window.__deep.mode==='play'&&window.__deep.state.practice&&window.__deep.state.survival);
 await c.setViewportSize({width:375,height:794});await c.click('#inventory');await c.screenshot({path:'qa/survival-portrait.png'});await c.click('#close-inventory');
 assert.deepEqual(errors,[]);console.log('ALL SURVIVAL BROWSER CHECKS PASS');
}catch(e){console.error(e);console.error(errors);for(let i=0;i<contexts.length;i++){try{await contexts[i].pages()[0].screenshot({path:'qa/survival-failure'+i+'.png'})}catch{}}process.exitCode=1}
finally{await browser.close();server.close();ws.close();setTimeout(()=>process.exit(process.exitCode||0),100)}
