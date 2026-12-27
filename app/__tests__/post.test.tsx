import { fireEvent, render, screen } from '@testing-library/react-native';
import DialogHost, { closeDialog, hideSnack } from '../src/components/dialogs';
import RecipeScreen from '../src/app/recipe/[videoId]';
import TabBar from '../src/components/TabBar';
import { addFromRecipe } from '../src/db/shopping';

afterAll(() => hideSnack());
const mockRouter = { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
const mockDb = {};
jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn(), callSearch: jest.fn(), callReport: jest.fn() }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => ({ videoId: 'a' }),
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
    usePreventRemove: () => {},
    Stack: { Screen: ({ options }: { options: { headerRight?: () => React.ReactNode } }) => options.headerRight?.() ?? null },
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/shopping', () => ({
  addFromRecipe: jest.fn(async () => {}),
  listPantry: jest.fn(async () => []),
  setPantry: jest.fn(async () => {}),
}));
jest.mock('../src/db/reviews', () => ({ ...jest.requireActual('../src/db/reviews'), listReviews: jest.fn(async () => []), addReview: jest.fn(), deleteReview: jest.fn() }));
jest.mock('../src/db/recipes', () => ({
  getRecipe: jest.fn(async () => ({
    videoId: 'a', title: '두부조림', channel: '요리채널', createdAt: 1, durationSec: 1, servings: '2인분',
    cuisine: '한식', category: '반찬',
    ingredients: [{ name: '두부', amount: '반 모' }], steps: [{ text: '두부를 썬다', ingredients: [], startSec: 0, endSec: 9 }],
  })),
  saveRecipe: jest.fn(), deleteRecipe: jest.fn(),
}));
jest.mock('../src/db/meta', () => ({
  getSettings: jest.fn(async () => ({ name: '러셀', photo: 'data:image/jpeg;base64,AAAA' })),
  getState: jest.fn(async () => ({ favorite: false, have: [], servings: 3 })),
  setState: jest.fn(async () => {}),
}));

test('사진 아래 담기 아이콘으로 고른 인분을 담고, 채널과 원본 링크를 보여준다', async () => {
  await render(<RecipeScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: '장보기에 담기' }));
  expect(addFromRecipe).toHaveBeenCalledWith(mockDb, 'a', '두부조림', [{ name: '두부', amount: '3/4모' }]);
  screen.getByText('요리채널');
  screen.getByRole('link', { name: '원본 영상 보기' });
});

test('재료와 순서를 탭으로 바꿔 본다', async () => {
  await render(<RecipeScreen />);
  await screen.findByRole('checkbox');
  expect(screen.queryByText('두부를 썬다')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '순서' }));
  screen.getByText('두부를 썬다');
  expect(screen.queryByRole('checkbox')).toBeNull();
});

test('더보기에서 내용 수정과 삭제를 고른다', async () => {
  closeDialog();
  await render(
    <>
      <RecipeScreen />
      <DialogHost />
    </>,
  );
  await fireEvent.press(await screen.findByRole('button', { name: '더보기' }));
  for (const name of ['캘린더에 넣기', '내용 수정', '틀린 곳 알리기', '삭제']) screen.getByRole('button', { name });
  expect(screen.queryByRole('button', { name: '원본으로 되돌리기' })).toBeNull();
});

test('떠 있는 아래 막대에서 화면을 옮긴다', async () => {
  const navigate = jest.fn();
  const routes = ['index', 'fridge', 'menu', 'shopping', 'profile'].map(name => ({ key: name, name }));
  await render(
    <TabBar
      state={{ index: 0, routes }}
      emitter={{ emit: () => ({ defaultPrevented: false }) }}
      navigateToTab={navigate}
    />,
  );
  expect(screen.getByRole('tab', { name: '뚝딱' }).props.accessibilityState.selected).toBe(true);
  // 프로필 칸에는 내 사진이 나온다.
  await screen.findByLabelText('내 사진');
  await fireEvent.press(screen.getByRole('tab', { name: '장보기' }));
  expect(navigate).toHaveBeenCalledWith('shopping');
  // 레시피 추가는 탭이 아니라 홈의 + 버튼이다.
  expect(screen.getAllByRole('tab')).toHaveLength(5);
  screen.getByRole('tab', { name: '캘린더' });
  expect(screen.queryByRole('tab', { name: '레시피 추가' })).toBeNull();
});
