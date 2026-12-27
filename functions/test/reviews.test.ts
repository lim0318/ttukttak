import { describe, expect, it } from 'vitest';
import { handleReviews } from '../src/reviews';
import { MemoryStore } from '../src/store';
import { newVideo, putVideo } from '../src/videos';

const V = 'AAAAAAAAAAA';
const NOW = Date.UTC(2026, 11, 27);
const setup = async () => {
  const s = new MemoryStore();
  await putVideo(s, newVideo({ videoId: V, status: 'ok', recipe: { durationSec: 60, ingredients: [], steps: [], dishName: '두부구이' }, title: 't', channel: 'c', now: 1 }));
  const call = (uid: string | undefined, data: unknown): Promise<any> => handleReviews(s, uid, data, NOW);
  return { s, call };
};
const put = (id: string, stars = 4, text = '맛있어요') => ({ action: 'put', id, videoId: V, stars, text, createdAt: NOW });

describe('reviews', () => {
  it('shows reviews with the current nickname and never the gender or birth date', async () => {
    const { call } = await setup();
    await call('a', put('r1'));
    await call('a', { action: 'profile', name: '요리초보', gender: 'female', birth: '1998-03-18' });
    const list = await call('b', { action: 'video', videoId: V });
    expect(list.items).toEqual([{ id: 'r1', uid: 'a', name: '요리초보', videoId: V, stars: 4, text: '맛있어요', createdAt: NOW }]);
    const mine = await call('b', { action: 'user', uid: 'a' });
    expect(mine.name).toBe('요리초보');
    expect(mine.items[0]).toMatchObject({ videoId: V, dish: '두부구이', stars: 4 });
    expect(JSON.stringify([list, mine])).not.toMatch(/female|1998/);
  });
  it('edits and removes only my own', async () => {
    const { call } = await setup();
    await call('a', put('r1'));
    await call('a', put('r1', 2, '짰어요'));
    await call('b', { action: 'remove', id: 'r1' });
    expect((await call('b', { action: 'video', videoId: V })).items).toMatchObject([{ name: '요리사', stars: 2, text: '짰어요' }]);
    await call('a', { action: 'remove', id: 'r1' });
    expect((await call('b', { action: 'video', videoId: V })).items).toEqual([]);
  });
  it('hides a review after three people report it, even if edited again', async () => {
    const { call } = await setup();
    await call('a', put('r1'));
    for (const who of ['b', 'b', 'c']) await call(who, { action: 'report', uid: 'a', id: 'r1' });
    expect((await call('d', { action: 'video', videoId: V })).items).toHaveLength(1);
    await call('d', { action: 'report', uid: 'a', id: 'r1' });
    await call('a', put('r1', 5, '다시'));
    expect((await call('e', { action: 'video', videoId: V })).items).toEqual([]);
    expect((await call('e', { action: 'user', uid: 'a' })).items).toEqual([]);
  });
  it('rejects bad input, no login and under 14', async () => {
    const { call } = await setup();
    expect(await call(undefined, put('r1'))).toEqual({ ok: false, code: 'unauthenticated' });
    for (const bad of [put('r/1'), put('r1', 0), put('r1', 6), put('r1', 4, 'x'.repeat(501)), { action: 'nope' }, { action: 'profile', name: 'x'.repeat(21) }, { action: 'profile', name: 'a', birth: '2001-02-30' }])
      expect(await call('a', bad)).toEqual({ ok: false, code: 'invalid' });
    expect(await call('a', { action: 'profile', name: 'a', birth: '2015-01-01' })).toEqual({ ok: false, code: 'too_young' });
    expect(await call('a', { ...put('r1'), videoId: 'BBBBBBBBBBB' })).toEqual({ ok: false, code: 'unknown_video' });
  });
});
