# Visual upgrade 2.0
Preserve authoritative gameplay positions, item IDs, repair graph, lobby, sync and controls; world-space garage footprint remains 20×14 engine units (12×10m artistic scale with existing interaction distances). Isometric cutaway camera, no opaque roof. Original premium industrial aesthetic: steel/charcoal/oxide orange, cool cyan work light, warm paint, restrained HUD.
1. Five Blender GLBs, named dynamic nodes/contracts: garage/emissives; equipment/upgrade groups; four modular vehicles; all workshop props; two mechanics with limb pivots.
2. Bake raster procedural Base Color, normal and packed roughness/metallic maps via Blender Python (JPEG 512–1024). Emission maps on luminous materials, clearcoat on cars. Responsive mobile renderer: PMREM local procedural reflection scene, ACES, one 1024 shadow map, limited pooled particles, cached geometry.
3. Keep js simulation code unchanged except optional visual identifiers/events; load GLTFLoader via pinned importmap; no build/dependencies besides CDN Three.js. Load models before lobby, visible failure state. Clone required nodes and preserve repair state/animations. Preserve all collision and interaction targets.
4. Verify asset node names, embedded PBR maps, bytes, triangles; render actual two-player viewport, all vehicles, power loss, mechanics, upgrades and effects. Re-run existing 14 tests and browser smoke; identify native WebRTC/device FPS limitations honestly. Publish only verified files, verify live Pages.

## Asset inventory / QA
- garage: 1,235,492 B, 7,145 triangles, 17 material batches.
- equipment: 1,021,952 B, 10,596 triangles, 12 named groups, 21 embedded JPEGs.
- cars: 3,397,400 B, four modular models, 25 named interactive nodes per vehicle.
- props: 1,540,972 B, 27 templates, 19,068 triangles, 22 embedded JPEGs.
- player_models: 801,636 B, 11,140 triangles total, 16 material draws per mechanic, seven JPEGs.
Total 7,997,452 B. Source scripts are included; no external model assets or paid services. Textures rasterized in Blender using deterministic procedural fields and packed in GLB. Original layout coordinates are preserved to prevent collision regressions.
Initial two-client browser visual test with local fixture transport passed all four cars, lift, hood, missing wheel, power outage, upgrade visibility, movement synchronization and portrait viewport. Reported 287 draws / 60,975 triangles at 794×375 (SwiftShader, not mobile performance). Native Internet WebRTC and physical 60 FPS are unverified. A slow GPU can trigger adaptive DPR and lower shadow frequency / temporary shadow fallback; no heavy post-processing.

Final regression smoke after the camera and frame pacing changes: 19/19 Node tests and all module syntax checks passed. Mobile-landscape browser fixture verified real touch pickup and scan, synchronized diagnostic result on the second client, and reconnection after reload with the state retained; no console/page errors. Final render: 287 draws, 60,975 triangles, 85 textures. This remains a software renderer and simulated transport test, not a physical phone FPS or public WebRTC test.
