jest.mock('../src/api/call', () => ({ callPopular: jest.fn(), callSaved: jest.fn(), callRate: jest.fn(), callRatings: jest.fn(), callAnalyze: jest.fn() }));
import { fetchPopular, fetchRatings, markSaved, sendRating } from '../src/api/community';

test('인기 요리는 실패하면 null 이라 "없음"과 구별된다', async () => {
  const item = { videoId: 'a', title: 't', channel: 'c', ratingAvg: 4, ratingCount: 2, saves: 3 };
  expect(await fetchPopular({}, async () => ({ ok: true, items: [item], total: 41, next: 20, cuisines: ['한식'] }))).toEqual({ items: [item], total: 41, next: 20, cuisines: ['한식'] });
  // 아직 새로 배포하지 않은 서버는 목록만 준다.
  expect(await fetchPopular({}, async () => ({ ok: true, items: [item] }))).toEqual({ items: [item], total: 1, next: null, cuisines: [] });
  expect(await fetchPopular({}, async () => ({ ok: false }))).toBeNull();
  expect(await fetchPopular({}, async () => { throw new Error('x'); })).toBeNull();
});

test('별점은 먼저 담았다고 알리고 1~5로 맞춰 올린다', async () => {
  const calls: string[] = [];
  await sendRating('v', 4.6, {
    saved: async (id, s) => { calls.push(`saved ${id} ${s}`); return { ok: true }; },
    rate: async (id, n) => { calls.push(`rate ${id} ${n}`); return { ok: true }; },
  });
  expect(calls).toEqual(['saved v true', 'rate v 5']);
});

test('서버 알림이 실패해도 앱은 멈추지 않는다', async () => {
  await sendRating('v', 3, { saved: async () => { throw new Error('x'); }, rate: async () => ({ ok: true }) });
  await markSaved('v', true, async () => { throw new Error('x'); });
});

test('전체 평점은 100개씩 나눠 묻고, 실패하면 null 이다', async () => {
  const calls: number[] = [];
  const ids = Array.from({ length: 150 }, (_, n) => `v${n}`);
  const got = await fetchRatings(ids, async chunk => {
    calls.push(chunk.length);
    return { ok: true, items: { [chunk[0]]: { avg: 4.5, count: 2 } } };
  });
  expect(calls).toEqual([100, 50]);
  expect(got).toEqual({ v0: { ratingAvg: 4.5, ratingCount: 2 }, v100: { ratingAvg: 4.5, ratingCount: 2 } });
  expect(await fetchRatings(['a'], async () => { throw new Error('x'); })).toBeNull();
  expect(await fetchRatings(['a'], async () => ({ ok: false }))).toBeNull();
});

test('평가가 없는 영상도 채널 그림은 받는다', async () => {
  const got = await fetchRatings(['a', 'b'], async () => ({ ok: true, items: { a: { avg: 4, count: 1 } }, images: { a: 'u1', b: 'u2' } }));
  expect(got).toEqual({ a: { ratingAvg: 4, ratingCount: 1, channelImage: 'u1' }, b: { ratingAvg: 0, ratingCount: 0, channelImage: 'u2' } });
});
