import { homeList } from '../src/flow/homeList';
import type { Recipe } from '../src/shared/recipe';

const make = (videoId: string, title: string, extra: Partial<Recipe> = {}): Recipe => ({
  videoId, title, channel: '채널', createdAt: 1, durationSec: 10, ingredients: [], steps: [], ...extra,
});
const tofu = make('a', '긴 영상 제목', { dishName: '두부조림', ingredients: [{ name: '두부' }], category: '반찬', cuisine: '한식' });
const rice = make('b', '김치볶음밥 만들기', { ingredients: [{ name: '김치' }], category: '밥', cuisine: '일식' });
const list = [tofu, rice];

test('요리 이름, 제목, 재료로 찾는다', () => {
  for (const q of ['두부', '두부조림', '긴 영상']) expect(homeList(list, q, '전체')).toEqual([tofu]);
  expect(homeList(list, ' 김치 ', '전체')).toEqual([rice]);
});
test('종류와 나라로 거른다', () => {
  expect(homeList(list, '', '밥')).toEqual([rice]);
  expect(homeList(list, '', '전체', '한식')).toEqual([tofu]);
});
