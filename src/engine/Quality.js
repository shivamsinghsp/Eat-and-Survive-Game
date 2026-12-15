// Quality presets: shadows, render resolution, particles, draw distance, environment density.
export const QUALITY_PRESETS = Object.freeze({
  low: { pixelRatio: 0.75, shadows: false, shadowMapSize: 512, maxParticles: 300, fogScale: 0.75, decorDensity: 0.35, creatureScale: 0.75, antialias: false, ambientParticles: 0 },
  medium: { pixelRatio: 1.0, shadows: true, shadowMapSize: 1024, maxParticles: 900, fogScale: 0.9, decorDensity: 0.7, creatureScale: 0.9, antialias: true, ambientParticles: 120 },
  high: { pixelRatio: 2.0, shadows: true, shadowMapSize: 2048, maxParticles: 2000, fogScale: 1.0, decorDensity: 1.0, creatureScale: 1.0, antialias: true, ambientParticles: 260 },
});

/** Heuristic for 'auto': mobile/low-core devices start on low/medium. */
export function detectQuality() {
  const nav = globalThis.navigator || {};
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '') || (globalThis.matchMedia?.('(pointer: coarse)').matches ?? false);
  const cores = nav.hardwareConcurrency || 4;
  if (mobile) return cores >= 8 ? 'medium' : 'low';
  return cores >= 4 ? 'high' : 'medium';
}

export function resolveQuality(setting) {
  const q = setting === 'auto' || !QUALITY_PRESETS[setting] ? detectQuality() : setting;
  return { name: q, ...QUALITY_PRESETS[q] };
}
