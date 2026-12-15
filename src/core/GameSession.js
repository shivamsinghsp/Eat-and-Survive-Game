import { EventBus } from './EventBus.js';
import { EV } from './Events.js';
import { getWorld } from '../data/worlds.js';
import { getCreature } from '../data/creatures.js';
import { xpForLevel } from '../data/balance.js';
import { BALANCE } from '../data/balance.js';
import { Player } from '../entities/Player.js';
import { Food } from '../entities/Food.js';
import { Pickup } from '../entities/Pickup.js';
import { SpatialGrid } from '../ai/Navigation.js';
import { ObstacleMap } from '../engine/CollisionManager.js';
import { generateLayout } from '../systems/WorldManager.js';
import { EatingSystem } from '../systems/EatingSystem.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { ProgressionSystem } from '../systems/ProgressionSystem.js';
import { GrowthSystem } from '../systems/GrowthSystem.js';
import { EvolutionSystem } from '../systems/EvolutionSystem.js';
import { AbilitySystem } from '../systems/AbilitySystem.js';
import { CreatureAI } from '../systems/CreatureAI.js';
import { CreatureManager } from '../systems/CreatureManager.js';
import { SpawnManager } from '../systems/SpawnManager.js';
import { HazardSystem } from '../systems/HazardSystem.js';
import { BossController } from '../systems/BossController.js';
import { MissionSystem } from '../systems/MissionSystem.js';
import { PlayerController } from '../systems/PlayerController.js';
import { Random } from '../utils/Random.js';

export function createRunStats() {
  return {
    time: 0,
    eaten: 0,
    eatenByCategory: {},
    kills: 0,
    killsByCategory: {},
    foodEaten: 0,
    xpGained: 0,
    maxLevel: 1,
    evolutions: 0,
    highestStage: 0,
    abilitiesUsed: 0,
    bossesDefeated: [],
    worldsVisited: [],
    score: 0,
  };
}

/**
 * One playable world instance: the complete headless simulation (no rendering, DOM or audio).
 * Presentation layers observe it through the EventBus and by reading entity state each frame.
 */
export class GameSession {
  /**
   * @param {object} o
   * @param {EventBus} o.bus
   * @param {string} o.worldId
   * @param {object} o.meta  persistent save data (missions/progression)
   * @param {import('../engine/PhysicsWorld.js').PhysicsWorld} [o.physics]
   * @param {object} [o.carry] { level, xp, evolutionHistory, runStats } to continue a run
   * @param {number} [o.seed]
   */
  constructor({ bus = new EventBus(), worldId = 'forest', meta, physics = null, carry = null, seed = 1, populate = true }) {
    const world = getWorld(worldId);
    if (!world) throw new Error(`Unknown world ${worldId}`);
    this.bus = bus;
    this.worldDef = world;
    this.meta = meta || { missions: {}, progression: { discovered: [] } };
    this.random = new Random(seed);
    this.rng = () => this.random.next();
    this.layout = generateLayout(world);
    this.halfSize = world.halfSize;
    this.obstacles = new ObstacleMap(world.halfSize);
    for (const c of this.layout.colliders) this.obstacles.add(c.x, c.z, c.r);
    this.creatureGrid = new SpatialGrid(world.halfSize, 8);
    this.runStats = carry?.runStats ? carry.runStats : createRunStats();
    if (!this.runStats.worldsVisited.includes(worldId)) this.runStats.worldsVisited.push(worldId);
    this.foods = this.layout.foods.map((p, i) => new Food(i, world.food, p.x, p.z));
    this.pickups = [];
    this._pickupId = 1;
    this.time = 0;

    this.player = new Player();
    this.player.position.set(this.layout.playerSpawn.x, 0, this.layout.playerSpawn.z);

    this.combat = new CombatSystem(this);
    this.eating = new EatingSystem(this);
    this.progression = new ProgressionSystem(this);
    this.growth = new GrowthSystem(this);
    this.evolution = new EvolutionSystem(this);
    this.abilities = new AbilitySystem(this);
    this.ai = new CreatureAI(this);
    this.creatureManager = new CreatureManager(this);
    this.spawner = new SpawnManager(this);
    this.hazards = new HazardSystem(this);
    this.bossController = new BossController(this);
    this.controller = new PlayerController(this);

    // starting state: continuing run, or the world's start level
    if (carry) {
      this.progression.restore(carry.level, carry.xp);
      this.evolution.replayHistory(carry.evolutionHistory || []);
      this.player.recalcStats();
      this.player.health = this.player.maxHealth;
    } else if (world.startLevel > 1) {
      this.progression.restore(world.startLevel, xpForLevel(world.startLevel));
    }
    this.runStats.maxLevel = Math.max(this.runStats.maxLevel, this.player.level);
    this.player.visualSize = this.player.size;

    this.physics = physics && physics.ready ? physics : null;
    if (this.physics) this.physics.build(this.layout.colliders, world.halfSize, this.layout.playerSpawn, this.player.radius);
    this.growth.lastColliderRadius = this.player.radius;

    this.missions = new MissionSystem(this, this.meta);
    if (populate) this.spawner.populate();
    this._discoverTimer = 0;
    this._rebuildGrid();
  }

  get boss() {
    return this.bossController.boss;
  }

  get creatures() {
    return this.creatureManager.creatures;
  }

  _rebuildGrid() {
    const g = this.creatureGrid;
    g.clear();
    if (this.player.alive) g.insert(this.player);
    for (const c of this.creatureManager.creatures) if (c.alive) g.insert(c);
  }

  /** Advance the simulation by one fixed step. */
  update(dt, input = { x: 0, z: 0, ability: false, dash: false }) {
    this.time += dt;
    const p = this.player;
    if (p.alive) this.runStats.time += dt;
    this._rebuildGrid();
    this.controller.update(dt, input);
    this.abilities.update(dt);
    this.combat.updateDashContact();
    this.creatureManager.update(dt);
    this.bossController.update(dt);
    this._resolveBodies();
    this._rebuildGrid();
    this.combat.updatePlayerBite(dt);
    this.eating.update(dt);
    this.combat.updateRegen(dt);
    this.hazards.update(dt);
    this.growth.update(dt);
    this.spawner.update(dt);
    this.missions.update(dt);
    this._updatePickups(dt);
    this._discover(dt);
    if (p.anim) p.anim.time += dt;
    for (const c of this.creatureManager.creatures) c.anim.time += dt;
  }

  // ───────────── movement helpers ─────────────
  movePlayer(dx, dz) {
    const p = this.player;
    if (this.physics?.active) {
      const r = this.physics.movePlayer(dx, dz);
      p.position.x = r.x;
      p.position.z = r.z;
    } else {
      p.position.x += dx;
      p.position.z += dz;
    }
    const trample = p.radius >= BALANCE.growth.tramplePlayerRadius ? BALANCE.growth.trampleObstacleRadius : 0;
    this.obstacles.resolveCircle(p.position, p.radius * 0.98, trample); // also guarantees world bounds
    if (this.physics?.active) {
      const t = this.physics.playerBody.translation();
      if (Math.abs(t.x - p.position.x) > 0.01 || Math.abs(t.z - p.position.z) > 0.01) this.physics.setPlayerPosition(p.position.x, p.position.z);
    }
  }

  /**
   * Solid bodies: the player cannot pass through creatures that are too big to eat (and they cannot pass
   * through the player). Overlap is split by mass (size²); bosses are 4× heavier. Edible creatures are
   * not pushed – touching them means eating them.
   */
  _resolveBodies() {
    const p = this.player;
    if (!p.alive) return;
    const near = this.creatureGrid.query(p.position.x, p.position.z, p.radius + 8, this._bodyNear || (this._bodyNear = []));
    for (const c of near) {
      if (c === p || !c.alive || c.kind === 'player') continue;
      if (c.kind !== 'boss' && EatingSystem.sizeAllows(p.size, c.size)) continue; // edible: touching = eating
      const dx = p.position.x - c.position.x;
      const dz = p.position.z - c.position.z;
      const minD = (p.radius + c.radius) * 0.92;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD * minD) continue;
      const d = Math.sqrt(d2) || 0.001;
      const nx = d > 0.001 ? dx / d : Math.sin(p.heading + Math.PI);
      const nz = d > 0.001 ? dz / d : Math.cos(p.heading + Math.PI);
      const overlap = minD - d;
      const mp = p.size * p.size;
      const mc = c.size * c.size * (c.kind === 'boss' ? 4 : 1);
      const kp = mc / (mp + mc);
      this.movePlayer(nx * overlap * kp, nz * overlap * kp);
      c.position.x -= nx * overlap * (1 - kp);
      c.position.z -= nz * overlap * (1 - kp);
      this.obstacles.resolveCircle(c.position, c.radius);
    }
  }

  teleportPlayer(x, z) {
    const p = this.player;
    const sx = p.position.x;
    const sz = p.position.z;
    // walk back along the line until a free spot is found
    for (let t = 1; t >= 0; t -= 0.1) {
      const tx = sx + (x - sx) * t;
      const tz = sz + (z - sz) * t;
      if (this.obstacles.isFree(tx, tz, p.radius)) {
        p.position.x = tx;
        p.position.z = tz;
        break;
      }
    }
    this.obstacles.resolveCircle(p.position, p.radius);
    this.physics?.setPlayerPosition(p.position.x, p.position.z);
  }

  isInHazard(x, z, r = 0) {
    return !!this.hazards.zoneAt(x, z, r);
  }

  // ───────────── pickups & discovery ─────────────
  spawnPickups(creature) {
    const n = creature.kind === 'boss' ? 8 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = creature.radius + 1;
      const type = i % 2 === 0 ? 'heal' : 'xp';
      const amount = type === 'heal' ? 0.2 : Math.round((creature.xpReward ?? creature.def.xp) * 0.08);
      this.pickups.push(new Pickup(this._pickupId++, type, creature.position.x + Math.sin(a) * r, creature.position.z + Math.cos(a) * r, amount, BALANCE.spawn.pickupLifetime));
    }
  }

  _updatePickups(dt) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      k.life -= dt;
      const reach = p.radius + k.radius + 0.5;
      if (p.alive && p.position.distanceToSquared(k.position) < reach * reach + 1) {
        k.collected = true;
        if (k.type === 'heal') p.health = Math.min(p.maxHealth, p.health + p.maxHealth * k.amount);
        else this.progression.addXp(k.amount, 'pickup');
        this.bus.emit(EV.PICKUP_COLLECTED, { pickup: k });
      }
      if (k.collected || k.life <= 0) this.pickups.splice(i, 1);
    }
  }

  _discover(dt) {
    this._discoverTimer += dt;
    if (this._discoverTimer < 0.5) return;
    this._discoverTimer = 0;
    const known = this.meta.progression.discovered;
    const p = this.player;
    for (const c of this.creatureManager.creatures) {
      if (known.includes(c.defId)) continue;
      if (c.position.distanceToSquared(p.position) < 26 * 26) {
        this.bus.emit(EV.CREATURE_DISCOVERED, { defId: c.defId, name: c.def.name });
        if (!known.includes(c.defId)) known.push(c.defId);
      }
    }
  }

  /** Snapshot of run progress for saving. */
  snapshot() {
    const p = this.player;
    return {
      worldId: this.worldDef.id,
      level: p.level,
      xp: Math.round(p.xp),
      formId: p.formId,
      evolutionHistory: p.evolutionHistory.map((e) => ({ ...e })),
      time: Math.round(this.runStats.time),
    };
  }

  computeScore() {
    const st = this.runStats;
    return Math.round(st.xpGained * BALANCE.scoring.xpWeight + st.bossesDefeated.length * BALANCE.scoring.bossBonus + (st.time / 60) * BALANCE.scoring.perMinute);
  }

  dispose() {
    this.missions.dispose();
    this.creatureManager.clear();
  }
}

export { getCreature };
