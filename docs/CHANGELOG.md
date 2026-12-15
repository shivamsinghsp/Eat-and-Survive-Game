# Changelog

## [1.1.0] – 2026-12-15 (playtest feedback: progression, scrolling, catching, clarity)
### Fixed
- **Pages could not scroll.** A global touch handler blocked every scroll gesture, `touch-action: none` was set on the page body, and several panels had no scroll area. Now only the game canvas, joystick and action buttons block gestures. Every screen and modal scrolls (mouse wheel, touch, keyboard) and centres its content without clipping the top.
- **Prey could not be caught.** Several prey fled faster than the player (Mouse 5.2, Rabbit 5.6, Jerboa 6.5 vs Sprout 5.0). Now:
  - prey fleeing from the player are capped at 85% of the player's speed;
  - they tire after 2.5 s of running (slowed for 1.6 s);
  - they notice the player at 70% of their normal detection range;
  - the eat reach grew from 0.45 to 0.8.
- **The player could walk inside big creatures and bosses.** Added solid body collision for creatures that are too big to eat, split by mass (bosses are 4× heavier).
- Bosses healed 2%/s whenever the player stepped back. They now heal only after 8 s out of range, at 0.3%/s.

### Changed
- **Faster evolution:**
  - the XP curve for levels 6–20 is lower (level 12: 4,720 → 3,850 XP; level 20: 16,740 → 10,450);
  - boss XP is rescaled (600 / 1,100 / 1,600);
  - the evolution screen now **opens automatically** when a milestone is reached (except during boss fights).
  - Measured with the balance bot: level 5 in about 1.1–1.5 min (was 2.5–3.5), level 12 in about 5–6 min (was 9–18), Apex in about 9–11 min.
- Ice Titan: attack 46 → 40, HP 9,500 → 9,000, required level 16 → 17.

### Added (interface clarity)
- Solid, outlined, pulsing **green rings** on edible creatures and **red rings + "!" badge** on dangerous ones. The old additive rings were invisible on grass and snow.
- **Guide arrows** on the ground around the player: green points to the nearest food, red to the nearest threat.
- HUD line "🧬 Evolve: Lv 5 · N levels to go" / "Evolution ready!".
- An Edible/Danger legend above the minimap.
- **Coach tips** during the first 3 runs: moving, eating, danger, dash, ability, boss (EN/ES/FR).

### Tests
- +5 unit tests (catchability: flee speed below the player's, stamina, chase-and-catch for mouse and rabbit; solid bodies). **77 total.**
- Smoke test extended to 25 checks: guide arrow, rings, coach tip, evolution HUD hint, evolution auto-opens, collection scrolls in a short window (scripted and mouse wheel), Settings scrollable with Back reachable at 700×380, touch scrolling not blocked on mobile menus (390×700).
- Balance bot now sidesteps when blocked by obstacles (it was stalling against trees and skewing the measurements).

## [1.0.0] – 2026-12-15
### Features
- The complete game: 4 worlds (Green Forest, Burning Desert, Frozen Kingdom, Dragon's Land), 51 creatures, 4 bosses with telegraphed patterns, enrage and portals.
- Branching evolution: Sprout → 3 stage-1 → 6 stage-2 → 3 Apex forms, with a premium evolution screen and confirmation dialog.
- 13 data-driven abilities (AoE, cone, dash, blink) with status effects (burn, poison, stun, slow).
- Creature AI: reusable FSM, steering, spatial grid, ecosystem predation, territories.
- Eating, combat, growth, XP to level 20, regeneration, hazards (thorns, heat, quicksand, ice, snow, frost, lava).
- 17 missions, 16 achievements, collection (bestiary, evolutions, achievements) with 3D-rendered portraits.
- UI: main menu with a live 3D backdrop, world select, HUD with minimap, pause, death/victory, settings (volumes, quality, sensitivity, language EN/ES/FR, FPS), how to play.
- Desktop keyboard plus mobile virtual joystick and touch buttons; responsive layouts.
- Procedural original audio: 22 SFX plus generative music per world.
- Versioned LocalStorage saves with validation, migration (v1→v2), corruption backup, Continue; optional CloudSave through the SDK.
- CrazyGames SDK v3 adapter (works without the SDK), ads policy (rewarded revive, midgame between runs), happytime.
- Quality presets LOW/MEDIUM/HIGH/Auto.
- Tooling: Vitest suite (72 tests), browser smoke test, balance simulation bot, packaging script, marketing capture.

### Balancing (from the balance simulation)
- Prey flee multiplier 1.35 → 1.12 (prey were nearly uncatchable).
- World XP multipliers set to 1.6 / 1.4 / 1.3 / 1.2; boss XP no longer multiplied; mission rewards absolute.
- Boss HP: Forest Guardian 1,500, Desert Colossus 4,200, Ice Titan 9,500, Lava Dragon 15,000.
- Boss leash regeneration: 2%/s → 0.5%/s, and only after 3 s out of range.
- Forest boss requirement: level 8 → 9; Forest Guardian attack 22 → 18.
- Camera brought closer (height 15 → 12.5, distance 10.5 → 8.5).

### Bug fixes
- Toasts and banners no longer draw over the evolution screen.
- The "Evolution ready" toast is no longer shown while a chained evolution is in progress.
- Ability toasts after evolving show only for the current form and state.
- The menu logo is no longer clipped.
- Dragon's Land palette brightened.
- Hit flash softened for creatures.
- Simulation randomness is fully seeded: fixed a flaky determinism test.
- Bosses no longer heal out of reach when the player briefly retreats.
- Test scripts no longer leave preview servers running.

### Breaking changes
- Save format v2 (v1 prototype saves migrate automatically).

### Known issues
See `KNOWN_ISSUES.md`.
