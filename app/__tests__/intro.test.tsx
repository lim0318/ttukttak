import { act, render, screen } from '@testing-library/react-native';
import Intro, { afterIntro } from '../src/components/Intro';

test('시작 화면은 이름을 잠깐 보이고 사라진다', async () => {
  jest.useFakeTimers();
  await render(<Intro />);
  screen.getByLabelText('뚝딱', { includeHiddenElements: true });
  await act(async () => jest.advanceTimersByTime(2000));
  expect(screen.queryByLabelText('뚝딱', { includeHiddenElements: true })).toBeNull();
  jest.useRealTimers();
});

test('켜는 화면에 가려진 동안 맡긴 움직임은 걷히기 시작할 때 시작한다', async () => {
  jest.useFakeTimers();
  const run = jest.fn();
  await render(<Intro />);
  afterIntro(run);
  await act(async () => jest.advanceTimersByTime(900));
  expect(run).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(100));
  expect(run).toHaveBeenCalledTimes(1);
  const later = jest.fn();
  afterIntro(later);
  expect(later).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});
