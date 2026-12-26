import { act, render, screen } from '@testing-library/react-native';
import Intro from '../src/components/Intro';

test('시작 화면은 이름을 잠깐 보이고 사라진다', async () => {
  jest.useFakeTimers();
  await render(<Intro />);
  screen.getByText('뚝딱', { includeHiddenElements: true });
  await act(async () => jest.advanceTimersByTime(2000));
  expect(screen.queryByText('뚝딱', { includeHiddenElements: true })).toBeNull();
  jest.useRealTimers();
});
