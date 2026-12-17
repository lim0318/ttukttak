import { fireEvent, render, screen } from '@testing-library/react-native';
import Favorites from '../src/app/(tabs)/favorites';
import { listStates } from '../src/db/meta';

const mockRouter = { push: jest.fn() };
const mockDb = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('@expo/vector-icons/Feather', () => () => null);
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../src/db/shopping', () => ({ addFromRecipe: jest.fn() }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/recipes', () => ({
  listRecipes: jest.fn(async () => [
    { videoId: 'a', title: '두부조림', channel: '', createdAt: 1, durationSec: 1, ingredients: [], steps: [] },
    { videoId: 'b', title: '볶음밥', channel: '', createdAt: 2, durationSec: 1, ingredients: [], steps: [] },
  ]),
  deleteRecipe: jest.fn(),
}));
jest.mock('../src/db/meta', () => ({ listStates: jest.fn(), setState: jest.fn() }));

test('하트 표시한 것만 보여주고 누르면 연다', async () => {
  (listStates as jest.Mock).mockResolvedValue({ a: { favorite: true, have: [] } });
  await render(<Favorites />);
  await fireEvent.press(await screen.findByText('두부조림'));
  expect(mockRouter.push).toHaveBeenCalledWith('/recipe/a');
  expect(screen.queryByText('볶음밥')).toBeNull();
});

test('없으면 넣는 방법을 알려준다', async () => {
  (listStates as jest.Mock).mockResolvedValue({});
  await render(<Favorites />);
  await screen.findByText(/하트를 누르면/);
});
