jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn(), callSearch: jest.fn(), callReport: jest.fn() }));
import { searchYoutube, sendReport } from '../src/api/search';

const item = { videoId: 'abcdefghijk', title: 't', channel: 'c', thumb: 'u', analyzed: true };

describe('searchYoutube', () => {
  it('returns items', async () => {
    expect(await searchYoutube('김치찌개', { call: async () => ({ ok: true, items: [item] }) })).toEqual({ items: [item] });
  });
  it('maps quota and per-user limit to search_limit', async () => {
    for (const code of ['search_quota', 'search_limit'])
      expect(await searchYoutube('a', { call: async () => ({ ok: false, code }) })).toEqual({ code: 'search_limit' });
  });
  it('maps auth failure and network failure', async () => {
    expect(await searchYoutube('a', { call: async () => ({ ok: false, code: 'unauthenticated' }) })).toEqual({ code: 'unauthorized' });
    expect(await searchYoutube('a', { call: async () => { throw { code: 'unavailable' }; } })).toEqual({ code: 'offline' });
  });
  it('maps anything else to search_failed', async () => {
    expect(await searchYoutube('a', { call: async () => { throw new Error('boom'); } })).toEqual({ code: 'search_failed' });
  });
});

describe('sendReport', () => {
  it('treats ok and already-sent as sent', async () => {
    expect(await sendReport('abcdefghijk', 'x', { call: async () => ({ ok: true }) })).toBe(true);
    expect(await sendReport('abcdefghijk', 'x', { call: async () => ({ ok: false, code: 'too_many' }) })).toBe(true);
  });
  it('fails on errors', async () => {
    expect(await sendReport('abcdefghijk', 'x', { call: async () => { throw new Error('x'); } })).toBe(false);
    expect(await sendReport('abcdefghijk', 'x', { call: async () => ({ ok: false, code: 'invalid' }) })).toBe(false);
  });
});
