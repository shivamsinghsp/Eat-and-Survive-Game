// Headless balance simulation: a simple bot plays the real simulation (hunt edible creatures, flee danger,
// use abilities, evolve, challenge the boss when eligible) and reports the pacing.
// Usage: node scripts/balance-sim.mjs [worldId] [minutes] [seed]
import { EventBus } from '../src/core/EventBus.js';
import { GameManager } from '../src/core/GameManager.js';
import { SaveManager } from '../src/save/SaveManager.js';
import { LocalSave } from '../src/save/LocalSave.js';
import { EV } from '../src/core/Events.js';
import { EatingSystem } from '../src/systems/EatingSystem.js';
import { CreatureAI } from '../src/systems/CreatureAI.js';

const world = process.argv[2] || 'forest';
const minutes = Number(process.argv[3] || 15);
const seed = Number(process.argv[4] || 1);
const bus = new EventBus();
const save = new SaveManager({ local: new LocalSave(null) });
save.load();
save.data.progression.unlockedWorlds = ['forest', 'desert', 'ice', 'dragon'];
const gm = new GameManager({ bus, save, seed });
const log = [];
let deaths = 0;
bus.on(EV.LEVEL_UP, (e) => log.push(`${(gm.session.runStats.time / 60).toFixed(1)}m  level ${e.level}`));
bus.on(EV.EVOLUTION_APPLIED, (e) => log.push(`${(gm.session.runStats.time / 60).toFixed(1)}m  evolved → ${e.to}`));
bus.on(EV.BOSS_AWAKENED, (e) => log.push(`${(gm.session.runStats.time / 60).toFixed(1)}m  boss awakened ${e.name}`));
bus.on(EV.BOSS_DEFEATED, (e) => log.push(`${(gm.session.runStats.time / 60).toFixed(1)}m  BOSS DEFEATED ${e.name}`));
bus.on(EV.WORLD_LOADED, (e) => log.push(`world ${e.worldId}`));
bus.on(EV.PLAYER_DIED, (e) => {
  deaths++;
  log.push(`${(gm.session.runStats.time / 60).toFixed(1)}m  DIED (lv ${gm.session.player.level}) killed by ${e.source?.def?.name || e.source}`);
});
gm.startRun(world);
const choose = () => {
  while (gm.state === 'EVOLVING') {
    const c = gm.session.evolution.getChoices();
    gm.chooseEvolution(c[seed % c.length].id);
  }
};
choose();
const dt = 1 / 60;
let total = 0;
let attempts = 0;
const stuck = { timer: 0, last: null, moving: true, detour: 0 };
while (total < minutes * 60) {
  if (gm.state === 'DEAD') {
    attempts++;
    if (attempts > 5) break;
    gm.revive() || gm.restart();
    choose();
  }
  if (gm.state === 'VICTORY') break;
  const s = gm.session;
  const p = s.player;
  if (!stuck.last) stuck.last = p.position.clone();
  // bot brain
  let tx = 0;
  let tz = 0;
  let best = null;
  let bestD = Infinity;
  let danger = null;
  let dangerD = Infinity;
  for (const c of s.creatures) {
    if (!c.alive) continue;
    const d = c.position.distanceTo(p.position);
    if (c.kind !== 'boss' && EatingSystem.sizeAllows(p.size, c.size) && d < bestD) {
      bestD = d;
      best = c;
    }
    const hostile = (c.def.aiType === 'predator' || c.def.aiType === 'elite' || c.kind === 'boss') && CreatureAI.hostileToPlayer(c, p);
    if (hostile && d < dangerD && c.kind !== 'boss') {
      dangerD = d;
      danger = c;
    }
  }
  const a = s.layout.arena;
  const goBoss = !s.bossController.defeated && p.level >= s.worldDef.boss.requiredLevel && p.healthFraction > 0.6;
  if (s.bossController.portal) {
    tx = s.bossController.portal.x - p.position.x;
    tz = s.bossController.portal.z - p.position.z;
  } else if (danger && dangerD < 7 + danger.radius && p.healthFraction < 0.7) {
    tx = p.position.x - danger.position.x;
    tz = p.position.z - danger.position.z;
  } else if (goBoss) {
    const b = s.boss;
    const target = b && b.alive ? b.position : a;
    tx = target.x - p.position.x;
    tz = target.z - p.position.z;
    if (b?.telegraph?.kind === 'slam' && Math.hypot(p.position.x - b.telegraph.x, p.position.z - b.telegraph.z) < b.telegraph.radius + 1) {
      tx = p.position.x - b.telegraph.x;
      tz = p.position.z - b.telegraph.z;
    }
  } else if (best) {
    tx = best.position.x - p.position.x;
    tz = best.position.z - p.position.z;
  } else {
    tx = -p.position.x + Math.sin(total) * 20;
    tz = -p.position.z + Math.cos(total) * 20;
  }
  const l = Math.hypot(tx, tz) || 1;
  gm.input.x = tx / l;
  gm.input.z = tz / l;
  // unstick: a human steers around trees/rocks; the bot sidesteps for a moment when it stops making progress
  stuck.timer += dt;
  if (stuck.timer > 1) {
    stuck.moving = p.position.distanceTo(stuck.last) > 0.6;
    stuck.last.copy(p.position);
    stuck.timer = 0;
    if (!stuck.moving) stuck.detour = 1.2;
  }
  if (stuck.detour > 0) {
    stuck.detour -= dt;
    const sx = -gm.input.z;
    const sz = gm.input.x;
    gm.input.x = sx * 0.9 + gm.input.x * 0.3;
    gm.input.z = sz * 0.9 + gm.input.z * 0.3;
  }
  // abilities when something is close
  if ((danger && dangerD < 6 + p.radius) || (s.boss && s.boss.alive && s.boss.position.distanceTo(p.position) < 8 + s.boss.radius)) gm.input.ability = true;
  if (s.evolution.isAvailable()) gm.openEvolution();
  choose();
  gm.update(dt);
  if (process.env.BOSS_DEBUG && Math.round(total * 60) % 1800 === 0 && s.boss) {
    const b = s.boss;
    console.log(`[${(total / 60).toFixed(1)}m] boss ${b.def.name} hp ${Math.round(b.health)} alive ${b.alive} dist ${b.position.distanceTo(p.position).toFixed(1)} playerHp ${Math.round(p.healthFraction * 100)}% telegraph ${b.telegraph?.kind || '-'}`);
  }
  total += dt;
}
const s = gm.session;
console.log(log.join('\n'));
if (process.env.STUCK_PROBE) {
  const s2 = gm.session; const p2 = s2.player; const start = p2.position.clone();
  console.log('probe start', start.x.toFixed(2), start.z.toFixed(2), 'radius', p2.radius.toFixed(2), 'state', gm.state);
  for (const [x, z] of [[1,0],[-1,0],[0,1],[0,-1]]) { const before = p2.position.clone(); for (let i=0;i<60;i++){ gm.input.x=x; gm.input.z=z; gm.update(1/60);} console.log('dir', x, z, 'moved', p2.position.distanceTo(before).toFixed(2), 'pos', p2.position.x.toFixed(1), p2.position.z.toFixed(1)); }
  const near = s2.obstacles.near(p2.position.x, p2.position.z, p2.radius + 3).map(o => `(${o.position.x.toFixed(1)},${o.position.z.toFixed(1)} r${o.radius.toFixed(1)})`); console.log('obstacles near', near.join(' '));
}
console.log(`\nresult after ${(total / 60).toFixed(1)} sim-min: world=${s.worldDef.id} level=${s.player.level} form=${s.player.formId} eaten=${s.runStats.eaten} kills=${s.runStats.kills} deaths=${deaths} score=${s.computeScore()}`);
