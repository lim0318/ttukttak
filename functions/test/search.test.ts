import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { reportRecipe } from '../src/report';
import { searchVideos, type SearchItem } from '../src/search';
import { config } from '../src/config';
import { dayKey } from '../src/usage';
import { MemoryStore } from '../src/store';
import { getVideo, newVideo, putVideo } from '../src/videos';

const NOON = Date.UTC(2026, 11, 18, 3);
const item = (id: string): SearchItem => ({ videoId: id, title: id + ' 레시피', channel: 'ch', thumb: 'http://t/' + id });

describe('searchVideos', () => {
  it('caches the same query for 24h (case and spaces ignored)', async () => {
    const s = new MemoryStore();
    const fetchSearch = vi.fn(async () => [item('AAAAAAAAAAA')]);
    const a = await searchVideos({ store: s, fetchSearch }, { query: ' 김치찌개 ', uid: 'u1', now: NOON });
    const b = await searchVideos({ store: s, fetchSearch }, { query: '김치찌개', uid: 'u1', now: NOON + config.searchCacheMs - 1 });
    expect(a).toEqual(b);
    expect(fetchSearch).toHaveBeenCalledTimes(1);
    await searchVideos({ store: s, fetchSearch }, { query: '김치찌개', uid: 'u1', now: NOON + config.searchCacheMs });
    expect(fetchSearch).toHaveBeenCalledTimes(2);
  });

  it('ignores results cached when only 10 were fetched', async () => {
    const s = new MemoryStore();
    const old = createHash('sha1').update('김치찌개').digest('hex');
    await s.set(`searchCache/${old}`, { at: NOON, items: [item('AAAAAAAAAAA')] });
    const fetchSearch = vi.fn(async () => [item('BBBBBBBBBBB')]);
    const r = await searchVideos({ store: s, fetchSearch }, { query: '김치찌개', uid: 'u1', now: NOON + 1 });
    expect(r.ok && r.items.map(i => i.videoId)).toEqual(['BBBBBBBBBBB']);
  });

  it('tells how many new videos the user can still import today, except for admins', async () => {
    const s = new MemoryStore();
    const fetchSearch = vi.fn(async () => [item('AAAAAAAAAAA')]);
    const ask = async (uid: string, admin?: boolean) => {
      const r = await searchVideos({ store: s, fetchSearch }, { query: 'x', uid, now: NOON, admin });
      return r.ok ? r.left : -1;
    };
    expect(await ask('u1')).toBe(config.newPerUserPerDay);
    await s.set(`usage/u1_${dayKey(NOON)}`, { attempts: 2, news: 2 });
    expect(await ask('u1')).toBe(config.newPerUserPerDay - 2);
    await s.set(`usage/u1_${dayKey(NOON)}`, { attempts: 9, news: 9 });
    expect(await ask('u1')).toBe(0);
    expect(await ask('boss', true)).toBeUndefined();
  });

  it('flags videos that are already stored', async () => {
    const s = new MemoryStore();
    await putVideo(s, newVideo({ videoId: 'AAAAAAAAAAA', status: 'ok', recipe: { durationSec: 1, ingredients: [], steps: [] }, title: 't', channel: 'c', now: 1 }));
    await putVideo(s, newVideo({ videoId: 'BBBBBBBBBBB', status: 'not_cooking', title: '', channel: '', now: 1 }));
    const r = await searchVideos({ store: s, fetchSearch: async () => [item('AAAAAAAAAAA'), item('BBBBBBBBBBB'), item('CCCCCCCCCCC')] }, { query: 'x', uid: 'u1', now: NOON });
    expect(r.ok && r.items.map(i => i.analyzed)).toEqual([true, false, false]);
  });

  it('returns search_quota when youtube refuses', async () => {
    const quota = Object.assign(new Error('q'), { code: 'quota' });
    const r = await searchVideos({ store: new MemoryStore(), fetchSearch: async () => { throw quota; } }, { query: 'x', uid: 'u1', now: NOON });
    expect(r).toEqual({ ok: false, code: 'search_quota' });
  });

  it('does not cache failures', async () => {
    const s = new MemoryStore();
    const fetchSearch = vi.fn().mockRejectedValueOnce(Object.assign(new Error('q'), { code: 'quota' })).mockResolvedValueOnce([item('AAAAAAAAAAA')]);
    await searchVideos({ store: s, fetchSearch }, { query: 'x', uid: 'u1', now: NOON });
    expect((await searchVideos({ store: s, fetchSearch }, { query: 'x', uid: 'u1', now: NOON })).ok).toBe(true);
  });
});

describe('search limit per user', () => {
  it('limits cache misses per user per day but still serves cached queries', async () => {
    const s = new MemoryStore();
    const fetchSearch = vi.fn(async (q: string) => [item(('Q' + q).padEnd(11, 'A').slice(0, 11))]);
    for (let i = 0; i < config.searchesPerUserPerDay; i++)
      expect((await searchVideos({ store: s, fetchSearch }, { query: 'q' + i, uid: 'u1', now: NOON })).ok).toBe(true);
    expect(await searchVideos({ store: s, fetchSearch }, { query: 'new', uid: 'u1', now: NOON })).toEqual({ ok: false, code: 'search_limit' });
    expect((await searchVideos({ store: s, fetchSearch }, { query: 'q0', uid: 'u1', now: NOON })).ok).toBe(true);
    expect((await searchVideos({ store: s, fetchSearch }, { query: 'new', uid: 'u2', now: NOON })).ok).toBe(true);
  });
});

describe('reportRecipe', () => {
  const seed = async (s: MemoryStore) => {
    const d = newVideo({ videoId: 'AAAAAAAAAAA', status: 'ok', recipe: { durationSec: 1, ingredients: [], steps: [] }, title: 't', channel: 'c', now: 1 });
    await putVideo(s, { ...d, verified: true });
  };

  it('stores the reason, counts the report and keeps verified after one', async () => {
    const s = new MemoryStore();
    await seed(s);
    expect(await reportRecipe(s, { uid: 'u1', videoId: 'AAAAAAAAAAA', reason: '재료가 틀려요', now: NOON })).toBe('ok');
    const v = await getVideo(s, 'AAAAAAAAAAA');
    expect(v).toMatchObject({ reports: 1, verified: true });
    const reports = await s.get<{ reason: string; uid: string }>(`reports/AAAAAAAAAAA_u1_2026-12-18`);
    expect(reports).toMatchObject({ reason: '재료가 틀려요', uid: 'u1' });
  });

  it('accepts one report per user per video per day', async () => {
    const s = new MemoryStore();
    await seed(s);
    await reportRecipe(s, { uid: 'u1', videoId: 'AAAAAAAAAAA', reason: 'a', now: NOON });
    expect(await reportRecipe(s, { uid: 'u1', videoId: 'AAAAAAAAAAA', reason: 'b', now: NOON })).toBe('too_many');
    expect(await reportRecipe(s, { uid: 'u2', videoId: 'AAAAAAAAAAA', reason: 'b', now: NOON })).toBe('ok');
    expect((await getVideo(s, 'AAAAAAAAAAA'))?.reports).toBe(2);
  });

  it('rejects unknown videos and trims the reason to 200 chars', async () => {
    const s = new MemoryStore();
    expect(await reportRecipe(s, { uid: 'u1', videoId: 'ZZZZZZZZZZZ', reason: 'a', now: NOON })).toBe('unknown_video');
    await seed(s);
    await reportRecipe(s, { uid: 'u1', videoId: 'AAAAAAAAAAA', reason: 'x'.repeat(500), now: NOON });
    expect((await s.get<{ reason: string }>('reports/AAAAAAAAAAA_u1_2026-12-18'))?.reason).toHaveLength(200);
  });
});
