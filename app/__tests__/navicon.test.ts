import { NAV_ICONS, navLayers, plainBasket } from '../src/components/navShapes';

test('내비바 그림은 고르면 채워지고, 고르지 않으면 선만 그린다', () => {
  for (const name of NAV_ICONS) {
    const filled = (on: boolean) => navLayers(name, on, '#111111').filter(l => l.fill === '#111111').length;
    // 뚝딱 로고의 작은 가시는 늘 칠해져 있다.
    expect(filled(false)).toBe(name === 'logo' ? 1 : 0);
    expect(filled(true)).toBeGreaterThan(filled(false));
  }
});

test('버튼에 쓰는 작은 바구니는 대파를 뺀다', () => {
  expect(plainBasket('#111111')).toEqual(navLayers('basket', false, '#111111').slice(3));
});
