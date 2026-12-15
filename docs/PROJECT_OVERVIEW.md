# Project Overview — Monster Evolution: Eat to Survive

## Introduction
*Monster Evolution – Eat to Survive* is a polished 3D creature-evolution survival game for HTML5 browsers, built for publication on CrazyGames. You start as Sprout, a tiny monster, eat your way up the food chain through four worlds, choose a branching evolution path and become an Apex Predator.

## Vision
A game where the first five seconds are obvious (eat the small things) and every minute after that adds something new: a bigger body, a new power, a scarier enemy, a new world. It should be cute enough to invite anyone in and deep enough to bring them back.

## Objectives
1. Deliver a complete, stable, replayable game loop: eat → grow → evolve → defeat bosses → new worlds.
2. Make evolution choices meaningful, with three elemental playstyles, six advanced forms and three Apex forms.
3. Run smoothly in desktop and mobile browsers with a small download.
4. Integrate cleanly with CrazyGames while staying fully playable without the SDK.

## Target platform
HTML5: desktop browsers (Chrome, Edge, Firefox, Safari) and mobile browsers (Android Chrome, iOS Safari). Distributed on CrazyGames.

## Genre
3D survival · arcade · creature evolution · action · casual simulation.

## Main features
* A living ecosystem of 51 creatures (prey, foragers, neutrals, predators, elites, bosses), driven by a finite-state-machine AI.
* Eating, combat, growth, 20 levels and smooth size growth with camera zoom.
* A 13-form branching evolution tree with unique models, stats, active abilities and passives.
* Four worlds with hazards, an elite territory each, a boss arena and portals.
* Missions, achievements, collection, high score and Continue.
* Procedural original 3D art, animation and audio.
* Keyboard and touch controls, quality presets, three languages.
* Versioned saves with validation and migration; CrazyGames SDK adapter.

## Technology stack
| Layer | Technology |
|---|---|
| Language | JavaScript (ES modules) |
| Rendering | Three.js 0.187 (WebGL, toon materials, instancing) |
| Physics | Rapier 3D compat 0.21 (WASM), character controller |
| Build | Vite 8 |
| Tests | Vitest 5 (unit/integration), Playwright Chromium (smoke) |
| Persistence | LocalStorage, plus the CrazyGames data module (optional) |
| Platform | CrazyGames HTML5 SDK v3 via an adapter |
| Fonts | Baloo 2, Nunito (OFL) |

## Scope
**In scope:** everything listed above.

**Out of scope for 1.0:**
* multiplayer;
* accounts and leaderboards;
* hand-authored GLB art (the pipeline is supported);
* in-app purchases.

## Success criteria
* All automated tests and the browser smoke test pass with no console errors (✅ achieved).
* Production package under 20 MB initial and 100 MB total (✅ 5.16 MB).
* A full four-world clear is possible in a single run (✅ the balance bot clears all four worlds in about 20–25 simulated minutes; humans are expected to take 30–45).
* 60 FPS on mid-range desktops and 30+ FPS on mid-range phones (⏳ to be measured on real devices, KI-002).
* Accepted by CrazyGames QA (⏳ after verifying the requirements, KI-001).
