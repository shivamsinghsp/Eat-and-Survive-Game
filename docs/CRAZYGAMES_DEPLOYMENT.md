# CrazyGames Deployment

> ⚠️ **Verification status.** The official documentation (developer.crazygames.com, docs.crazygames.com) **could not be reached from the development environment**: the host was blocked by the sandbox network policy. Because of that:
> * The SDK method names used by the adapter were cross-checked against a published, maintained third-party integration, `@adlad/plugin-crazygames` 1.2.1 on npm, which calls the v3 SDK directly. They match the adapter exactly.
> * **Numeric limits, image sizes and submission rules below are NOT verified.** They are marked *(verify)*. Check every *(verify)* item against the live docs before submitting. This is tracked as KI-001.

## 1. Developer account prerequisites
1. Create a developer account on the CrazyGames Developer Portal *(verify current URL: developer.crazygames.com)*.
2. Accept the developer terms and set up payout information if you want ad revenue share.
3. Prepare the game metadata and images (§6–8).

## 2. Submission requirements (checklist)
| Requirement | Project status |
|---|---|
| HTML5 build that runs from a relative path inside an iframe | ✅ `base: './'`, all asset URLs relative |
| SDK integrated; game works when the SDK is unavailable | ✅ `CrazyGamesAdapter` (4 s timeout, no-op fallback) |
| `loadingStart`/`loadingStop` around loading | ✅ called in `Game.init` |
| `gameplayStart`/`gameplayStop` on actual gameplay transitions (menus, pause, death, evolution screen) | ✅ driven by `GameManager.setState` |
| No ads outside the SDK; ads only at natural breaks; game muted and paused during ads | ✅ `AdsManager` (midgame only between runs, at most every 3 min; rewarded revive is optional) |
| Respect the platform `muteAudio` setting | ✅ `addSettingsChangeListener` → `AudioManager.setPlatformMuted` |
| No external links or self-promotion | ✅ none |
| Works on desktop and mobile, landscape and portrait | ✅ responsive and touch controls (real devices still to be tested, KI-002) |
| Initial download size limit *(verify; often quoted as ≤ 20 MB)* | ✅ 5.16 MB total (1.96 MB zipped) |
| Total size and file count limits *(verify; often quoted as ≤ 250 MB and ≤ 1,500 files)* | ✅ 14 files |
| Game must not request fullscreen or pointer-lock on its own *(verify)* | ✅ it does not |
| Content guidelines (no copyrighted characters, family-friendly) | ✅ original creatures, cartoon violence only |

## 3. SDK setup
The SDK script is **not** in `index.html`. `CrazyGamesAdapter.init()` injects `https://sdk.crazygames.com/crazygames-sdk-v3.js` at runtime, then calls `await window.CrazyGames.SDK.init()`. The call order is:
```
platform.init()          // load script + SDK.init(), 4 s timeout
platform.loadingStart()  // game.loadingStart()
... build scene ...
platform.loadingStop()   // game.loadingStop()
gameplayStart / gameplayStop   // on PLAYING enter / leave
happytime()              // boss defeated, apex evolution, victory
ad.requestAd('rewarded' | 'midgame', { adStarted, adFinished, adError })
data.getItem / setItem   // CloudSave, only when environment === 'crazygames'
```
* **The SDK only loads on CrazyGames** (game served from a `crazygames.*` domain, or embedded with a CrazyGames referrer/ancestor). Everywhere else (Vercel, localhost) it is skipped, so loading is instant. Force it with `?sdk`; disable it with `?nosdk` or by building with `VITE_DISABLE_SDK=true`.
* `SDK.environment` is `local` on localhost, which gives simulated ads, and `crazygames` on the platform.
* **QA tool:** CrazyGames provides a preview/QA environment for uploaded builds *(verify name and location)*. Test there: ads flow, mute setting, gameplay start/stop events.

## 4. Production build
```bash
npm ci
npm test
npm run package   # = vite build + zip → monster-evolution-crazygames-build.zip
```
The build output is in `dist/`:

| File | Size |
|---|---|
| `index.html` | 2.6 KB |
| `assets/three-*.js` | 650 KB |
| `assets/rapier-*.js` | 4.3 MB |
| `assets/index-*.js` | 236 KB |
| `assets/index-*.css` | 23 KB |
| 8 font files | ~19 KB each |
| `assets/icons/favicon.svg` | 0.5 KB |

## 5. Asset packaging
Upload the ZIP (or the contents of `dist/`) with `index.html` at the root of the archive. The ZIP produced by `npm run package` already has this layout. No server-side code or headers are needed.

## 6. Game metadata (draft)
* **Title:** Monster Evolution – Eat to Survive
* **Category:** Casual / Action (secondary: .io-like, Survival) *(verify the category list)*
* **Short description:** Eat smaller creatures, grow bigger and evolve your cute monster into a fearsome Apex predator across four wild worlds!
* **Description:**
  > Start as Sprout, a tiny monster with a big appetite. Eat creatures smaller than you, avoid hungry predators and grow with every bite. At levels 5, 12 and 20, choose your evolution: blazing Emberclaw, thorny Thornback or lightning-fast Shadowfang, then branch into six advanced forms and three legendary Apex monsters. Conquer the Green Forest, Burning Desert, Frozen Kingdom and Dragon's Land, defeat their giant bosses and become the Apex Predator!
* **Tags:** monster, evolution, eat, grow, survival, 3d, cute, boss, io
* **Controls (desktop):** WASD / arrow keys = move · Space = ability · Shift = dash · E = evolve · Esc = pause
* **Controls (mobile):** drag on the left side = move · ability / dash buttons on the right · Evolve button

## 7. Thumbnails / covers
Run `npm run build && node scripts/capture-marketing.mjs`. It captures the live 3D menu in logo-only `?cover` mode at:
* `marketing/cover-landscape-1920x1080.png`
* `marketing/cover-portrait-800x1200.png`
* `marketing/cover-square-800x800.png`

**(verify the required sizes and safe areas.)** Covers should have no UI buttons and must not be a plain screenshot with a HUD; the cover mode meets both.

## 8. Screenshots
`marketing/screenshot-1-forest.png`, `-2-evolution.png`, `-3-boss.png`, `-4-desert.png` and `-4-dragon.png` (1920×1080).

## 9. QA before submission
1. `npm test` and `npm run smoke` both pass.
2. Upload to the CrazyGames QA tool:
   * the console shows `[CrazyGames] SDK ready (environment: crazygames)`;
   * `gameplayStart` and `gameplayStop` fire correctly (pause, evolution screen, death);
   * the rewarded revive plays an ad and revives; when the ad fails, a toast shows and the game continues;
   * a midgame ad appears at most once per 3 minutes, and only on Restart or Main Menu from the death screen;
   * the platform mute setting silences audio.
3. Test on a real phone (Android Chrome, iOS Safari) at LOW and MEDIUM, and a desktop at HIGH.
4. Do a fresh-profile run and a reload with Continue.

## 10. Submission process
1. In the Developer Portal: **Submit a game** → upload the ZIP → fill in the metadata and controls → upload covers and screenshots → choose orientation support (both) → submit for review *(verify the steps)*.
2. Respond to QA feedback, then re-upload with a new version number (`package.json` version and `GAME_VERSION`).

## 11. Release checklist
- [ ] Every *(verify)* item in this document checked against the live CrazyGames docs
- [ ] `npm ci && npm test` green
- [ ] `npm run package` → ZIP under the size limits
- [ ] `npm run smoke` green, no console errors
- [ ] Real-device FPS measured (desktop, Android, iOS)
- [ ] QA-tool checks in §9 completed
- [ ] Covers and screenshots reviewed
- [ ] `CHANGELOG.md` updated, version bumped
