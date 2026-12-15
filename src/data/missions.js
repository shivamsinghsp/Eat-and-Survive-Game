// Missions are evaluated by MissionSystem against run statistics. Each world has a mission chain;
// the first incomplete mission of the current world is the active HUD mission.
// type: eat_count | eat_category | reach_level | evolve | defeat_boss | kill_category | survive_time | eat_food
export const MISSIONS = Object.freeze([
  { id: 'f1', world: 'forest', type: 'eat_count', count: 5, rewardXp: 40, title: 'First Bites', description: 'Eat 5 creatures.' },
  { id: 'f2', world: 'forest', type: 'eat_food', count: 5, rewardXp: 40, title: 'Berry Picker', description: 'Eat 5 berries.' },
  { id: 'f3', world: 'forest', type: 'reach_level', count: 5, rewardXp: 80, title: 'Growing Up', description: 'Reach level 5.' },
  { id: 'f4', world: 'forest', type: 'evolve', count: 1, rewardXp: 100, title: 'First Evolution', description: 'Evolve into a new form.' },
  { id: 'f5', world: 'forest', type: 'kill_category', category: 'predator', count: 2, rewardXp: 150, title: 'Turn the Tables', description: 'Defeat 2 predators.' },
  { id: 'f6', world: 'forest', type: 'defeat_boss', count: 1, rewardXp: 300, title: 'Heart of the Forest', description: 'Defeat the Forest Guardian.' },

  { id: 'd1', world: 'desert', type: 'eat_count', count: 15, rewardXp: 150, title: 'Desert Feast', description: 'Eat 15 creatures.' },
  { id: 'd2', world: 'desert', type: 'survive_time', count: 180, rewardXp: 200, title: 'Sunburnt', description: 'Survive 3 minutes in the desert.' },
  { id: 'd3', world: 'desert', type: 'kill_category', category: 'predator', count: 4, rewardXp: 300, title: 'Apex of the Dunes', description: 'Defeat 4 predators.' },
  { id: 'd4', world: 'desert', type: 'defeat_boss', count: 1, rewardXp: 600, title: 'Topple the Colossus', description: 'Defeat the Desert Colossus.' },

  { id: 'i1', world: 'ice', type: 'eat_count', count: 20, rewardXp: 300, title: 'Winter Rations', description: 'Eat 20 creatures.' },
  { id: 'i2', world: 'ice', type: 'kill_category', category: 'elite', count: 1, rewardXp: 600, title: 'Guardian Breaker', description: 'Defeat an elite creature.' },
  { id: 'i3', world: 'ice', type: 'reach_level', count: 16, rewardXp: 500, title: 'Unstoppable', description: 'Reach level 16.' },
  { id: 'i4', world: 'ice', type: 'defeat_boss', count: 1, rewardXp: 900, title: 'Shatter the Titan', description: 'Defeat the Ice Titan.' },

  { id: 'g1', world: 'dragon', type: 'eat_count', count: 25, rewardXp: 600, title: 'Dragon Food', description: 'Eat 25 creatures.' },
  { id: 'g2', world: 'dragon', type: 'reach_level', count: 20, rewardXp: 800, title: 'Apex Predator', description: 'Reach level 20 and become an Apex.' },
  { id: 'g3', world: 'dragon', type: 'defeat_boss', count: 1, rewardXp: 2000, title: 'Dragon Slayer', description: 'Defeat the Lava Dragon.' },
]);

export function missionsForWorld(worldId) {
  return MISSIONS.filter((m) => m.world === worldId);
}
