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
async function page(name){const c=await browser.newContext({viewport:{width:794,height:375},isMobile:true,hasTouch:true,deviceScaleFactor:1});contexts.push(c);const p=await c.newPage();await p.route('https://cdn.jsdelivr.net/npm/**',async r=>{let u=r.request().url();if(u.includes('three@0.170.0'))await r.fulfill({path:'node_modules/three/build/three.module.js',contentType:'text/javascript'});else if(u.includes('peerjs@1.5.4'))await r.fulfill({path:'tests/peer-fixture.js',contentType:'text/javascript'});else await r.continue()});p.on('pageerror',e=>errors.push(name+': '+e.message));p.on('console',m=>{if(m.type()==='error')errors.push(name+': '+m.text())});await p.goto('http://127.0.0.1:'+port+'/?local=1&debug=1&tutorial=1');await p.waitForFunction(()=>window.__deep&&document.getElementById('fatal').classList.contains('hidden'));return p}
const wait=(p,fn)=>p.waitForFunction(fn,{},{timeout:20000});
const state=p=>p.evaluate(()=>window.__deep.state);
try{
 const a=await page('host');await a.screenshot({path:'qa/menu.png'});
 await a.click('#host');await a.waitForFunction(()=>document.getElementById('lobby-status').textContent.includes('čakám na partnera'));
 const code=await a.locator('#room-display').textContent();console.log('room',code);
 const b=await page('guest');await b.fill('#room-code',code.trim());await b.click('#join');
 await wait(a,()=>window.__deep.mode==='play'&&window.__deep.state.players.p2?.connected);await wait(b,()=>window.__deep.mode==='play');console.log('connected local test transport (not WebRTC)');
 await a.screenshot({path:'qa/base-host.png'});await b.screenshot({path:'qa/base-guest.png'});
 const p0=(await state(a)).players.p2.z;await b.keyboard.down('KeyW');await b.waitForTimeout(900);await b.keyboard.up('KeyW');await a.waitForFunction(z=>window.__deep.state.players.p2.z<z-.65,p0);console.log('guest movement sync OK');
 // Real multi-touch input on mobile emulation: joystick forward and drag camera.
 const cdp=await a.context().newCDPSession(a);let stick=await a.locator('#stick').boundingBox();let x=stick.x+stick.width/2,y=stick.y+stick.height/2;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y-30,id:1},{x:450,y:200,id:2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-36,id:1},{x:485,y:207,id:2}]});
 await a.waitForTimeout(350);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.ok(Math.abs(await a.evaluate(()=>window.__deep.controls.yaw))>0.02);assert.equal(await a.evaluate(()=>window.__deep.controls.input().forward),0);console.log('two touch controls and release OK');
 await a.evaluate(()=>{window.__deep.controls.yaw=0;window.__deep.controls.pitch=0;window.__deep.hostTeleport('p1',-3.1,3,-30.5);window.__deep.hostTeleport('p2',3.1,3,-30.5)});
 await wait(b,()=>window.__deep.state.players.p2.z< -29);await a.screenshot({path:'qa/valves.png'});
 await a.waitForFunction(()=>!document.getElementById('interact').disabled);await b.waitForFunction(()=>!document.getElementById('interact').disabled);
 await a.click('#interact');await b.click('#interact');await wait(a,()=>window.__deep.state.doorOpen);await wait(b,()=>window.__deep.state.doorOpen);console.log('dual valve gate OK');
 // Host navigates through actual opened gate, collision check through real control.
 await a.evaluate(()=>{window.__deep.hostTeleport('p1',0,3,-29);window.__deep.hostTeleport('p2',1,3,-29)});
 await a.keyboard.down('KeyW');await a.waitForFunction(()=>window.__deep.state.players.p1.z< -33.2);await a.keyboard.up('KeyW');
 await a.screenshot({path:'qa/wreck.png'});console.log('gate passage OK');
 await a.evaluate(()=>{window.__deep.hostTeleport('p1',-.75,2.4,-45);window.__deep.hostTeleport('p2',.75,2.4,-45)});
 await wait(b,()=>window.__deep.state.players.p2.z< -43);await a.waitForFunction(()=>!document.getElementById('interact').disabled);await b.waitForFunction(()=>!document.getElementById('interact').disabled);
 await a.click('#interact');await b.click('#interact');await wait(a,()=>window.__deep.state.recorder.attached.length===2);await wait(b,()=>window.__deep.state.recorder.attached.length===2);await a.screenshot({path:'qa/carry.png'});
 await a.evaluate(()=>{window.__deep.hostTeleport('p1',-.75,3,4);window.__deep.hostTeleport('p2',.75,3,4)});await wait(a,()=>window.__deep.state.status==='complete');await wait(b,()=>window.__deep.state.status==='complete');await a.screenshot({path:'qa/complete.png'});console.log('shared extraction OK');
 await a.click('#again');await wait(b,()=>window.__deep.state.status==='active');console.log('restart sync OK');
 // Closing guest releases carry and pauses. Reload same browser session renews connection.
 await b.reload();await b.waitForFunction(()=>window.__deep&&window.__deep.mode==='menu');await wait(a,()=>!window.__deep.state.players.p2.connected);await b.fill('#room-code',code.trim());await b.click('#join');await wait(a,()=>window.__deep.state.players.p2.connected);await wait(b,()=>window.__deep.mode==='play');console.log('disconnect/reconnect OK');
 await b.setViewportSize({width:375,height:794});await b.screenshot({path:'qa/portrait.png'});await b.setViewportSize({width:794,height:375});
 const metrics=await a.evaluate(()=>document.getElementById('debug-info').textContent);console.log(metrics);
 assert.deepEqual(errors,[]);console.log('ALL BROWSER CHECKS PASS');
}catch(e){console.error(e);console.error(errors);for(let i=0;i<contexts.length;i++){try{await contexts[i].pages()[0].screenshot({path:'qa/failure'+i+'.png'})}catch{}}process.exitCode=1}
finally{await browser.close();server.close();try{ws.close()}catch{};setTimeout(()=>process.exit(process.exitCode||0),100)}
