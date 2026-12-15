import { EV } from '../core/Events.js';

/** Environmental hazard zones: damage over time, slowdown and slippery ice. */
export class HazardSystem {
  constructor(session) {
    this.session = session;
    this.bus = session.bus;
    this.tick = 0;
    this.current = null;
  }

  zoneAt(x, z, pad = 0) {
    for (const h of this.session.layout.hazards) {
      const dx = x - h.x;
      const dz = z - h.z;
      const r = h.r + pad;
      if (dx * dx + dz * dz < r * r) return h;
    }
    return null;
  }

  update(dt) {
    const s = this.session;
    const p = s.player;
    if (!p.alive) return;
    const zone = this.zoneAt(p.position.x, p.position.z, -p.radius * 0.3);
    const immune = zone ? p.getPassiveEffects().hazardImmune.includes(zone.type) : false;
    p.hazard = zone && !immune ? zone : null;
    p.slippery = !!(zone && zone.def.slippery);
    if (zone !== this.current) {
      this.current = zone;
      if (zone) this.bus.emit(EV.HAZARD_DAMAGE, { type: zone.type, entered: true, immune, amount: 0 });
      this.tick = 0;
    }
    if (!p.hazard || !(p.hazard.def.dps > 0)) return;
    this.tick += dt;
    if (this.tick >= 0.5) {
      this.tick -= 0.5;
      const dmg = s.combat.damage(p, p.hazard.def.dps * 0.5, 'hazard', { trueDamage: true, ignoreInvuln: true });
      this.bus.emit(EV.HAZARD_DAMAGE, { type: p.hazard.type, amount: dmg });
    }
  }

  speedFactor() {
    const p = this.session.player;
    return p.hazard ? p.hazard.def.slow ?? 1 : 1;
  }
}
