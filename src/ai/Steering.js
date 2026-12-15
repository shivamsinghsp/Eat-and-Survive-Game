import { TAU } from '../utils/MathUtils.js';

// Lightweight steering behaviours. All functions ADD into `out` (a Vector3-like {x,z}) and allocate nothing.

export function seek(self, tx, tz, weight, out) {
  const dx = tx - self.position.x;
  const dz = tz - self.position.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d < 1e-4) return out;
  out.x += (dx / d) * weight;
  out.z += (dz / d) * weight;
  return out;
}

export function flee(self, tx, tz, weight, out) {
  const dx = self.position.x - tx;
  const dz = self.position.z - tz;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d < 1e-4) {
    out.x += weight;
    return out;
  }
  out.x += (dx / d) * weight;
  out.z += (dz / d) * weight;
  return out;
}

export function wander(self, jitter, dt, rng, out, weight = 1) {
  self.wanderAngle += (rng() - 0.5) * jitter * dt * 6;
  self.wanderAngle %= TAU;
  out.x += Math.sin(self.wanderAngle) * weight;
  out.z += Math.cos(self.wanderAngle) * weight;
  return out;
}

/** Push away from overlapping neighbours. */
export function separation(self, neighbours, weight, out) {
  for (let i = 0; i < neighbours.length; i++) {
    const n = neighbours[i];
    if (n === self || !n.alive) continue;
    const dx = self.position.x - n.position.x;
    const dz = self.position.z - n.position.z;
    const min = self.radius + n.radius + 0.2;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      const s = ((min - d) / min) * weight;
      out.x += (dx / d) * s;
      out.z += (dz / d) * s;
    }
  }
  return out;
}

/** Steer around nearby static obstacles that lie ahead. */
export function avoidObstacles(self, obstacleMap, weight, out) {
  const vx = self.velocity.x;
  const vz = self.velocity.z;
  const sp = Math.sqrt(vx * vx + vz * vz);
  if (sp < 0.05) return out;
  const look = self.radius + 1.5 + sp * 0.4;
  const list = obstacleMap.near(self.position.x, self.position.z, look);
  const fx = vx / sp;
  const fz = vz / sp;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    const ox = o.position.x - self.position.x;
    const oz = o.position.z - self.position.z;
    const ahead = ox * fx + oz * fz;
    if (ahead < 0 || ahead > look + o.radius) continue;
    const lateral = ox * -fz + oz * fx; // signed perpendicular distance
    const clearance = o.radius + self.radius + 0.3;
    if (Math.abs(lateral) < clearance) {
      const side = lateral >= 0 ? -1 : 1;
      const s = (1 - ahead / (look + o.radius)) * weight;
      out.x += -fz * side * s;
      out.z += fx * side * s;
    }
  }
  return out;
}

/** Push back toward the centre near world edges. */
export function containment(self, halfSize, weight, out) {
  const margin = 6 + self.radius;
  const lim = halfSize - margin;
  if (self.position.x > lim) out.x -= ((self.position.x - lim) / margin) * weight;
  if (self.position.x < -lim) out.x += ((-lim - self.position.x) / margin) * weight;
  if (self.position.z > lim) out.z -= ((self.position.z - lim) / margin) * weight;
  if (self.position.z < -lim) out.z += ((-lim - self.position.z) / margin) * weight;
  return out;
}
