import { canMake, covers, findIngredients, has, key, missingOne, substituteFor } from '../src/shared/pantry';
import type { Recipe } from '../src/shared/recipe';

const recipe = (...names: string[]) => ({ ingredients: names.map(name => ({ name })) }) as unknown as Recipe;

test('별칭은 대표 이름으로 모인다', () => {
  expect(key('한우')).toBe('소고기');
  expect(key('후춧가루')).toBe('후추');
  expect(key('햇반')).toBe('밥');
  expect(key('양조간장')).toBe('간장');
  expect(key('다진 소고기')).toBe('다진소고기');
});

test('사전에 있는 이름은 손질 말을 떼기 전에 먼저 찾는다', () => {
  expect(key('통후추')).toBe('통후추');
  expect(key('생크림')).toBe('생크림');
  expect(key('통조림햄')).toBe('통조림햄');
  expect(key('다진 마늘')).toBe('마늘');
  expect(key('마늘쫑')).toBe('마늘쫑');
  expect(has(['마늘'], '마늘쫑')).toBe(false);
});

test('포괄 이름은 하위 재료로 채우지만 거꾸로는 안 된다', () => {
  expect(substituteFor(['삼겹살'], '돼지고기')).toBe('삼겹살');
  expect(substituteFor(['돼지고기'], '삼겹살')).toBeNull();
  expect(covers(['표고버섯'], '버섯')).toBe(true);
  expect(covers(['버섯'], '표고버섯')).toBe(false);
  expect(canMake(recipe('돼지고기', '양파'), ['삼겹살', '양파'])).toBe(true);
  expect(canMake(recipe('삼겹살', '양파'), ['돼지고기', '양파'])).toBe(false);
});

test('서로 대신 쓰는 재료와 대체하면 안 되는 재료', () => {
  expect(substituteFor(['청주'], '맛술')).toBe('청주');
  expect(substituteFor(['물엿'], '올리고당')).toBe('물엿');
  expect(covers(['국간장'], '간장')).toBe(false);
  expect(covers(['알룰로스'], '설탕')).toBe(false);
  expect(has(['삼겹살'], '돼지고기')).toBe(false);
});

test('정확히 있으면 대체 표시가 없고, 하나 모자란 계산도 대체를 쳐 준다', () => {
  expect(substituteFor(['돼지고기', '삼겹살'], '돼지고기')).toBeNull();
  expect(missingOne([recipe('돼지고기', '양파', '두부')], ['삼겹살', '양파'])[0].missing).toBe('두부');
});

test('냉장고 검색은 별칭도 찾고 한 글자는 앞에서만 친다', () => {
  const names = ['소고기', '배추', '배', '대파'];
  expect(findIngredients([], names, '한우').map(i => i.name)).toEqual(['소고기']);
  expect(findIngredients([], names, '배').map(i => i.name)).toEqual(['배추', '배']);
});
