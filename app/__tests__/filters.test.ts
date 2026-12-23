import { activeCount, filterAndSort, filterPopular, HOT_SORTS, hotActiveCount, NO_FILTERS, NO_HOT_FILTERS, SORTS } from '../src/flow/filters';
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

const pop = (videoId: string, o: object = {}) => ({ videoId, title: videoId, channel: '', ratingAvg: 0, ratingCount: 0, saves: 0, ...o });
const hotList = [
  pop('p1', { saves: 1, ratingAvg: 3, ratingCount: 2, cuisine: '한식' }),
  pop('p2', { saves: 5, ratingAvg: 4.5, ratingCount: 3, cuisine: '일식', verified: true }),
  pop('p3', { saves: 3, cuisine: '한식' }),
];
const ids = (l: { videoId: string }[]) => l.map(i => i.videoId);

test('인기 요리: 기본은 서버 순서 그대로', () => expect(ids(filterPopular(hotList, NO_HOT_FILTERS))).toEqual(['p1', 'p2', 'p3']));
test('인기 요리: 정렬', () => {
  expect(ids(filterPopular(hotList, { ...NO_HOT_FILTERS, sort: '별점순' }))).toEqual(['p2', 'p1', 'p3']);
  expect(ids(filterPopular(hotList, { ...NO_HOT_FILTERS, sort: '담은 순' }))).toEqual(['p2', 'p3', 'p1']);
});
test('인기 요리: 별점·확인됨·나라로 거른다', () => {
  expect(ids(filterPopular(hotList, { ...NO_HOT_FILTERS, rating: '4점 이상' }))).toEqual(['p2']);
  expect(ids(filterPopular(hotList, { ...NO_HOT_FILTERS, verified: true }))).toEqual(['p2']);
  expect(ids(filterPopular(hotList, NO_HOT_FILTERS, '한식'))).toEqual(['p1', 'p3']);
});
test('인기 요리: 켜 둔 필터 개수', () => {
  expect(hotActiveCount(NO_HOT_FILTERS)).toBe(0);
  expect(hotActiveCount({ sort: '별점순', rating: '4점 이상', verified: true }, '한식')).toBe(4);
});

test('정렬 이름은 한 줄에 다 들어가게 짧다', () => {
  expect(SORTS).toEqual(['최근 추가', '최근 본', '별점순', '이름순']);
  expect(HOT_SORTS).toEqual(['인기순', '별점순', '담은 순']);
});
