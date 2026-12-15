// Global balancing parameters. Every tunable gameplay number lives here or in the other data files;
// systems read them instead of hard-coding values.
export const BALANCE = Object.freeze({
  maxLevel: 20,
  /** Cumulative XP required to reach level (index + 1). Level 1 = 0 XP. */
  xpThresholds: Object.freeze([
    0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700, 3250, 3850, 4500, 5200, 5950, 6750, 7600,
    8500, 9450, 10450,
  ]),
  /** Levels where an evolution choice becomes available (stage 1, 2, 3). */
  evolutionLevels: Object.freeze([5, 12, 20]),

  eat: Object.freeze({
    sizeRatio: 1.2, // eater.size must be >= target.size * sizeRatio
    rangePadding: 0.8, // world units beyond touching radii (a generous 'gulp' reach)
    healFraction: 0.04, // fraction of max HP restored per creature eaten
  }),

  growth: Object.freeze({
    perLevel: 0.06, // size multiplier gained per level
    radiusPerSize: 0.5, // world-unit collision radius per size rating
    maxSize: 5.5, // hard cap on player size rating (protects camera + collision)
    // Giants trample small props: once the player's radius reaches tramplePlayerRadius, colliders smaller
    // than trampleObstacleRadius stop blocking them (big rocks, trees, ponds and walls still do).
    tramplePlayerRadius: 2.0,
    trampleObstacleRadius: 1.3,
    smoothing: 4, // visual scale interpolation rate
  }),

  levelStatGrowth: Object.freeze({ health: 0.08, attack: 0.07, defense: 0.05, speed: 0.01 }),

  player: Object.freeze({
    acceleration: 34,
    deceleration: 26,
    turnRate: 12,
    invulnTime: 0.55,
    regenDelay: 3.5, // seconds after damage before regeneration resumes
    baseRegen: 1.5, // HP/s at regen 1.0
    biteCooldown: 0.5,
    biteRange: 0.55,
    reviveHealth: 0.5,
  }),

  dash: Object.freeze({ unlockLevel: 3, cooldown: 3.2, duration: 0.2, speedMultiplier: 3.0 }),

  combat: Object.freeze({
    defenseK: 40, // damage reduction = def / (def + K)
    minDamage: 1,
    knockback: 6,
    creatureInvuln: 0.15,
    attackRangePadding: 0.4,
  }),

  ai: Object.freeze({
    thinkInterval: 0.2,
    maxChaseTime: 6,
    recoverTime: 2.5,
    fleeCalmTime: 2.0,
    // Catchability: prey fleeing from the PLAYER can never be faster than this fraction of the player's
    // current speed, they tire after `fleeStamina` seconds of running, and notice the player later.
    fleeCapVsPlayer: 0.85,
    fleeStamina: 2.5,
    tiredDuration: 1.6,
    tiredSpeed: 0.45,
    playerNoticeFactor: 0.7,
    lowHealthFlee: 0.25,
    aggroDuration: 7,
    separationWeight: 1.4,
    avoidWeight: 2.2,
    wanderJitter: 1.6,
    animationCullDistance: 70,
    predatorGrowthPerMeal: 0.0, // keep ecosystem stable
  }),

  /**
   * Creature levels follow the player: a creature spawns at a level between (player − below) and
   * (player + above). Stats scale from the species' native level (the world's nativeLevel; bosses use
   * their arena requirement), so a world you return to (or travel to over-levelled) stays challenging.
   */
  creatureLevels: Object.freeze({
    below: 3,
    above: 5,
    elite: [2, 6], // elites: player + 2..6
    bossAbove: 2, // bosses: max(requiredLevel, player + 2)
    statPerLevel: 0.09, // health & attack per level above/below native
    defensePerLevel: 0.05,
    xpPerLevel: 0.04,
    minMul: 0.6,
    maxMul: 2.8,
    maxLevel: 30,
  }),

  spawn: Object.freeze({
    respawnDelay: 2.0,
    minPlayerDistance: 14,
    maxSpawnPerTick: 3,
    pickupLifetime: 25,
  }),

  camera: Object.freeze({
    fov: 50,
    baseHeight: 12.5,
    baseDistance: 8.5,
    zoomPerSize: 0.42,
    maxZoom: 2.7,
    followRate: 6,
    zoomRate: 2,
    lookAhead: 1.2,
  }),

  scoring: Object.freeze({ xpWeight: 1, bossBonus: 2500, perMinute: 50 }),
});

export function xpForLevel(level) {
  const t = BALANCE.xpThresholds;
  if (level <= 1) return 0;
  if (level > t.length) return t[t.length - 1];
  return t[level - 1];
}
