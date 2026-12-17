import { servingFactor } from '../src/shared/amount';
import { coupangSearchUrl } from '../src/shared/coupang';

test('인분이 있으면 인분 수로, 없으면 배수로', () => {
  expect(servingFactor('2인분', 4)).toBe(2);
  expect(servingFactor('2인분', undefined)).toBe(1);
  expect(servingFactor(undefined, 0.5)).toBe(0.5);
  expect(servingFactor(undefined, undefined)).toBe(1);
});
test('쿠팡 검색 주소', () => {
  expect(coupangSearchUrl(' 다진 마늘 ')).toBe('https://www.coupang.com/np/search?q=%EB%8B%A4%EC%A7%84%20%EB%A7%88%EB%8A%98');
});
