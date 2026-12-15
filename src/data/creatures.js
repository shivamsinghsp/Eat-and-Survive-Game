// AI-controlled creature definitions. Pure data: rendering reads `model`, AI reads `aiType` & ranges,
// combat reads stats, eating reads `size` & `xp`. Add a creature by adding an entry + referencing it
// from a world's spawn table in worlds.js. No engine code changes required.
//
// category: tiny | small | neutral | predator | elite | boss
// aiType:   prey | forager | neutral | predator | elite | boss

const ANIM_SMALL = { idleBob: 0.06, walkCycle: 14, runCycle: 20 };
const ANIM_MED = { idleBob: 0.05, walkCycle: 10, runCycle: 15 };
const ANIM_BIG = { idleBob: 0.03, walkCycle: 6, runCycle: 9 };

// Visual danger by category: prey stay cute, predators snarl, elites & bosses look terrifying.
const MENACE = { tiny: 0, small: 0, neutral: 0, predator: 1, elite: 2, boss: 3 };

function c(def) {
  def = { ...def, model: { menace: MENACE[def.category] ?? 0, ...def.model } };
  const animations = def.animations || (def.size < 1 ? ANIM_SMALL : def.size < 3 ? ANIM_MED : ANIM_BIG);
  return Object.freeze({
    evolutionPath: null,
    abilities: [],
    attackCooldown: 1.2,
    attackRange: 0.5,
    fleeSpeedMul: 1.12,
    modelPath: `procedural:${def.model.plan}`,
    ...def,
    animations,
  });
}

export const CREATURES = Object.freeze({
  // ─────────────────────── GREEN FOREST ───────────────────────
  tiny_bug: c({
    id: 'tiny_bug', name: 'Tiny Bug', category: 'tiny', aiType: 'prey', worlds: ['forest'],
    description: 'A harmless glowing bug. The perfect first snack.',
    model: { plan: 'bug', body: 0x9ccc65, accent: 0x33691e, eye: 0x111111, glow: 0xeeff41, legs: 6 },
    size: 0.35, health: 6, attack: 0, defense: 0, speed: 3.6, xp: 12, detectionRange: 5,
  }),
  forest_beetle: c({
    id: 'forest_beetle', name: 'Forest Beetle', category: 'tiny', aiType: 'prey', worlds: ['forest'],
    description: 'A shiny beetle with a crunchy shell.',
    model: { plan: 'bug', body: 0x1565c0, accent: 0x0d47a1, eye: 0x111111, horns: { count: 1, color: 0x0d47a1, size: 0.6 }, legs: 6 },
    size: 0.45, health: 10, attack: 0, defense: 1, speed: 3.4, xp: 16, detectionRange: 5,
  }),
  little_mouse: c({
    id: 'little_mouse', name: 'Little Mouse', category: 'tiny', aiType: 'forager', worlds: ['forest'],
    description: 'A quick, nervous mouse always looking for berries.',
    model: { plan: 'quad', body: 0xbcaaa4, belly: 0xefebe9, accent: 0xf48fb1, eye: 0x111111, ears: 'round', tail: 'long' },
    size: 0.55, health: 12, attack: 0, defense: 0, speed: 4.6, xp: 20, detectionRange: 7,
  }),
  mushroom_critter: c({
    id: 'mushroom_critter', name: 'Mushroom Creature', category: 'tiny', aiType: 'prey', worlds: ['forest'],
    description: 'A wobbly little mushroom with legs.',
    model: { plan: 'mushroom', body: 0xfff3e0, accent: 0xe53935, eye: 0x111111 },
    size: 0.6, health: 14, attack: 0, defense: 1, speed: 3.0, xp: 22, detectionRange: 5,
  }),
  forest_rabbit: c({
    id: 'forest_rabbit', name: 'Forest Rabbit', category: 'small', aiType: 'forager', worlds: ['forest'],
    description: 'A fluffy rabbit that bolts at the first sign of danger.',
    model: { plan: 'quad', body: 0xd7ccc8, belly: 0xffffff, accent: 0xa1887f, eye: 0x111111, ears: 'long', tail: 'puff' },
    size: 0.85, health: 22, attack: 2, defense: 1, speed: 5.0, xp: 34, detectionRange: 8,
  }),
  green_slime: c({
    id: 'green_slime', name: 'Green Slime', category: 'small', aiType: 'forager', worlds: ['forest'],
    description: 'A bouncy jelly blob. Tastes like lime.',
    model: { plan: 'blob', body: 0x76ff03, accent: 0x33691e, eye: 0x111111, translucent: true },
    size: 0.95, health: 28, attack: 3, defense: 2, speed: 3.4, xp: 40, detectionRange: 6,
  }),
  little_bird: c({
    id: 'little_bird', name: 'Little Bird', category: 'small', aiType: 'prey', worlds: ['forest'],
    description: 'A round songbird that hops around the clearings.',
    model: { plan: 'bird', body: 0xffca28, belly: 0xfff8e1, accent: 0xff7043, eye: 0x111111 },
    size: 0.8, health: 16, attack: 1, defense: 0, speed: 4.8, xp: 30, detectionRange: 9,
  }),
  small_dino: c({
    id: 'small_dino', name: 'Small Dino', category: 'small', aiType: 'forager', worlds: ['forest'],
    description: 'A curious baby dinosaur with a stubby tail.',
    model: { plan: 'quad', body: 0x26a69a, belly: 0xb2dfdb, accent: 0x00695c, eye: 0x111111, tail: 'long', spikes: { count: 3, color: 0xffb74d, size: 0.5 } },
    size: 1.15, health: 40, attack: 5, defense: 3, speed: 4.4, xp: 55, detectionRange: 8,
  }),
  forest_turtle: c({
    id: 'forest_turtle', name: 'Forest Turtle', category: 'neutral', aiType: 'neutral', worlds: ['forest'],
    description: 'A calm turtle with a mossy shell. Bites back if bothered.',
    model: { plan: 'turtle', body: 0x9ccc65, shell: 0x558b2f, accent: 0x33691e, eye: 0x111111 },
    size: 1.4, health: 70, attack: 7, defense: 10, speed: 2.4, xp: 80, detectionRange: 6,
  }),
  mushroom_monster: c({
    id: 'mushroom_monster', name: 'Friendly Mushroom Monster', category: 'neutral', aiType: 'neutral', worlds: ['forest'],
    description: 'A big, friendly mushroom. Friendly until you take a bite.',
    model: { plan: 'mushroom', body: 0xffe0b2, accent: 0x8e24aa, eye: 0x111111, spots: 0xffffff },
    size: 1.6, health: 85, attack: 8, defense: 5, speed: 2.8, xp: 95, detectionRange: 6,
  }),
  small_golem: c({
    id: 'small_golem', name: 'Small Golem', category: 'neutral', aiType: 'neutral', worlds: ['forest'],
    description: 'A pebble golem that guards its patch of moss.',
    model: { plan: 'golem', body: 0x90a4ae, accent: 0x78909c, eye: 0x00e5ff, glow: 0x00e5ff, moss: 0x7cb342 },
    size: 1.9, health: 120, attack: 10, defense: 14, speed: 2.6, xp: 130, detectionRange: 7,
  }),
  wild_fang: c({
    id: 'wild_fang', name: 'Wild Fang', category: 'predator', aiType: 'predator', worlds: ['forest'],
    description: 'A scrappy wild wolf pup that hunts anything smaller than itself.',
    model: { plan: 'quad', body: 0x8d6e63, belly: 0xd7ccc8, accent: 0x4e342e, eye: 0xffeb3b, ears: 'pointy', tail: 'long', teeth: true },
    size: 1.7, health: 90, attack: 10, defense: 4, speed: 5.2, xp: 120, detectionRange: 11, abilities: ['pounce'],
  }),
  forest_hunter: c({
    id: 'forest_hunter', name: 'Forest Hunter', category: 'predator', aiType: 'predator', worlds: ['forest'],
    description: 'A striped jungle cat that stalks the tall grass.',
    model: { plan: 'quad', body: 0xff8f00, belly: 0xffe0b2, accent: 0x3e2723, eye: 0x76ff03, ears: 'pointy', tail: 'long', stripes: 0x3e2723, teeth: true },
    size: 2.2, health: 140, attack: 14, defense: 6, speed: 5.4, xp: 190, detectionRange: 12, abilities: ['pounce'],
  }),
  alpha_wolf: c({
    id: 'alpha_wolf', name: 'Alpha Wolf', category: 'elite', aiType: 'elite', worlds: ['forest'],
    description: 'The leader of the pack. Fiercely guards its den.',
    model: { plan: 'quad', body: 0x546e7a, belly: 0xeceff1, accent: 0x263238, eye: 0xff1744, glow: 0xff1744, ears: 'pointy', tail: 'long', teeth: true, spikes: { count: 4, color: 0x263238, size: 0.6 } },
    size: 3.2, health: 360, attack: 20, defense: 10, speed: 5.6, xp: 480, detectionRange: 13, attackCooldown: 1.0, abilities: ['pounce'],
  }),
  forest_guardian: c({
    id: 'forest_guardian', name: 'Forest Guardian', category: 'boss', aiType: 'boss', worlds: ['forest'],
    description: 'An ancient tree-golem awakened to defend the heart of the forest.',
    model: { plan: 'golem', body: 0x6d4c41, accent: 0x3e2723, eye: 0x76ff03, glow: 0x76ff03, moss: 0x43a047, crest: 'tree', crestColor: 0x2e7d32 },
    size: 6.5, health: 1500, attack: 18, defense: 12, speed: 3.6, xp: 600, detectionRange: 30, attackCooldown: 1.4,
    boss: { patterns: ['slam', 'charge', 'volley', 'summon'], summon: 'forest_rabbit', projectileColor: 0x76ff03, enrageAt: 0.4 },
  }),

  // ─────────────────────── BURNING DESERT ───────────────────────
  sand_beetle: c({
    id: 'sand_beetle', name: 'Sand Beetle', category: 'tiny', aiType: 'prey', worlds: ['desert'],
    description: 'A golden beetle that burrows in the dunes.',
    model: { plan: 'bug', body: 0xffca28, accent: 0x8d6e63, eye: 0x111111, legs: 6 },
    size: 0.5, health: 14, attack: 0, defense: 2, speed: 3.8, xp: 18, detectionRange: 6,
  }),
  scorpling: c({
    id: 'scorpling', name: 'Scorpling', category: 'tiny', aiType: 'prey', worlds: ['desert'],
    description: 'A baby scorpion. Its sting is mostly bluff.',
    model: { plan: 'bug', body: 0xd84315, accent: 0x6d4c41, eye: 0x111111, tail: 'stinger', claws: true, legs: 6 },
    size: 0.65, health: 18, attack: 2, defense: 2, speed: 4.0, xp: 24, detectionRange: 6,
  }),
  jerboa: c({
    id: 'jerboa', name: 'Desert Jerboa', category: 'small', aiType: 'forager', worlds: ['desert'],
    description: 'A big-eared hopper that is very hard to catch.',
    model: { plan: 'quad', body: 0xe6c79c, belly: 0xfff8e1, accent: 0xa1887f, eye: 0x111111, ears: 'long', tail: 'long' },
    size: 0.95, health: 30, attack: 2, defense: 1, speed: 5.8, xp: 36, detectionRange: 10,
  }),
  cactus_critter: c({
    id: 'cactus_critter', name: 'Cactus Critter', category: 'small', aiType: 'prey', worlds: ['desert'],
    description: 'A prickly little cactus that waddles between dunes.',
    model: { plan: 'blob', body: 0x66bb6a, accent: 0x2e7d32, eye: 0x111111, spikes: { count: 6, color: 0xfff9c4, size: 0.4 }, flower: 0xff4081 },
    size: 1.05, health: 40, attack: 3, defense: 6, speed: 3.0, xp: 42, detectionRange: 6,
  }),
  dune_lizard: c({
    id: 'dune_lizard', name: 'Dune Lizard', category: 'small', aiType: 'forager', worlds: ['desert'],
    description: 'A sun-loving lizard with a frilled neck.',
    model: { plan: 'quad', body: 0xffa726, belly: 0xffe0b2, accent: 0xe65100, eye: 0x111111, tail: 'long', crest: 'frill' },
    size: 1.25, health: 48, attack: 5, defense: 4, speed: 5.0, xp: 52, detectionRange: 9,
  }),
  sand_slime: c({
    id: 'sand_slime', name: 'Sand Slime', category: 'small', aiType: 'forager', worlds: ['desert'],
    description: 'A gritty slime that rolls with the desert wind.',
    model: { plan: 'blob', body: 0xffcc80, accent: 0xbf8f00, eye: 0x111111, translucent: true },
    size: 1.4, health: 60, attack: 5, defense: 5, speed: 3.6, xp: 62, detectionRange: 7,
  }),
  desert_tortoise: c({
    id: 'desert_tortoise', name: 'Desert Tortoise', category: 'neutral', aiType: 'neutral', worlds: ['desert'],
    description: 'An ancient tortoise with a sun-baked shell.',
    model: { plan: 'turtle', body: 0xbcaaa4, shell: 0x8d6e63, accent: 0x5d4037, eye: 0x111111 },
    size: 2.0, health: 160, attack: 12, defense: 18, speed: 2.2, xp: 150, detectionRange: 6,
  }),
  sand_golem: c({
    id: 'sand_golem', name: 'Sand Golem', category: 'neutral', aiType: 'neutral', worlds: ['desert'],
    description: 'Packed sand held together by ancient runes.',
    model: { plan: 'golem', body: 0xd7b377, accent: 0xa1887f, eye: 0xffab00, glow: 0xffab00 },
    size: 2.5, health: 220, attack: 15, defense: 16, speed: 2.6, xp: 200, detectionRange: 7,
  }),
  dune_raptor: c({
    id: 'dune_raptor', name: 'Dune Raptor', category: 'predator', aiType: 'predator', worlds: ['desert'],
    description: 'A lightning-fast desert hunter.',
    model: { plan: 'quad', body: 0xff7043, belly: 0xffccbc, accent: 0x6d4c41, eye: 0xffeb3b, tail: 'long', teeth: true, crest: 'frill' },
    size: 2.3, health: 170, attack: 16, defense: 6, speed: 6.4, xp: 230, detectionRange: 13, abilities: ['pounce'],
  }),
  venom_scorpion: c({
    id: 'venom_scorpion', name: 'Venom Scorpion', category: 'predator', aiType: 'predator', worlds: ['desert'],
    description: 'A giant scorpion whose sting burns with venom.',
    model: { plan: 'bug', body: 0x6a1b9a, accent: 0x311b92, eye: 0xff1744, glow: 0xc6ff00, tail: 'stinger', claws: true, legs: 8 },
    size: 2.7, health: 210, attack: 18, defense: 12, speed: 5.0, xp: 280, detectionRange: 12, abilities: ['pounce'],
  }),
  rock_monster: c({
    id: 'rock_monster', name: 'Rock Monster', category: 'predator', aiType: 'predator', worlds: ['desert'],
    description: 'A boulder with teeth. Slow, but hits like a landslide.',
    model: { plan: 'golem', body: 0x8d6e63, accent: 0x4e342e, eye: 0xff3d00, glow: 0xff3d00, teeth: true },
    size: 3.0, health: 300, attack: 22, defense: 20, speed: 4.2, xp: 330, detectionRange: 11, abilities: ['charge'],
  }),
  giant_venom_monster: c({
    id: 'giant_venom_monster', name: 'Giant Venom Monster', category: 'elite', aiType: 'elite', worlds: ['desert'],
    description: 'A hulking venom brute that rules the oasis ruins.',
    model: { plan: 'quad', body: 0x7b1fa2, belly: 0xc6ff00, accent: 0x311b92, eye: 0xc6ff00, glow: 0xc6ff00, teeth: true, spikes: { count: 6, color: 0xc6ff00, size: 0.8 }, tail: 'stinger' },
    size: 4.2, health: 650, attack: 28, defense: 14, speed: 5.0, xp: 800, detectionRange: 14, abilities: ['charge'],
  }),
  desert_colossus: c({
    id: 'desert_colossus', name: 'Desert Colossus', category: 'boss', aiType: 'boss', worlds: ['desert'],
    description: 'A colossal sandstone titan buried for a thousand years.',
    model: { plan: 'golem', body: 0xd7b377, accent: 0x8d6e63, eye: 0xffab00, glow: 0xffd740, crest: 'crown', crestColor: 0xffd740 },
    size: 8, health: 4200, attack: 28, defense: 18, speed: 3.8, xp: 1100, detectionRange: 32, attackCooldown: 1.3,
    boss: { patterns: ['slam', 'charge', 'volley', 'summon'], summon: 'scorpling', projectileColor: 0xffab00, enrageAt: 0.4 },
  }),

  // ─────────────────────── FROZEN KINGDOM ───────────────────────
  snow_bug: c({
    id: 'snow_bug', name: 'Snow Bug', category: 'tiny', aiType: 'prey', worlds: ['ice'],
    description: 'A fuzzy white bug that glitters in the snow.',
    model: { plan: 'bug', body: 0xe3f2fd, accent: 0x90caf9, eye: 0x111111, glow: 0x80d8ff, legs: 6 },
    size: 0.6, health: 20, attack: 0, defense: 2, speed: 3.8, xp: 22, detectionRange: 6,
  }),
  ice_mouse: c({
    id: 'ice_mouse', name: 'Ice Mouse', category: 'tiny', aiType: 'forager', worlds: ['ice'],
    description: 'A frosty mouse with icicle whiskers.',
    model: { plan: 'quad', body: 0xb3e5fc, belly: 0xffffff, accent: 0x4fc3f7, eye: 0x111111, ears: 'round', tail: 'long' },
    size: 0.85, health: 28, attack: 1, defense: 2, speed: 5.0, xp: 30, detectionRange: 8,
  }),
  frost_hare: c({
    id: 'frost_hare', name: 'Frost Hare', category: 'small', aiType: 'forager', worlds: ['ice'],
    description: 'A snow-white hare, almost invisible in a blizzard.',
    model: { plan: 'quad', body: 0xffffff, belly: 0xe1f5fe, accent: 0x81d4fa, eye: 0x111111, ears: 'long', tail: 'puff' },
    size: 1.25, health: 48, attack: 3, defense: 3, speed: 5.6, xp: 48, detectionRange: 10,
  }),
  frost_puffin: c({
    id: 'frost_puffin', name: 'Frost Puffin', category: 'small', aiType: 'prey', worlds: ['ice'],
    description: 'A plump seabird that slides around on its belly.',
    model: { plan: 'bird', body: 0x263238, belly: 0xffffff, accent: 0xff7043, eye: 0x111111 },
    size: 1.4, health: 55, attack: 3, defense: 3, speed: 4.4, xp: 56, detectionRange: 9,
  }),
  ice_slime: c({
    id: 'ice_slime', name: 'Ice Slime', category: 'small', aiType: 'forager', worlds: ['ice'],
    description: 'A chilly slime with a crystal core.',
    model: { plan: 'blob', body: 0x80deea, accent: 0x00838f, eye: 0x111111, translucent: true, glow: 0x84ffff },
    size: 1.8, health: 80, attack: 6, defense: 6, speed: 3.6, xp: 72, detectionRange: 7,
  }),
  snow_fox: c({
    id: 'snow_fox', name: 'Snow Fox', category: 'small', aiType: 'forager', worlds: ['ice'],
    description: 'A clever arctic fox with a magnificent tail.',
    model: { plan: 'quad', body: 0xeceff1, belly: 0xffffff, accent: 0x90a4ae, eye: 0x111111, ears: 'pointy', tail: 'puff' },
    size: 2.1, health: 95, attack: 8, defense: 5, speed: 5.4, xp: 88, detectionRange: 10,
  }),
  yeti_cub: c({
    id: 'yeti_cub', name: 'Yeti Cub', category: 'neutral', aiType: 'neutral', worlds: ['ice'],
    description: 'A shaggy cub who just wants to play in the snow.',
    model: { plan: 'golem', body: 0xf5f5f5, accent: 0x90caf9, eye: 0x1565c0, fur: true },
    size: 2.8, health: 260, attack: 18, defense: 14, speed: 3.2, xp: 230, detectionRange: 7,
  }),
  ice_golem: c({
    id: 'ice_golem', name: 'Ice Golem', category: 'neutral', aiType: 'neutral', worlds: ['ice'],
    description: 'A sentinel carved from glacier ice.',
    model: { plan: 'golem', body: 0x81d4fa, accent: 0x0277bd, eye: 0xe1f5fe, glow: 0x18ffff, crystals: 0xb3e5fc },
    size: 3.4, health: 340, attack: 20, defense: 24, speed: 2.8, xp: 300, detectionRange: 8,
  }),
  frost_wolf: c({
    id: 'frost_wolf', name: 'Frost Wolf', category: 'predator', aiType: 'predator', worlds: ['ice'],
    description: 'A pale wolf with frost on its breath.',
    model: { plan: 'quad', body: 0xb0bec5, belly: 0xffffff, accent: 0x37474f, eye: 0x18ffff, glow: 0x18ffff, ears: 'pointy', tail: 'long', teeth: true },
    size: 3.0, health: 280, attack: 24, defense: 10, speed: 6.0, xp: 340, detectionRange: 13, abilities: ['pounce'],
  }),
  ice_hunter: c({
    id: 'ice_hunter', name: 'Ice Hunter', category: 'predator', aiType: 'predator', worlds: ['ice'],
    description: 'A crystal-horned beast that hunts in whiteouts.',
    model: { plan: 'quad', body: 0x4fc3f7, belly: 0xe1f5fe, accent: 0x01579b, eye: 0xffffff, glow: 0x80d8ff, horns: { count: 2, color: 0xe1f5fe, size: 1.0 }, teeth: true, tail: 'spike' },
    size: 3.6, health: 360, attack: 28, defense: 14, speed: 5.6, xp: 420, detectionRange: 13, abilities: ['charge'],
  }),
  ancient_guardian: c({
    id: 'ancient_guardian', name: 'Ancient Guardian', category: 'elite', aiType: 'elite', worlds: ['ice'],
    description: 'A frozen sentinel from an age before memory.',
    model: { plan: 'golem', body: 0x546e7a, accent: 0x263238, eye: 0x18ffff, glow: 0x18ffff, crystals: 0x80deea, crest: 'crown', crestColor: 0x80deea },
    size: 5.0, health: 950, attack: 34, defense: 24, speed: 4.2, xp: 1100, detectionRange: 15, abilities: ['charge'],
  }),
  ice_titan: c({
    id: 'ice_titan', name: 'Ice Titan', category: 'boss', aiType: 'boss', worlds: ['ice'],
    description: 'The frozen king of the north, wrapped in eternal blizzards.',
    model: { plan: 'golem', body: 0x90caf9, accent: 0x1565c0, eye: 0xffffff, glow: 0x18ffff, crystals: 0xe1f5fe, crest: 'crown', crestColor: 0xe1f5fe, fur: true },
    size: 9.5, health: 9000, attack: 40, defense: 28, speed: 3.8, xp: 1600, detectionRange: 34, attackCooldown: 1.2,
    boss: { patterns: ['slam', 'charge', 'volley', 'summon'], summon: 'ice_slime', projectileColor: 0x80d8ff, enrageAt: 0.45, slowOnHit: true },
  }),

  // ─────────────────────── DRAGON'S LAND ───────────────────────
  ember_bug: c({
    id: 'ember_bug', name: 'Ember Bug', category: 'tiny', aiType: 'prey', worlds: ['dragon'],
    description: 'A glowing ember with tiny legs.',
    model: { plan: 'bug', body: 0x3e2723, accent: 0xff3d00, eye: 0xffeb3b, glow: 0xff6d00, legs: 6 },
    size: 0.9, health: 40, attack: 0, defense: 4, speed: 4.0, xp: 30, detectionRange: 6,
  }),
  lava_slime: c({
    id: 'lava_slime', name: 'Lava Slime', category: 'small', aiType: 'forager', worlds: ['dragon'],
    description: 'A bubbling slime of molten rock.',
    model: { plan: 'blob', body: 0xff6d00, accent: 0xbf360c, eye: 0x111111, glow: 0xffab00 },
    size: 1.6, health: 90, attack: 6, defense: 8, speed: 3.6, xp: 60, detectionRange: 7,
  }),
  ash_bat: c({
    id: 'ash_bat', name: 'Ash Bat', category: 'small', aiType: 'prey', worlds: ['dragon'],
    description: 'A sooty bat that flutters through the smoke.',
    model: { plan: 'bird', body: 0x424242, belly: 0x757575, accent: 0xff3d00, eye: 0xff9100, wings: { color: 0x212121 } },
    size: 1.8, health: 80, attack: 6, defense: 4, speed: 5.6, xp: 70, detectionRange: 10,
  }),
  fire_lizard: c({
    id: 'fire_lizard', name: 'Fire Lizard', category: 'small', aiType: 'forager', worlds: ['dragon'],
    description: 'A salamander that bathes in lava pools.',
    model: { plan: 'quad', body: 0xd50000, belly: 0xffab00, accent: 0x3e2723, eye: 0xffeb3b, tail: 'flame' },
    size: 2.1, health: 120, attack: 10, defense: 8, speed: 5.2, xp: 90, detectionRange: 9,
  }),
  magma_crab: c({
    id: 'magma_crab', name: 'Magma Crab', category: 'small', aiType: 'forager', worlds: ['dragon'],
    description: 'A sideways-scuttling crab with a basalt shell.',
    model: { plan: 'bug', body: 0x4e342e, accent: 0xff3d00, eye: 0xffeb3b, glow: 0xff6d00, claws: true, legs: 6 },
    size: 2.5, health: 150, attack: 12, defense: 18, speed: 4.2, xp: 110, detectionRange: 8,
  }),
  obsidian_turtle: c({
    id: 'obsidian_turtle', name: 'Obsidian Turtle', category: 'neutral', aiType: 'neutral', worlds: ['dragon'],
    description: 'A volcanic turtle with a shell of black glass.',
    model: { plan: 'turtle', body: 0x5d4037, shell: 0x212121, accent: 0xff3d00, eye: 0xffab00, glow: 0xff3d00 },
    size: 3.4, health: 420, attack: 22, defense: 34, speed: 2.4, xp: 340, detectionRange: 7,
  }),
  lava_golem: c({
    id: 'lava_golem', name: 'Lava Golem', category: 'neutral', aiType: 'neutral', worlds: ['dragon'],
    description: 'A golem of cooling magma with a molten heart.',
    model: { plan: 'golem', body: 0x3e2723, accent: 0x212121, eye: 0xff6d00, glow: 0xff3d00, cracks: 0xff6d00 },
    size: 4.0, health: 520, attack: 28, defense: 28, speed: 2.8, xp: 420, detectionRange: 8,
  }),
  hellhound: c({
    id: 'hellhound', name: 'Hellhound', category: 'predator', aiType: 'predator', worlds: ['dragon'],
    description: 'A flaming hound bred in the dragon pits.',
    model: { plan: 'quad', body: 0x212121, belly: 0x5d4037, accent: 0xff3d00, eye: 0xffeb3b, glow: 0xff3d00, ears: 'pointy', tail: 'flame', teeth: true, spikes: { count: 4, color: 0xff3d00, size: 0.6 } },
    size: 3.8, health: 480, attack: 34, defense: 14, speed: 6.4, xp: 520, detectionRange: 14, abilities: ['pounce'],
  }),
  young_drake: c({
    id: 'young_drake', name: 'Young Drake', category: 'predator', aiType: 'predator', worlds: ['dragon'],
    description: 'A juvenile dragon eager to prove itself.',
    model: { plan: 'dragon', body: 0xc62828, belly: 0xffcc80, accent: 0x4e0000, eye: 0xffeb3b, horns: { count: 2, color: 0x3e2723, size: 0.8 }, wings: { color: 0x8e0000 }, teeth: true },
    size: 4.5, health: 620, attack: 38, defense: 18, speed: 5.8, xp: 650, detectionRange: 15, abilities: ['charge'],
  }),
  lava_wyrm: c({
    id: 'lava_wyrm', name: 'Lava Wyrm', category: 'elite', aiType: 'elite', worlds: ['dragon'],
    description: 'An elder wyrm coiled around the dragon shrines.',
    model: { plan: 'dragon', body: 0x4e342e, belly: 0xff6d00, accent: 0x212121, eye: 0xff1744, glow: 0xff6d00, horns: { count: 4, color: 0x212121, size: 1.0 }, wings: { color: 0x3e2723 }, teeth: true, spikes: { count: 5, color: 0xff6d00, size: 0.7 } },
    size: 5.6, health: 1400, attack: 46, defense: 26, speed: 5.0, xp: 1600, detectionRange: 16, abilities: ['charge'],
  }),
  lava_dragon: c({
    id: 'lava_dragon', name: 'Lava Dragon', category: 'boss', aiType: 'boss', worlds: ['dragon'],
    description: 'The Dragon King. Only a true Apex can stand against it.',
    model: { plan: 'dragon', body: 0x8e0000, belly: 0xffab00, accent: 0x1a0000, eye: 0xffff00, glow: 0xff6d00, horns: { count: 4, color: 0x212121, size: 1.3 }, wings: { color: 0x5d0000 }, teeth: true, spikes: { count: 7, color: 0xffab00, size: 0.9 }, crest: 'crown', crestColor: 0xffd600 },
    size: 11, health: 15000, attack: 62, defense: 32, speed: 4.2, xp: 8000, detectionRange: 36, attackCooldown: 1.1,
    boss: { patterns: ['slam', 'charge', 'volley', 'summon'], summon: 'lava_slime', projectileColor: 0xff6d00, enrageAt: 0.5 },
  }),
});

export function getCreature(id) {
  return CREATURES[id] || null;
}

export const CREATURE_IDS = Object.keys(CREATURES);
