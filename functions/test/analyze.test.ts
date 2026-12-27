import { describe, expect, it, vi } from 'vitest';
import { analyzeVideo, type Deps } from '../src/analyze';
import { config } from '../src/config';
import { MemoryStore } from '../src/store';
import { reserve } from '../src/usage';
import { getVideo, newVideo, putVideo } from '../src/videos';
import type { Analysis } from '../src/shared/recipe';

const V = 'AAAAAAAAAAA';
const NOON = Date.UTC(2026, 11, 18, 3, 0, 0);
const DAYKEY = 'spend/day_2026-12-18';

const cooking: Analysis = {
  isCooking: true,
  durationSec: 300,
  dishName: '김치찌개',
  ingredients: [{ name: '다진 마늘', amount: '2큰술' }, { name: '두부', amount: '1모' }],
  steps: [{ text: '끓인다', ingredients: ['다진 마늘', '두부'], startSec: 0, endSec: 60 }],
};
const answer = (analysis: Analysis = cooking, inputTokens = 100_000, outputTokens = 2_000) => ({ analysis, inputTokens, outputTokens });
const geminiError = (code: string, tokens?: { inputTokens: number; outputTokens: number }) => Object.assign(new Error(code), { code, ...tokens });

function setup(over: Partial<Deps> = {}) {
  let t = NOON;
  const store = new MemoryStore();
  const gemini = vi.fn<Deps['gemini']>(async () => answer());
  const oembed = vi.fn<Deps['oembed']>(async () => ({ status: 'ok', title: '김치찌개 레시피', channel: '백종원' }));
  const duration = vi.fn<Deps['duration']>(async () => undefined);
  const deps: Deps = {
    store,
    now: () => t,
    sleep: async ms => {
      t += ms;
      await new Promise(r => setTimeout(r, 1));
    },
    oembed,
    duration,
    gemini,
    ...over,
  };
  return { deps, store, gemini, oembed, duration, advance: (ms: number) => void (t += ms) };
}
const day = async (s: MemoryStore) => (await s.get<{ krw: number }>(DAYKEY))?.krw ?? 0;
const usage = (s: MemoryStore, uid: string) => s.get<{ attempts: number; news: number }>(`usage/${uid}_2026-12-18`);

describe('analyzeVideo', () => {
  it('analyzes and stores a new video', async () => {
    const { deps, store } = setup();
    const r = await analyzeVideo(deps, { uid: 'u1', videoId: V });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.fromCache).toBe(false);
      expect(r.video.title).toBe('김치찌개 레시피');
      expect(r.video.channel).toBe('백종원');
    }
    expect((await getVideo(store, V))?.status).toBe('ok');
  });

  it('returns a stored recipe without spending any limit, even for a user at the limit', async () => {
    const { deps, store, gemini } = setup();
    await analyzeVideo(deps, { uid: 'u1', videoId: V });
    for (let i = 0; i < 3; i++) await reserve(store, { uid: 'u2', videoId: 'Z' + i + 'AAAAAAAAA', now: NOON });
    const r = await analyzeVideo(deps, { uid: 'u2', videoId: V });
    expect(r).toMatchObject({ ok: true, fromCache: true });
    expect(gemini).toHaveBeenCalledTimes(1);
  });

  it('analyzes once for two simultaneous requests, and the waiting one uses no attempt', async () => {
    let release!: () => void;
    const gate = new Promise<void>(r => (release = r));
    const { deps, store } = setup({
      gemini: vi.fn(async () => {
        await gate;
        return answer();
      }),
    });
    const a = analyzeVideo(deps, { uid: 'u1', videoId: V });
    const b = analyzeVideo(deps, { uid: 'u2', videoId: V });
    await new Promise(r => setTimeout(r, 30));
    release();
    const [ra, rb] = await Promise.all([a, b]);
    expect(deps.gemini).toHaveBeenCalledTimes(1);
    expect(ra.ok && rb.ok).toBe(true);
    expect(await usage(store, 'u2')).toEqual({ attempts: 0, news: 0 });
  });

  it('tells a waiting request why the first one failed instead of timing out', async () => {
    let fail!: () => void;
    const gate = new Promise<void>((_, r) => (fail = () => r(geminiError('bad_output'))));
    const { deps } = setup({ gemini: vi.fn(async () => gate.then(() => answer())) });
    const a = analyzeVideo(deps, { uid: 'u1', videoId: V });
    const b = analyzeVideo(deps, { uid: 'u2', videoId: V });
    await new Promise(r => setTimeout(r, 30));
    fail();
    expect(await Promise.all([a, b])).toEqual([
      { ok: false, code: 'analysis_failed' },
      { ok: false, code: 'analysis_failed' },
    ]);
  });

  it('stores not_cooking and does not call gemini again', async () => {
    const { deps } = setup({ gemini: vi.fn(async () => answer({ isCooking: false, durationSec: 100, ingredients: [], steps: [] })) });
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: V })).toEqual({ ok: false, code: 'not_cooking' });
    expect(await analyzeVideo(deps, { uid: 'u2', videoId: V })).toEqual({ ok: false, code: 'not_cooking' });
    expect(deps.gemini).toHaveBeenCalledTimes(1);
  });

  it('rejects a video whose length youtube reports over 30 minutes before calling gemini, and charges nothing', async () => {
    const { deps, store, gemini } = setup({ duration: vi.fn(async () => config.maxDurationSec + 1) });
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: V })).toEqual({ ok: false, code: 'too_long' });
    expect(gemini).not.toHaveBeenCalled();
    expect(await day(store)).toBe(0);
    expect(await usage(store, 'u1')).toEqual({ attempts: 0, news: 0 });
  });

  it('still rejects over-length videos that youtube did not report, after gemini, and stores nothing', async () => {
    const { deps, store } = setup({ gemini: vi.fn(async () => answer({ ...cooking, durationSec: config.maxDurationSec + 1 })) });
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: V })).toEqual({ ok: false, code: 'too_long' });
    expect(await getVideo(store, V)).toBeUndefined();
    expect(await day(store)).toBeGreaterThan(0);
    expect(await usage(store, 'u1')).toEqual({ attempts: 1, news: 0 });
  });

  it('private video: not_public, nothing stored, gemini not called, failure counted', async () => {
    const { deps, store, gemini } = setup({ oembed: vi.fn(async () => ({ status: 'not_public' as const })) });
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: V })).toEqual({ ok: false, code: 'not_public' });
    expect(await getVideo(store, V)).toBeUndefined();
    expect(gemini).not.toHaveBeenCalled();
    expect((await store.get<{ count: number }>(`videoFails/${V}_2026-12-18`))?.count).toBe(1);
    expect(await day(store)).toBe(0);
  });

  it('bad gemini output: analysis_failed, billed tokens are charged, and the 4th try that day is refused', async () => {
    const fail = vi.fn(async () => {
      throw geminiError('bad_output', { inputTokens: 100_000, outputTokens: 1_000 });
    });
    const { deps, store } = setup({ gemini: fail });
    for (let i = 0; i < 3; i++) expect(await analyzeVideo(deps, { uid: `u${i}`, videoId: V })).toEqual({ ok: false, code: 'analysis_failed' });
    expect(await analyzeVideo(deps, { uid: 'u9', videoId: V })).toEqual({ ok: false, code: 'video_failed_today' });
    expect(fail).toHaveBeenCalledTimes(3);
    expect(await getVideo(store, V)).toBeUndefined();
    const each = (100_000 / 1e6) * config.price.inputPerMTokKrw + (1_000 / 1e6) * config.price.outputPerMTokKrw;
    expect(await day(store)).toBeCloseTo(3 * each);
  });

  it('a call that died without tokens releases its held cost', async () => {
    const { deps, store } = setup({ gemini: vi.fn(async () => { throw geminiError('upstream'); }) });
    await analyzeVideo(deps, { uid: 'u1', videoId: V });
    expect(await day(store)).toBe(0);
  });

  it('a quota error that used no tokens does not use up the user\'s try', async () => {
    const { deps, store } = setup({ gemini: vi.fn(async () => { throw geminiError('quota', { inputTokens: 0, outputTokens: 0 }); }) });
    await analyzeVideo(deps, { uid: 'u1', videoId: V });
    expect((await usage(store, 'u1'))?.attempts ?? 0).toBe(0);
  });

  it("our own quota/busy errors and youtube hiccups do not count against the video", async () => {
    const quota = setup({ gemini: vi.fn(async () => { throw geminiError('quota'); }) });
    for (let i = 0; i < 4; i++) expect(await analyzeVideo(quota.deps, { uid: `u${i}`, videoId: V })).toEqual({ ok: false, code: 'busy' });
    expect(await quota.store.get(`videoFails/${V}_2026-12-18`)).toBeUndefined();
    expect(await day(quota.store)).toBe(0);

    const hiccup = setup({ oembed: vi.fn(async () => ({ status: 'error' as const })) });
    for (let i = 0; i < 4; i++) expect(await analyzeVideo(hiccup.deps, { uid: `u${i}`, videoId: V })).toEqual({ ok: false, code: 'analysis_failed' });
    expect(await hiccup.store.get(`videoFails/${V}_2026-12-18`)).toBeUndefined();
  });

  it('a gemini 400/403 on an embed-blocked video means the video is not public', async () => {
    const { deps } = setup({
      oembed: vi.fn(async () => ({ status: 'no_embed' as const })),
      gemini: vi.fn(async () => { throw geminiError('upstream'); }),
    });
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: V })).toEqual({ ok: false, code: 'not_public' });
  });

  it('refuses the 4th new analysis of a user', async () => {
    const { deps } = setup();
    for (const id of ['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC']) expect((await analyzeVideo(deps, { uid: 'u1', videoId: id })).ok).toBe(true);
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: 'DDDDDDDDDDD' })).toEqual({ ok: false, code: 'daily_limit' });
  });

  it('many simultaneous requests for different videos cannot get past the limit', async () => {
    const { deps, gemini } = setup();
    const ids = Array.from({ length: 10 }, (_, i) => 'V' + String(i).padStart(10, '0'));
    const results = await Promise.all(ids.map(videoId => analyzeVideo(deps, { uid: 'u1', videoId })));
    expect(results.filter(r => r.ok)).toHaveLength(3);
    expect(gemini).toHaveBeenCalledTimes(3);
  });

  it('over budget: budget, gemini not called; stored videos still open', async () => {
    const { deps, store, gemini } = setup();
    await putVideo(store, newVideo({ videoId: 'BBBBBBBBBBB', status: 'ok', recipe: { durationSec: 60, ingredients: [], steps: [] }, title: 't', channel: 'c', now: NOON }));
    await store.set(DAYKEY, { krw: config.dailyCapKrw });
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: V })).toEqual({ ok: false, code: 'budget' });
    expect(gemini).not.toHaveBeenCalled();
    expect((await analyzeVideo(deps, { uid: 'u1', videoId: 'BBBBBBBBBBB' })).ok).toBe(true);
  });

  it('records the estimated spend of each analysis, replacing the held cost', async () => {
    const { deps, store } = setup();
    await analyzeVideo(deps, { uid: 'u1', videoId: V });
    const expected = (100_000 / 1e6) * config.price.inputPerMTokKrw + (2_000 / 1e6) * config.price.outputPerMTokKrw;
    expect(await day(store)).toBeCloseTo(expected);
  });

  it('takes over an expired lock', async () => {
    const { deps, store, advance } = setup();
    await store.set(`locks/${V}`, { owner: 'dead', expiresAt: NOON + 1000 });
    advance(config.lockTtlMs);
    expect((await analyzeVideo(deps, { uid: 'u1', videoId: V })).ok).toBe(true);
  });

  it('answers busy when the lock holder never finishes, within the wait cap', async () => {
    const { deps, store } = setup();
    await store.set(`locks/${V}`, { owner: 'other', expiresAt: NOON + config.lockTtlMs });
    expect(await analyzeVideo(deps, { uid: 'u1', videoId: V })).toEqual({ ok: false, code: 'busy' });
    expect(await usage(store, 'u1')).toEqual({ attempts: 0, news: 0 });
    expect(await day(store)).toBe(0);
  });

  it('refreshes title and channel when older than 30 days, and keeps old ones if oembed fails', async () => {
    const { deps, store, oembed, advance } = setup();
    await analyzeVideo(deps, { uid: 'u1', videoId: V });
    advance(config.metaRefreshMs + 1);
    oembed.mockResolvedValueOnce({ status: 'ok', title: '새 제목', channel: '새 채널' });
    const r = await analyzeVideo(deps, { uid: 'u2', videoId: V });
    expect(r.ok && r.video.title).toBe('새 제목');
    expect((await getVideo(store, V))?.channel).toBe('새 채널');
    advance(config.metaRefreshMs + 1);
    oembed.mockResolvedValueOnce({ status: 'error' });
    const again = await analyzeVideo(deps, { uid: 'u3', videoId: V });
    expect(again.ok && again.video.title).toBe('새 제목');
  });

  it('a meta refresh does not wipe changes made to the video in the meantime', async () => {
    const { deps, store, oembed, advance } = setup();
    await analyzeVideo(deps, { uid: 'u1', videoId: V });
    advance(config.metaRefreshMs + 1);
    oembed.mockImplementationOnce(async () => {
      const cur = (await getVideo(store, V))!;
      await putVideo(store, { ...cur, reports: 5, verified: true });
      return { status: 'ok', title: '새 제목', channel: '새 채널' };
    });
    await analyzeVideo(deps, { uid: 'u2', videoId: V });
    expect(await getVideo(store, V)).toMatchObject({ title: '새 제목', reports: 5, verified: true });
  });

  it('normalizes ingredient names before saving', async () => {
    const { deps } = setup();
    const r = await analyzeVideo(deps, { uid: 'u1', videoId: V });
    expect(r.ok && r.video.recipe?.ingredients[0]).toEqual({ name: '마늘', amount: '2큰술 (다진 것)' });
    expect(r.ok && r.video.recipe?.steps[0].ingredients).toEqual(['마늘', '두부']);
  });

  it('never saves an empty ingredient name', async () => {
    const odd: Analysis = { ...cooking, ingredients: [{ name: '(선택)', amount: '약간' }], steps: [{ ...cooking.steps[0], ingredients: ['(선택)'] }] };
    const { deps } = setup({ gemini: vi.fn(async () => answer(odd)) });
    const r = await analyzeVideo(deps, { uid: 'u1', videoId: V });
    expect(r.ok && r.video.recipe?.ingredients[0].name).toBe('(선택)');
  });

  it('stores noEmbed videos with the dish name as title', async () => {
    const { deps } = setup({ oembed: vi.fn(async () => ({ status: 'no_embed' as const })) });
    const r = await analyzeVideo(deps, { uid: 'u1', videoId: V });
    expect(r.ok && r.video).toMatchObject({ noEmbed: true, title: '김치찌개', channel: '' });
  });
});
