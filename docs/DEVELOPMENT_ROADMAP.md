# Development Roadmap

| Phase | Deliverables | Dependencies | Priority | Completion criteria | Status | Effort (est.) |
|---|---|---|---|---|---|---|
| 0 Workspace inspection | Inspection report; decision to create a standalone project | — | P0 | Plan recorded | ✅ Done (game moved into its own repository at the user's request) | 0.5 d |
| 1 Documentation & architecture | 17 docs, diagrams, traceability | 0 | P0 | Docs consistent with code | ✅ Done | 3 d |
| 2 Foundation | Vite, renderer, scene, camera, lighting, loop, loading screen, asset manager, error handling | 1 | P0 | Working 3D scene | ✅ Done | 2 d |
| 3 Player | Sprout, movement, rotation, camera follow, keyboard + joystick, collision, idle/walk animation | 2 | P0 | Smoke: player moves | ✅ Done | 2 d |
| 4 Eating & growth | Eating rules, XP, growth, HUD | 3 | P0 | `eating`/`progression` tests | ✅ Done | 2 d |
| 5 Creature AI | Spawning, FSM, wander, flee, hunt, attack, death, respawn | 4 | P0 | `ai.test` | ✅ Done | 3 d |
| 6 Evolution | Tree, UI, transformation, abilities, history | 4 | P0 | `evolution.test`, smoke | ✅ Done | 3 d |
| 7 Gameplay & progression | Combat, abilities, missions, achievements, death/restart, saves | 5, 6 | P0 | `combat`/`save`/`lifecycle` tests | ✅ Done | 4 d |
| 8 Environment | Four worlds, hazards, bosses, portals | 5 | P0 | Smoke loads all worlds; lifecycle boss test | ✅ Done | 4 d |
| 9 Polish | VFX, SFX, music, UI polish, balance pass | 8 | P1 | Screenshots reviewed; balance sim | ✅ Done (first pass) | 3 d |
| 10 CrazyGames prep | Adapter, ads policy, package, metadata, covers | 7 | P0 | ZIP + docs | ✅ Done, apart from verification against the live docs (KI-001) | 1 d |
| 11 Real-device QA | FPS on desktop GPU, Android, iOS; Safari/Firefox | 10 | P0 | Acceptance in TESTING_AND_QA §9 | ⏳ Pending (needs physical devices) | 1–2 d |
| 12 Post-launch | Leaderboards, cloud-save UI, more branches, new world, optional rewarded boosts | 11 | P2 | — | 📋 Planned | — |

## Known risks
| Risk | Impact | Mitigation |
|---|---|---|
| CrazyGames requirements changed since the last check | Rejection | Verify every *(verify)* item; the adapter isolates the SDK |
| Mobile GPU performance | Low FPS on old phones | LOW preset; auto quality; possible next step: merged creature meshes |
| Rapier WASM bundle size (1.7 MB gzip) | Slower first load | Within targets; could be replaced by the ObstacleMap-only fallback if needed |
| Balance drift as content grows | Frustration or boredom | `balance-sim.mjs` regression runs |
| Untested browsers (Safari) | Rendering or audio quirks | Standard WebGL1-compatible features; audio unlocks on gesture |
