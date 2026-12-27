import { describe, expect, it } from 'vitest';
import { deleteAccountData } from '../src/account';
import { rateVideo, setSaved } from '../src/community';
import { reportRecipe } from '../src/report';
import { handleReviews } from '../src/reviews';
import { MemoryStore } from '../src/store';
import { getVideo, newVideo, putVideo } from '../src/videos';

const V = 'AAAAAAAAAAA';
const NOW = Date.UTC(2026, 11, 27);

describe('deleteAccountData', () => {
  it('removes everything of one person and leaves the others', async () => {
    const s = new MemoryStore();
    await putVideo(s, newVideo({ videoId: V, status: 'ok', title: 't', channel: 'c', now: 1 }));
    for (const uid of ['a', 'b']) {
      await setSaved(s, { uid, videoId: V, saved: true }, NOW);
      await rateVideo(s, { uid, videoId: V, stars: uid === 'a' ? 5 : 3 }, NOW);
      await handleReviews(s, uid, { action: 'put', id: 'r1', videoId: V, stars: 4, text: uid, createdAt: NOW }, NOW);
      await handleReviews(s, uid, { action: 'profile', name: uid }, NOW);
      await reportRecipe(s, { uid, videoId: V, reason: 'x', now: NOW });
    }
    await deleteAccountData(s, 'a');
    const v = (await getVideo(s, V))!;
    expect([v.saves, v.ratingSum, v.ratingCount, v.reporters]).toEqual([1, 3, 1, ['b']]);
    for (const path of [`saves/${V}_a`, `ratings/${V}_a`, 'reviews/a_r1', 'profiles/a', `reports/${V}_a_2026-12-27`]) expect(await s.get(path)).toBeUndefined();
    for (const path of [`saves/${V}_b`, `ratings/${V}_b`, 'reviews/b_r1', 'profiles/b']) expect(await s.get(path)).toBeDefined();
    await deleteAccountData(s, 'a');
    expect((await getVideo(s, V))!.saves).toBe(1);
  });
});
