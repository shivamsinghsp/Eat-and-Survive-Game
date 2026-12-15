# Traceability Matrix

| Req | Implementation | Verification |
|---|---|---|
| FR-001 | `controls/KeyboardInput.js`, `systems/PlayerController.js` | smoke: "player moves with keyboard" |
| FR-002 | `controls/VirtualJoystick.js`, `controls/TouchInput.js` | smoke: "touch joystick present"; manual |
| FR-003 | `PlayerController.update` (damping, rotateTowards) | inspection |
| FR-004 | `engine/PhysicsWorld.js`, `engine/CollisionManager.js#resolveCircle`, `GameSession.movePlayer` | `ai.test` bounds; inspection |
| FR-005 | `AbilitySystem.use`, `InputManager.poll` | `combat.test` (abilities); smoke "ability used" |
| FR-006 | `Game.update` (pause action), `GameManager.pause/resume` | smoke "pause works"; `lifecycle.test` |
| FR-010–013 | `systems/EatingSystem.js` | `eating.test.js` (9 tests) |
| FR-014 | `Game._bindPresentation` (CREATURE_EATEN), `CreatureAnimator` (eat) | smoke; manual |
| FR-015–016 | `ProgressionSystem`, `Player.updateSize`, `GrowthSystem` | `progression.test.js` |
| FR-017 | `CombatSystem.kill` → `EatingSystem.consumeKill` | `eating.test` "killed in combat" |
| FR-020–025 | `EvolutionSystem`, `Player.applyForm`, `ViewManager.rebuildPlayer` | `evolution.test.js`; smoke "evolution applied" |
| FR-026 | `EvolutionScreen.confirm` → `ConfirmDialog` | smoke clicks the confirm dialog |
| FR-027 | `GameSession.snapshot`, `EvolutionSystem.replayHistory`, `schema.validateRun` | `lifecycle.test` "continue restores"; `save.test` |
| FR-030–031 | `CombatSystem.damage`, `updateRegen` | `combat.test.js` |
| FR-032 | `CombatSystem.damage` → PLAYER_DIED → `GameManager._onDeath` → `DeathScreen` | `lifecycle.test`; smoke "death screen" |
| FR-033–034 | `data/abilities.js`, `AbilitySystem` | `combat.test` AbilitySystem suite |
| FR-035 | `HazardSystem`, passive `hazardImmune` | `combat.test` hazards |
| FR-036 | `GameManager.revive`, `Game.reviveWithAd`, `AdsManager.rewarded` | `lifecycle.test` revive |
| FR-040–044 | `systems/CreatureAI.js`, `ai/StateMachine.js`, `CreatureManager`, `SpawnManager` | `ai.test.js` |
| FR-045 | `data/worlds.js`, `WorldManager.generateLayout`, `EnvironmentBuilder` | `data.test`; smoke "world X loads" |
| FR-046 | `GameManager._onBossDefeated`, `BossController.onBossDefeated` | `lifecycle.test` boss/portal |
| FR-047 | `BossController`, `ViewManager._updateTelegraph`, `GameHUD` boss bar | smoke "boss awakens"; `lifecycle.test` |
| FR-050 | `ui/MainMenu.js` | smoke |
| FR-051 | `ui/GameHUD.js` | smoke screenshots; manual |
| FR-052 | `ui/PauseMenu.js`, `GameManager.pause` | `lifecycle.test` pause; smoke |
| FR-053 | `ui/CollectionScreen.js`, `render/Portraits.js` | smoke screenshot |
| FR-054 | `ui/SettingsScreen.js`, `Game.applySettings` | smoke screenshot; manual |
| FR-055 | `systems/MissionSystem.js` | `progression.test` (mission XP observed), manual |
| FR-056 | `systems/AchievementSystem.js` | manual (toast observed in smoke screenshots) |
| FR-060–063 | `save/SaveManager.js`, `save/schema.js`, `save/LocalSave.js` | `save.test.js` |
| FR-064 | `GameManager.restart` | `lifecycle.test` "restart resets" |
| NFR-002 | `platform/CrazyGamesAdapter.js` (timeout, try/catch, never-reject ads) | smoke with `?nosdk`; sandbox run where the SDK host is unreachable |
| NFR-003 | `core/GameLoop.js` | `ai.test` fixed-step consistency |
| NFR-005 | `vite.config.js`, `scripts/package-zip.mjs` | package script output |
| NFR-008 | `ParticleManager` (ring buffer), `KeyedPool`, `DamageEffects` pool | inspection |
| NFR-010 | `core/GameSession.js` (no DOM/three renderer imports) | all Vitest suites run in Node |
| NFR-011 | `data/*.js` | `data.test.js` |
| FR-065 | `styles/main.css` (scrollable `.screen`/`.modal`), `controls/TouchInput.js` (gesture blocking limited to gameplay surfaces) | smoke: collection/settings/mobile scroll checks |
| FR-066 | `CreatureAI.fleeSpeedFrac`, `BALANCE.ai.fleeCapVsPlayer/fleeStamina/playerNoticeFactor` | `ai.test` Catchability suite |
| FR-067 | `ViewManager` (indicator rings, danger badge, `_updateGuides`), `GameHUD` (legend, coach) | smoke: arrow/rings/coach checks |
| FR-068 | `Game._bindPresentation` (EVOLUTION_AVAILABLE → `openEvolution`) | smoke: "evolution screen opens automatically" |
| FR-069 | `GameSession._resolveBodies` | `combat.test` Solid bodies suite |
| FR-070 | `Creature.applyLevel`, `SpawnManager.levelFor/onPlayerLevelUp`, `BossController.awaken`, `ViewManager` level tags | `levels.test.js`; smoke "creatures keep within 3 levels" |
| FR-071 | `EvolutionScreen` (path badge + locked forms), `GameHUD` element icon | smoke evolution flow; screenshots |
| FR-072 | `CreatureFactory` (`menaceDesc`, `addMenaceEye`, snarl mouth, shoulders), `data/*` menace | portrait line-up review |
| FR-073 | `ui/dom.panelHeader`, HowToPlay/Collection/Settings/MainMenu | smoke settings/collection; screenshots |
| FR-074 | `styles/hud.css`, `styles/responsive.css` (toasts lane, phone HUD) | smoke "mobile HUD: notifications/minimap do not overlap" |
| FR-075 | `main.js` loader, `Game.init`, `isCrazyGamesHost` | `platform.test.js`; audit (ready in about 0.9 s) |
