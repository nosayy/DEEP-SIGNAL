import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PARTS} from '../src/shop.js';
import {TOOL_POSITIONS} from '../src/player.js';
const root=new URL('../assets/',import.meta.url);
function parse(file){const b=fs.readFileSync(new URL(file,root));assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);let n=b.readUInt32LE(12);return{doc:JSON.parse(b.subarray(20,20+n).toString('utf8')),bytes:b.length}}
const files=['garage.glb','equipment.glb','cars.glb','props.glb','player_models.glb','expansions.glb'];
test('all six GLB assets embedded, valid PBR links, mobile size budget',()=>{
 let bytes=0;
 for(const f of files){const {doc,bytes:b}=parse(f);bytes+=b;assert.ok(doc.meshes.length&&doc.materials.length,f);assert.ok(doc.images?.length,f+' textures');assert.ok(doc.images.every(i=>i.bufferView!==undefined&&!i.uri),f+' external texture');assert.ok(doc.materials.some(m=>m.pbrMetallicRoughness?.baseColorTexture&&m.pbrMetallicRoughness?.metallicRoughnessTexture&&m.normalTexture),f+' PBR maps');console.log(f,b,doc.meshes.length,doc.materials.length,doc.images.length)}
 assert.ok(bytes<15*1024*1024,'all assets must be under 15 MiB');
});
test('all car templates expose dynamic repair nodes',()=>{
 const {doc}=parse('cars.glb');const nodes=doc.nodes,required=['body','hood','bumper','windshield','headlight_l','headlight_r','exhaust','wheel_fl','wheel_fr','wheel_rl','wheel_rr','brake_fl','brake_fr','brake_rl','brake_rr','shock_fl','shock_fr','shock_rl','shock_rr','battery','belt','coolant','fuse','alternator','oilpan'];
 for(const key of ['sedan','van','sports','hypercar']){const i=nodes.findIndex(n=>n.name===key);assert.ok(i>=0,key);const names=[];const walk=i=>{names.push(nodes[i].name?.replace(key+'__',''));(nodes[i].children||[]).forEach(walk)};walk(i);for(const n of required)assert.ok(names.includes(n),key+': '+n)}
});
test('all portable objects and both mechanics available',()=>{let {doc}=parse('props.glb');const names=new Set(doc.nodes.map(n=>n.name));for(const key of [...Object.keys(PARTS),...TOOL_POSITIONS.map(v=>v[0]),'battery-flat','battery-charged','package'])assert.ok(names.has(key),key);let players=parse('player_models.glb').doc;for(const k of ['player_1','player_2'])assert.ok(players.nodes.some(n=>n.name===k),k)});
test('equipment templates all present, lift arms independently movable',()=>{const {doc}=parse('equipment.glb');for(const k of ['lift','lift_arms','start','charger','order','scrap','compressor','upgrade_charger','upgrade_courier','upgrade_generator','upgrade_vacuum','upgrade_coffee'])assert.ok(doc.nodes.some(n=>n.name===k),k)});
test('expansion GLB has both named mobile wing roots and embedded PBR under 500 KiB',()=>{
 const {doc,bytes}=parse('expansions.glb');assert.ok(bytes<500*1024);for(const n of ['warehouse','paintBooth'])assert.ok(doc.nodes.some(o=>o.name===n&&o.children?.length>5));assert.ok(doc.images.every(i=>i.bufferView!==undefined&&!i.uri));assert.ok(doc.materials.some(m=>m.normalTexture&&m.pbrMetallicRoughness?.baseColorTexture));
});
