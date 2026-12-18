import { canMake, has, key } from '../src/shared/pantry';
import type { Recipe } from '../src/shared/recipe';

test('손질한 이름도 같은 재료로 본다', () => {
  for (const n of ['다진 마늘', '편마늘', '간마늘', '깐 마늘', '마늘']) expect(has(['마늘'], n)).toBe(true);
  expect(has(['다진 마늘'], '편마늘')).toBe(true);
  expect(has(['양파'], '채썬 양파')).toBe(true);
});

test('손질 말처럼 보이는 진짜 이름은 건드리지 않는다', () => {
  expect(key('간장')).toBe('간장');
  expect(key('편육')).toBe('편육');
  expect(key('썬')).toBe('썬');
  expect(has(['장'], '간장')).toBe(false);
  expect(has(['마늘'], '양파')).toBe(false);
});

test('마늘이 있으면 다진 마늘이 든 레시피도 만들 수 있다', () => {
  const r = { ingredients: [{ name: '다진 마늘' }, { name: '두부' }] } as unknown as Recipe;
  expect(canMake(r, ['마늘', '두부'])).toBe(true);
});
