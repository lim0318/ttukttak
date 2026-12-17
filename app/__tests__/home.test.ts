import { homeSections } from '../src/flow/homeList';
import type { Recipe } from '../src/shared/recipe';

const make = (videoId: string, title: string, extra: Partial<Recipe> = {}): Recipe => ({
  videoId, title, channel: '채널', createdAt: 1, durationSec: 10, ingredients: [], steps: [], ...extra,
});
const tofu = make('a', '긴 영상 제목', { dishName: '두부조림', ingredients: [{ name: '두부' }], category: '반찬' });
const rice = make('b', '김치볶음밥 만들기', { ingredients: [{ name: '김치' }], category: '밥' });
const list = [tofu, rice];
const states = { a: { favorite: true, have: [], viewedAt: 1 }, b: { favorite: false, have: [], viewedAt: 2 } };

test('최근 본 것, 즐겨찾기, 전체를 나눈다', () => {
  expect(homeSections(list, states, '', '전체')).toEqual({ recent: rice, favorites: [tofu], all: list });
});
test('본 적 없으면 최근이 없다', () => {
  expect(homeSections(list, {}, '', '전체')).toEqual({ recent: null, favorites: [], all: list });
});
test('요리 이름, 제목, 재료로 찾고 찾는 동안 위 줄은 비운다', () => {
  for (const q of ['두부', '두부조림', '긴 영상'])
    expect(homeSections(list, states, q, '전체')).toEqual({ recent: null, favorites: [], all: [tofu] });
  expect(homeSections(list, states, ' 김치 ', '전체').all).toEqual([rice]);
});
test('카테고리는 전체 목록만 거른다', () => {
  expect(homeSections(list, states, '', '밥')).toEqual({ recent: rice, favorites: [tofu], all: [rice] });
});
