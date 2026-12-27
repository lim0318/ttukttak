import { describe, expect, it } from 'vitest';
import { rateVideo, setSaved } from '../src/community';
import { popularPage, popularVideos } from '../src/popular';
import { MemoryStore } from '../src/store';
import { getVideo, newVideo, putVideo, type VideoDoc } from '../src/videos';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 25, 3);
const id = (n: number) => `v${String(n).padStart(10, '0')}`;
const video = (n: number, patch: Partial<VideoDoc> = {}, recipe: object = {}): VideoDoc => ({
  ...newVideo({
    videoId: id(n),
    status: 'ok',
    recipe: { durationSec: 60, ingredients: [], steps: [], dishName: `요리 ${n}`, category: '밥', cuisine: '한식', ...recipe },
    title: 't',
    channel: 'c',
    now: 1,
  }),
  verified: true,
  ...patch,
});
const fill = async (videos: VideoDoc[]) => {
  const s = new MemoryStore();
  for (const v of videos) await putVideo(s, v);
  return s;
};
const ids = (r: { items: { videoId: string }[] }) => r.items.map(i => i.videoId);

describe('popularPage', () => {
  it('sends 20 at a time, over more than 1000 videos, without gaps', async () => {
    const s = await fill(Array.from({ length: 1205 }, (_, n) => video(n, { saves: 2000 - n })));
    const first = await popularPage(s, NOW, {});
    expect([first.items.length, first.total, first.next]).toEqual([20, 1205, 20]);
    expect(first.items[0].videoId).toBe(id(0));
    const last = await popularPage(s, NOW, { offset: 1200 });
    expect(ids(last)).toEqual([1200, 1201, 1202, 1203, 1204].map(id));
    expect(last.next).toBeNull();
  });

  it('filters by category, cuisine, rating and words on the server, and lists the cuisines', async () => {
    const s = await fill([
      video(1, {}, { dishName: '김치 볶음밥' }),
      video(2, { ratingSum: 10, ratingCount: 2 }, { category: '면', cuisine: '일식' }),
      video(3, {}, { category: '국·찌개', dishName: '김치찌개' }),
    ]);
    expect(ids(await popularPage(s, NOW, { category: '밥' }))).toEqual([id(1)]);
    expect(ids(await popularPage(s, NOW, { cuisine: '일식' }))).toEqual([id(2)]);
    expect(ids(await popularPage(s, NOW, { rated4: true }))).toEqual([id(2)]);
    expect((await popularPage(s, NOW, { query: '김치찌' })).total).toBe(1);
    expect((await popularPage(s, NOW, {})).cuisines.sort()).toEqual(['일식', '한식']);
  });

  it('counts youtube views into the popular order and asks for them in groups of 50', async () => {
    const s = await fill(Array.from({ length: 60 }, (_, n) => video(n)));
    const asked: number[] = [];
    const views = async (list: string[]) => {
      asked.push(list.length);
      return Object.fromEntries(list.map(v => [v, v === id(42) ? 5_000_000 : 10]));
    };
    expect((await popularPage(s, NOW, {}, { views })).items[0]).toMatchObject({ videoId: id(42), views: 5_000_000 });
    expect(asked).toEqual([50, 10]);
    await s.delete('cache/popular');
    await popularPage(s, NOW + DAY, {}, { views });
    expect(asked).toEqual([50, 10]);
  });

  it('orders by youtube views alone when asked', async () => {
    const s = await fill([video(1, { saves: 99, views: 10, viewsAt: NOW }), video(2, { views: 5000, viewsAt: NOW }), video(3)]);
    expect(ids(await popularPage(s, NOW, { sort: 'views' }))).toEqual([id(2), id(1), id(3)]);
  });

  it('puts rated videos first in the rating order', async () => {
    const s = await fill([video(1, { saves: 99 }), video(2, { ratingSum: 3, ratingCount: 1 }), video(3, { ratingSum: 25, ratingCount: 5 })]);
    expect(ids(await popularPage(s, NOW, { sort: 'rating' }))).toEqual([id(3), id(2), id(1)]);
  });

  it('ranks the week and the month by dated saves and ratings, filling the rest by popularity', async () => {
    const s = await fill([video(1, { saves: 50 }), video(2), video(3)]);
    await setSaved(s, { uid: 'a', videoId: id(3), saved: true }, NOW - 10 * DAY);
    await setSaved(s, { uid: 'b', videoId: id(3), saved: true }, NOW - 10 * DAY);
    await setSaved(s, { uid: 'a', videoId: id(2), saved: true }, NOW);
    await rateVideo(s, { uid: 'a', videoId: id(2), stars: 5 }, NOW);
    expect(ids(await popularPage(s, NOW, { sort: 'week' }))).toEqual([id(2), id(1), id(3)]);
    expect(ids(await popularPage(s, NOW, { sort: 'month' }))).toEqual([id(3), id(2), id(1)]);
  });

  it('forgets days older than 31 and takes back a removed save', async () => {
    const s = await fill([video(1)]);
    await setSaved(s, { uid: 'a', videoId: id(1), saved: true }, NOW - 40 * DAY);
    await setSaved(s, { uid: 'b', videoId: id(1), saved: true }, NOW);
    expect(Object.values((await getVideo(s, id(1)))!.days!)).toEqual([2]);
    await setSaved(s, { uid: 'b', videoId: id(1), saved: false }, NOW);
    expect(Object.values((await getVideo(s, id(1)))!.days!)).toEqual([0]);
  });

  it('fetches channel pictures only for the page it sends', async () => {
    const s = await fill(Array.from({ length: 30 }, (_, n) => video(n)));
    const asked: string[] = [];
    const image = async (v: string) => (asked.push(v), 'pic');
    const page = await popularPage(s, NOW, {}, { image });
    expect(page.items[0].channelImage).toBe('pic');
    expect(asked).toHaveLength(20);
  });

  it('still gives older apps the top 50', async () => {
    const s = await fill(Array.from({ length: 60 }, (_, n) => video(n)));
    expect(await popularVideos(s, NOW)).toHaveLength(50);
  });
});
