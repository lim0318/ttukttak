import { fireEvent, render, screen } from '@testing-library/react-native';
import Admin from '../src/app/admin';

const mockQueue = jest.fn();
jest.mock('../src/api/admin', () => ({ adminQueue: () => mockQueue(), adminStats: jest.fn(async () => undefined), adminCorrections: jest.fn() }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => ({ push: jest.fn(), back: jest.fn() }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]), Stack: { Screen: () => null } };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

const item = (videoId: string, title: string, extra = {}) => ({ videoId, title, channel: '정호영의 오늘도 요리', verified: false, reports: 0, ratingAvg: 0, ratingCount: 0, saves: 1, ...extra });

test('채널과 평가·담은 수는 줄을 나눠 적어 잘리지 않고, 확인 전 표시는 신고 탭에만 있다', async () => {
  mockQueue.mockResolvedValue([item('a', '두부조림'), item('b', '김치찌개', { reports: 2 })]);
  await render(<Admin />);
  await screen.findByText('두부조림');
  screen.getAllByText('정호영의 오늘도 요리');
  screen.getAllByText('평가 없음 · 담은 1');
  expect(screen.queryByText('확인 전')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '신고' }));
  await screen.findByText('신고 2');
  screen.getByText('확인 전');
});

test('목록을 못 받으면 없다고 하지 않고 다시 시도할 수 있다', async () => {
  mockQueue
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce([{ videoId: 'a', title: '두부조림', channel: 'c', verified: false, reports: 0, ratingAvg: 0, ratingCount: 0, saves: 1 }]);
  await render(<Admin />);
  await screen.findByText('목록을 받지 못했어요.');
  expect(screen.queryByText('확인할 레시피가 없어요.')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByText('두부조림');
});
