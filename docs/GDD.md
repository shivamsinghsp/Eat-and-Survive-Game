# Game Design Document — Monster Evolution: Eat to Survive

**Version:** 1.0.0 · **Status:** Implemented (see `KNOWN_ISSUES.md` for open items) · **Tagline:** *Eat. Grow. Evolve. Dominate.*

All numbers in this document come from `src/data/*`. The full generated tables (every creature, form, ability, mission and threshold) are in [`DATA_TABLES.md`](DATA_TABLES.md). If a number here ever disagrees with the code, the code wins and this document must be corrected.

---

## 1. Game introduction

*Monster Evolution – Eat to Survive* is a 3D top-down arcade survival game for the browser. You start as **Sprout**, a small blue-green monster in a living ecosystem. You eat smaller creatures, avoid or fight bigger ones, and grow. At levels 5, 12 and 20 you evolve along a branching tree that ends in one of three **Apex** forms. You travel through four worlds — Green Forest, Burning Desert, Frozen Kingdom and Dragon's Land — and each one ends with a boss.

## 2. Game vision

A *"one more run"* browser game. The core verb (eat things smaller than you) is understood in five seconds. The game keeps showing progress: every bite gives XP, every level makes you visibly bigger, and every evolution changes how you play. The art is cute but powerful: rounded, expressive, stylised monsters with readable silhouettes, built procedurally from one shared design language so the whole bestiary looks like one family.

## 3. Game objectives

* **Short term (seconds):** find and eat edible creatures (green ring), avoid dangerous ones (red ring).
* **Mid term (minutes):** level up, complete the world's mission chain, choose evolutions.
* **Long term (a run):** defeat each world's boss, step through its portal, and reach an Apex form.
* **Meta (across runs):** discover all 51 creatures, unlock all 13 forms, earn 16 achievements and beat your high score.

## 4. Target audience

* **Primary:** casual web players aged 10–35 on CrazyGames, on desktop and mobile, playing 5–20 minute sessions.
* **Secondary:** fans of .io-style "grow and dominate" games who want more depth (builds, bosses, worlds).
* **Accessibility of entry:** no account, no tutorial wall, controls taught by context (toasts, ring colours, how-to screen).

## 5. Gameplay pillars

1. **Instant readability.** You always know what you can eat (green ring) and what can hurt you (red ring).
2. **Satisfying feedback.** Every eat has a chomp sound, particles, a floating XP number, a squash animation and a heal tick.
3. **Meaningful choices.** Three elemental branches that play differently: offence (fire), sustain (nature) and mobility (shadow).
4. **Continuous growth.** Size grows smoothly inside a level, not only at level-ups. The camera zooms out as you grow.
5. **Fair challenge.** Bosses telegraph every big attack, and predators give up chases after a while.

## 6. Core gameplay loop

```mermaid
flowchart LR
  A[Explore] --> B{Creature smaller?}
  B -- yes --> C[Eat: XP + heal + growth]
  B -- no --> D{Fight or flee}
  D -- fight --> E[Bite / ability → kill → XP]
  D -- flee --> A
  C --> F{Level milestone?}
  E --> F
  F -- 5 / 12 / 20 --> G[Evolve: new form + ability]
  F -- no --> A
  G --> H{Boss level reached?}
  H -- yes --> I[Enter red stone arena → boss fight]
  I --> J[Portal → next world]
  J --> A
```

## 7. Game mechanics (overview)

| Mechanic | Module | Section |
|---|---|---|
| Movement | `systems/PlayerController.js`, `engine/PhysicsWorld.js` | §8 |
| Eating | `systems/EatingSystem.js` | §9 |
| Combat | `systems/CombatSystem.js` | §10 |
| Survival (health, regen, hazards) | `CombatSystem`, `HazardSystem` | §11 |
| XP & levels | `systems/ProgressionSystem.js` | §12 |
| Growth | `Player.updateSize`, `systems/GrowthSystem.js` | §13 |
| Evolution | `systems/EvolutionSystem.js` | §14–15 |
| Abilities | `systems/AbilitySystem.js` | §20 |
| Missions / achievements | `MissionSystem.js`, `AchievementSystem.js` | §21–23 |

Every mechanic below lists **Purpose · Player interaction · Rules · Input · Expected behaviour · Edge cases · Dependencies · Acceptance criteria**.

## 8. Movement mechanics

* **Purpose:** responsive, smooth, readable control of the monster.
* **Interaction:** the player steers in 8+ directions (analog on the joystick).
* **Rules:**
  * Velocity eases toward `input × speed` with exponential damping. Acceleration uses rate 34/3·sensitivity; deceleration uses rate 26/3.
  * Heading rotates toward the input direction at 12 rad/s.
  * The speed stat comes from the form plus 1% per level. It is multiplied by status slow, hazard slow and stun (0).
  * On ice, acceleration and deceleration drop to rate 1.1 (slippery).
  * **Dash** (Shift, unlocked at level 3) moves you at 3× speed for 0.2 s along your input direction, or along your heading if you have no input. Cooldown 3.2 s.
* **Input:** WASD / arrow keys; on mobile, a floating virtual joystick on the left half of the screen. Sensitivity setting 0.5–2.0.
* **Expected behaviour:** no jitter, no tunnelling through trees, rocks or ponds, and you can never leave the square world.
* **Edge cases:**
  * Diagonal keyboard input is normalised, so it is not faster.
  * Window blur clears held keys and auto-pauses.
  * Growing inside a narrow gap: the collider is pushed out of obstacles.
  * Teleport abilities walk back along their path to the nearest free spot.
* **Dependencies:** `PhysicsWorld` (Rapier character controller), with `ObstacleMap` as the fallback solver.
* **Acceptance:** the player moves more than 1 unit after holding W for 1 s (smoke test). The player never overlaps a collider or leaves the bounds (`resolveCircle` runs after every move).

## 9. Eating mechanics

* **Purpose:** the core verb. It drives XP, healing and growth.
* **Interaction:** touch an edible creature. Eating is automatic, so no button is needed.
* **Rules:**
  * Edible when `player.size ≥ target.size × 1.2` (configurable as `BALANCE.eat.sizeRatio`).
  * The target must be alive and not already consumed.
  * The target must be within `playerRadius + targetRadius + 0.8`.
  * Bosses can never be eaten.
  * Each eat awards `creature.xp × world.xpMultiplier`, heals 4% of max HP and adds growth progress.
  * At most one eat every 0.12 s, which keeps chomps readable.
  * Food items (berries, cactus fruit, frost berries, fire fruit) are always edible. They give small XP plus healing and regrow after 20 s.
  * **Corpses:** a creature killed by the player in combat is devoured automatically and awards its XP.
* **Expected behaviour:** a bite animation, coloured particles, a chomp sound, a floating "+XP" and a HUD update, all in the same frame the creature is removed.
* **Edge cases:**
  * The same creature can never award XP twice (`rewarded` flag), whether it was eaten, killed, or both.
  * Creatures eaten by AI predators give the player nothing.
  * A creature that dies during its death animation cannot be eaten again.
* **Dependencies:** `ProgressionSystem`, `CreatureManager`, the spatial grid.
* **Acceptance:** `tests/eating.test.js` (smaller eaten, larger refused, out-of-range refused, duplicate prevented, XP correct, bosses refused).

**Giants (v1.2):** once your radius reaches 2.0, small props (radius < 1.3) no longer block you. Big rocks, trees, ponds and world walls still do.

**Catchability rules (v1.1):**
* A creature fleeing from the player runs at most 85% of the player's current speed.
* Runners tire after 2.5 s (45% speed for 1.6 s).
* Prey notice the player at 70% of their detection range.
* Guide arrows point to the nearest edible creature (green) and the nearest threat (red).

## 10. Combat mechanics

* **Purpose:** let players turn the tables on bigger creatures and fight bosses.
* **Rules:**
  * **Player bite:** when touching a creature that is not edible and lies in front of you (dot product > 0.15), you deal `attack` damage every 0.5 s. Passives can add burn or poison to bites.
  * **Damage formula:** `max(1, raw × (1 − def/(def+40)))`. Player damage reduction from passives and Shadow Dash is applied after that.
  * **Invulnerability:** 0.55 s after a melee hit on the player; 0.15 s per creature after a player bite.
  * **Knockback** scales with the attacker/target size ratio.
  * Evade passives (Swift, Ghost Step, Void Hunger) can negate a melee hit and show "MISS".
  * The Thorn Armor passive reflects 20% of melee damage.
  * **Solid bodies:** the player cannot pass through creatures that are too big to eat; overlap is resolved by mass (bosses 4× heavier).
* **Edge cases:**
  * Status damage ignores invulnerability but is true damage.
  * Damage to dead targets is ignored.
  * The kill reward goes to the last attacker.
* **Acceptance:** `tests/combat.test.js`.

## 11. Survival mechanics

* **Health and regeneration:** regeneration resumes 3.5 s after the last damage. Rate: `1.5 × regen × (1 + level × 0.1)` HP/s.
* **Healing:** level-ups heal 25%; eating heals 4%; heal pickups restore 20%; evolving restores full HP.
* **Death:** HP reaches 0 → death animation → death screen with run stats. The saved run is cleared.
* **Revive:** once per run, optional, via a rewarded ad when the platform offers one. Revives at 50% HP with 3 s of invulnerability.
* **Restart:** a fresh level-1 Sprout in the same world (or the world's start level).

## 12. XP and leveling

* XP is cumulative. The thresholds are `0, 100, 250, 450, 700, 1000, 1350, 1750, 2200, 2700, 3250, 3850, 4500, 5200, 5950, 6750, 7600, 8500, 9450, 10450` (levels 1–20).
* XP sources: eating, combat kills, food, missions and XP orbs dropped by elites and bosses.
* World XP multipliers: Forest ×1.6, Desert ×1.4, Ice ×1.3, Dragon ×1.2. Boss rewards are absolute.
* Per-level stat growth: HP +8%, Attack +7%, Defense +5%, Speed +1%.
* **Measured pacing** (from `scripts/balance-sim.mjs`, an automated bot playing the real simulation):

  | Milestone | Time |
  |---|---|
  | Level 5 | about 1.1–1.5 min |
  | Level 12 | about 5–6 min |
  | Level 20 (Apex) | about 9–11 min |
  | Full four-world clear (efficient bot) | about 14–20 min, including deaths |

  Human players, who explore, read and dodge less precisely, are expected to take roughly 30–45 minutes for a full clear.

## 13. Creature growth

* `size = form.sizeBase × (1 + 0.06 × (level − 1 + levelProgress))`, capped at 5.5. Collision radius = `size × 0.5`.
* Growth is continuous: every XP gain inside a level increases size a little (`SIZE_CHANGED`).
* The visible size eases toward the gameplay size (rate 4/s). The Rapier collider is rebuilt when the radius changes by more than 0.02.
* The camera zoom is `1 + (size − 1) × 0.42`, capped at 2.7×.
* Edibility updates immediately, because it reads the current gameplay size.

## 14. Evolution mechanics

* **Purpose:** the main source of player choice and identity.
* **Rules:**
  * At level 5, Sprout chooses Emberclaw, Thornback or Shadowfang.
  * At level 12, each stage-1 form chooses between two advanced forms.
  * At level 20, each element evolves into its Apex form.
  * Choices are resolved from `EVOLUTION_TREE[currentForm]`. Invalid choices are rejected.
  * Evolving changes the **real player entity**: form, stats, size and collider, active ability and passive. It also restores HP, resets cooldowns, plays the transformation VFX and SFX, and records history.
  * Apex forms keep the passive of the stage-2 form they evolved from (`inheritPassive`).
* **Interaction:** when a milestone is reached, the evolution screen **opens automatically** after a short delay (not during boss fights) and pauses the game. A pulsing **Evolve** button (key E) also stays available. The player selects a card, presses **Evolve**, then confirms in a dialog, so selection is never accidental. **Later** postpones the choice until three levels past the milestone; after that the screen hides the Later button.
* **Element lock (v1.2):** the element chosen at level 5 is permanent for the run. Later evolution screens show only that element's forms; the other elements' forms are listed as locked.
* **Look:** forms grow visibly more dangerous with each stage (menace 0–3): slit eyes and angry brows, then snarling fangs, broader shoulders, claws, spikes and horns, then glowing eyes, a crown and an aura.
* **Edge cases:**
  * Starting a later world (start level 7, 12 or 16) opens the screen right away, once per missed milestone.
  * Postponing never blocks levelling.
  * A choice must be made by the time the next milestone arrives, because milestones chain.
* **Acceptance:** `tests/evolution.test.js`, and the smoke-test step "evolution applied to player".

## 15. Evolution tree

```mermaid
flowchart TD
  S[Sprout] -->|Lv 5| E[Emberclaw 🔥]
  S -->|Lv 5| T[Thornback 🌿]
  S -->|Lv 5| F[Shadowfang 🌑]
  E -->|Lv 12| IR[Inferno Rex]
  E -->|Lv 12| MD[Magma Drake]
  T -->|Lv 12| FT[Forest Titan]
  T -->|Lv 12| VB[Venom Beast]
  F -->|Lv 12| PS[Phantom Stalker]
  F -->|Lv 12| NR[Night Reaper]
  IR -->|Lv 20| ST[👑 Solar Tyrant]
  MD -->|Lv 20| ST
  FT -->|Lv 20| GC[👑 Gaia Colossus]
  VB -->|Lv 20| GC
  PS -->|Lv 20| VS[👑 Void Sovereign]
  NR -->|Lv 20| VS
```

| Form | Active ability | Passive | Playstyle |
|---|---|---|---|
| Emberclaw | Fire Burst (AoE + burn) | Hot Blood (+10% ATK) | Aggressive brawler |
| Thornback | Poison Spikes (AoE + poison) | Thorn Armor (20% reflect) | Tank / sustain |
| Shadowfang | Shadow Dash (fast dash, −50% damage, slashes) | Swift (10% evade) | Hit-and-run |
| Inferno Rex | Inferno Roar (big AoE + burn) | Burning Bite | Glass-cannon fire |
| Magma Drake | Magma Breath (cone) | Molten Hide (lava/heat immune, −15% damage) | Fire tank, hazard walker |
| Forest Titan | Earthquake Stomp (AoE + stun) | Ancient Bark (−20% damage, +50% regen) | Unkillable wall |
| Venom Beast | Toxic Nova (huge poison) | Venom Fangs (poison bites) | Damage over time |
| Phantom Stalker | Phantom Blink (teleport + invuln + AoE) | Ghost Step (22% evade) | Evasion |
| Night Reaper | Reaper Scythe (heavy spin) | Soul Harvest (heal 8% per kill) | Snowballing assassin |
| Solar Tyrant | Supernova | Radiance + inherited passive | Apex fire |
| Gaia Colossus | Gaia's Wrath (AoE, stun, heal) | Lifebloom + inherited passive | Apex nature |
| Void Sovereign | Eclipse (blink, 1.5 s invuln, AoE) | Void Hunger + inherited passive | Apex shadow |

Every form has a unique procedural model and colour scheme, stats, an active ability, a passive (all except Sprout), a description, a transformation colour and an evolution-history entry.

## 16a. Creature levels (v1.2)
* **Spawn level:** each creature spawns at a level between *player level − 3* and *player level + 5*. Elites spawn at +2..+6. Bosses spawn at max(arena requirement, player + 2).
* **Stat scaling** is relative to the world's `nativeLevel` (Forest 3, Desert 9, Ice 14, Dragon 18):
  * health and attack ±9% per level;
  * defense ±5% per level;
  * XP ±4% per level;
  * the multiplier is clamped to 0.6–2.8×.
* **Keeping up:** when you level up, living creatures more than 3 levels behind are promoted. Travelling to a new world spawns everything around your arriving level.
* **Display:** creatures you can't eat show a "Lv N" tag; the boss bar shows the boss's level.
* Size (and therefore edibility) is set by species and world, so the green and red rings stay reliable.

## 16. Creature ecosystem

51 creatures in 6 categories: 9 tiny, 16 small, 9 neutral, 9 predator, 4 elite and 4 boss. Full per-world tables are in `DATA_TABLES.md`.

| Category | Examples | Behaviour |
|---|---|---|
| Tiny prey | Tiny Bug, Forest Beetle, Little Mouse, Mushroom Creature | Wander; flee from anything that can eat them |
| Small | Forest Rabbit, Green Slime, Small Dino, Little Bird | Roam, forage for food items, flee from predators |
| Neutral | Forest Turtle, Friendly Mushroom Monster, Small Golem | Wander; fight back when attacked; flee when badly hurt |
| Predator | Wild Fang, Forest Hunter, Venom Scorpion, Rock Monster | Hunt smaller creatures and similar-sized players; pounce or charge; give up long chases; retreat when hurt |
| Elite | Alpha Wolf, Giant Venom Monster, Ancient Guardian, Lava Wyrm | Guard a territory (gold ring), attack intruders, return home and heal; drop pickups |
| Boss | Forest Guardian, Desert Colossus, Ice Titan, Lava Dragon | Arena encounter with a health bar, telegraphed patterns, enrage and portal reward |

The ecosystem is alive: predators hunt and eat AI prey, foragers race the player for berries, and population is topped up by respawns away from the player.

## 17. Enemy behaviour

Finite-state machines: IDLE, WANDER, SEEK_FOOD, FLEE, CHASE, ATTACK, RECOVER, RETURN_TO_TERRITORY and DEAD. Details are in `AI_AND_CREATURE_BEHAVIOR.md`. Key fairness rules:

* Predators give up after 6 s of chasing.
* Predators flee once you outgrow them.
* Elites never leave their territory beyond 2.2× its radius.
* Every boss attack except contact melee is telegraphed (red circle or lane) for 0.75–1.05 s.

## 18. World design

| World | Difficulty | Start level | Boss (required level) | Signature |
|---|---|---|---|---|
| Green Forest | Beginner | 1 | Forest Guardian (9) | Trees, mushrooms, flowers, ponds with lily pads, winding paths, swaying grass, pollen |
| Burning Desert | Intermediate | 7 | Desert Colossus (11) | Dunes, mesas, cacti, ruined pillars, bones, drifting sand |
| Frozen Kingdom | Advanced | 12 | Ice Titan (17) | Snowy pines, ice spikes, crystals, snowfall, ice patches |
| Dragon's Land | Expert | 16 | Lava Dragon (20) | Volcanic rock, obsidian spikes, dragon ribs, dead trees, lava pools, embers |

* Worlds are pure configuration (`data/worlds.js`). Layouts are generated deterministically from a seed (`WorldManager.generateLayout`) and shared by the simulation and the renderer.
* The playfield is a flat square, ±70–85 units, rimmed by raised terrain and a prop wall.
* The spawn point is always clear. The boss arena is a red rune circle of standing stones in the south-east quadrant. Elite territories are marked with gold rings.
* **Unlocking:** defeating a world's boss unlocks the next world for the World Select screen, and opens a portal that carries the current run into it.

## 19. Environmental hazards

| Hazard | World | Effect |
|---|---|---|
| Thorns | Forest | 4 dps, 75% speed |
| Heat zone | Desert | 7 dps |
| Quicksand | Desert | 45% speed |
| Ice | Frozen | slippery (very low acceleration and friction) |
| Snow drift | Frozen | 55% speed |
| Frost | Frozen | 10 dps, 70% speed |
| Lava | Dragon | 28 dps, 80% speed |

* Entering a hazard shows a warning toast.
* Magma Drake's Molten Hide (and Solar Tyrant, through inheritance) is immune to lava and heat.
* Creatures are adapted to their world and are not damaged by hazards. This is a design simplification and is documented.

## 20. Special abilities

The reusable `AbilitySystem` runs every ability from data (`data/abilities.js`). Each ability defines: id, name, description, icon, cooldown, duration, range, damage, attackScale, effect kind (`aoe`, `cone`, `dash` or `blink`) with status/stun/heal/knockback, VFX, SFX, unlock and requirements.

* Damage is `damage + attack × attackScale`, then mitigated by defense.
* Range is `ability.range + playerRadius`, so abilities scale with growth.
* Released abilities: generic Dash plus 12 form abilities: Fire Burst, Poison Spikes, Shadow Dash, Inferno Roar, Magma Breath, Earthquake Stomp, Toxic Nova, Phantom Blink, Reaper Scythe, Supernova, Gaia's Wrath and Eclipse.
* **Input:** Space for the primary ability, Shift for dash. On touch devices these are on-screen buttons.
* **Edge cases:**
  * Using an ability on cooldown plays a soft "denied" tick and does nothing.
  * Stunned players cannot use abilities.
  * Abilities ignore dormant bosses.

## 21. Missions and challenges

17 missions in per-world chains, for example "Eat 5 creatures", "Reach level 5", "Defeat 2 predators", "Survive 3 minutes in the desert" and "Defeat the Lava Dragon".

* All incomplete missions of the current world progress at once. The HUD shows the first incomplete one with a progress bar.
* Completing a mission awards bonus XP and a toast.
* Progress persists across runs, except *survive_time* missions, which reset per run.

## 22. Rewards

* **Per action:** XP, healing and growth.
* **Elites and bosses:** pickup orbs (heal 20% or XP).
* **Missions:** bonus XP.
* **Bosses:**
  * an absolute XP reward;
  * +2,500 score;
  * the next world unlocked;
  * a portal to it;
  * the platform `happytime()` call.
* **Meta rewards:** new creature cards in the Collection, unlocked forms, achievements and a high score.

## 23. Achievements

16 achievements (`data/achievements.js`): first bite, 100 eaten, 500 eaten, first evolution, stage 2, Apex, level 10, 10 predators, elite slain, one per boss, survive 10 minutes, 50 abilities used, and discover 25 species. They are tracked from lifetime statistics and saved immediately.

## 24. UI and HUD

* **Screens:**
  * Loading.
  * Main menu: animated logo, live 3D backdrop with the four starter monsters, Continue, Play / World Select, Collection, How to Play, Settings and Sound.
  * In-game HUD.
  * Evolution, Pause, Death / Victory, Settings, Collection and How to Play.
  * Confirm dialog and toasts.
* **HUD:**
  * Top-left: form portrait with level badge, name, HP bar with a damage ghost, XP bar and evolution milestone pips.
  * Top-centre: boss bar.
  * Top-right: pause button and mission card.
  * Bottom-left: minimap (edible creatures green, dangerous red, others yellow; arena crown; portal).
  * Bottom-right: dash and ability buttons with radial cooldown, plus the Evolve button.
  * The centre of the screen stays clear.
* Full specification: `UI_UX_SPECIFICATION.md`.

## 25. Audio design

All audio is synthesised at runtime with the Web Audio API, so the game ships no audio files and needs no licences.

* **SFX:** chomp, bite, hit, hurt, level-up arpeggio, evolution swell, fire, poison, shadow/dash, slash, stomp, apex, roar, boom, warning, pickup, mission, achievement, click, death, victory and portal. Each has slight pitch randomisation and a per-sound rate limit.
* **Music:** a generative per-world loop (scale, root, tempo and waveforms from the world config) with a pad chord progression, a sparse melody with delay, bass and hi-hat ticks.
* **Behaviour:**
  * Separate music and SFX volumes.
  * The master mute toggle persists.
  * Audio is muted automatically during ads and when the platform requests it.
  * The audio context is suspended while the tab is hidden.
  * Audio unlocks on the first gesture, as autoplay policies require.

## 26. Visual direction

* **Style:** stylised low-poly plus toon shading (`MeshToonMaterial` with a 4-step gradient), ACES tone mapping and soft PCF shadows. The palette is saturated but harmonious per world.
* **Creature language:**
  * Rounded bodies, oversized glossy eyes with highlights, small feet, and accent colours on belly and feet.
  * Glowing details for fire, shadow and lava creatures.
  * Sprout is the reference proportion for all bipeds.
* **Body plans:** biped, quad, dragon, blob, bug, bird, mushroom, turtle and golem. Features are composed from data: horns, spikes, ears, tails (flame, leaf, spike, stinger…), wings, crests (sprout, leaves, tree, crown, frill), crowns and auras.
* **Animation:** procedural idle bob, walk/run cycles, eat, attack lunge, hurt recoil, death topple, ability spin, evolution spiral, blinking eyes, wagging tails and flapping wings.
* **Effects:**
  * Pooled GPU particles.
  * Shockwave rings and light pillars.
  * Telegraph decals.
  * Floating damage and XP text, screen flash and a damage vignette.
  * Camera shake.
  * Swaying vegetation (vertex-shader wind).
  * Animated pond ripples and pulsing lava.

## 27. Difficulty progression

* **Within a world:** prey first, then neutrals, then predators, then the elite, then the boss.
* **Across worlds:**
  * Each world's start level is above the previous world's boss requirement.
  * Creature stats and predator speed rise.
  * Hazards escalate (thorns, then heat and quicksand, then ice, then lava).
* **Bosses** enrage at 40–50% HP: faster patterns, +25% speed and a 16-projectile volley.

## 28. Game balancing

All tunables live in `data/balance.js`, `data/creatures.js`, `data/worlds.js` and `data/abilities.js`.

* Balance is checked with a headless bot (`node scripts/balance-sim.mjs <world> <minutes> <seed>`) that plays the real simulation.
* Tuning history is in `CHANGELOG.md`. Examples:
  * prey flee multiplier 1.35 → 1.12, so prey are catchable;
  * world XP multipliers re-tuned;
  * boss XP made absolute;
  * late bosses' HP increased (Ice Titan 9,500, Lava Dragon 15,000);
  * boss leash regeneration reduced to 0.5%/s after 3 s out of range (it was 2%/s, which made late bosses unwinnable once you retreated).

## 29. Replayability

* Three branches × two advanced forms give six distinct builds and three Apex outcomes.
* Procedural creature behaviour and the live ecosystem make runs play out differently.
* World Select lets you jump straight to later worlds once unlocked.
* Per-world missions, achievements, high score and Collection completion add long-term goals.

## 30. Future expansion possibilities

* GLB art drop-in: `AssetManager` already loads GLTF with a procedural fallback.
* More branches per stage, hybrid evolutions and mutations, and daily challenge seeds.
* Leaderboards and cloud saves through the CrazyGames user and data modules.
* An endless "Apex Arena" mode and seasonal worlds (Ocean, Sky Islands).
* Cosmetic skins, and rewarded-ad boosts such as double XP for 2 minutes (optional only).
