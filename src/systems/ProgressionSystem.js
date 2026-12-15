import { BALANCE, xpForLevel } from '../data/balance.js';
import { EV } from '../core/Events.js';
import { clamp } from '../utils/MathUtils.js';

/** XP accumulation, level thresholds, level-up stat scaling and gradual growth progress. */
export class ProgressionSystem {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
  }

  static levelForXp(xp) {
    const t = BALANCE.xpThresholds;
    let lv = 1;
    for (let i = 1; i < t.length; i++) if (xp >= t[i]) lv = i + 1;
    return clamp(lv, 1, BALANCE.maxLevel);
  }

  static levelProgress(level, xp) {
    if (level >= BALANCE.maxLevel) return 1;
    const cur = xpForLevel(level);
    const next = xpForLevel(level + 1);
    return clamp((xp - cur) / (next - cur), 0, 1);
  }

  addXp(amount, source = null) {
    const p = this.session.player;
    if (!p.alive || !(amount > 0)) return;
    const maxXp = xpForLevel(BALANCE.maxLevel);
    p.xp = Math.min(maxXp, p.xp + amount);
    this.session.runStats.xpGained += amount;
    this.bus.emit(EV.XP_GAINED, { amount, total: p.xp, source });
    let leveled = false;
    while (p.level < BALANCE.maxLevel && p.xp >= xpForLevel(p.level + 1)) {
      p.level++;
      leveled = true;
      p.recalcStats();
      p.health = Math.min(p.maxHealth, p.health + p.maxHealth * 0.25);
      this.session.runStats.maxLevel = Math.max(this.session.runStats.maxLevel, p.level);
      this.bus.emit(EV.LEVEL_UP, { level: p.level, player: p });
    }
    this.refreshGrowth();
    if (leveled) {
      this.session.spawner?.onPlayerLevelUp();
      this.session.evolution.checkAvailable();
    }
  }

  refreshGrowth() {
    const p = this.session.player;
    const before = p.size;
    p.sizeProgress = ProgressionSystem.levelProgress(p.level, p.xp);
    p.updateSize();
    if (Math.abs(p.size - before) > 1e-4) this.bus.emit(EV.SIZE_CHANGED, { size: p.size, radius: p.radius });
  }

  /** Restore level/xp from (validated) run data. Never trusts stats from storage. */
  restore(level, xp) {
    const p = this.session.player;
    const lv = clamp(Math.floor(level) || 1, 1, BALANCE.maxLevel);
    p.level = lv;
    p.xp = clamp(Number(xp) || 0, xpForLevel(lv), lv >= BALANCE.maxLevel ? xpForLevel(lv) : xpForLevel(lv + 1) - 1);
    p.recalcStats();
    p.health = p.maxHealth;
    this.refreshGrowth();
  }
}
