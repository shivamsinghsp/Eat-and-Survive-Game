export const GAME_TITLE = 'Monster Evolution – Eat to Survive';
export const GAME_VERSION = '1.0.0';
export const FIXED_DT = 1 / 60;
export const MAX_STEPS_PER_FRAME = 5;
export const SAVE_KEY = 'monster-evolution-save';
export const SAVE_VERSION = 2;

export const GameState = Object.freeze({
  BOOT: 'BOOT',
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  EVOLVING: 'EVOLVING',
  DEAD: 'DEAD',
  TRANSITION: 'TRANSITION',
  VICTORY: 'VICTORY',
});

export const Category = Object.freeze({
  TINY: 'tiny',
  SMALL: 'small',
  NEUTRAL: 'neutral',
  PREDATOR: 'predator',
  ELITE: 'elite',
  BOSS: 'boss',
});

export const AIState = Object.freeze({
  IDLE: 'IDLE',
  WANDER: 'WANDER',
  SEEK_FOOD: 'SEEK_FOOD',
  FLEE: 'FLEE',
  CHASE: 'CHASE',
  ATTACK: 'ATTACK',
  RECOVER: 'RECOVER',
  RETURN_TO_TERRITORY: 'RETURN_TO_TERRITORY',
  DEAD: 'DEAD',
});

export const Quality = Object.freeze({ LOW: 'low', MEDIUM: 'medium', HIGH: 'high' });
