import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Guide from '../src/app/guide';
import { keepPopular } from '../src/flow/popularHeart';

const mockRouter = { back: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
const mockDb = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View }));
jest.mock('../src/api/community', () => ({
  fetchPopular: jest.fn(async () => ({ items: [1, 2, 3, 4].map(n => ({ videoId: 'v' + n, title: '요리' + n })), total: 4, next: null, cuisines: [] })),
}));
jest.mock('../src/flow/popularHeart', () => ({ keepPopular: jest.fn(async () => true) }));
beforeEach(() => jest.clearAllMocks());

test('건너뛰기는 아무것도 담지 않고 닫는다', async () => {
  await render(<Guide />);
  await fireEvent.press(screen.getByRole('button', { name: '건너뛰기' }));
  expect(mockRouter.back).toHaveBeenCalled();
  expect(keepPopular).not.toHaveBeenCalled();
});

test('넘겨서 마지막 장에서 3개까지 골라 담고 시작한다', async () => {
  await render(<Guide />);
  for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByRole('button', { name: '다음' }));
  for (const n of [1, 2, 3, 4]) await fireEvent.press(await screen.findByRole('button', { name: '요리' + n }));
  await act(async () => fireEvent.press(screen.getByRole('button', { name: '3개 담고 시작하기' })));
  expect((keepPopular as jest.Mock).mock.calls.map(c => c[1])).toEqual(['v1', 'v2', 'v3']);
  expect(mockRouter.back).toHaveBeenCalled();
});
