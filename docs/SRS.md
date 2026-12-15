# Software Requirements Specification — Monster Evolution: Eat to Survive

Version 1.0.0 · IEEE-830-style structure · Every requirement is testable. **Verification methods:** **T** = automated test (Vitest), **S** = automated browser smoke test (`scripts/smoke-test.mjs`), **B** = automated balance simulation, **M** = manual inspection or test, **I** = code inspection.

## 1. Introduction
### 1.1 Purpose
This document defines the functional and non-functional requirements of the HTML5 3D game *Monster Evolution – Eat to Survive*. The game is intended for desktop and mobile browsers and for publication on CrazyGames.
### 1.2 Intended readers
Developers, QA, designers, and anyone publishing the game to a platform.

## 2. Scope
Single-player 3D survival/evolution game with:
- 4 worlds;
- 51 AI creatures;
- 13 player forms in a branching evolution tree;
- 13 abilities;
- missions, achievements, and a collection screen;
- LocalStorage persistence, with optional cloud save through the platform.

There is no mandatory backend. The game runs fully offline once loaded, without the CrazyGames SDK.

## 3. Definitions
| Term | Meaning |
|---|---|
| Size rating | Scalar size of an entity; collision radius = size × 0.5 |
| Edible | `eater.size ≥ target.size × 1.2`, target alive, in range, not a boss |
| Form | A player creature type (Sprout, Emberclaw, …) |
| Stage | Evolution depth: 0 Sprout, 1 (Lv 5), 2 (Lv 12), 3 Apex (Lv 20) |
| Run | One life of the player, from start until death or victory; may span several worlds |
| Session | One world instance (`GameSession`) |
| SDK | CrazyGames HTML5 SDK v3 |

## 4. Overall description
### 4.1 Product perspective
A static web application built with Vite: HTML, ES-module JavaScript, and WebGL through Three.js, with WASM physics through Rapier. It can be served from any static host or CDN path (relative `base`).
### 4.2 Product functions
Movement, eating, combat, growth, XP and levels, branching evolution, abilities, creature AI ecosystem, four worlds with hazards and bosses, missions, achievements, collection, settings, save/load, platform lifecycle, and ads.
### 4.3 Operating environment
Evergreen desktop browsers (Chrome, Edge, Firefox, Safari 15+) and mobile browsers (Android Chrome, iOS Safari 15+) with WebGL 1 or 2 and Web Audio.

## 5. User characteristics
Casual players aged 10 and up. No reading of instructions is required: controls are taught in context. Players may use a keyboard and mouse or a touch screen.

## 6. Functional requirements

### Movement & controls
| ID | Requirement | Verification |
|---|---|---|
| FR-001 | The player shall be able to move using WASD and arrow keys. | S |
| FR-002 | The player shall be able to move using a virtual joystick on touch devices. | S (presence), M |
| FR-003 | Movement shall accelerate and decelerate smoothly and rotate the monster toward its direction. | I, M |
| FR-004 | The player shall never move through solid obstacles or outside the world bounds. | T (`ai.test` bounds), I |
| FR-005 | Space shall trigger the current form's active ability; Shift shall trigger dash once unlocked at level 3. | T (`combat.test`), S |
| FR-006 | Escape (or P) shall pause and resume the game. | S |

### Eating & progression
| ID | Requirement | Verification |
|---|---|---|
| FR-010 | The player shall be able to consume eligible (smaller, in-range, alive, non-boss) creatures. | T (`eating.test`) |
| FR-011 | The system shall refuse to consume creatures that are too big, out of range, already consumed, or bosses. | T |
| FR-012 | The system shall award XP after successful consumption (creature XP × world multiplier). | T |
| FR-013 | A creature shall never award XP more than once. | T |
| FR-014 | Eating shall trigger animation, particles, sound, a floating XP number and HUD updates. | S, M |
| FR-015 | XP shall accumulate, and levels shall follow the configured thresholds up to level 20. | T (`progression.test`) |
| FR-016 | Player size shall grow gradually with XP and levels, capped at 5.5. | T |
| FR-017 | Creatures killed by the player in combat shall award their XP. | T |

### Evolution
| ID | Requirement | Verification |
|---|---|---|
| FR-020 | The system shall unlock evolution choices at levels 5, 12 and 20. | T (`evolution.test`) |
| FR-021 | Level 5 shall offer Emberclaw, Thornback and Shadowfang. | T |
| FR-022 | Level 12 shall offer the two advanced forms of the current branch. | T |
| FR-023 | Level 20 shall offer the branch's Apex form. | T |
| FR-024 | Invalid evolution choices shall be rejected. | T |
| FR-025 | Evolution shall update the real player entity: model, stats, size and collider, ability, passive. | T, S |
| FR-026 | Evolution selection shall require an explicit confirmation step. | S, M |
| FR-027 | Evolution history shall persist and be restored with Continue. | T (`lifecycle.test`) |

### Combat, abilities, survival
| ID | Requirement | Verification |
|---|---|---|
| FR-030 | Damage shall be reduced by defense and applied once per valid attack (invulnerability window). | T (`combat.test`) |
| FR-031 | Health shall regenerate after a delay without damage. | T |
| FR-032 | The player shall die at 0 HP, triggering the death screen with final level, creatures eaten, survival time, highest evolution and XP gained. | T, S |
| FR-033 | Abilities shall have cooldowns, ranges, damage and effects defined in data and executed by one reusable system. | T |
| FR-034 | Fire Burst, Poison Spikes and Shadow Dash shall work as specified. | T |
| FR-035 | Hazards shall apply damage or slow effects, and immunity passives shall prevent damage. | T, I |
| FR-036 | The player may revive once per run through an optional rewarded ad when available. | T (`lifecycle.test`), M |

### AI & world
| ID | Requirement | Verification |
|---|---|---|
| FR-040 | Prey shall detect larger threats and flee. | T (`ai.test`) |
| FR-041 | Predators shall identify valid prey (smaller creatures and similar-sized players) and chase them. | T |
| FR-042 | Predators shall stop chasing after the maximum chase time or when the target outgrows them. | T |
| FR-043 | Dead creatures shall be removed and respawned away from the player. | T |
| FR-044 | Elites shall defend and return to their territory. | T |
| FR-045 | Four worlds shall be implemented from shared systems and separate configuration data. | T (`data.test`), S |
| FR-046 | Worlds shall unlock by defeating the previous world's boss. | T (`lifecycle.test`) |
| FR-047 | Bosses shall have health bars, telegraphed attack patterns, encounter triggers and defeat rewards. | T, S |

### UI, meta & persistence
| ID | Requirement | Verification |
|---|---|---|
| FR-050 | The main menu shall start gameplay and offer Continue, World Select, Collection, How to Play, Settings and a Sound toggle. | S |
| FR-051 | The HUD shall show HP, XP, level, form name, evolution progress, ability cooldown, mission progress and a pause button. | S, M |
| FR-052 | The pause menu shall offer Resume, Restart, Settings and Main Menu, and freeze the simulation. | T, S |
| FR-053 | The collection shall show known and locked creatures, evolution branches, descriptions, abilities and discovery status. | S, M |
| FR-054 | Settings shall provide music volume, SFX volume, graphics quality, control sensitivity, language, FPS display, and reset with confirmation. | S, M |
| FR-055 | Missions shall track progress and award XP on completion. | T (indirect), M |
| FR-056 | Achievements shall unlock from statistics and persist. | I, M |
| FR-060 | Progress shall save to LocalStorage with a versioned schema. | T (`save.test`) |
| FR-061 | Invalid or corrupted save data shall be rejected safely and replaced by defaults (with a backup copy). | T |
| FR-062 | Older save versions shall be migrated. | T |
| FR-063 | Saves shall occur after important events only (debounced), never every frame. | I |
| FR-064 | Restart shall reset all run-specific state while keeping lifetime progression. | T |
| FR-065 | Every screen, panel and modal whose content exceeds the viewport shall be scrollable by mouse wheel and touch. | S |
| FR-066 | Prey fleeing from the player shall be slower than the player and shall tire, so that chasing succeeds. | T |
| FR-067 | Edible and dangerous creatures shall be clearly marked, and guide arrows shall point to the nearest food and threat. | S |
| FR-068 | The evolution screen shall open automatically when a milestone is reached (outside boss fights). | S |
| FR-069 | The player shall not pass through creatures that are too big to eat. | T |
| FR-070 | Creature levels shall follow the player (−3..+5; elites +2..+6; bosses ≥ +2), with stats and XP scaled; creatures falling more than 3 levels behind shall be promoted. | T (`levels.test`), S |
| FR-071 | The chosen element shall be permanent for the run; other elements' forms shall be shown as locked. | I, S (screenshot) |
| FR-072 | Evolved forms and dangerous creatures shall look progressively more menacing (menace 0–3). | M (screenshot review) |
| FR-073 | How to Play, Collection, Settings and World Select shall provide a visible Back button while scrolled. | S, M |
| FR-074 | Notifications shall not overlap the HUD, minimap or boss bar on phones. | S |
| FR-075 | The loading screen shall show real progress and only finish once fonts and the first frame are ready; the SDK shall load only on CrazyGames. | T (`platform.test`), S |

## 7. Non-functional requirements
| ID | Requirement | Verification |
|---|---|---|
| NFR-001 | Responsive controls: input is applied in the next fixed simulation step (≤ 16.7 ms). | I |
| NFR-002 | The game shall run without the CrazyGames SDK and recover gracefully if the SDK is missing, blocked or fails. | S (`?nosdk`), I |
| NFR-003 | Simulation shall be frame-rate independent (fixed 60 Hz step, at most 5 sub-steps per frame). | T, I |
| NFR-004 | Target 60 FPS on mid-range desktop GPUs; 30–60 FPS on mobile at LOW/MEDIUM quality. | M (not verified on real devices, see KNOWN_ISSUES) |
| NFR-005 | Initial download < 20 MB; total package < 100 MB. | Build (5.2 MB, 2.0 MB zipped) |
| NFR-006 | LOW/MEDIUM/HIGH presets shall control shadows, resolution, particles, draw distance (fog) and environment density. | I, M |
| NFR-007 | AI shall be throttled (about 5 Hz per creature, staggered; 3× slower beyond 70 units). | I |
| NFR-008 | No unbounded allocations: particles are capacity-capped, views pooled, DOM text pooled. | I |
| NFR-009 | No critical console errors during a full smoke run. | S |
| NFR-010 | Modular architecture: simulation runnable headless in Node. | T |
| NFR-011 | Data-driven content: adding a creature requires only data changes. | I, T (`data.test`) |
| NFR-012 | Accessible UI: keyboard-focusable buttons, visible focus ring, reduced-motion support, readable contrast. | M |
| NFR-013 | Audio shall respect autoplay policies and platform/ad mute. | I |

## 8. Interface requirements
- **User interface:** see `UI_UX_SPECIFICATION.md`.
- **Platform interface:** CrazyGames SDK v3 through `CrazyGamesAdapter`. Calls used: `init`, `game.loadingStart/Stop`, `game.gameplayStart/Stop`, `game.happytime`, `ad.requestAd`, `data.getItem/setItem`, `game.settings.muteAudio`, `game.addSettingsChangeListener`.
- **Storage interface:** `localStorage` key `monster-evolution-save`, with an in-memory fallback.

## 9. Hardware & software requirements
- **Development:** Node.js ≥ 18 (tested on 22), npm ≥ 9.
- **Runtime:** WebGL-capable GPU and browser, about 150 MB of RAM. No plugins.

## 10. System constraints
- No mandatory backend or database.
- Ads only through the platform SDK.
- All assets are original or OFL-licensed (fonts).
- The project must stay within CrazyGames technical limits, which must be re-verified before submission (see `CRAZYGAMES_DEPLOYMENT.md`).

## 11. Dependencies
| Package | Purpose | Licence |
|---|---|---|
| three | 3D rendering | MIT |
| @dimforge/rapier3d-compat | Physics | Apache-2.0 |
| @fontsource/baloo-2 | Font | OFL-1.1 |
| @fontsource/nunito | Font | OFL-1.1 |

Development-only dependencies: vite and vitest.

## 12. Acceptance criteria
1. All automated tests pass (`npm test`).
2. The production build succeeds (`npm run build`).
3. The browser smoke test passes with no console errors (`npm run smoke`).
4. The balance simulation completes the four-world campaign within 60 simulated minutes for at least 2 of 3 seeds (current: 23.0 and 19.5 min).
5. Every FR in this document maps to an implementation and a verification in `TRACEABILITY_MATRIX.md`.
