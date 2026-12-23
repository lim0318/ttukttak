import { Animated } from 'react-native';
import { project, rubberband, shouldClose } from '../src/flow/drag';
import { spring } from '../src/theme';

// 스프링은 "도착까지 걸리는 시간(response)"과 "튕김 정도(damping)"로 정한다. 튕김 없는 값(1)은 임계 감쇠다.
test('감쇠 1 은 튕기지 않는 스프링이다', () => {
  const s = spring(0.35);
  expect(s.mass).toBe(1);
  expect(s.damping ** 2).toBeCloseTo(4 * s.stiffness * s.mass, 6);
});

test('감쇠가 1 보다 작으면 덜 눌려서 튕긴다', () => {
  const s = spring(0.3, 0.85);
  expect(s.damping ** 2).toBeLessThan(4 * s.stiffness);
});

test('빨리 가야 하는 움직임일수록 단단하다', () => {
  expect(spring(0.25).stiffness).toBeGreaterThan(spring(0.35).stiffness);
});

test('고무줄은 끌수록 덜 따라오고 정해둔 한계를 넘지 않는다', () => {
  expect(rubberband(0, 40)).toBe(0);
  const a = rubberband(20, 40);
  const b = rubberband(40, 40);
  const c = rubberband(4000, 40);
  expect(a).toBeGreaterThan(0);
  expect(b - a).toBeLessThan(a);
  expect(c).toBeLessThan(40);
  expect(c).toBeGreaterThan(39);
});

test('놓은 속도로 갔을 때 멈출 자리는 속도 방향으로 멀어진다', () => {
  expect(project(100, 0)).toBe(100);
  expect(project(100, 1000)).toBeGreaterThan(project(100, 500));
  expect(project(100, -1000)).toBeLessThan(100);
});

test('멈출 자리가 창 높이의 절반을 넘으면 닫는다', () => {
  expect(shouldClose(100, 0, 400)).toBe(false);
  expect(shouldClose(201, 0, 400)).toBe(true);
  // 조금만 내렸어도 세게 던지면 닫힌다
  expect(shouldClose(30, 1200, 400)).toBe(true);
  // 많이 내렸어도 위로 세게 되돌리면 닫지 않는다
  expect(shouldClose(250, -1200, 400)).toBe(false);
});

// 놓을 때 손가락 속도를 이어받아야 끌던 느낌 그대로 이어진다. 부호가 반대면 오히려 멈칫한다.
test('Animated.spring 은 넘긴 속도 방향으로 더 빨리 출발한다', () => {
  jest.useFakeTimers();
  const progress = (velocity: number) => {
    const v = new Animated.Value(0);
    Animated.spring(v, { toValue: 100, velocity, ...spring(0.35), overshootClamping: true, useNativeDriver: false }).start();
    jest.advanceTimersByTime(48);
    let out = -1;
    v.stopAnimation(x => {
      out = x;
    });
    return out;
  };
  const still = progress(0);
  const fast = progress(2000);
  const back = progress(-2000);
  jest.useRealTimers();
  expect(still).toBeGreaterThan(0);
  expect(fast).toBeGreaterThan(still);
  expect(back).toBeLessThan(still);
});
