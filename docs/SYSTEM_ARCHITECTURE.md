# System Architecture

## 1. Overview

The game is split into a **headless simulation** and a **presentation layer**:

* **Simulation:** `core/GameSession.js` plus `systems/*`, `entities/*`, `ai/*` and `data/*`. It runs in Node for tests.
* **Presentation:** rendering, UI, audio and input.

The two sides communicate through a synchronous **EventBus**, and the presentation layer reads entity state every frame. A composition root (`core/Game.js`) wires everything together. `core/GameManager.js` owns the lifecycle state machine.

```mermaid
flowchart TB
  subgraph Browser
    main[main.js] --> Game
    Game[core/Game.js<br/>composition root]
    Game --> GM[core/GameManager.js<br/>lifecycle FSM]
    Game --> R[engine/Renderer + Camera + Lighting]
    Game --> SM[core/SceneManager<br/>EnvironmentBuilder]
    Game --> VM[render/ViewManager<br/>CreatureFactory + Animator]
    Game --> FX[effects/Particles, EvolutionEffects, DamageEffects]
    Game --> UI[ui/UIManager + screens]
    Game --> IN[controls/InputManager]
    Game --> AU[audio/AudioManager]
    Game --> SV[save/SaveManager]
    Game --> PF[platform/CrazyGamesAdapter + AdsManager]
    GM --> GS[core/GameSession<br/>headless simulation]
    GS --> SYS[systems/*]
    GS --> PH[engine/PhysicsWorld - Rapier]
    SYS --> DATA[(data/*.js)]
  end
  BUS((EventBus)) -.events.-> UI & AU & FX & VM & SV & PF
  GS -. emits .-> BUS
```

## 2. Component architecture

| Layer | Modules | Responsibility |
|---|---|---|
| Core | `Game`, `GameManager`, `GameSession`, `GameLoop`, `EventBus`, `Events`, `SceneManager`, `AssetManager`, `I18n` | Boot, lifecycle, fixed-step loop, messaging, scene ownership, assets, translation |
| Engine | `Renderer`, `Camera` (CameraRig), `Lighting`, `PhysicsWorld`, `CollisionManager` (ObstacleMap), `Quality` | WebGL, camera follow and zoom, lights and shadows, Rapier character controller, fallback collision, quality presets |
| Entities | `Entity`, `Player`, `Creature`, `Boss`, `Food`, `Pickup` | Pure gameplay state (no Three.js scene objects) |
| Systems | `PlayerController`, `CreatureManager`, `CreatureAI`, `EatingSystem`, `CombatSystem`, `GrowthSystem`, `ProgressionSystem`, `EvolutionSystem`, `AbilitySystem`, `WorldManager`, `SpawnManager`, `HazardSystem`, `BossController`, `MissionSystem`, `AchievementSystem` | Gameplay rules |
| AI | `StateMachine`, `Steering`, `Navigation` (SpatialGrid) | Reusable AI building blocks |
| Data | `creatures`, `evolutions`, `abilities`, `worlds`, `missions`, `achievements`, `balance`, `strings` | All content and tuning |
| Render | `Materials`, `CreatureFactory`, `CreatureAnimator`, `EnvironmentBuilder`, `ViewManager`, `Portraits` | Procedural models, animation, environment, entity views, UI portraits |
| Effects | `ParticleManager`, `AmbientParticles`, `EvolutionEffects`, `DamageEffects` | VFX |
| UI | `UIManager`, `MainMenu`, `GameHUD`, `EvolutionScreen`, `PauseMenu`, `DeathScreen`, `SettingsScreen`, `CollectionScreen`, `HowToPlay`, `ConfirmDialog`, `Toasts`, `dom` | DOM UI |
| Controls | `InputManager`, `KeyboardInput`, `TouchInput`, `VirtualJoystick` | Input |
| Audio | `AudioManager` | Procedural SFX and music |
| Save | `SaveManager`, `LocalSave`, `CloudSave`, `schema` | Persistence, validation, migration |
| Platform | `CrazyGamesAdapter`, `AdsManager`, `PlatformEvents` | SDK isolation, ad policy, lifecycle bridge |

## 3. Dependency rules

* `data/*` imports nothing except other data modules.
* `systems/*`, `entities/*`, `ai/*` and `core/GameSession.js` may import `data`, `utils`, `core/Events` and the `three` math classes only. They never import the renderer, the DOM or audio. This is what makes the simulation runnable in Node.
* `render/*`, `effects/*` and `ui/*` read simulation state but never mutate gameplay state. Gameplay changes from the UI go through `Game` → `GameManager` methods.
* `platform/*` is only called from `Game`, `GameManager` (gameplayStart/Stop) and `CloudSave`.

## 4. Data flow

```mermaid
sequenceDiagram
  participant In as InputManager
  participant G as Game.update
  participant GM as GameManager
  participant S as GameSession
  participant Sys as Systems
  participant Bus as EventBus
  participant P as Presentation
  In->>G: poll() → {x,z,ability,dash} + meta actions
  G->>GM: update(dt) (fixed 1/60)
  GM->>S: update(dt, input)
  S->>Sys: controller → abilities → creatures → boss → bite → eat → regen → hazards → growth → spawn → missions
  Sys->>Bus: CREATURE_EATEN, XP_GAINED, LEVEL_UP …
  Bus->>P: VFX, SFX, toasts, saves
  G->>P: render(dt): camera, views, particles, HUD
```

## 5. Game lifecycle

```mermaid
stateDiagram-v2
  [*] --> BOOT
  BOOT --> MENU: init complete
  MENU --> PLAYING: startRun / continue
  PLAYING --> PAUSED: Esc / blur / tab hidden / ad
  PAUSED --> PLAYING: resume
  PLAYING --> EVOLVING: E / Evolve button / later-world start
  EVOLVING --> PLAYING: confirm / later
  PLAYING --> TRANSITION: portal entered
  TRANSITION --> PLAYING: next world loaded
  PLAYING --> DEAD: HP 0
  DEAD --> PLAYING: revive (rewarded) / restart
  PLAYING --> VICTORY: Lava Dragon defeated
  DEAD --> MENU
  VICTORY --> MENU
  PAUSED --> MENU
```

## 6. Rendering architecture

* **One `THREE.Scene`:**
  * environment group: instanced props, ground mesh, ponds, hazards, arena;
  * entity root: creature, player, food, pickup, projectile and telegraph views;
  * particle `Points`, ambient particles and effect meshes.
* **Materials:** cached toon materials and geometries (`Materials.js`). Per-view material clones exist only for the hit flash.
* **Draw-call control:**
  * all scenery is instanced, at one draw call per prop part per world;
  * particles are drawn in one call;
  * food is drawn in two instanced calls;
  * creature views are pooled per species.
* **Shadows:** a single directional light whose shadow frustum follows the camera target and scales with zoom. Shadows are disabled at LOW. A cheap blob shadow under every creature is always on.
* **Camera:** `CameraRig`, a perspective camera with a top-down angle, smooth exponential follow with look-ahead, size-based zoom, clamping to world bounds, shake, a wider FOV in portrait, and a menu orbit.

## 7. Physics architecture

* **Rapier** (`PhysicsWorld`) holds static cylinder colliders for colliding props and ponds, four boundary walls, and one kinematic player body driven by Rapier's `KinematicCharacterController`, which handles sliding along obstacles. The collider is rebuilt when the player grows.
* **Creatures** do not use Rapier. They use `ObstacleMap.resolveCircle`, a grid-accelerated circle push-out, plus steering-based avoidance. This is O(nearby) and allocation-free.
* **Fallback:** if Rapier fails to initialise, the player also uses `ObstacleMap`. Gameplay is identical apart from slightly less smooth sliding.
* After the Rapier move, `GameSession.movePlayer` always runs the `ObstacleMap` resolve as a safety net, which guarantees the bounds.

## 8. AI architecture

See `AI_AND_CREATURE_BEHAVIOR.md`. In summary:

* `CreatureAI` builds one shared state table. Each creature owns a `StateMachine` instance.
* `think()` runs at about 5 Hz, staggered across creatures, and slows to a third of that when the creature is more than 70 units from the player. It handles perception through `SpatialGrid` queries and state transitions.
* `update()` runs every step and only sets a desired direction and speed fraction. `CreatureManager.integrate` applies steering (separation, obstacle avoidance, containment), damping, collision and heading.

## 9. UI architecture

* The DOM overlay `#ui` sits above the canvas. Each screen is a class with `show/hide` (or `open/close`) and builds its own DOM.
* `UIManager` reacts to `STATE_CHANGED` and gameplay events.
* The HUD diffs values (`_set`), so only changed values touch the DOM. The minimap redraws at 5 Hz.
* `#ui[data-state]` drives state-specific CSS, for example hiding toasts during evolution.

## 10. Platform architecture

```mermaid
flowchart LR
  Game -- init/loading --> CGA[CrazyGamesAdapter]
  GameManager -- gameplayStart/Stop --> CGA
  PlatformEvents -- happytime --> CGA
  AdsManager -- requestAd midgame/rewarded --> CGA
  CloudSave -- data.getItem/setItem --> CGA
  CGA -- dynamic script load, 4 s timeout --> SDK[(CrazyGames SDK v3)]
  CGA -. failure .-> Standalone[standalone mode: every call is a no-op]
```
