import { fireEvent, render, screen } from '@testing-library/react-native';
import Search from '../src/app/search';
import { fetchPopular } from '../src/api/community';

const mockTitle: { current?: string } = {};
jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
  router: { push: jest.fn() },
  Stack: { Screen: ({ options }: { options: { title: string } }) => { mockTitle.current = options.title; return null; } },
}));
const mockDb = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('../src/api/call', () => ({ callSearch: jest.fn() }));
jest.mock('../src/api/community', () => ({
  fetchPopular: jest.fn(async () => ({ items: [{ videoId: 'z', title: '마라파스타', channel: '무짜', ratingAvg: 4.5, ratingCount: 2, saves: 2 }], total: 1, next: null, cuisines: [] })),
  fetchRatings: jest.fn(async () => ({})),
  markSaved: jest.fn(),
}));
jest.mock('../src/db/recipes', () => ({ listRecipes: jest.fn(async () => []), getRecipe: jest.fn(), saveRecipe: jest.fn() }));
jest.mock('../src/db/meta', () => ({ listStates: jest.fn(async () => ({})), setState: jest.fn() }));
jest.mock('../src/db/reviews', () => ({ ...jest.requireActual('../src/db/reviews'), reviewStats: jest.fn(async () => ({})) }));

test('제목은 "유튜브에서 찾기"이고, 검색 전에는 홈과 같은 격자로 인기 요리를 보인다', async () => {
  await render(<Search />);
  expect(mockTitle.current).toBe('유튜브에서 찾기');
  await screen.findByRole('button', { name: '인기 요리 마라파스타' });
  screen.getByText('(2)');
  screen.getByRole('button', { name: '내 레시피에 담기' });
});

test('인기 요리를 못 불러오면 다시 불러올 수 있다', async () => {
  (fetchPopular as jest.Mock).mockResolvedValueOnce(null);
  await render(<Search />);
  await fireEvent.press(await screen.findByRole('button', { name: '다시 시도' }));
  await screen.findByRole('button', { name: '인기 요리 마라파스타' });
});
