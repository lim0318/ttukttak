import { describe, expect, it, vi } from 'vitest';
import { handleAnalyze, handleReport, handleSearch } from '../src/handlers';
import { newVideo } from '../src/videos';

const V = 'AAAAAAAAAAA';
const doc = newVideo({
  videoId: V,
  status: 'ok',
  recipe: { durationSec: 60, ingredients: [{ name: '두부' }], steps: [{ text: 'a', ingredients: [], startSec: 0, endSec: 5 }], dishName: '두부구이' },
  title: '두부구이',
  channel: '채널',
  noEmbed: true,
  now: 1,
});

describe('handleAnalyze', () => {
  const run = vi.fn();
  it('rejects a missing login', async () => {
    expect(await handleAnalyze(run, undefined, { videoId: V })).toEqual({ ok: false, code: 'unauthenticated' });
    expect(run).not.toHaveBeenCalled();
  });
  it('rejects a bad video id', async () => {
    for (const bad of [undefined, 'short', 'AAAAAAAAAA!', 12345, null])
      expect(await handleAnalyze(run, 'u1', { videoId: bad })).toEqual({ ok: false, code: 'invalid' });
  });
  it('maps a result to the callable payload the app stores', async () => {
    const r = await handleAnalyze(async () => ({ ok: true, video: doc, fromCache: true }), 'u1', { videoId: V });
    expect(r).toEqual({
      ok: true,
      fromCache: true,
      stats: { ratingSum: 0, ratingCount: 0, verified: false },
      recipe: { videoId: V, title: '두부구이', channel: '채널', noEmbed: true, ...doc.recipe },
    });
  });
  it('passes failure codes through', async () => {
    expect(await handleAnalyze(async () => ({ ok: false, code: 'budget' }), 'u1', { videoId: V })).toEqual({ ok: false, code: 'budget' });
  });
  it('passes uid and videoId on', async () => {
    const spy = vi.fn(async () => ({ ok: false as const, code: 'busy' as const }));
    await handleAnalyze(spy, 'u1', { videoId: V });
    expect(spy).toHaveBeenCalledWith({ uid: 'u1', videoId: V });
  });
});

describe('rules', () => {
  it('firestore.rules denies every read and write', async () => {
    const { readFileSync } = await import('node:fs');
    const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).not.toMatch(/if true|request\.auth/);
  });
});

describe('handleSearch', () => {
  it('needs login and a 1-60 char query', async () => {
    const run = vi.fn(async () => ({ ok: true as const, items: [] }));
    expect(await handleSearch(run, undefined, { query: '김치찌개' })).toEqual({ ok: false, code: 'unauthenticated' });
    for (const bad of [undefined, '', '   ', 'x'.repeat(61), 5]) expect(await handleSearch(run, 'u1', { query: bad })).toEqual({ ok: false, code: 'invalid' });
    expect(run).not.toHaveBeenCalled();
    expect(await handleSearch(run, 'u1', { query: ' 김치찌개 ' })).toEqual({ ok: true, items: [] });
    expect(run).toHaveBeenCalledWith('김치찌개', 'u1');
  });
});

describe('handleReport', () => {
  it('validates input and maps outcomes', async () => {
    const run = vi.fn(async () => 'ok' as const);
    expect(await handleReport(run, undefined, { videoId: V, reason: 'a' })).toEqual({ ok: false, code: 'unauthenticated' });
    expect(await handleReport(run, 'u1', { videoId: 'bad', reason: 'a' })).toEqual({ ok: false, code: 'invalid' });
    expect(await handleReport(run, 'u1', { videoId: V, reason: '  ' })).toEqual({ ok: false, code: 'invalid' });
    expect(await handleReport(run, 'u1', { videoId: V, reason: ' 틀렸어요 ' })).toEqual({ ok: true });
    expect(run).toHaveBeenCalledWith({ uid: 'u1', videoId: V, reason: '틀렸어요' });
    expect(await handleReport(async () => 'too_many', 'u1', { videoId: V, reason: 'a' })).toEqual({ ok: false, code: 'too_many' });
    expect(await handleReport(async () => 'unknown_video', 'u1', { videoId: V, reason: 'a' })).toEqual({ ok: false, code: 'unknown_video' });
  });
});
