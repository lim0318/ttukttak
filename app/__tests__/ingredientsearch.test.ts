import { findIngredients } from '../src/shared/pantry';

const names = (q: string, others: string[]) => findIngredients([], others, q).map(f => f.name);

test('별칭 가운데에 글자가 있다고 다른 재료가 딸려 나오지 않는다', () => {
  expect(names('후추', ['통후추', '유즈코쇼'])).toEqual(['통후추']);
  expect(names('소금', ['깨'])).toEqual([]);
});

test('별칭 앞 글자로는 찾고, 어떤 별칭으로 걸렸는지 알려 준다', () => {
  expect(findIngredients([], ['유즈코쇼'], '유자')).toEqual([{ name: '유즈코쇼', dishes: [], alias: '유자후추' }]);
  expect(findIngredients([], ['통후추'], '후추')[0].alias).toBeUndefined();
});

test('친 말이 그대로 재료 이름이면 별칭으로는 찾지 않는다', () => {
  expect(names('감자', ['감자', '뇨끼', '전분'])).toEqual(['감자']);
  expect(names('치즈', ['피쉬볼', '모짜렐라치즈'])).toEqual(['모짜렐라치즈']);
});
