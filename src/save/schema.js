import { SAVE_VERSION } from '../utils/Constants.js';
import { FORMS, EVOLUTION_TREE } from '../data/evolutions.js';
import { WORLDS } from '../data/worlds.js';
import { CREATURES } from '../data/creatures.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { MISSIONS } from '../data/missions.js';
import { BALANCE, xpForLevel } from '../data/balance.js';

export const DEFAULT_SETTINGS = Object.freeze({
  musicVolume: 0.6,
  sfxVolume: 0.8,
  quality: 'auto', // auto | low | medium | high
  sensitivity: 1.0,
  language: 'en',
  showFps: false,
  muted: false,
});

export function createDefaultSave() {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    profile: {
      highScore: 0,
      bestLevel: 1,
      totalEaten: 0,
      totalKills: 0,
      predatorsKilled: 0,
      elitesKilled: 0,
      abilitiesUsed: 0,
      evolutions: 0,
      highestStage: 0,
      totalPlayTime: 0,
      runs: 0,
      deaths: 0,
      bossesDefeated: [],
    },
    progression: {
      unlockedWorlds: ['forest'],
      unlockedForms: ['sprout'],
      discovered: [],
      eaten: {},
    },
    run: null,
    lastEvolutionHistory: [],
    achievements: {},
    missions: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, def, min = -Infinity, max = Infinity) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : def;
  return Math.min(max, Math.max(min, n));
};
const idList = (v, valid) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && valid[x]))] : []);

/** Validates an evolution chain from sprout. Returns the valid prefix. */
export function validateHistory(history, level) {
  const out = [];
  if (!Array.isArray(history)) return out;
  let form = 'sprout';
  for (const step of history) {
    if (!isObj(step)) break;
    const node = EVOLUTION_TREE[form];
    if (!node || step.from !== form || !node.choices.includes(step.to) || level < node.level) break;
    out.push({ from: form, to: step.to, level: num(step.level, node.level, node.level, BALANCE.maxLevel), time: num(step.time, 0, 0) });
    form = step.to;
  }
  return out;
}

export function validateRun(run, unlockedWorlds) {
  if (!isObj(run)) return null;
  if (typeof run.worldId !== 'string' || !WORLDS[run.worldId] || !unlockedWorlds.includes(run.worldId)) return null;
  const level = Math.floor(num(run.level, 0, 0, 999));
  if (level < 1 || level > BALANCE.maxLevel) return null;
  const minXp = xpForLevel(level);
  const maxXp = level >= BALANCE.maxLevel ? minXp : xpForLevel(level + 1) - 1;
  const xp = num(run.xp, minXp);
  if (xp < minXp || xp > maxXp) return null;
  const history = validateHistory(run.evolutionHistory, level);
  const formId = history.length ? history[history.length - 1].to : 'sprout';
  if (typeof run.formId === 'string' && run.formId !== formId) return null; // inconsistent → reject
  return { worldId: run.worldId, level, xp, formId, evolutionHistory: history, time: num(run.time, 0, 0) };
}

/**
 * Sanitise arbitrary (possibly corrupted or tampered) data into a valid current-version save.
 * Unknown ids are dropped; numbers are clamped; invalid runs are discarded.
 */
export function sanitizeSave(raw) {
  const d = createDefaultSave();
  if (!isObj(raw)) return d;
  d.createdAt = num(raw.createdAt, d.createdAt, 0);
  d.updatedAt = num(raw.updatedAt, d.updatedAt, 0);
  const p = isObj(raw.profile) ? raw.profile : {};
  const dp = d.profile;
  dp.highScore = Math.floor(num(p.highScore, 0, 0, 1e9));
  dp.bestLevel = Math.floor(num(p.bestLevel, 1, 1, BALANCE.maxLevel));
  for (const k of ['totalEaten', 'totalKills', 'predatorsKilled', 'elitesKilled', 'abilitiesUsed', 'evolutions', 'totalPlayTime', 'runs', 'deaths']) {
    dp[k] = Math.floor(num(p[k], 0, 0, 1e9));
  }
  dp.highestStage = Math.floor(num(p.highestStage, 0, 0, 3));
  dp.bossesDefeated = idList(p.bossesDefeated, CREATURES).filter((id) => CREATURES[id].category === 'boss');

  const pr = isObj(raw.progression) ? raw.progression : {};
  d.progression.unlockedWorlds = idList(pr.unlockedWorlds, WORLDS);
  if (!d.progression.unlockedWorlds.includes('forest')) d.progression.unlockedWorlds.unshift('forest');
  d.progression.unlockedForms = idList(pr.unlockedForms, FORMS);
  if (!d.progression.unlockedForms.includes('sprout')) d.progression.unlockedForms.unshift('sprout');
  d.progression.discovered = idList(pr.discovered, CREATURES);
  if (isObj(pr.eaten)) for (const [k, v] of Object.entries(pr.eaten)) if (CREATURES[k]) d.progression.eaten[k] = Math.floor(num(v, 0, 0, 1e9));

  d.run = validateRun(raw.run, d.progression.unlockedWorlds);
  d.lastEvolutionHistory = validateHistory(raw.lastEvolutionHistory, BALANCE.maxLevel);

  if (isObj(raw.achievements)) {
    const valid = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const [k, v] of Object.entries(raw.achievements)) if (valid.has(k)) d.achievements[k] = num(v, Date.now(), 0);
  }
  if (isObj(raw.missions)) {
    const byId = new Map(MISSIONS.map((m) => [m.id, m]));
    for (const [k, v] of Object.entries(raw.missions)) {
      const m = byId.get(k);
      if (!m || !isObj(v)) continue;
      d.missions[k] = { progress: num(v.progress, 0, 0, m.count), completed: v.completed === true };
    }
  }
  const s = isObj(raw.settings) ? raw.settings : {};
  d.settings.musicVolume = num(s.musicVolume, DEFAULT_SETTINGS.musicVolume, 0, 1);
  d.settings.sfxVolume = num(s.sfxVolume, DEFAULT_SETTINGS.sfxVolume, 0, 1);
  d.settings.quality = ['auto', 'low', 'medium', 'high'].includes(s.quality) ? s.quality : DEFAULT_SETTINGS.quality;
  d.settings.sensitivity = num(s.sensitivity, DEFAULT_SETTINGS.sensitivity, 0.5, 2);
  d.settings.language = ['en', 'es', 'fr'].includes(s.language) ? s.language : DEFAULT_SETTINGS.language;
  d.settings.showFps = s.showFps === true;
  d.settings.muted = s.muted === true;
  return d;
}

/**
 * Migrations: each function upgrades version N to N+1.
 * v1 (pre-release prototype format):
 *   { version:1, level, xp, form, worlds:[...], highScore, music:0-100, sfx:0-100, evolutions:[formIds] }
 */
export const MIGRATIONS = {
  1: (v1) => {
    const forms = Array.isArray(v1.evolutions) ? v1.evolutions : [];
    const history = [];
    let from = 'sprout';
    for (const to of forms) {
      history.push({ from, to, level: EVOLUTION_TREE[from]?.level || 5, time: 0 });
      from = to;
    }
    return {
      version: 2,
      profile: { highScore: v1.highScore, bestLevel: v1.level },
      progression: { unlockedWorlds: v1.worlds, unlockedForms: ['sprout', ...forms] },
      run: typeof v1.level === 'number' ? { worldId: (v1.worlds || ['forest'])[0], level: v1.level, xp: v1.xp, evolutionHistory: history } : null,
      lastEvolutionHistory: history,
      settings: {
        musicVolume: typeof v1.music === 'number' ? v1.music / 100 : undefined,
        sfxVolume: typeof v1.sfx === 'number' ? v1.sfx / 100 : undefined,
      },
    };
  },
};

export function migrate(raw) {
  if (!isObj(raw)) return raw;
  let data = raw;
  let v = typeof data.version === 'number' ? data.version : 1;
  while (v < SAVE_VERSION) {
    const fn = MIGRATIONS[v];
    if (!fn) return null;
    data = fn(data);
    v = data.version;
  }
  return data;
}
