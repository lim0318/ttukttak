import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { callReport } from '../src/api/call';
import RecipeScreen from '../src/app/recipe/[videoId]';
import DialogHost, { closeDialog, hideSnack } from '../src/components/dialogs';
import { addFromRecipe, setPantry } from '../src/db/shopping';
import { getRecipe } from '../src/db/recipes';

const mockDb = {};
const mockHeader: { right?: () => { props: { onPress: () => void } } } = {};
let mockPantry: string[] = [];
jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn(), callSearch: jest.fn(), callReport: jest.fn() }));
jest.mock('../src/api/analyze', () => ({ fetchPreview: jest.fn(async () => null) }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => ({ push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() }),
    useLocalSearchParams: () => ({ videoId: 'abcdefghijk' }),
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
    usePreventRemove: () => {},
    Stack: { Screen: ({ options }: { options: { headerRight?: typeof mockHeader.right } }) => { mockHeader.right = options.headerRight; return null; } },
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/shopping', () => ({
  addFromRecipe: jest.fn(async () => {}),
  listPantry: jest.fn(async () => [...mockPantry]),
  setPantry: jest.fn(async (_db: unknown, name: string, on: boolean) => {
    mockPantry = on ? [...mockPantry, name] : mockPantry.filter(n => n !== name);
  }),
}));
jest.mock('../src/db/reviews', () => ({ ...jest.requireActual('../src/db/reviews'), listReviews: jest.fn(async () => []) }));
jest.mock('../src/db/recipes', () => ({
  getRecipe: jest.fn(async () => ({
    videoId: 'abcdefghijk', title: '김치볶음밥 황금레시피', dishName: '김치볶음밥', channel: '임짱TV', createdAt: 1, durationSec: 60, cuisine: '한식', category: '밥',
    ingredients: [{ name: '김치', amount: '1컵' }, { name: '마요네즈', amount: '4큰술' }, { name: '식용유' }, { name: '물', amount: '1컵' }],
    steps: [{ text: '김치를 자른다', ingredients: [], startSec: 0, endSec: 9 }],
  })),
  saveRecipe: jest.fn(async () => {}),
  deleteRecipe: jest.fn(),
}));
jest.mock('../src/db/meta', () => ({ getState: jest.fn(async () => ({ favorite: false, have: [] })), setState: jest.fn(async () => {}) }));

beforeEach(() => {
  mockPantry = ['식용유'];
  closeDialog();
  hideSnack();
  jest.clearAllMocks();
});
afterAll(() => hideSnack());

const open = async () => {
  await render(
    <>
      <RecipeScreen />
      <DialogHost />
    </>,
  );
  await screen.findByText('재료 2개가 모자라요');
};
const settle = () => act(async () => new Promise(resolve => setImmediate(resolve)));

test('재료를 사야 하는 것과 있는 것으로 나눠 보여준다', async () => {
  await open();
  screen.getByText('사야 해요 2');
  screen.getByText('있어요 2');
  screen.getByText('한식 · 밥');
  screen.getByRole('button', { name: '요리 시작' });
  screen.getByText('순서 1');
});

test('모자란 재료만 장보기에 담는 글자 버튼이 있다', async () => {
  await open();
  await fireEvent.press(screen.getByRole('button', { name: '모자란 재료 장보기에 담기' }));
  expect(addFromRecipe).toHaveBeenCalledWith(mockDb, 'abcdefghijk', '김치볶음밥', [{ name: '김치', amount: '1컵' }, { name: '마요네즈', amount: '4큰술' }]);
});

test('사야 하는 재료를 누르면 냉장고에 넣고 되돌릴 수 있다', async () => {
  await open();
  await fireEvent.press(screen.getByRole('checkbox', { name: '김치' }));
  await settle();
  screen.getByText('김치를 냉장고에 넣었어요');
  screen.getByText('재료 1개가 모자라요');
  screen.getByText('있어요 3');
  await fireEvent.press(screen.getByRole('button', { name: '되돌리기' }));
  await settle();
  expect(setPantry).toHaveBeenLastCalledWith(mockDb, '김치', false);
  screen.getByText('재료 2개가 모자라요');
});

test('재료가 다 있으면 다 있다고 말하고 담기 버튼이 없다', async () => {
  mockPantry = ['식용유', '김치', '마요네즈'];
  await render(<RecipeScreen />);
  await screen.findByText('재료가 다 있어요');
  expect(screen.queryByRole('button', { name: '모자란 재료 장보기에 담기' })).toBeNull();
  expect(screen.queryByText(/사야 해요/)).toBeNull();
});

test('틀린 곳을 보내면 보냈다고 알려 준다', async () => {
  (callReport as jest.Mock).mockResolvedValue({ ok: true });
  await open();
  await act(async () => mockHeader.right?.().props.onPress());
  await fireEvent.press(screen.getByRole('button', { name: '틀린 곳 알리기' }));
  screen.getByText('어디가 틀렸나요?');
  await fireEvent.press(screen.getByRole('button', { name: '보내기' }));
  await settle();
  screen.getByText('보냈어요. 확인해 볼게요.');
});

test('불러오는 동안에는 흰 화면 대신 회색 뼈대가 보인다', async () => {
  (getRecipe as jest.Mock).mockImplementationOnce(() => new Promise(() => {}));
  await render(<RecipeScreen />);
  expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0);
});

test('못 불러오면 다시 시도할 수 있다', async () => {
  (getRecipe as jest.Mock).mockResolvedValueOnce(undefined);
  await render(<RecipeScreen />);
  await screen.findByText('레시피를 불러오지 못했어요.\n인터넷 연결을 확인해 주세요.');
  await fireEvent.press(screen.getByRole('button', { name: '다시 시도' }));
  await screen.findByText('재료 2개가 모자라요');
});
