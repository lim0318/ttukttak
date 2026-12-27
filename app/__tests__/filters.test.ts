import { activeCount, filterAndSort, HOT_SORTS, hotActiveCount, NO_FILTERS, NO_HOT_FILTERS, popularQuery, SORTS } from '../src/flow/filters';
import type { Recipe } from '../src/shared/recipe';

const make = (videoId: string, dishName: string, durationSec: number): Recipe => ({
  videoId, title: dishName, dishName, channel: '', createdAt: 1, durationSec, ingredients: [], steps: [],
});
// 최근 추가 순서: a, b, c
const a = make('a', '파스타', 300);
const b = make('b', '김밥', 900);
const c = make('c', '국수', 1500);
const list = [a, b, c];
const ctx = { ratings: { a: 5, b: 3 }, viewedAt: { c: 30, a: 10 } as Record<string, number | undefined> };

test('필터가 없으면 그대로이고 켜 둔 개수는 0이다', () => {
  expect(filterAndSort(list, NO_FILTERS, ctx)).toEqual(list);
  expect(activeCount(NO_FILTERS)).toBe(0);
});

test('별점으로 거른다', () => {
  expect(filterAndSort(list, { ...NO_FILTERS, rating: '4점 이상' }, ctx)).toEqual([a]);
  expect(filterAndSort(list, { ...NO_FILTERS, rating: '후기 없음' }, ctx)).toEqual([c]);
});

test('순서를 바꾼다. 값이 없는 것은 뒤로, 같은 값은 원래 순서를 지킨다', () => {
  expect(filterAndSort(list, { ...NO_FILTERS, sort: '최근 본' }, ctx)).toEqual([c, a, b]);
  expect(filterAndSort(list, { ...NO_FILTERS, sort: '별점순' }, ctx)).toEqual([a, b, c]);
  expect(filterAndSort(list, { ...NO_FILTERS, sort: '이름순' }, ctx)).toEqual([c, b, a]);
});

test('켜 둔 필터 개수를 센다', () => {
  expect(activeCount({ sort: '이름순', rating: '4점 이상', cookable: true }, '한식')).toBe(4);
});

test('인기 요리: 고른 것만 서버에 보낸다', () => {
  expect(popularQuery('인기순', '전체', '전체', NO_HOT_FILTERS, '  ')).toEqual({});
  expect(popularQuery('이번 주', '밥', '한식', { rating: '4점 이상', verified: true }, ' 김치 ')).toEqual({
    sort: 'week', category: '밥', cuisine: '한식', rated4: true, verified: true, query: '김치',
  });
});

test('인기 요리: 켜 둔 필터 개수', () => {
  expect(hotActiveCount(NO_HOT_FILTERS)).toBe(0);
  expect(hotActiveCount({ rating: '4점 이상', verified: true }, '한식')).toBe(3);
});

test('정렬 이름은 한 줄에 다 들어가게 짧다', () => {
  expect(SORTS).toEqual(['최근 추가', '최근 본', '별점순', '이름순']);
  expect(HOT_SORTS).toEqual(['인기순', '조회수순', '평점순', '이번 주', '이번 달']);
});
