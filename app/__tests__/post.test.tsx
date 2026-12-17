import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import RecipeScreen from '../src/app/recipe/[videoId]';
import TabBar from '../src/components/TabBar';
import { addFromRecipe } from '../src/db/shopping';

const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
const mockDb = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => ({ videoId: 'a' }),
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
    Stack: { Screen: ({ options }: { options: { headerRight?: () => React.ReactNode } }) => options.headerRight?.() ?? null },
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/shopping', () => ({ addFromRecipe: jest.fn(async () => {}) }));
jest.mock('../src/db/recipes', () => ({
  getRecipe: jest.fn(async () => ({
    videoId: 'a', title: '두부조림', channel: '요리채널', createdAt: 1, durationSec: 1, servings: '2인분',
    cuisine: '한식', category: '반찬',
    ingredients: [{ name: '두부', amount: '반 모' }], steps: [{ text: '두부를 썬다', ingredients: [], startSec: 0, endSec: 9 }],
  })),
  saveRecipe: jest.fn(), deleteRecipe: jest.fn(),
}));
jest.mock('../src/db/meta', () => ({
  getState: jest.fn(async () => ({ favorite: false, have: [], servings: 3 })),
  setState: jest.fn(async () => {}),
}));

test('사진 아래 담기 아이콘으로 고른 인분을 담고, 채널과 원본 링크를 보여준다', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<RecipeScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: '장보기에 담기' }));
  expect(addFromRecipe).toHaveBeenCalledWith(mockDb, 'a', '두부조림', [{ name: '두부', amount: '3/4모' }]);
  screen.getByText('요리채널');
  screen.getByRole('link', { name: '원본 영상 보기' });
});

test('재료와 순서를 탭으로 바꿔 본다', async () => {
  await render(<RecipeScreen />);
  await screen.findByRole('checkbox');
  expect(screen.queryByText('1. 두부를 썬다')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '순서' }));
  screen.getByText('1. 두부를 썬다');
  expect(screen.queryByRole('checkbox')).toBeNull();
});

test('더보기에서 글자 고치기와 삭제를 고른다', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<RecipeScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: '더보기' }));
  expect(alert.mock.calls.at(-1)![2]!.map(b => b.text)).toEqual(['글자 고치기', '삭제', '닫기']);
});

test('떠 있는 아래 막대에서 화면을 옮긴다', async () => {
  const navigate = jest.fn();
  const routes = ['index', 'favorites', 'shopping', 'settings'].map(name => ({ key: name, name }));
  await render(
    <TabBar
      state={{ index: 0, routes }}
      emitter={{ emit: () => ({ defaultPrevented: false }) }}
      navigateToTab={navigate}
    />,
  );
  expect(screen.getByRole('tab', { name: '홈' }).props.accessibilityState.selected).toBe(true);
  await fireEvent.press(screen.getByRole('tab', { name: '장보기' }));
  expect(navigate).toHaveBeenCalledWith('shopping');
});
