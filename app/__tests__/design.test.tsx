import { fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';
import Home from '../src/app/(tabs)/index';
import CookView from '../src/components/CookView';
import { addFromRecipe } from '../src/db/shopping';
import type { Recipe } from '../src/shared/recipe';

const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
const mockDb = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => ({}),
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
  };
});
jest.mock('@expo/vector-icons/Feather', () => () => null);
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('../src/api/model', () => ({ generate: jest.fn() }));
jest.mock('../src/db/shopping', () => ({ addFromRecipe: jest.fn(async () => {}) }));
jest.mock('../src/db/recipes', () => ({
  listRecipes: jest.fn(async () => [
    {
      videoId: 'a', title: '두부조림', channel: '', createdAt: 1, durationSec: 1, servings: '2인분',
      ingredients: [{ name: '두부', amount: '반 모' }, { name: '간장', amount: '2큰술' }], steps: [],
    },
  ]),
  deleteRecipe: jest.fn(),
  adjustStep: jest.fn(),
}));
jest.mock('../src/db/meta', () => ({
  listStates: jest.fn(async () => ({ a: { favorite: false, have: ['간장'], servings: 3 } })),
  setState: jest.fn(),
}));

test('홈 카드에서 바로 장보기에 담으면 고른 인분으로, 집에 있는 것은 빼고 담는다', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(<Home />);
  await fireEvent.press(await screen.findByRole('button', { name: '두부조림 장보기에 담기' }));
  expect(addFromRecipe).toHaveBeenCalledWith(mockDb, 'a', '두부조림', [{ name: '두부', amount: '3/4모' }]);
});

test('레시피 추가 버튼으로 링크 넣는 화면을 연다', async () => {
  await render(<Home />);
  await fireEvent.press(await screen.findByRole('button', { name: '레시피 추가' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/add');
});

test('요리 화면의 설명 속 계량도 인분을 따른다', async () => {
  const recipe: Recipe = {
    videoId: 'b', title: 't', channel: '', createdAt: 1, durationSec: 100,
    ingredients: [], steps: [{ text: '간장 2큰술을 넣는다', details: ['물 100ml 를 붓는다'], ingredients: [], startSec: 0, endSec: 10 }],
  };
  await render(<CookView recipe={recipe} onChange={() => {}} factor={1.5} />);
  screen.getByText('간장 3큰술을 넣는다');
  screen.getByText('• 물 150ml 를 붓는다');
});

test('검색어를 넣으면 유튜브에서 찾는 버튼이 나오고, 홈 위에는 장보기 아이콘이 없다', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  await render(<Home />);
  await screen.findByRole('button', { name: '레시피 추가' });
  expect(screen.queryByRole('button', { name: '장보기 열기' })).toBeNull();
  expect(screen.queryByRole('button', { name: /유튜브에서/ })).toBeNull();
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름이나 재료로 찾기'), ' 김치찌개 ');
  await fireEvent.press(screen.getByRole('button', { name: "유튜브에서 '김치찌개' 찾기" }));
  expect(open).toHaveBeenCalledWith(`https://www.youtube.com/results?search_query=${encodeURIComponent('김치찌개 레시피')}`);
});
