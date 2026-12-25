import { describe, expect, it, vi } from 'vitest';
import { analyzeVideo, type Deps } from '../src/analyze';
import { reportRecipe } from '../src/report';
import { adminVerify } from '../src/admin';
import { MemoryStore } from '../src/store';
import { getVideo, newVideo, putVideo } from '../src/videos';

const V = 'AAAAAAAAAAA';
const NOW = Date.UTC(2026, 11, 25, 3);
const deps = (store: MemoryStore, gemini: Deps['gemini']): Deps => ({
  store,
  now: () => NOW,
  sleep: async () => {},
  oembed: async () => ({ status: 'ok', title: '찌개', channel: '채널' }),
  duration: async () => 100,
  gemini,
});

describe('audit fixes', () => {
  it('a read-only request for a missing video does not call gemini', async () => {
    const gemini = vi.fn();
    const r = await analyzeVideo(deps(new MemoryStore(), gemini), { uid: 'u', videoId: V, cachedOnly: true });
    expect(r).toEqual({ ok: false, code: 'not_found' });
    expect(gemini).not.toHaveBeenCalled();
  });

  it('releases the held money when gemini fails without a token count', async () => {
    const store = new MemoryStore();
    await analyzeVideo(deps(store, async () => Promise.reject(new Error('timeout'))), { uid: 'u', videoId: V });
    expect(await store.get('spend/day_2026-12-25')).toEqual({ krw: 0 });
    expect(await store.get('spend/month_2026-12')).toEqual({ krw: 0 });
  });

  it('hides a recipe only after two different people report it, and verifying brings it back', async () => {
    const store = new MemoryStore();
    await putVideo(store, { ...newVideo({ videoId: V, status: 'ok', title: 't', channel: 'c', now: NOW }), verified: true });
    const report = (uid: string, now = NOW) => reportRecipe(store, { uid, videoId: V, reason: '이상해요', now });
    await report('a');
    await report('a', NOW + 86_400_000);
    expect(await getVideo(store, V)).toMatchObject({ reports: 1, verified: true });
    await report('b');
    expect(await getVideo(store, V)).toMatchObject({ reports: 2, verified: false });
    await adminVerify(store, V, true, NOW);
    expect(await getVideo(store, V)).toMatchObject({ reports: 0, reporters: [], verified: true });
  });
});
