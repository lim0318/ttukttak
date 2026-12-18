jest.mock('../src/api/call', () => ({ callPopular: jest.fn(), callSaved: jest.fn(), callRate: jest.fn(), callAnalyze: jest.fn() }));
import { fetchPopular, markSaved, sendRating } from '../src/api/community';

test('인기 요리는 실패하면 빈 목록이다', async () => {
  const item = { videoId: 'a', title: 't', channel: 'c', ratingAvg: 4, ratingCount: 2, saves: 3 };
  expect(await fetchPopular(async () => ({ ok: true, items: [item] }))).toEqual([item]);
  expect(await fetchPopular(async () => ({ ok: false }))).toEqual([]);
  expect(await fetchPopular(async () => { throw new Error('x'); })).toEqual([]);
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
