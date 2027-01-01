# Chapter 1 – 0.1.0 QA handoff
- [x] Deterministic authoritative state, spatial collision, oxygen/share/revive, dual valves, shared carrying/extraction, restart.
- [x] Unit tests for roster, collision, oxygen, dual station gating, carry separation, successful delivery, disconnect and replay.
- [x] Touch/FPS controls, HUD, lobby, offline practice, graphics presets.
- [x] First underwater scene, wreck, sub, divers, lighting and local-only debug controls.
- [x] Browser fixture: two contexts, local test transport, movement sync, two touch inputs, dual valves, passage, shared extraction, restart and reconnect; zero browser errors. Unit tests 10/10. Fixture uses debug teleports between checkpoints.
- [ ] Verify native WebRTC over two physical phones. Local real PeerJS/TURN attempt timed out joining; browser fixture uses WebSocket test transport and cannot certify real WebRTC or NAT traversal.
- [ ] Verify mobile performance and real mission playthrough without debug teleports.
- [ ] Verify live Pages after publishing the QA build.

Next: test on two devices, address connection or gameplay defects before new chapters. No claim of production readiness.
