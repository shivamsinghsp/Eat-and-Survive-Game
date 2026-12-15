# Changelog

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
