import { EV } from '../core/Events.js';
import { GameState } from '../utils/Constants.js';

/**
 * Bridges internal game events to platform lifecycle calls:
 *  - gameplayStart/Stop are driven by GameManager state changes (via the adapter),
 *  - happytime() on major achievements (boss defeated, apex evolution),
 *  - loadingStart/Stop around asset/world loading.
 */
export function bindPlatformEvents(bus, platform) {
  bus.on(EV.BOSS_DEFEATED, () => platform.happytime());
  bus.on(EV.EVOLUTION_APPLIED, (e) => {
    if (e.form.stage === 3) platform.happytime();
  });
  bus.on(EV.STATE_CHANGED, (e) => {
    if (e.to === GameState.VICTORY) platform.happytime();
  });
}
