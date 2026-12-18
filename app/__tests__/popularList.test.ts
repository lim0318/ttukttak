import { popularList } from '../src/flow/popularList';

const mk = (videoId: string, title: string, category?: string) => ({ videoId, title, channel: 'c', ratingAvg: 0, ratingCount: 0, saves: 0, ...(category && { category }) });
const items = [mk('a', '돼지고기 김치찌개', '국·찌개'), mk('b', '김치볶음밥', '밥'), mk('c', '계란말이', '반찬')];

test('칩으로 거른다', () => {
  expect(popularList(items, '', '전체').map(i => i.videoId)).toEqual(['a', 'b', 'c']);
  expect(popularList(items, '', '밥').map(i => i.videoId)).toEqual(['b']);
});

test('검색어는 공백을 무시하고 칩과 함께 쓴다', () => {
  expect(popularList(items, '김치', '전체').map(i => i.videoId)).toEqual(['a', 'b']);
  expect(popularList(items, '김 치', '밥').map(i => i.videoId)).toEqual(['b']);
  expect(popularList(items, '없는것', '전체')).toEqual([]);
});

test('종류가 없는 예전 항목은 이름으로 짐작한다', () => {
  expect(popularList([mk('d', '소고기 덮밥')], '', '밥')).toHaveLength(1);
});
