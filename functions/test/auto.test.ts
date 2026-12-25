import { describe, expect, it } from 'vitest';
import { DAY_SEARCHES, emptyState, runAuto, type AutoDeps, type Meta } from '../scripts/auto-lib';
import { MemoryStore } from '../src/store';
import { getVideo } from '../src/videos';

const id = (n: number) => `v${String(n).padStart(10, '0')}`;
const good: Meta = { duration: 300, views: 100_000, playable: true };
const analysis = { isCooking: true, dishName: '두부구이', durationSec: 300, ingredients: [{ name: '두부', amount: '1모' }], steps: [{ text: '굽는다', details: [], ingredients: [], startSec: 0, endSec: 9 }] };
const fail = (code: string) => Object.assign(new Error(code), { code });
const make = (patch: Partial<AutoDeps> = {}, metas: Record<string, Partial<Meta>> = {}) => {
  const store = new MemoryStore();
  const deps: AutoDeps = {
    store,
    now: () => Date.UTC(2026, 11, 25, 12),
    sleep: async () => {},
    search: async () => [],
    meta: async ids => Object.fromEntries(ids.map(i => [i, { ...good, ...metas[i] }])),
    oembed: async () => ({ status: 'ok', title: '제목', channel: '채널' }),
    gemini: async () => ({ analysis }),
    save: () => {},
    log: () => {},
    ...patch,
  };
  return { deps, store };
};

describe('runAuto', () => {
  it('saves listed videos as verified, up to the limit', async () => {
    const { deps, store } = make();
    expect(await runAuto(deps, emptyState(), { first: [id(1), id(2), id(3)], queries: [], limit: 2 })).toEqual({ saved: 2, stop: 'limit' });
    expect(await getVideo(store, id(1))).toMatchObject({ verified: true, views: 100_000, channel: '채널' });
    expect(await getVideo(store, id(3))).toBeUndefined();
  });

  it('then searches, keeping out long, unwatched and blocked videos', async () => {
    let calls = 0;
    const { deps } = make(
      { search: async () => [id(1), id(2), id(3), id(4), id(5)], gemini: async () => (calls++, { analysis }) },
      { [id(2)]: { duration: 2000 }, [id(3)]: { views: 10 }, [id(4)]: { playable: false } },
    );
    const state = emptyState();
    await runAuto(deps, state, { first: [id(1)], queries: ['김치찌개'], limit: 99 });
    expect(state.done).toEqual({ [id(1)]: 'ok', [id(2)]: 'length', [id(3)]: 'few_views', [id(4)]: 'not_public', [id(5)]: 'ok' });
    expect(calls).toBe(2);
    expect(state.searched).toEqual(['김치찌개']);
  });

  it('stops for the day when the quota stays used up, without blaming the video', async () => {
    const { deps } = make({ gemini: async () => Promise.reject(fail('quota')) });
    const state = emptyState();
    expect((await runAuto(deps, state, { first: [id(1)], queries: [], limit: 9 })).stop).toBe('quota');
    expect([state.done, state.failed]).toEqual([{}, {}]);
  });

  it('stops after five failures in a row', async () => {
    const { deps } = make({ gemini: async () => Promise.reject(fail('upstream')) });
    expect((await runAuto(deps, emptyState(), { first: [1, 2, 3, 4, 5, 6].map(id), queries: [], limit: 9 })).stop).toBe('errors');
  });

  it('keeps under the daily video hours and search count, and starts over the next day', async () => {
    const { deps } = make();
    const state = emptyState();
    state.day = { date: '2026-12-25', seconds: 7.5 * 3600 - 100, searches: 0 };
    expect((await runAuto(deps, state, { first: [id(1)], queries: [], limit: 9 })).stop).toBe('day_hours');
    state.day = { date: '2026-12-25', seconds: 0, searches: DAY_SEARCHES };
    expect((await runAuto(deps, state, { first: [], queries: ['a'], limit: 9 })).stop).toBe('no_more');
    state.day = { date: '2026-12-24', seconds: 99_999, searches: 99 };
    expect((await runAuto(deps, state, { first: [id(1)], queries: [], limit: 9 })).saved).toBe(1);
  });

  it('does not save a recipe where over 80% of the amounts are missing', async () => {
    const bare = (withAmount: number) => ({ ...analysis, ingredients: Array.from({ length: 10 }, (_, n) => ({ name: `재료${n}`, ...(n < withAmount && { amount: '1개' }) })) });
    const { deps } = make({ gemini: async v => ({ analysis: bare(v === id(1) ? 1 : 2) }) });
    const state = emptyState();
    await runAuto(deps, state, { first: [id(1), id(2)], queries: [], limit: 9 });
    expect(state.done).toEqual({ [id(1)]: 'no_amounts', [id(2)]: 'ok' });
  });
});
