# Known Issues

| ID | Description | Severity | Reproduction | Status | Resolution |
|---|---|---|---|---|---|
| KI-001 | CrazyGames documentation could not be accessed from the build environment. SDK method names were cross-checked against a third-party integration, but limits, image sizes and submission rules are unverified. | High (release blocker) | Open docs.crazygames.com from the sandbox: DNS / proxy block | Open | Verify every *(verify)* item in `CRAZYGAMES_DEPLOYMENT.md` and test on the CrazyGames QA tool |
| KI-002 | FPS has not been measured on real GPUs or phones. Only SwiftShader CPU rendering (12–14 FPS) was available. | Medium | — | Open | Measure on desktop, Android and iOS; tune presets if needed |
| KI-003 | Firefox and Safari not tested. | Medium | — | Open | Manual test pass |
| KI-004 | Ecosystem creatures ignore environmental hazards (they are not damaged by lava etc.). | Low (by design) | Watch creatures walk over lava | Accepted | Documented simplification; could add hazard-avoid steering |
| KI-005 | The evolution screen can need slight scrolling on very short viewports (≤ 720 px high with 3 cards). | Low | 1280×720 window, level 5 | Mitigated | Compact sizes applied; the screen scrolls |
| KI-006 | Spanish and French translations are not native-reviewed. | Low | Settings → Language | Open | Native speaker review |
| KI-007 | GLB model loading (AssetManager) is implemented but no GLB assets exist to exercise it. | Low | — | Accepted | Test when the first GLB art is added |
| KI-008 | Ads were exercised only in fallback mode (SDK unreachable), so the real ad flow is untested. | Medium | — | Open | Test on the CrazyGames QA tool (local environment simulates ads) |
| KI-009 | Pushing to `shivamsinghsp/eat-and-survive-game` was refused for the development session (GitHub App access). Commits exist locally. | Process | `git push` → 403 | Open | Grant the Claude GitHub App access, then push branch `claude/trusting-fermat-0cat9i` |
| KI-010 | Boss difficulty varies by build: the balance bot with a Magma Drake build (seed 3) stopped at the Ice Titan after 6 deaths. Human players dodge telegraphs, but this needs playtesting. | Low | `node scripts/balance-sim.mjs forest 60 3` | Open | Human playtests; tune `ice_titan` attack/HP if confirmed |
