# API & Event Specification

All events are published on the shared `EventBus` (`core/EventBus.js`). The names are constants in `core/Events.js` (`EV.*`). Delivery is synchronous and in subscription order; a listener that throws is logged and does not stop the others.

## Lifecycle events
| Event | Payload | Trigger | Publisher | Subscribers | Expected behaviour |
|---|---|---|---|---|---|
| `STATE_CHANGED` | `{from, to}` | Any lifecycle state change | GameManager | UIManager, Game (menu scene), PlatformEvents | Screens switch; menu backdrop loads; platform happytime on victory |
| `GAME_STARTED` | `{worldId, continued}` | `startRun` | GameManager | — (analytics hook) | — |
| `GAME_PAUSED` | `{}` | `pause()` | GameManager | — | The simulation is already frozen by state |
| `GAME_RESUMED` | `{}` | `resume()` | GameManager | — | — |
| `RUN_ENDED` | summary `{victory, worldId, level, formId, formName, highestStage, eaten, kills, time, xp, score, newHighScore, highScore, bosses, canRevive}` | Death or victory | GameManager | UIManager → DeathScreen | Shows the end screen |
| `WORLD_LOADED` | `{worldId, world, session}` | New session created | GameManager | Game (scene, views, camera, music), UIManager (banner) | The world is built and views attached |

## Player events
| Event | Payload | Trigger | Publisher | Subscribers | Expected behaviour |
|---|---|---|---|---|---|
| `PLAYER_MOVED` | `{x, z}` | At most every 0.25 s while moving | PlayerController | — (hook) | — |
| `PLAYER_DAMAGED` | `{amount, source, player, position, evaded?}` | Damage resolved (or evaded) | CombatSystem | Game (text, vignette, shake, SFX) | Feedback shown |
| `PLAYER_DIED` | `{player, source}` | HP reaches 0 | CombatSystem | GameManager (DEAD + summary + save), Game (VFX/SFX) | Death screen after 0.9 s |
| `PLAYER_REVIVED` | `{}` | Revive | GameManager | Game | Shockwave + SFX |
| `PLAYER_BITE` | `{target, amount, position}` | Contact bite | CombatSystem | Game | Bite SFX |
| `PLAYER_DASH` | `{ability}` | Dash ability used | AbilitySystem | Game | Trail particles + SFX |

## Creature events
| Event | Payload | Trigger | Publisher | Subscribers | Expected behaviour |
|---|---|---|---|---|---|
| `CREATURE_SPAWNED` | `{creature}` | Added to the simulation | CreatureManager | ViewManager | A view is taken from the pool |
| `CREATURE_DAMAGED` | `{creature, amount, source, position}` | Damage on a creature | CombatSystem | Game | Damage numbers |
| `CREATURE_KILLED` | `{creature, eater, xp, position, byPlayer}` | Killed in combat | Eating/CombatSystem | Game, MissionSystem, AchievementSystem | XP text, kill stats |
| `CREATURE_EATEN` | `{creature, eater, xp, position, byPlayer}` | Eaten by the player or an AI | EatingSystem | Game, MissionSystem, AchievementSystem | Chomp VFX, stats |
| `CREATURE_REMOVED` | `{creature}` | Death animation finished | CreatureManager | ViewManager | The view returns to the pool |
| `CREATURE_DISCOVERED` | `{defId, name}` | Species first seen within 26 units | GameSession | AchievementSystem, GameManager (save) | Collection entry unlocked |
| `CREATURE_ATTACK` | `{creature, target, amount}` | Creature melee | CombatSystem | — | — |
| `FOOD_EATEN` | `{food, xp, position}` | Food consumed | EatingSystem | Game, MissionSystem | Pop + XP |
| `PICKUP_COLLECTED` | `{pickup}` | Orb collected | GameSession | Game | Pickup SFX |
| `STATUS_APPLIED` | `{target, type}` | New status effect | CombatSystem | — | — |

## Progression events
| Event | Payload | Trigger | Publisher | Subscribers | Expected behaviour |
|---|---|---|---|---|---|
| `XP_GAINED` | `{amount, total, source}` | Any XP award | ProgressionSystem | — | — |
| `LEVEL_UP` | `{level, player}` | Threshold crossed | ProgressionSystem | GameManager (checkpoint), UIManager (banner), Game (VFX), Mission/Achievement | Level-up feedback |
| `SIZE_CHANGED` | `{size, radius}` | Growth | ProgressionSystem | — (GrowthSystem polls) | — |
| `EVOLUTION_AVAILABLE` | `{formId, choices, level}` | Milestone reached | EvolutionSystem | UIManager (toast) | The Evolve button shows |
| `EVOLUTION_SELECTED` | `{from, to}` | Valid choice made | EvolutionSystem | — | — |
| `EVOLUTION_APPLIED` | `{from, to, form, player}` | Player transformed | EvolutionSystem | ViewManager (rebuild model), Game (VFX/SFX), GameManager (save), Achievement/Mission, PlatformEvents | New model shown, saved |
| `ABILITY_USED` | `{ability, position, radius, heading, hits}` | Ability executed | AbilitySystem | Game, AchievementSystem | Ability VFX/SFX |
| `ABILITY_FAILED` | `{id, reason}` | Cooldown, locked or stunned | AbilitySystem | Game | Soft denied tick |

## World & boss events
| Event | Payload | Trigger | Publisher | Subscribers |
|---|---|---|---|---|
| `HAZARD_DAMAGE` | `{type, amount, entered?, immune?}` | Entering a hazard or a damage tick | HazardSystem | UIManager (warning toast on enter) |
| `BOSS_LOCKED` | `{bossId, name, requiredLevel}` | Entering the arena under-levelled | BossController | UIManager |
| `BOSS_AWAKENED` | `{boss, name}` | Encounter triggered | BossController | UIManager, Game |
| `BOSS_TELEGRAPH` | `{boss, telegraph, kind}` | Pattern wind-up or enrage | BossController | Game (warning SFX) |
| `BOSS_ATTACK` | `{boss, kind, x, z, radius}` | Slam impact | BossController | Game (shockwave) |
| `BOSS_DEFEATED` | `{bossId, name, worldId, nextWorld}` | Boss killed by the player | BossController | GameManager (unlock + save), Game, UI, Mission, Achievement, PlatformEvents |
| `WORLD_UNLOCKED` | `{worldId, name}` | First defeat of the previous boss | GameManager | UIManager |
| `PORTAL_OPENED` | `{worldId, x, z}` | Boss defeated (worlds 1–3) | BossController | ViewManager, UI, Game |
| `PORTAL_ENTERED` | `{worldId}` | Player touches the portal | BossController | GameManager.travel, Game |
| `GAME_VICTORY` | `{worldId}` | Lava Dragon defeated | BossController | GameManager (VICTORY), Game |

## Meta events
| Event | Payload | Publisher | Subscribers |
|---|---|---|---|
| `MISSION_PROGRESS` | `{mission, progress}` | MissionSystem | — |
| `MISSION_COMPLETED` | `{mission, rewardXp}` | MissionSystem | UIManager, Game, GameManager (save) |
| `ACHIEVEMENT_UNLOCKED` | `{achievement}` | AchievementSystem | UIManager, Game, GameManager (save) |

## Public module interfaces
See `TECHNICAL_DESIGN.md §1`. Platform adapter:

```js
const cg = new CrazyGamesAdapter({ enabled, timeoutMs = 4000, onMuteChange });
await cg.init();                       // → boolean; never throws
cg.available / cg.dataAvailable / cg.environment
cg.loadingStart(); cg.loadingStop(); cg.gameplayStart(); cg.gameplayStop(); cg.happytime();
await cg.requestAd('midgame' | 'rewarded', { onStart, onEnd }) // → { shown, error? }; never rejects
cg.dataGet(key); cg.dataSet(key, value);
```
