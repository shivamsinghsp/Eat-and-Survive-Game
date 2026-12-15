# Technical Design

## 1. Class & module design (key contracts)

### GameSession (`core/GameSession.js`)
```js
new GameSession({ bus, worldId, meta, physics?, carry?, seed?, populate? })
update(dt, input)              // one fixed step
movePlayer(dx, dz)             // physics-aware, bounds-safe
teleportPlayer(x, z)           // walks back to the nearest free spot
spawnPickups(creature)
snapshot() → { worldId, level, xp, formId, evolutionHistory, time }
computeScore() → number
dispose()
// public members: player, creatures, foods, pickups, layout, runStats,
// combat, eating, progression, growth, evolution, abilities, ai,
// creatureManager, spawner, hazards, bossController, missions, controller
```

### GameManager (`core/GameManager.js`)
```js
startRun(worldId, { continueRun }) → boolean
update(dt) · pause() · resume() · openEvolution() · chooseEvolution(id) → {ok, reason?}
closeEvolution() · checkpoint(immediate) · travel(worldId) · revive() → boolean
restart() · toMenu() · resetProgress()
state: 'MENU'|'PLAYING'|'PAUSED'|'EVOLVING'|'DEAD'|'VICTORY'|'TRANSITION'
```

### Systems (selected)
| System | Main API |
|---|---|
| EatingSystem | `canEat(eater, target) → {ok, reason}`, `tryEat(player, c) → xp`, `consumeKill(player, c)`, `creatureEats(pred, prey)`, `static sizeAllows(a, b)` |
| CombatSystem | `damage(target, raw, source, {status, stun, knockback, melee, trueDamage, ignoreInvuln, slow})`, `kill`, `applyStatus`, `updateStatus`, `creatureAttackPlayer`, `updatePlayerBite`, `updateDashContact`, `updateRegen`, `static mitigate` |
| ProgressionSystem | `addXp(amount, source)`, `restore(level, xp)`, `refreshGrowth()`, `static levelForXp`, `static levelProgress` |
| EvolutionSystem | `getChoices()`, `isAvailable()`, `checkAvailable()`, `evolve(formId)`, `replayHistory(history)` |
| AbilitySystem | `canUse(player, id)`, `use(id)`, `cooldownFraction(player, id)`, `update(dt)` |
| CreatureAI | `attach(c)`, `think(c)`, `findThreat(c)`, `findPrey(c)`, `findFood(c)`, `static outsizes`, `static hostileToPlayer` |
| SpawnManager | `populate()`, `spawn(def, at?)`, `spawnElite(t)`, `findSpawnPoint(r)`, `onRemoved(c)`, `update(dt)` |
| BossController | `update(dt)`, `awaken()`, `onBossDefeated(b)`; members: `boss`, `projectiles`, `portal`, `defeated` |

## 2. Event architecture
Synchronous publish/subscribe (`EventBus.on/once/off/emit`). Listener errors are caught and logged, so one faulty subscriber cannot break the simulation. All events are listed with their payloads in `API_AND_EVENT_SPECIFICATION.md`.

## 3. Update loop
`GameLoop` uses a fixed simulation step of 1/60 s with an accumulator. Each frame:
1. Clamp the frame delta to 0.25 s.
2. Run up to 5 simulation steps. If the step budget is exhausted, drop the remaining accumulator to avoid a spiral of death.
3. Render once with the variable frame delta.
4. Measure FPS over a 0.5 s window.

`GameSession.update(dt)` order:
1. Rebuild the spatial grid.
2. Player controller: status, input, dash or ability trigger, velocity, Rapier move.
3. Ability cooldowns and dash timer; dash contact damage.
4. Creature manager: status, death timers and removal, throttled AI think, state update, integration.
5. Boss controller: projectiles, portal, encounter trigger, patterns.
6. Rebuild the grid. Player bite. Eating (creatures and food). Regeneration. Hazards. Growth (visual and collider). Spawner. Missions. Pickups. Discovery.

## 4. Physics update sequence
`PlayerController` → `GameSession.movePlayer(dx, dz)`:
1. `PhysicsWorld.movePlayer`: `computeColliderMovement`, `setTranslation`, `world.step()`.
2. `ObstacleMap.resolveCircle`: the safety net and bounds guarantee.
3. Re-sync the Rapier body if the safety net moved the player.

Creatures move with `CreatureManager.integrate`: steering, velocity damping, position, then `resolveCircle`.

## 5. Entity lifecycle
```mermaid
stateDiagram-v2
  [*] --> Spawned: SpawnManager.spawn → CreatureManager.add (CREATURE_SPAWNED → view from pool)
  Spawned --> Alive
  Alive --> Dead: eaten / killed (alive=false, FSM DEAD, death anim)
  Dead --> Removed: deathTimer ≥ 0.7 s (CREATURE_REMOVED → view returned to pool)
  Removed --> RespawnQueued: SpawnManager.onRemoved (2–5 s; elites 45 s; bosses and summons never)
  RespawnQueued --> Spawned
```

## 6. State management
* **Run state** lives in `GameSession` (player, creatures, runStats).
* **Lifetime state** is `SaveManager.data` (meta), shared by reference with `GameManager`, `MissionSystem` and `AchievementSystem`.
* **UI state** is derived and never authoritative.

## 7. Resource management
* **Geometries and materials:** global caches (`Materials.js`) that live as long as the app. They are small and bounded by content.
* **Per-world resources:** the ground mesh and instanced meshes are disposed on world change (`buildEnvironment().dispose`, including wind materials). Ambient particles are disposed too.
* **Creature views:** pooled per species, at most 12 per species. Pools are drained, and cloned flash materials disposed, on world change.
* **Particles and floating text:** fixed-capacity ring buffer and pooled DOM nodes, capped at 40 active.
* **Portraits:** one 192 px offscreen renderer with a data-URL cache.

## 8. Error handling
| Failure | Handling |
|---|---|
| No WebGL | `main.js` shows a friendly fatal screen with a Reload button |
| Init exception | Fatal screen (stack trace in dev builds only) |
| Rapier init fails | `PhysicsWorld.ready = false` → ObstacleMap fallback |
| SDK missing, blocked or timing out (4 s) | Adapter stays unavailable; every platform call becomes a no-op; ads resolve `{shown:false}` |
| Ad error or hang | `requestAd` resolves on error, with a 90 s safety timeout; the game is never blocked |
| Corrupted or invalid save | Backup copy, defaults, sanitisation, migration |
| localStorage unavailable | In-memory fallback (`LocalSave.persistent=false`) |
| Audio blocked by autoplay policy | Lazy context creation on first gesture; music queued |
| Tab hidden or window blur | Auto-pause, save flush, audio suspend |
| WebGL context lost | Rendering skipped until restored |
| GLB model load fails | `AssetManager` falls back to the procedural model and logs the error |
| Uncaught errors and rejections | Logged through global handlers |

## 9. Configuration management
* **Gameplay:** `data/*.js`.
* **Build:** `vite.config.js` (relative base, manual chunks for three and rapier).
* **Runtime query parameters:** `?nosdk` disables the SDK; `?debug` exposes `window.__game`.
* **Environment variable:** `VITE_DISABLE_SDK=true` disables the SDK at build time.
