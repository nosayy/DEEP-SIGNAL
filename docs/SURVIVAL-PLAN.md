# DEEP SIGNAL — survival direction (approved 1.1.2027)
A single open underwater world for two equal divers, not a series of short expeditions. Original Earth-like mystery setting; use exploration, pressure/equipment progression, self-directed resource gathering and base construction rather than copying Subnautica. Existing 0.1.0 wreck becomes optional discovery; tutorial remains available. User will test co-op at final candidate, not intermediate builds.
## 0.2 foundation
- Depth as real metric; shallow shelf, descending east trench; underwater environment darkens with depth.
- Resource nodes, per-diver pack, shared base storage, validated crafting, pressure suit tiers increasing safe diving depth. No fabricated time gates.
- Optional recorder salvage does not end survival world. Existing tutorial unchanged. Host-authoritative progress, no paid backend.
- Save/reload host's cooperative world and solo world separately; resume safely with connected flags normalized.
- Test collection, duplication, crafting cost, pressure damage, progression, optional salvage and save roundtrip; browser test actual controls/UI.
## Subsequent blocks
- Expand terrain into unique biomes and caves; original fauna, food/water and repair systems based on actual gameplay.
- Modular habitat building, energy, oxygen, inventory management, construction, item sharing.
- Transport and depth-rated submersibles, shared research and environmental mystery; no artificial mission chaining.
- Mobile controls, asset/lighting refinement, performance regression and authentic online connection testing. Physical two-phone acceptance at final candidate; do not claim independent hosting or production-ready WebRTC before verified.

## 0.2 verification and handoff
- 16/16 unit checks pass, including pressure damage, collection integrity, food, crafting and save restore.
- Both browser fixtures passed: original tutorial/extraction and new two-context survival via local test transport (resource collection, shared inventory, pressure protection, host save/reload, portrait UI). Separate live-browser food UI check passed.
- Native internet WebRTC remains unverified. Physical device 60 FPS was confirmed only for 0.1.0, not this build.
- The first trench reaches approximately 64 m; Mk I opens it. Mk II rating is prepared for the next deeper zone. No claim that 100 m of terrain exists yet.
- Current build is the survival foundation, NOT a finished game. Next: deeper biome reachable only with Mk II, useful new resources, modular habitat construction with power/oxygen and safe saving; expand the living ecosystem without forced mission sequencing.

## 0.3 direction correction: exploration first
User found the building straight opposite the starter shelter illogical. Reference research: [Unknown Worlds: early visual examples](https://unknownworlds.com/en/news/subnautica-revealed) emphasizes shallow living reefs and darker deeper regions; [original design](https://unknownworlds.com/en/news/subnautica-descend-into-the-depths) emphasizes discovery through equipment; [base building](https://unknownworlds.com/en/news/subnautica-seabases-released) uses modular habitats. Original models, world map and names; no copied assets or map.
- Survival: move the old wreck into western exploration territory, eliminate tutorial beacons, introduce genuine natural reef formations and a non-linear view from shelter. Collisions and interactables use same positions; original tutorial remains unchanged.
- Upgrade Mk II unlocks a deeper fault and distinct resources. No need to force old mission or travel directly to it.
- Preserve 0.2 save progression and migrate undelivered wreck items and player positions safely.
- Starter surface refuge and shallow reef moved into 0.3; modular base construction remains the following block.
- 0.3 world layout implemented: near-surface starter refuge (spawn depth 5 m), shallow shelf, moving edible fish and decorative kelp/coral, two pressure zones (lower fault reaches about 87 m), rare geodes. The old wreck is relocated west and farther out, no tutorial beacons in survival. Tutorial layout preserved. Existing 0.2 stock, suit and wreck progress migrate, no user reset.
- Next: actual modular habitat construction with resource costs, power and oxygen systems, buildable storage/workbench, deployable modules. Improve physical visuals and ecological variety; do not copy Subnautica's art or names.
- The optional wreck recorder now unlocks a deep-light blueprint. Its craft consumes one rare geode and one scrap, with duplicate-craft protection and saved lamp tier. Thus salvage is useful but not mandatory.

## 0.3 verification
21/21 unit checks passed. Browser survival and tutorial transport fixtures pass, food UI passes, layout mode switching and relocated gate, geode pickup, optional recorder delivery and lamp recipe UI pass. Visual shots inspected from refuge, reef and fault. Local fixture transport is not real internet WebRTC; actual physical POCO FPS remains unmeasured for 0.3.

## 0.4 modular habitat implementation plan
- New construction mineral deposits distributed around the reef and lower shelf, separate from pressure-suit economy; bag is the physical construction resource.
- Build menu, aim-based 2m snapped ghost, validated placement and overlap/terrain checks. Three modules: pressure habitat (4 mineral), current turbine (2 mineral), waterproof shared-storage locker (1 mineral).
- Host validates build, entrance/exit, deconstruction and resources. No fake prebuilt rooms. Turbine provides two units to nearby habitats (10m radius, 6m vertical range); a powered habitat refills oxygen and supports shared inventory/crafting. Unpowered habitat does not refill. Occupied rooms and power supplying occupants cannot be removed.
- State and model share coordinates and cylinder collision. Player enters/exits via visible hatch with proximity validation; no teleport from a remote location. Locker grants storage access, no oxygen. Refunds require space in personal bag. Existing saves preserve materials/suits/research; module list is validated on load.
- Tests: construction cost/range/overlap, power allocation, pressure/oxygen, hatch, occupied-room removal, locker transfer, save migration, two-browser UI sync. Real WebRTC still final acceptance only.

User direction 1.1.2027: prioritize playable mechanics and systems, leave advanced visual polish until later. Keep current clear prototype art, avoid spending development blocks on cosmetics.

## 0.4 verified mechanics
29/29 unit tests passed, including atomic two-diver construction, grid/range/overlap, stable power allocation, pressure/oxygen, occupied-room power protection, shared storage, valid save restoration and 0.3 migration. The two-browser construction fixture passed: actual UI gathering six minerals, host placement preview and habitat, guest turbine, synchronized modules, visible hatch entry/exit, powered oxygen/crafting access, save/reload. Local transport is not real internet WebRTC. No physical two-phone test requested before final.
Next functional block: water/thirst and cooking, basic tool crafting and gathering (cutting/scanning/repair), better inventory use; then habitat connectors, expanded exploration and submersibles. Keep graphics at prototype quality until the core gameplay is complete.

## 0.5 functional survival and research
Reference study: [Unknown Worlds: water filtration](https://unknownworlds.com/en/news/water-filtration-machine) supports gradual relief from constantly hunting water; [Scanner update](https://unknownworlds.com/en/news/h2-o-update-released) and [adaptive progression](https://unknownworlds.com/en/news/subnautica-2-adaptive-measures-update) tie discoveries to equipment; [design perspective](https://unknownworlds.com/en/news/subnautica-2-community-letter-feedback) favors vulnerability/exploration over conventional weapons. Adopt these principles, not copied art, recipes, names or maps. Avoid overly rapid meter drain, busywork, unnecessary combat, and research grinding individual copies.
- Hydration, food preparation in powered habitat, raw fish less rewarding, drinking from bottled water. Starter emergency dispenser auto-replenishes; deployable purifier consumes one available turbine unit after habitat life support and automatically fills a small water stock.
- Craft personal scanner and vegetation cutter using mineral. Scan three distinct categories (shared research, range checked); unlock fins recipe. Cutter harvests fiber nodes; fins improve swimming speed with no extra permanent controls.
- Simple functional inventory tabs and context-driven scanner. Preserve 0.4 habitat, gear and save progression; never invalidate old modules because new resources have been introduced.
- Deterministic host-authoritative actions, water production, needs/pressure, tool gates, duplicate scan protection, migration and power priorities. Test through UI and simulation.
Additional references: [Raft's official concept](https://raft-game.com/presskit.html) prioritizes a shared home and active resource gathering; [Grounded's Shared Worlds and resource progression](https://grounded.obsidian.net/news/grounded/grounded-heads-into-the-home-stretch) gives a useful later model for a world both partners can resume and renewable endgame supplies. Fit: cooperative supply sharing, optional individual tasks, meaningful research upgrades, later resource farms and portable storage. Do not copy survival-grind pacing or combat. Host-independent sessions are a later networking/storage design decision, not a feature already available on static Pages.

## 0.5 verification result
38/38 unit tests pass; production JS syntax checks pass. Browser fixtures pass: old tutorial, 0.3 layout/salvage, 0.4 modular construction, core survival (two clients), food UI, two-client water and direct sharing, fish cooking, scanner and shared scans, cutter gate/fiber pickup and fins crafting, and purifier placement/power/production/water pickup/save. All multiplayer browser checks use the local fixture transport, not real internet WebRTC. Physical FPS and final two-phone connection still unverified.
Next: functional modular corridors and/or a two-seat exploration vehicle only with enough new depth/space to justify it; renewable food/material supply with exploration milestones, original non-combat hazards, and robust shared-world save/handoff. Keep visual prototype treatment.
