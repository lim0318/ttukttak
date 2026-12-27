import { describe, expect, it } from 'vitest';
import { popularVideos, rateVideo, setSaved, videoRatings } from '../src/community';
import { handleRate, handleRatings, handleSaved } from '../src/handlers';
import { MemoryStore } from '../src/store';
import { getVideo, newVideo, putVideo } from '../src/videos';

const V = 'AAAAAAAAAAA';
const W = 'BBBBBBBBBBB';
const mk = (videoId: string, status: 'ok' | 'not_cooking' = 'ok') =>
  newVideo({
    videoId,
    status,
    recipe: { durationSec: 60, ingredients: [{ name: '두부' }], steps: [{ text: 'a', ingredients: [], startSec: 0, endSec: 5 }], dishName: '두부구이' },
    title: 't',
    channel: 'c',
    now: 1,
  });
const ok = (videoId: string) => ({ ...mk(videoId), verified: true });
const setup = async () => {
  const s = new MemoryStore();
  await putVideo(s, ok(V));
  return s;
};

describe('setSaved', () => {
  it('counts a person once and undoes on removal', async () => {
    const s = await setup();
    await setSaved(s, { uid: 'a', videoId: V, saved: true });
    await setSaved(s, { uid: 'a', videoId: V, saved: true });
    await setSaved(s, { uid: 'b', videoId: V, saved: true });
    expect((await getVideo(s, V))!.saves).toBe(2);
    await setSaved(s, { uid: 'a', videoId: V, saved: false });
    await setSaved(s, { uid: 'a', videoId: V, saved: false });
    expect((await getVideo(s, V))!.saves).toBe(1);
  });
  it('reports an unknown video', async () => {
    expect(await setSaved(new MemoryStore(), { uid: 'a', videoId: V, saved: true })).toBe('unknown_video');
  });
});

describe('rateVideo', () => {
  it('needs the recipe to be saved first', async () => {
    const s = await setup();
    expect(await rateVideo(s, { uid: 'a', videoId: V, stars: 5 })).toBe('not_saved');
    expect((await getVideo(s, V))!.ratingCount).toBe(0);
  });
  it('keeps one rating per person and changes it when rated again', async () => {
    const s = await setup();
    await setSaved(s, { uid: 'a', videoId: V, saved: true });
    await setSaved(s, { uid: 'b', videoId: V, saved: true });
    await rateVideo(s, { uid: 'a', videoId: V, stars: 5 });
    await rateVideo(s, { uid: 'b', videoId: V, stars: 3 });
    await rateVideo(s, { uid: 'a', videoId: V, stars: 4 });
    const v = (await getVideo(s, V))!;
    expect([v.ratingSum, v.ratingCount]).toEqual([7, 2]);
  });
});

describe('rateVideo 0', () => {
  it('takes my rating back when I delete all reviews', async () => {
    const s = await setup();
    await setSaved(s, { uid: 'a', videoId: V, saved: true });
    await setSaved(s, { uid: 'b', videoId: V, saved: true });
    await rateVideo(s, { uid: 'a', videoId: V, stars: 5 });
    await rateVideo(s, { uid: 'b', videoId: V, stars: 3 });
    // 뺀 뒤에도(담기를 푼 뒤에도) 거둘 수 있어야 한다.
    await setSaved(s, { uid: 'a', videoId: V, saved: false });
    expect(await rateVideo(s, { uid: 'a', videoId: V, stars: 0 })).toBe('ok');
    expect(await rateVideo(s, { uid: 'a', videoId: V, stars: 0 })).toBe('ok');
    const v = (await getVideo(s, V))!;
    expect([v.ratingSum, v.ratingCount]).toEqual([3, 1]);
    const days = JSON.stringify(v.days);
    // 지웠다 다시 매겨 인기 점수를 불릴 수 없다.
    await setSaved(s, { uid: 'a', videoId: V, saved: true });
    const saved = JSON.stringify((await getVideo(s, V))!.days);
    await rateVideo(s, { uid: 'a', videoId: V, stars: 4 });
    expect(JSON.stringify((await getVideo(s, V))!.days)).toBe(saved);
    expect((await getVideo(s, V))!.ratingCount).toBe(2);
    expect(days).toBeTruthy();
    expect(await handleRate(async () => 'ok', 'a', { videoId: V, stars: 0 })).toEqual({ ok: true });
  });
});

describe('popularVideos', () => {
  it('lists only verified recipes, ranks by rating and saves, skips non-cooking and reported, and caches for an hour', async () => {
    const s = await setup();
    await putVideo(s, { ...ok(W), ratingSum: 50, ratingCount: 10, saves: 10 });
    await putVideo(s, { ...mk('FFFFFFFFFFF'), saves: 99 });
    await putVideo(s, { ...ok('CCCCCCCCCCC'), status: 'not_cooking', saves: 99 });
    await putVideo(s, { ...ok('DDDDDDDDDDD'), saves: 99, reports: 3 });
    const first = await popularVideos(s, 1000);
    expect(first.map(i => i.videoId)).toEqual([W, V]);
    expect(first[0]).toMatchObject({ ratingAvg: 5, ratingCount: 10, saves: 10, title: '두부구이' });
    await putVideo(s, { ...ok('EEEEEEEEEEE'), saves: 500 });
    expect((await popularVideos(s, 2000)).map(i => i.videoId)).toEqual([W, V]);
    expect((await popularVideos(s, 1000 + 3600_001))[0].videoId).toBe('EEEEEEEEEEE');
  });

  it('carries category and cuisine, and ignores a cache written by an older version', async () => {
    const s = await setup();
    await putVideo(s, { ...ok(W), recipe: { ...mk(W).recipe!, category: '국·찌개', cuisine: '한식' } });
    expect((await popularVideos(s, 1000)).find(i => i.videoId === W)).toMatchObject({ category: '국·찌개', cuisine: '한식' });
    await s.set('cache/popular', { at: 1500, items: [] });
    expect((await popularVideos(s, 2000)).length).toBeGreaterThan(0);
  });
});

describe('handlers', () => {
  it('validates input and login', async () => {
    const ok = async () => 'ok' as const;
    expect(await handleRate(ok, undefined, { videoId: V, stars: 5 })).toEqual({ ok: false, code: 'unauthenticated' });
    for (const stars of [-1, 6, 2.5, '5', undefined])
      expect(await handleRate(ok, 'u', { videoId: V, stars })).toEqual({ ok: false, code: 'invalid' });
    expect(await handleRate(ok, 'u', { videoId: V, stars: 5 })).toEqual({ ok: true });
    expect(await handleSaved(ok, 'u', { videoId: V, saved: 'yes' })).toEqual({ ok: false, code: 'invalid' });
    expect(await handleSaved(async () => 'unknown_video', 'u', { videoId: V, saved: true })).toEqual({ ok: false, code: 'unknown_video' });
  });
});

describe('videoRatings', () => {
  it('gives the server-wide average and count, only for videos that have ratings', async () => {
    const s = await setup();
    await putVideo(s, mk(W));
    for (const [uid, stars] of [['a', 5], ['b', 4], ['c', 4]] as const) {
      await setSaved(s, { uid, videoId: V, saved: true });
      await rateVideo(s, { uid, videoId: V, stars });
    }
    expect(await videoRatings(s, [V, W, V, 'CCCCCCCCCCC'])).toEqual({ [V]: { avg: 4.3, count: 3 } });
  });
});

describe('handleRatings', () => {
  const run = async (ids: string[]) => ids;
  it('passes the video ids through', async () => {
    expect(await handleRatings(run, 'u', { videoIds: [V, W] })).toEqual({ ok: true, items: [V, W] });
  });
  it('refuses strangers and bad input', async () => {
    expect(await handleRatings(run, undefined, { videoIds: [V] })).toEqual({ ok: false, code: 'unauthenticated' });
    for (const videoIds of [undefined, [], 'AAAAAAAAAAA', ['short'], [V, 5], Array(101).fill(V)]) {
      expect(await handleRatings(run, 'u', { videoIds })).toEqual({ ok: false, code: 'invalid' });
    }
  });
});
