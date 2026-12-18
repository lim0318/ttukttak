import { describe, expect, it } from 'vitest';
import { config } from '../src/config';
import { MemoryStore } from '../src/store';
import { acquireLock, getVideo, newVideo, putVideo, releaseLock, waitForResult } from '../src/videos';

const V = 'AAAAAAAAAAA';
const recipe = { durationSec: 60, ingredients: [], steps: [] };

describe('lock', () => {
  it('is exclusive', async () => {
    const s = new MemoryStore();
    const [a, b] = await Promise.all([acquireLock(s, V, 'a', 1000), acquireLock(s, V, 'b', 1000)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
  });

  it('can be taken over after it expires', async () => {
    const s = new MemoryStore();
    expect(await acquireLock(s, V, 'a', 1000)).toBe(true);
    expect(await acquireLock(s, V, 'b', 1000 + config.lockTtlMs - 1)).toBe(false);
    expect(await acquireLock(s, V, 'b', 1000 + config.lockTtlMs)).toBe(true);
  });

  it('is re-entrant for the same owner and can be released by it', async () => {
    const s = new MemoryStore();
    await acquireLock(s, V, 'a', 1000);
    expect(await acquireLock(s, V, 'a', 1001)).toBe(true);
    await releaseLock(s, V, 'a');
    expect(await acquireLock(s, V, 'b', 1002)).toBe(true);
  });

  it('is not released by a non-owner', async () => {
    const s = new MemoryStore();
    await acquireLock(s, V, 'a', 1000);
    await releaseLock(s, V, 'b');
    expect(await acquireLock(s, V, 'b', 1002)).toBe(false);
  });
});

describe('video doc', () => {
  it('starts with zeroed rating and unverified', () => {
    const d = newVideo({ videoId: V, status: 'ok', recipe, title: 't', channel: 'c', now: 5 });
    expect(d).toMatchObject({ verified: false, ratingSum: 0, ratingCount: 0, saves: 0, reports: 0, createdAt: 5, metaAt: 5 });
    expect(d.model).toBe(config.model);
    expect(d.promptVersion).toBe(config.promptVersion);
  });

  it('round-trips through the store', async () => {
    const s = new MemoryStore();
    const d = newVideo({ videoId: V, status: 'not_cooking', title: '', channel: '', now: 1 });
    await putVideo(s, d);
    expect(await getVideo(s, V)).toEqual(d);
    expect(await getVideo(s, 'BBBBBBBBBBB')).toBeUndefined();
  });
});

describe('waitForResult', () => {
  const clock = () => {
    let t = 0;
    return { now: () => t, sleep: async (ms: number) => void (t += ms) };
  };

  it('returns the video once it appears', async () => {
    const s = new MemoryStore();
    const c = clock();
    let polls = 0;
    const sleep = async (ms: number) => {
      await c.sleep(ms);
      if (++polls === 2) await putVideo(s, newVideo({ videoId: V, status: 'ok', recipe, title: 't', channel: 'c', now: 1 }));
    };
    const got = await waitForResult(s, V, { until: 10_000, pollMs: 1000, now: c.now, sleep });
    expect(got).toMatchObject({ video: { videoId: V } });
  });

  it('returns the failure the lock holder reported, if it came after we started waiting', async () => {
    const s = new MemoryStore();
    const c = clock();
    await acquireLock(s, V, 'a', 0);
    const sleep = async (ms: number) => {
      await c.sleep(ms);
      await releaseLock(s, V, 'a', { code: 'analysis_failed', at: c.now() });
    };
    expect(await waitForResult(s, V, { until: 10_000, pollMs: 1000, now: c.now, sleep })).toEqual({ failed: 'analysis_failed' });
  });

  it('ignores an old failure from before we started', async () => {
    const s = new MemoryStore();
    const c = clock();
    await acquireLock(s, V, 'a', 0);
    await releaseLock(s, V, 'a', { code: 'analysis_failed', at: -5000 });
    c.sleep(100);
    expect(await waitForResult(s, V, { until: 3000, pollMs: 1000, now: c.now, sleep: c.sleep })).toBeUndefined();
  });

  it('gives up with undefined after the deadline', async () => {
    const c = clock();
    expect(await waitForResult(new MemoryStore(), V, { until: 3000, pollMs: 1000, now: c.now, sleep: c.sleep })).toBeUndefined();
  });
});

describe('releaseLock edge cases', () => {
  it('does not write undefined when there is no lock', async () => {
    const s = new MemoryStore();
    await releaseLock(s, V, 'a');
    expect(await s.get(`locks/${V}`)).toEqual({ owner: '', expiresAt: 0 });
  });
});
