import { addAmounts, baseServings, scaleAmount } from '../src/shared/amount';

test.each([
  ['2스푼', 2, '4스푼'],
  ['1/2개', 2, '1개'],
  ['0.3스푼', 3, '1스푼'],
  ['2~3개', 2, '4~6개'],
  ['1과 1/2컵', 2, '3컵'],
  ['300g', 0.5, '150g'],
  ['적당히', 2, '적당히'],
  ['한 줌', 2, '2줌'],
])('%s x%d', (amount, factor, out) => expect(scaleAmount(amount, factor)).toBe(out));

test('분량이 없으면 그대로 없음', () => expect(scaleAmount(undefined, 2)).toBeUndefined());

test('레시피 인분의 앞 숫자', () => {
  expect(baseServings('2~3인분')).toBe(2);
  expect(baseServings('넉넉히')).toBeNull();
  expect(baseServings(undefined)).toBeNull();
});

test('같은 단위만 더한다', () => {
  expect(addAmounts(['1모', '1모'])).toBe('2모');
  expect(addAmounts(['1모', '200g'])).toBe('1모 + 200g');
  expect(addAmounts([undefined, '2개'])).toBe('2개');
  expect(addAmounts(['적당히', '적당히'])).toBe('적당히');
  expect(addAmounts([undefined])).toBe('');
});

test('하나뿐인 분량은 적힌 그대로 둔다', () => {
  expect(addAmounts(['1/2개'])).toBe('1/2개');
  expect(addAmounts([undefined, '1과 1/2컵'])).toBe('1과 1/2컵');
  expect(addAmounts(['1/2개', '1/2개'])).toBe('1개');
});
