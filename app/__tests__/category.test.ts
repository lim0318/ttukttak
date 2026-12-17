import { categoryOf } from '../src/shared/category';

test('keeps a known category and files anything else under 기타', () => {
  expect(categoryOf({ category: '면' })).toBe('면');
  expect(categoryOf({ category: '퓨전' })).toBe('기타');
  expect(categoryOf({})).toBe('기타');
});
