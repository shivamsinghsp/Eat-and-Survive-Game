# Testing & QA

## 1. How to run
```bash
npm test                      # Vitest – unit + integration (Node, headless simulation)
npm run build && npm run smoke  # Browser smoke test (headless Chromium, production build)
node scripts/balance-sim.mjs forest 45 2   # Balance simulation (bot plays the real game)
```

## 2. Automated test inventory (Vitest — 88 tests in 11 files)
| File | Tests | Covers |
|---|---|---|
| `tests/eating.test.js` | 9 | size ratio rule; smaller creature eaten with correct XP; larger refused; out of range refused; duplicate prevention (XP once); bosses inedible; automatic eating in the update loop; combat kills award XP once; AI predator eats AI prey without awarding player XP |
| `tests/progression.test.js` | 6 | thresholds through level 20 and the design values; XP accumulation and level-up events; `levelForXp` consistency; stats scale and stay in limits; gradual growth and the radius formula; invalid XP ignored |
| `tests/evolution.test.js` | 8 | no evolution before 5; level 5 choices; invalid choice rejected; the real player entity is updated (form, ability, stats, size, radius, HP, event); level-12 choices for all 3 branches; all 3 Apex paths with inherited passive; history replays onto a fresh player; tree/data integrity |
| `tests/ai.test.js` | 13 | StateMachine enter/exit/time; prey detects a threat and flees (distance increases); predators pick valid prey; chase timeout → RECOVER; chase abandoned when the player outgrows the predator; predators damage the player; dead creatures removed and event emitted; elites return to territory; 30 s populated simulation stays in bounds; deterministic fixed-step behaviour; catchability (flee speed below the player's, stamina, chase-and-catch) |
| `tests/save.test.js` | 9 | default save; round-trip persistence; corrupted JSON → backup + defaults; field sanitisation (tampering); impossible evolution chains rejected; v1 → v2 migration; localStorage unavailable → memory fallback; reset keeps settings; default save is a fixed point of the sanitiser |
| `tests/lifecycle.test.js` | 10 | menu → playing (+ platform gameplayStart); locked worlds refused; pause freezes the simulation and resume restores it (+ gameplayStop/Start); death → DEAD + summary + save; restart resets run state while keeping lifetime unlocks; evolution pauses and applies; Continue after reload; later-world start offers chained evolutions; boss defeat unlocks the next world + portal carries the run; revive once per run |
| `tests/combat.test.js` | 15 | defense mitigation; melee damage once per invulnerability window; regen delay; burn DoT and expiry; player bite and aggro; single death event; lava hazard damage; Fire Burst and Poison Spikes (damage, status, cooldown, recovery); Shadow Dash (movement, damage reduction, contact damage); ability lock rules; ability data fields; solid bodies (no walking through big creatures; edible ones still eaten) |
| `tests/levels.test.js` | 7 | level range around the player (−3..+5), stat/XP scaling and clamping, populated world and elite levels, travel to a new world, levelled XP when eating, boss levels, promotion on level-up |
| `tests/platform.test.js` | 2 | SDK loads only on CrazyGames domains/iframes or with `?sdk` |
| `tests/physics.test.js` | 1 | real Rapier: player blocked by obstacles; giants trample small props but not big ones |
| `tests/data.test.js` | 8 | required creature fields; no broken model references; spawn tables match world availability; world unlock chain; Sprout has enough starter prey; deterministic in-bounds layouts with a clear spawn; unique mission and achievement ids; translation key parity |

## 3. Browser smoke test (`scripts/smoke-test.mjs`)
It runs the **production build** in headless Chromium (SwiftShader WebGL) and performs the following core checks (16 in 1.0.0):
1. main menu visible;
2. Play → world select → gameplay;
3. keyboard movement;
4. eating awards XP;
5. E opens the evolution screen;
6. selecting a card and confirming the dialog evolves the player to Emberclaw;
7. Space uses Fire Burst;
8. Esc pauses and Resume works;
9. levelling and entering the arena awakens the Forest Guardian;
10. death screen;
11. restart resets to level 1;
12–14. Desert, Ice and Dragon worlds load;
15. a mobile context (844×390, touch) shows the joystick;
16. **no console errors or page errors** across the whole run.

Added in 1.1.0 (9 more checks, 25 total):
* the guide arrow, edible/danger rings, coach tip and the HUD evolution hint are visible;
* the evolution screen opens automatically at level 5;
* the collection scrolls in a 1100×520 window (scripted scroll and mouse wheel);
* Settings is scrollable at 700×380 and its Back button can be reached;
* on a 390×700 touch phone, menu touch-moves are not prevented and no ancestor has `touch-action: none`.

Added in 1.2.0: no stray "null" text (desktop + phone), creatures stay within 3 levels of the player, and on phones notifications/minimap/HUD card never overlap. Device audit: Pixel 7 412×915, 390×700, 360×740 and desktop 1280×720.

It also saves 12 screenshots (menu, worlds, gameplay, evolution, ability, pause, boss, death, each world, collection, settings, mobile).

## 4. Results (executed 2026-12-15, Node 22.23.5, Chromium from Playwright)
| Suite | Executed | Passed | Failed |
|---|---|---|---|
| Vitest | 88 | 88 | 0 |
| Browser smoke | 29 | 29 | 0 |
| Production build (`vite build`) | ✓ | ✓ | — |
| Balance sim (forest → dragon, seeds 1–3, 40 sim-min, v1.2) | 3 | **3 full clears** (12.1, 15.0 and 16.2 sim-min); level 5 at 1.1–1.4 min; level 12 at 4.0–5.2 min | — |

Failures found and fixed during QA (see `CHANGELOG.md`):
* evolution-screen toasts overlapping;
* `EVOLUTION_AVAILABLE` toast firing during a chained evolution;
* duplicate ability toasts after a world change;
* the clipped menu logo;
* the dark Dragon's Land palette;
* an over-bright hit flash;
* stray preview processes in the test scripts;
* boss-requirement drift in the smoke script;
* non-seeded randomness making a determinism test flaky;
* boss leash regeneration making late bosses unwinnable.

## 5. Gameplay test checklist (manual)
| Area | Check | Status |
|---|---|---|
| Movement | Smooth start/stop, rotation, no clipping through trees/rocks/ponds | ✅ (visual, Chromium) |
| Eating | Green ring creatures are eaten on touch; red ring creatures cannot be | ✅ |
| Evolution | All 3 stage-1 and 6 stage-2 forms selectable; model changes; ability toast | ✅ (automated + screenshots) |
| Abilities | Each form's ability shows VFX + SFX and damages | ✅ Fire Burst visually verified; others via tests |
| Boss | Telegraph rings and lanes visible, health bar, enrage, portal | ✅ awaken + bar verified; full fight via balance sim |
| Hazards | Toast on entering; damage/slow; ice slippery | ✅ lava via test; others by code inspection |
| Menus | Every button works (Continue, Play, worlds, Collection tabs, How to Play, Settings controls, Sound, Pause buttons, Death buttons) | ✅ |
| Save | Reload keeps unlocks/settings; Continue resumes | ✅ automated |

## 6. Browser compatibility
| Browser | Status |
|---|---|
| Chromium (headless, SwiftShader) | ✅ tested (automated) |
| Chrome / Edge desktop (GPU) | ⚠️ expected to work (same engine) – **not tested on real hardware in this environment** |
| Firefox, Safari desktop | ⚠️ not tested (no browser available in the build container) |
| Android Chrome / iOS Safari | ⚠️ mobile layout tested by emulation only (touch + 844×390 viewport) |

## 7. Performance tests
See `PERFORMANCE_OPTIMIZATION.md §10`. The simulation costs about 0.07–0.09 ms per step. In-game draw calls were 120–190 and triangles 60–70k (measured in the smoke run). FPS on SwiftShader (CPU rendering) was 12–14 and **is not representative**. Real-device FPS must be measured before release (KI-002).

## 8. Regression procedure
Before every release:
1. `npm test`
2. `npm run build`
3. `npm run smoke`
4. `node scripts/balance-sim.mjs forest 45 1`
5. Manually play 5 minutes on desktop and on a phone.
6. Update `CHANGELOG.md` and `KNOWN_ISSUES.md`.

## 9. Release acceptance criteria
* All Vitest and smoke checks pass, and there are no console errors.
* A production zip is created and is under the size targets.
* Real-device checks have been done: desktop GPU ≥ 55 FPS at HIGH, mid-range phone ≥ 30 FPS at LOW/MEDIUM.
* The CrazyGames SDK has been verified on the CrazyGames QA tool (KI-001).
