import { canMake, has, key, missingOne } from '../src/shared/pantry';
import type { Recipe } from '../src/shared/recipe';

test('"A 또는 B"는 둘 중 하나만 있어도 있는 것이다', () => {
  expect(has(['찬밥'], '냉동밥 또는 찬밥')).toBe(true);
  expect(has(['돼지고기'], '비엔나 소시지 또는 돼지고기')).toBe(true);
  expect(has(['양파'], '냉동밥 또는 찬밥')).toBe(false);
  // 이름 그대로("A 또는 B") 냉장고에 넣어도 있는 것으로 본다.
  expect(has(['냉동밥 또는 찬밥'], '냉동밥 또는 찬밥')).toBe(true);
  const r = { ingredients: [{ name: '냉동밥 또는 찬밥' }, { name: '김치' }] } as unknown as Recipe;
  expect(canMake(r, ['찬밥', '김치'])).toBe(true);
  expect(missingOne([r], ['김치'])[0].missing).toBe('냉동밥 또는 찬밥');
});

test('이름에 섞인 분량과 괄호를 떼고 견준다', () => {
  expect(has(['양파'], '양파 반 개')).toBe(true);
  expect(has(['대파'], '대파 1대')).toBe(true);
  expect(has(['마늘'], '마늘 2큰술')).toBe(true);
  expect(has(['양파'], '양파 1/2개')).toBe(true);
  expect(has(['마늘'], '마늘(다진 것)')).toBe(true);
});

test('분량처럼 보이는 진짜 이름은 건드리지 않는다', () => {
  expect(key('두부')).toBe('두부');
  expect(key('세발나물')).toBe('세발나물');
  expect(key('쌀 2')).toBe('쌀');
});
