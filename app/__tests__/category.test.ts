import { CATEGORY_ICONS } from '../src/components/categoryIcon';
import { CATEGORIES, categoryOf } from '../src/shared/category';

test('keeps a known category and files anything else under 기타', () => {
  expect(categoryOf({ category: '면' })).toBe('면');
  expect(categoryOf({ category: '퓨전' })).toBe('기타');
  expect(categoryOf({})).toBe('기타');
});

test('요리 종류 목록과, 예전 고기·해산물은 구이·볶음으로 옮긴다', () => {
  expect(CATEGORIES).toEqual(['밥', '면', '국·찌개', '반찬', '구이·볶음', '샐러드', '빵·브런치', '안주', '간식·디저트', '음료', '기타']);
  expect(categoryOf({ category: '고기·해산물' })).toBe('구이·볶음');
  expect(categoryOf({ category: '구이·볶음' })).toBe('구이·볶음');
});

test('모든 요리 종류에 3D 그림이 있다', () => {
  for (const name of CATEGORIES) expect(CATEGORY_ICONS[name]).toBeDefined();
});
