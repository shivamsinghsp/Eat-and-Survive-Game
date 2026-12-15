# Development Status – Monster Evolution: Eat to Survive

**Current phase:** Phases 0–10 complete. Phase 11 (real-device QA and CrazyGames verification) is pending and needs resources outside the dev sandbox.
**Last updated:** 2026-12-15
**Version:** 1.2.0

## Completed
- [x] Workspace inspection. The game was first scaffolded inside the RapSora site repo, then moved to this repository at the user's request.
- [x] Documentation package: 17 required docs plus `DATA_TABLES.md` (generated), `TRACEABILITY_MATRIX.md` and `FINAL_HANDOVER.md`.
- [x] Foundation: Vite, renderer, camera, lighting, fixed-step loop, loading screen, error handling.
- [x] Player, movement, collision (Rapier with ObstacleMap fallback), camera follow and zoom.
- [x] Eating, XP, growth, HUD.
- [x] Creature AI (FSM, steering, grid), spawning, predation, territories.
- [x] Evolution (13 forms), evolution UI with confirmation, history persistence.
- [x] Combat, 13 abilities, status effects, hazards, missions, achievements, death, restart, revive.
- [x] 4 worlds, 4 bosses, portals, unlocks.
- [x] Polish: VFX, procedural SFX and music, UI, responsive and touch layouts, quality presets, i18n (EN/ES/FR).
- [x] Save system: versioned, validated, migration, corruption backup; CloudSave adapter.
- [x] CrazyGames adapter, ads policy, ZIP packaging, marketing captures.
- [x] Tests: 72 Vitest tests, 16-check browser smoke test, balance simulation. All passing.

## 1.1.0 playtest fixes (done)
- [x] Scrolling fixed on every screen (desktop + touch).
- [x] Prey catchable (flee-speed cap, stamina, later noticing, bigger gulp reach).
- [x] Faster evolution (lower XP curve, auto-opening evolution screen).
- [x] Clarity: solid rings, danger badges, guide arrows, evolution hint, legend, coach tips.
- [x] Solid bodies: the player no longer clips into big creatures or bosses.

## 1.2.0 playtest round 2 (done)
- [x] Creature levels follow the player (−3..+5), with promotion on level-up and level tags.
- [x] Cute → dangerous evolution looks; menacing predators, elites and bosses.
- [x] Element lock shown on the evolution screen; element icon in the HUD.
- [x] Uncongested phone layout, notifications lane, sticky Back buttons, single-container scrolling.
- [x] Loader with real progress, tips, clean fade; SDK only on CrazyGames.
- [x] Giants trample small props (Apex no longer gets wedged).

## Pending
- [ ] Verify the CrazyGames requirements against the live docs (KI-001). The docs host was blocked in the sandbox.
- [ ] Real-device performance and browser QA (KI-002, KI-003).
- [ ] Test ads on the CrazyGames QA tool (KI-008).

## Important implementation decisions
- The simulation is headless and fully seeded (`GameSession`), so it is testable in Node and reproducible for the balance bot.
- All art and audio are procedural and original (no licensing risk, tiny download).
- Runs span worlds: bosses open portals that carry your creature onward. World Select starts later worlds at their start level and offers the missed evolutions immediately.
- Evolution is player-triggered (Evolve button / E), not forced. "Later" disappears three levels after the milestone.
- Player stats are always re-derived from (form, level) and are never loaded from saves.
- The SDK is loaded dynamically with a 4 s timeout. The game never depends on it.

## Current errors
None known in automated runs (see `docs/KNOWN_ISSUES.md` for open, non-crash items).

## Next exact actions
1. `npm ci && npm test && npm run build && npm run smoke`
2. Verify `docs/CRAZYGAMES_DEPLOYMENT.md` *(verify)* items online and adjust the cover sizes in `scripts/capture-marketing.mjs` if needed.
3. Play on desktop GPU, Android and iOS. Record FPS in `docs/PERFORMANCE_OPTIMIZATION.md §10`.
4. `npm run package` and upload to the CrazyGames QA tool.
