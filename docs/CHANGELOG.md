# Changelog

## [1.2.0] – 2026-12-15 (playtest round 2: live-site audit on phone + desktop)
### Added
- **Creature levels follow the player.** Every creature spawns between *player level − 3* and *player level + 5*; elites spawn at +2..+6 and bosses at least +2. Health, attack, defense and XP scale from each world's native level. Creatures that fall more than 3 levels behind are promoted when you level up, and a new world spawns everything at your arriving level. "Lv N" tags appear above creatures you can't eat; boss bars show the level.
- **Cute → dangerous evolution look.** Each form's menace grows with its stage, through:
  - narrowed slit-pupil eyes under heavy angry brows;
  - a snarling jaw with fangs;
  - broader shoulders, war-paint markings and bigger claws;
  - shoulder spikes and extra horns;
  - glowing eyes and an aggressive lean.
  
  Predators, elites and bosses follow the same rules; prey stay cute.
- **Element lock.** Your element is permanent for the run. The evolution screen shows "🔥 Your path: Fire" and lists the other elements' forms as locked, and the HUD shows the element icon.
- **Giants trample small props.** Once the player's radius is 2.0 or more, small rocks and props no longer block movement; big rocks, trees, ponds and walls still do. This fixes Apex monsters getting wedged between rocks.
- **Back buttons:** a sticky "← Back" header in How to Play, Collection, Settings and World Select.
- **Loader:**
  - real progress with a percentage;
  - rotating tips;
  - waits for fonts and the first frame, then cross-fades;
  - a "taking longer than usual – Reload" hint after 15 s.

### Fixed
- **Notifications overlapped the HUD.** They now sit in their own lane below the HUD, or below the boss bar during boss fights, with at most 2 at a time on phones.
- The level-up banner showed the word **"null"**; the first evolution screen did too.
- **Congested phone screens:**
  - the HUD is now one compact card (name with element, HP, XP, a one-line evolve hint and a one-line mission);
  - the minimap moved to the right edge;
  - the menu monsters stand below the buttons;
  - evolution cards are compact with a sticky Evolve footer;
  - panels are full screen and opaque.
- **Scrolling on phones:** each panel has a single scroll container (no nested scroll areas), and the tabs row scrolls horizontally.
- **Slow start on Vercel:** the CrazyGames SDK now loads only on CrazyGames domains (or with `?sdk`), so other hosts no longer wait up to 4 s for it.
- No coaching tips during boss fights or over menus.

### Tests
- **88 unit tests:** creature levels (7), platform host detection (2), trampling, plus a real-Rapier physics test.
- **29 browser checks:** no "null" text, creatures within 3 levels of the player, and no overlap between notifications, minimap and HUD card on phones.
- Audited on Pixel 7 (412×915), 390×700, 360×740 and desktop 1280×720.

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
