import { describe, it, expect } from 'vitest';
import { isCrazyGamesHost } from '../src/platform/CrazyGamesAdapter.js';

const loc = (hostname, search = '', ancestors = []) => ({ hostname, search, ancestorOrigins: ancestors });

describe('CrazyGames host detection (SDK only loads on the platform)', () => {
  it('skips the SDK on Vercel, localhost and other hosts', () => {
    expect(isCrazyGamesHost(loc('monstorgame.vercel.app'), { referrer: '' })).toBe(false);
    expect(isCrazyGamesHost(loc('localhost'), { referrer: '' })).toBe(false);
    expect(isCrazyGamesHost(loc('notcrazygames.example.com'), { referrer: '' })).toBe(false);
  });
  it('enables the SDK on CrazyGames domains, iframes and when forced', () => {
    expect(isCrazyGamesHost(loc('game-files.crazygames.com'), { referrer: '' })).toBe(true);
    expect(isCrazyGamesHost(loc('cdn.example.net'), { referrer: 'https://www.crazygames.com/game/x' })).toBe(true);
    expect(isCrazyGamesHost(loc('cdn.example.net', '', ['https://www.crazygames.co.uk'])), { referrer: '' }).toBe(true);
    expect(isCrazyGamesHost(loc('monstorgame.vercel.app', '?sdk'), { referrer: '' })).toBe(true);
    expect(isCrazyGamesHost(loc('game-files.crazygames.com', '?nosdk'), { referrer: '' })).toBe(false);
  });
});
