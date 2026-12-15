# Monster Evolution – Eat to Survive

**Eat. Grow. Evolve. Dominate.** This is the official Monster Game: a 3D creature-evolution survival game for HTML5 browsers (desktop and mobile), built with Three.js, Rapier and Vite, and prepared for CrazyGames.

![cover](marketing/cover-landscape-1920x1080.png)

## Overview
You start as **Sprout**, a tiny monster in a living ecosystem. You eat creatures smaller than you, avoid (or fight) bigger ones and grow with every bite. At levels **5, 12 and 20** you evolve along a branching tree: Emberclaw, Thornback or Shadowfang, then 6 advanced forms, then 3 Apex monsters. You beat the bosses of the **Green Forest, Burning Desert, Frozen Kingdom and Dragon's Land** to become the Apex Predator.

Documentation is in [`docs/`](docs). Start with [`PROJECT_OVERVIEW`](docs/PROJECT_OVERVIEW.md), the [`GDD`](docs/GDD.md) and the [`FINAL_HANDOVER`](docs/FINAL_HANDOVER.md).

## Prerequisites
* Node.js ≥ 18 (developed on 22) and npm ≥ 9
* For `npm run smoke` and the marketing captures: Playwright with Chromium (`npm i -D playwright && npx playwright install chromium` if it is not available globally)

## Installation
```bash
npm ci        # or: npm install
```

## Development
```bash
npm run dev   # http://localhost:5173
```
Useful query parameters:
* `?nosdk`: skip the CrazyGames SDK.
* `?debug`: exposes `window.__game`.
* `?cover`: logo-only menu, used for cover art.

Press **F3** in game to toggle the FPS / draw-call overlay.

## Production build
```bash
npm run build     # → dist/
npm run preview   # serve dist/ locally
npm run package   # build + monster-evolution-crazygames-build.zip
```

## Testing
```bash
npm test                  # 72 Vitest unit/integration tests (headless simulation)
npm run test:watch
npm run build && npm run smoke   # headless-Chromium smoke test of the real build (16 checks)
npm run balance -- forest 45 1   # bot plays the real simulation, reports pacing
```

## Project structure
```
src/
  main.js              boot, loading screen, fatal errors
  core/                Game (composition root), GameManager (lifecycle FSM), GameSession (headless simulation),
                       GameLoop (fixed 60 Hz), EventBus/Events, SceneManager, AssetManager, I18n
  engine/              Renderer, CameraRig, Lighting, PhysicsWorld (Rapier), CollisionManager (ObstacleMap), Quality
  entities/            Entity, Player, Creature, Boss, Food, Pickup
  systems/             PlayerController, CreatureManager, CreatureAI, EatingSystem, CombatSystem, GrowthSystem,
                       ProgressionSystem, EvolutionSystem, AbilitySystem, WorldManager, SpawnManager, HazardSystem,
                       BossController, MissionSystem, AchievementSystem
  ai/                  StateMachine, Steering, Navigation (SpatialGrid)
  data/                creatures, evolutions, abilities, worlds, missions, achievements, balance, strings
  render/              Materials, CreatureFactory (procedural models), CreatureAnimator, EnvironmentBuilder,
                       ViewManager, Portraits
  effects/             ParticleManager (+ambient), EvolutionEffects, DamageEffects
  ui/                  UIManager, MainMenu, GameHUD, EvolutionScreen, PauseMenu, DeathScreen, SettingsScreen,
                       CollectionScreen, HowToPlay, ConfirmDialog, Toasts, dom
  controls/            InputManager, KeyboardInput, TouchInput, VirtualJoystick
  audio/               AudioManager (procedural SFX + generative music)
  save/                SaveManager, LocalSave, CloudSave, schema (validation + migration)
  platform/            CrazyGamesAdapter, AdsManager, PlatformEvents
  styles/              main.css, menu.css, hud.css, responsive.css
  utils/               MathUtils, ObjectPool, Random, Constants
tests/                 Vitest suites (eating, evolution, progression, save, ai, lifecycle, combat, data)
scripts/               smoke-test, balance-sim, package-zip, capture-marketing, gen-doc-tables
docs/                  design, requirements, architecture, QA, deployment, handover
marketing/             covers and screenshots captured from the real build
public/assets/icons/   favicon
```

## Controls
| Action | Desktop | Mobile |
|---|---|---|
| Move | WASD / arrow keys | Drag on the left half of the screen |
| Ability | Space | Big round button (bottom-right) |
| Dash (level 3+) | Shift | Small round button |
| Evolve (when ready) | E | Evolve button |
| Pause | Esc / P | ❚❚ button |

## Asset management
All creatures, props, effects and portraits are **procedural and original**, generated from data descriptors in `src/data`. All audio is synthesised at runtime. The only third-party assets are the OFL fonts. See [`docs/ASSET_CATALOG.md`](docs/ASSET_CATALOG.md).

To add a creature, add an entry to `src/data/creatures.js` and reference it in a world's `spawnTable` in `src/data/worlds.js`. No engine changes are needed. Then run `npm run docs:tables` to refresh the generated data tables.

## Deployment
See [`docs/CRAZYGAMES_DEPLOYMENT.md`](docs/CRAZYGAMES_DEPLOYMENT.md). `npm run package` creates `monster-evolution-crazygames-build.zip` with `index.html` at its root. The build uses relative paths and works from any static host or sub-folder.

## Troubleshooting
| Problem | Fix |
|---|---|
| Black screen or "could not start 3D graphics" | Enable hardware acceleration and WebGL in the browser; update the browser |
| No sound | Click or tap once (browsers block audio until a gesture); check the Sound toggle and volumes in Settings |
| Low FPS | Settings → Graphics quality → Low |
| Corrupted progress | The game backs up the bad save and starts fresh automatically; Settings → Reset progress clears everything |
| `npm run smoke` cannot find Playwright | Install it: `npm i -D playwright && npx playwright install chromium` |
| Port already in use for preview | Stop other `vite preview` processes |
