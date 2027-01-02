# Garage expansion implementation plan
Goal: expand the playable shop with a logistics wing and a paint mixing wing, preserving old saves and both modes. Keep the original primary repair bay and campaign. A truly independent second vehicle/lift requires a distinct multi-order state model and is out of this block.

- [x] Add independent solo save format/schema, migrate 2.1.0 and protect unreadable data, migrate older co-op snapshots without adding a partner. Test day-four migration and failed/unsupported saves.
- [x] Add two paid expansion upgrades; authoritative shared state, movement/item bounds, warehouse order and delivery capacity, paint mixing interaction, discounted logistics. Verify purchases, movement, item physics and both modes.
- [x] Build visual wings with industrial floor, structural framing, rack, paint mixer; match the existing cutaway scene. Visual state follows upgrades, collision footprints match.
- [x] Update shop/HUD for unlocks and save warning; test both campaigns and mobile browser. Preserve old assets, no dependencies/build.

Result: 28/28 Node tests, all module syntax checks, 794×375 Chromium smoke with actual shop clicks, movement into warehouse, parcel delivery, paint mixing and resume. Physical Android and native Internet PeerJS not tested by this cloud run.
