import { Random } from '../utils/Random.js';

const RESERVED_SPAWN = 9;

/**
 * Generates a deterministic world layout from a world definition (positions of props, colliders,
 * ponds, hazards, food, boss arena and elite territories). Pure data – consumed by the simulation
 * (obstacles, hazards) and by the renderer (SceneManager) so both always agree.
 */
export function generateLayout(world) {
  const rng = new Random(world.seed);
  const h = world.halfSize;
  const arena = { x: h * 0.6, z: -h * 0.6, radius: 13 };
  const territoryAnchors = [
    { x: -h * 0.55, z: h * 0.5 },
    { x: h * 0.5, z: h * 0.55 },
    { x: -h * 0.55, z: -h * 0.5 },
  ];
  const reserved = [{ x: 0, z: 0, r: RESERVED_SPAWN }, { x: arena.x, z: arena.z, r: arena.radius + 2 }];
  const elites = [];
  let ti = 0;
  for (const e of world.elites) {
    for (let i = 0; i < e.count; i++) {
      const a = territoryAnchors[ti++ % territoryAnchors.length];
      elites.push({ id: e.id, x: a.x, z: a.z, territoryRadius: e.territoryRadius });
      reserved.push({ x: a.x, z: a.z, r: 5 });
    }
  }
  const blocked = (x, z, r, list) => {
    for (const b of list) {
      const m = b.r + r;
      if ((x - b.x) ** 2 + (z - b.z) ** 2 < m * m) return true;
    }
    return false;
  };
  const randPoint = (margin) => ({ x: rng.range(-h + margin, h - margin), z: rng.range(-h + margin, h - margin) });

  const ponds = [];
  for (let i = 0; i < world.ponds.count; i++) {
    for (let t = 0; t < 30; t++) {
      const r = rng.range(world.ponds.radius[0], world.ponds.radius[1]);
      const p = randPoint(r + 6);
      if (blocked(p.x, p.z, r + 3, reserved) || blocked(p.x, p.z, r + 3, ponds)) continue;
      ponds.push({ x: p.x, z: p.z, r });
      break;
    }
  }

  const hazards = [];
  for (const hz of world.hazards) {
    for (let i = 0; i < hz.count; i++) {
      for (let t = 0; t < 40; t++) {
        const r = rng.range(hz.radius[0], hz.radius[1]);
        const p = randPoint(r + 4);
        if (blocked(p.x, p.z, r + 2, reserved) || blocked(p.x, p.z, r + 2, ponds) || blocked(p.x, p.z, r + 1, hazards)) continue;
        hazards.push({ type: hz.type, x: p.x, z: p.z, r, def: hz });
        break;
      }
    }
  }

  const obstacles = []; // colliding props
  const decor = []; // visual-only props
  for (const prop of world.props) {
    for (let i = 0; i < prop.count; i++) {
      const scale = rng.range(prop.scale[0], prop.scale[1]);
      const rot = rng.range(0, Math.PI * 2);
      if (prop.collider) {
        const r = prop.radius * scale;
        for (let t = 0; t < 25; t++) {
          const p = randPoint(3);
          if (blocked(p.x, p.z, r + 1, reserved) || blocked(p.x, p.z, r + 0.5, ponds) || blocked(p.x, p.z, r + 0.5, hazards)) continue;
          if (blocked(p.x, p.z, r + 2.2, obstacles)) continue;
          obstacles.push({ type: prop.type, x: p.x, z: p.z, r, scale, rot });
          break;
        }
      } else {
        const p = randPoint(1);
        if (blocked(p.x, p.z, 0.3, ponds)) continue;
        if (prop.type !== 'grass' && blocked(p.x, p.z, 0.5, hazards)) continue;
        decor.push({ type: prop.type, x: p.x, z: p.z, scale, rot });
      }
    }
  }
  // decorative border ring (outside the playable area) so edges read as natural walls
  const border = [];
  const borderType = world.props.find((p) => p.collider)?.type || 'rock';
  for (let a = 0; a < Math.PI * 2; a += 0.09) {
    const side = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const d = (h + rng.range(1.5, 5)) / side;
    border.push({ type: borderType, x: Math.cos(a) * d, z: Math.sin(a) * d, scale: rng.range(1.2, 2.2), rot: rng.range(0, 6.28) });
  }

  const foods = [];
  for (let i = 0; i < world.food.count; i++) {
    for (let t = 0; t < 20; t++) {
      const p = randPoint(4);
      if (blocked(p.x, p.z, 0.8, obstacles) || blocked(p.x, p.z, 0.8, ponds) || blocked(p.x, p.z, 0.8, hazards)) continue;
      foods.push(p);
      break;
    }
  }

  // ponds are solid for gameplay (creatures path around them)
  const colliders = obstacles.map((o) => ({ x: o.x, z: o.z, r: o.r })).concat(ponds.map((p) => ({ x: p.x, z: p.z, r: p.r * 0.92 })));

  return { halfSize: h, arena, elites, ponds, hazards, obstacles, decor, border, foods, colliders, playerSpawn: { x: 0, z: 0 } };
}
