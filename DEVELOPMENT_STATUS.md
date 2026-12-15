# Development Status – Monster Evolution: Eat to Survive

**Current phase:** Phase 2–4 (foundation + core gameplay systems) – work in progress.
**Last updated:** 2026-12-15

## Completed
- The game is the root project of the `shivamsinghsp/eat-and-survive-game` repository. It was started inside the RapSora site repo and moved here.
- Project scaffold: `package.json` (three 0.187, @dimforge/rapier3d-compat 0.21, vite 8, vitest 5, @fontsource Baloo 2 / Nunito), `vite.config.js`, `.gitignore`.
- Data layer: `src/data/` balance, abilities (13), evolutions (13 forms + tree), creatures (46 incl. 4 bosses), worlds (4), missions, achievements.
- Core: EventBus, Events, GameLoop (fixed 60 Hz step), Constants, Math/Random/ObjectPool utils.
- Entities: Entity, Player, Creature, Boss, Food, Pickup.
- AI: StateMachine, Steering, Navigation (SpatialGrid, ObstacleMap).
- Systems: EatingSystem, CombatSystem.

## Pending (next exact actions)
1. Systems: Progression, Growth, Evolution, Ability, CreatureAI, CreatureManager, SpawnManager, Hazard, BossController, Mission, Achievement, WorldManager (layout), PlayerController.
2. `core/GameSession.js` (headless simulation) + `core/GameManager.js` (state machine: MENU/PLAYING/PAUSED/EVOLVING/DEAD).
3. Rendering: Renderer, CameraRig, Lighting, SceneManager/EnvironmentBuilder, procedural CreatureFactory + animator, particles, portraits.
4. UI screens, input (keyboard + virtual joystick), AudioManager (WebAudio synth), SaveManager (versioned, validated, migration), CrazyGames adapter.
5. Vitest tests, docs (17 files + handover + traceability), production build, ZIP.

## Key decisions
- Simulation is fully separated from rendering so it can be unit-tested in Node.
- All models are procedural (Three.js geometry) and original. `modelPath` values use `procedural:<plan>`.
- Rapier is used for the player character controller against static obstacles. `ObstacleMap` is the fallback if Rapier fails to load, and it also handles creature collision.
- The CrazyGames docs host was unreachable from the dev environment. SDK v3 method names were cross-checked against the published `@adlad/plugin-crazygames` package and must be verified against the official docs before submission.

## Open questions
- Pushing to this repository is currently refused for this Claude session (GitHub App access). Work is committed locally on `claude/trusting-fermat-0cat9i`.
