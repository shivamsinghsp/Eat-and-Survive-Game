// Achievements are checked by AchievementSystem against lifetime + run statistics.
// condition.stat names a key in the combined stats object; gte = threshold.
export const ACHIEVEMENTS = Object.freeze([
  { id: 'first_bite', name: 'First Bite', icon: '🍖', description: 'Eat your first creature.', condition: { stat: 'totalEaten', gte: 1 } },
  { id: 'hungry', name: 'Hungry Monster', icon: '😋', description: 'Eat 100 creatures in total.', condition: { stat: 'totalEaten', gte: 100 } },
  { id: 'glutton', name: 'Bottomless Belly', icon: '🌀', description: 'Eat 500 creatures in total.', condition: { stat: 'totalEaten', gte: 500 } },
  { id: 'evolved', name: 'Metamorphosis', icon: '✨', description: 'Evolve for the first time.', condition: { stat: 'evolutions', gte: 1 } },
  { id: 'advanced', name: 'Advanced Species', icon: '🧬', description: 'Reach a stage 2 evolution.', condition: { stat: 'highestStage', gte: 2 } },
  { id: 'apex', name: 'Apex Predator', icon: '👑', description: 'Reach an Apex evolution.', condition: { stat: 'highestStage', gte: 3 } },
  { id: 'level10', name: 'Double Digits', icon: '🔟', description: 'Reach level 10.', condition: { stat: 'bestLevel', gte: 10 } },
  { id: 'predator_slayer', name: 'Predator Slayer', icon: '⚔️', description: 'Defeat 10 predators.', condition: { stat: 'predatorsKilled', gte: 10 } },
  { id: 'elite_hunter', name: 'Elite Hunter', icon: '🏹', description: 'Defeat an elite creature.', condition: { stat: 'elitesKilled', gte: 1 } },
  { id: 'boss_forest', name: 'Forest Savior', icon: '🌳', description: 'Defeat the Forest Guardian.', condition: { stat: 'boss_forest_guardian', gte: 1 } },
  { id: 'boss_desert', name: 'Sandbreaker', icon: '🏜️', description: 'Defeat the Desert Colossus.', condition: { stat: 'boss_desert_colossus', gte: 1 } },
  { id: 'boss_ice', name: 'Icebreaker', icon: '❄️', description: 'Defeat the Ice Titan.', condition: { stat: 'boss_ice_titan', gte: 1 } },
  { id: 'boss_dragon', name: 'Dragon Slayer', icon: '🐉', description: 'Defeat the Lava Dragon.', condition: { stat: 'boss_lava_dragon', gte: 1 } },
  { id: 'survivor', name: 'Survivor', icon: '⏱️', description: 'Survive 10 minutes in one run.', condition: { stat: 'runTime', gte: 600 } },
  { id: 'ability_master', name: 'Ability Master', icon: '💥', description: 'Use abilities 50 times.', condition: { stat: 'abilitiesUsed', gte: 50 } },
  { id: 'collector', name: 'Naturalist', icon: '📖', description: 'Discover 25 creature species.', condition: { stat: 'discovered', gte: 25 } },
]);
