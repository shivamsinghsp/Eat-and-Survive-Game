# AI & Creature Behaviour

## 1. Creature categories
| Category | aiType | Examples | Core behaviour |
|---|---|---|---|
| Tiny | prey / forager | Tiny Bug, Forest Beetle, Little Mouse, Mushroom Creature, Sand Beetle, Snow Bug, Ember Bug | Wander, flee from anything that can eat them, foragers seek food |
| Small | prey / forager | Forest Rabbit, Green Slime, Small Dino, Little Bird, Jerboa, Frost Hare, Lava Slime | Same, plus they are hunted by predators |
| Neutral | neutral | Forest Turtle, Friendly Mushroom Monster, Small Golem, Desert Tortoise, Yeti Cub, Lava Golem | Wander; when attacked, chase and fight back for 7 s; flee below 25% HP; flee from a player that can eat them |
| Predator (menace 1: angry slit eyes, fangs) | predator | Wild Fang, Forest Hunter, Dune Raptor, Venom Scorpion, Rock Monster, Frost Wolf, Hellhound, Young Drake | Hunt smaller creatures and similar-sized players (`size ≥ player × 0.85`); pounce or charge; give up after 6 s; retreat and recover when hurt; flee from bigger players |
| Elite | elite | Alpha Wolf, Giant Venom Monster, Ancient Guardian, Lava Wyrm | Guard a territory; hunt intruders inside 1.3× radius; return home (healing) beyond 2.2× radius |
| Boss | boss | Forest Guardian, Desert Colossus, Ice Titan, Lava Dragon | Separate `BossController` (§7) |

## 2. AI states
`IDLE`, `WANDER`, `SEEK_FOOD`, `FLEE`, `CHASE`, `ATTACK`, `RECOVER`, `RETURN_TO_TERRITORY`, `DEAD`. Each state is implemented in `CreatureAI._buildStates()` and run by a reusable `StateMachine`.

| State | Movement (per step) | Speed fraction |
|---|---|---|
| IDLE | none | 0 |
| WANDER | jittered wander angle; territory creatures drift home | 0.4 |
| SEEK_FOOD | seek the nearest available food (≤ 15 units); consume it on arrival; give up after 8 s | 0.6 |
| FLEE | flee from the target; tire after 2.5 s (45% speed for 1.6 s); when fleeing the player, capped at 85% of the player's speed | `fleeSpeedMul` (1.12) |
| CHASE | seek the target; pounce (×2.3 for 0.35 s within 4 units, 3 s cooldown) or charge (×2.4 for 0.6 s at 3–9 units, 5 s cooldown) | 1.0 / lunge |
| ATTACK | close in; attack on cooldown: the player takes damage, AI prey is eaten (or damaged if too big) | 0.6 → 0.05 |
| RECOVER | slow wander, regenerate 3% HP/s | 0.2 |
| RETURN_TO_TERRITORY | seek home, regenerate 5% HP/s, clear aggro | 0.8 |
| DEAD | none (removed after the 0.7 s death animation) | 0 |

## 3. State transitions
```mermaid
stateDiagram-v2
  [*] --> WANDER
  IDLE --> WANDER: random (after 2 s, 15%)
  WANDER --> IDLE: random
  WANDER --> SEEK_FOOD: forager, 8% per think, food ≤ 15u
  SEEK_FOOD --> IDLE: food eaten
  SEEK_FOOD --> WANDER: food gone / 8 s
  WANDER --> FLEE: threat detected
  IDLE --> FLEE: threat detected
  SEEK_FOOD --> FLEE: threat detected
  FLEE --> WANDER: prey/neutral calm (2 s)
  FLEE --> RECOVER: predator calm (2 s)
  WANDER --> CHASE: predator/elite finds prey
  CHASE --> ATTACK: in reach
  ATTACK --> CHASE: target > 1.5 × reach
  CHASE --> RECOVER: chase > 6 s (predator)
  CHASE --> RETURN_TO_TERRITORY: chase > 6 s or leash (elite)
  CHASE --> FLEE: target outgrew us / HP < 25%
  RECOVER --> WANDER: 2.5 s
  RETURN_TO_TERRITORY --> IDLE: within 0.5 × territory
  WANDER --> CHASE: neutral aggro (attacked)
  CHASE --> DEAD: killed / eaten
  ATTACK --> DEAD
  FLEE --> DEAD
```

## 4. Detection
* `SpatialGrid` (8-unit cells) is rebuilt every step and holds the player and all living creatures. Queries write into reusable arrays, so there is no per-frame garbage.
* **Threat:** the nearest hunter (the player, a predator, an elite or an awake boss) within `detectionRange` that outsizes us by the eating ratio. The player is noticed only within 70% of that range.
* **Prey:**
  * the nearest tiny or small creature we outsize;
  * or the player, if we outsize them or are hostile to them;
  * elites only consider prey within 1.3× their territory radius;
  * the player is weighted 0.6× in distance, so predators prefer the player.

## 5. Movement
`CreatureManager.integrate` steps:
1. Start from the desired direction.
2. Add separation (weight 1.4), obstacle avoidance (look-ahead feelers, weight 2.2) and world containment.
3. Normalise to length 1 or less.
4. Velocity damping: rate 6, preserving knockback impulses.
5. Collision push-out (`ObstacleMap.resolveCircle`).
6. Rotate the heading toward the velocity at 8 rad/s.

Speed is multiplied by status slow, and stun sets it to 0.

## 6. Fleeing, hunting, attacking, recovery
* Flee runs directly away from the threat. Containment keeps fleeing creatures off the world edge, so they curve along walls.
* Hunting predators eat AI prey on a successful attack. The prey is removed, the predator heals 15%, and the player gets no XP. This makes the ecosystem visibly alive.
* Attacks use `def.attackCooldown` (1.0–1.4 s). Damage goes through `CombatSystem.creatureAttackPlayer`: knockback, the player's invulnerability window, and the Thorn Armor reflect.
* Recovery and territory return both regenerate health, which stops players from kiting a creature down by chipping at it.

## 7. Bosses
* **Trigger:** the player enters the arena with level ≥ the requirement. If under-levelled, a lock toast appears instead.
* **Awakening:**
  * the boss rises (mound hidden);
  * shockwave, roar and screen shake;
  * the HUD boss bar appears.
* **Loop:** chase plus contact melee, with the pattern cooldown at 3.8 s (2.6 s enraged).
* **Patterns** (cycled from `def.boss.patterns`, with a 30% chance to skip one):
  * **slam:** a red circle (radius 3.2 + 0.45 × bossRadius) at the player's position. Impact after a 1.05 s wind-up (0.75 s enraged) deals 1.8× attack and knocks back.
  * **charge:** a red lane toward the player. After the wind-up the boss rushes at 3.4× speed and deals 1.6× attack on contact, once.
  * **volley:** a ring of 10 projectiles (16 when enraged) at 9–12 units/s, each dealing 0.9× attack.
  * **summon:** 3 minions (they do not respawn).
* **Enrage:** at 40–50% HP. +25% speed, faster patterns and a denser volley.
* **Leash:** if the player is more than 2.6× the arena radius away, the boss returns to the centre. After 8 s away it regenerates 0.3% of max HP per second.
* **Defeat:**
  * XP and score;
  * the next world unlocked;
  * a portal opened;
  * `happytime()`;
  * after the final boss, the Victory screen.

## 8. Spawn management
* **Levels (v1.2):** spawn level is player level −3..+5 (elites +2..+6, bosses ≥ player +2). Stats and XP scale from the world's native level. Creatures left more than 3 levels behind are promoted on every player level-up.
* Population comes from the world's `spawnTable`: 36–52 creatures per world, plus elites at fixed territory anchors.
* **Spawn point:** random, free of obstacles, outside hazards and the arena, and at least 14 units + player radius from the player.
* Small and tiny creatures vary ±6% in size.
* **Respawns:**
  * 2–5 s after removal;
  * elites after 45 s;
  * at most 3 per step;
  * capped at the world's `maxCreatures` + 6.

## 9. Performance controls
* Think is throttled to 0.2 s, staggered with a random initial timer, and runs at 0.6 s for creatures more than 70 units from the player.
* All steering is allocation-free (it writes into reusable `{x, z}` objects).
* Grid queries are O(local density).
* Animation is skipped for creatures more than 70 units from the camera.
* Creatures do not use the physics engine.
* Measured in Node 22 on the CI container: a full simulation step costs 0.066–0.086 ms with 38–53 creatures and 106–140 colliders, which is under 1% of a 16.7 ms frame.
