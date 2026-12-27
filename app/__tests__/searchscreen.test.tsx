import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import Search from '../src/app/search';
import { callSearch } from '../src/api/call';
import { youtubeSearchUrl } from '../src/shared/youtube';
import { fetchPopular } from '../src/api/community';

const mockFocus: (() => void)[] = [];
const mockTitle: { current?: string } = {};
jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => { mockFocus.push(cb); require('react').useEffect(cb, [cb]); },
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

test('검색 결과는 20개씩 보이고, 끝까지 보면 유튜브에서 더 찾을 수 있다', async () => {
  const items = Array.from({ length: 45 }, (_, i) => ({ videoId: `v${i}`, title: `찌개 ${i + 1}`, channel: 'c', thumb: '', analyzed: false }));
  (callSearch as jest.Mock).mockResolvedValueOnce({ ok: true, items });
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(<Search />);
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름'), '찌개');
  await fireEvent(screen.getByPlaceholderText('요리 이름'), 'submitEditing');
  await screen.findByRole('button', { name: '찌개 20' });
  expect(screen.queryByRole('button', { name: '찌개 21' })).toBeNull();
  expect(screen.queryByRole('button', { name: '유튜브에서 더 찾기' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '더 보기' }));
  screen.getByRole('button', { name: '찌개 40' });
  await fireEvent.press(screen.getByRole('button', { name: '더 보기' }));
  screen.getByRole('button', { name: '찌개 45' });
  expect(screen.queryByRole('button', { name: '더 보기' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '유튜브에서 더 찾기' }));
  expect(open).toHaveBeenCalledWith(youtubeSearchUrl('찌개'));
});

test('오늘 가져올 수 있는 영상 수를 검색창 아래에 보이고, 돌아오면 다시 확인한다', async () => {
  const items = [{ videoId: 'v', title: '찌개', channel: 'c', thumb: '', analyzed: false }];
  (callSearch as jest.Mock).mockResolvedValueOnce({ ok: true, items, left: 2 }).mockResolvedValueOnce({ ok: true, items, left: 0 });
  await render(<Search />);
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름'), '찌개');
  await fireEvent(screen.getByPlaceholderText('요리 이름'), 'submitEditing');
  await screen.findByLabelText('오늘 가져올 수 있는 영상 2개');
  await act(async () => mockFocus.at(-1)!());
  await screen.findByText('오늘은 ‘바로 열림’ 영상만 볼 수 있어요');
});

test('검색에 실패하면 같은 검색어로 다시 찾을 수 있다', async () => {
  const items = [{ videoId: 'v', title: '찌개', channel: 'c', thumb: '', analyzed: false }];
  (callSearch as jest.Mock).mockResolvedValueOnce({ ok: false, code: 'busy' }).mockResolvedValueOnce({ ok: true, items });
  await render(<Search />);
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름'), '된장');
  await fireEvent(screen.getByPlaceholderText('요리 이름'), 'submitEditing');
  await fireEvent.press(await screen.findByRole('button', { name: '다시 찾기' }));
  await screen.findByRole('button', { name: '찌개' });
});

test('인기 요리를 못 불러오면 다시 불러올 수 있다', async () => {
  (fetchPopular as jest.Mock).mockResolvedValueOnce(null);
  await render(<Search />);
  await fireEvent.press(await screen.findByRole('button', { name: '다시 시도' }));
  await screen.findByRole('button', { name: '인기 요리 마라파스타' });
});
