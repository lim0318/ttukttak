import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Fridge from '../src/app/(tabs)/fridge';
import { closeDialog, currentDialog, hideSnack, type Dialog } from '../src/components/dialogs';
import { addFromRecipe, setPantry } from '../src/db/shopping';
import { BASICS } from '../src/shared/pantry';

const mockRouter = { push: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };
const mockDb = {};
let mockPantry: string[] = [];
let mockRecipes: { videoId: string; title: string; ingredients: { name: string }[] }[] = [];
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/shopping', () => ({
  addFromRecipe: jest.fn(async () => {}),
  listPantry: jest.fn(async () => [...mockPantry]),
  setPantry: jest.fn(async () => {}),
  clearPantry: jest.fn(async () => {}),
}));
jest.mock('../src/db/meta', () => ({ listStates: jest.fn(async () => ({})) }));
jest.mock('../src/db/recipes', () => ({ listRecipes: jest.fn(async () => mockRecipes) }));

const recipe = (videoId: string, title: string, ...names: string[]) => ({ videoId, title, channel: '', createdAt: 1, durationSec: 1, steps: [], ingredients: names.map(name => ({ name })) });

beforeEach(() => {
  jest.clearAllMocks();
  mockPantry = ['목살', '식용유'];
  mockRecipes = [
    recipe('c', '김치볶음밥', '김치', '마요네즈', '식용유'),
    recipe('a', '목살덮밥', '목살', '물'),
    recipe('b', '두부조림', '두부', '식용유'),
  ];
});
afterAll(() => hideSnack());

test('모자란 재료가 적은 요리부터 묶어서 보여준다', async () => {
  await render(<Fridge />);
  await screen.findByText('지금 만들 수 있는 요리');
  screen.getByText('1개만 사면 돼요');
  screen.getByText('2개를 사면 돼요');
  screen.getByText('가진 재료로 충분해요');
  screen.getByText('김치, 마요네즈');
  const names = screen.getAllByRole('button', { name: /^(목살덮밥|두부조림|김치볶음밥)$/ }).map(b => b.props.accessibilityLabel);
  expect(names).toEqual(['목살덮밥', '두부조림', '김치볶음밥']);
  await fireEvent.press(screen.getByRole('button', { name: '목살덮밥 요리 시작' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/cook/a');
});

test('담기를 누르면 모자란 재료만 장보기에 담는다', async () => {
  await render(<Fridge />);
  await fireEvent.press(await screen.findByRole('button', { name: '김치볶음밥 모자란 재료 담기' }));
  await act(async () => new Promise(resolve => setImmediate(resolve)));
  expect(addFromRecipe).toHaveBeenCalledWith(mockDb, 'c', '김치볶음밥', [{ name: '김치', amount: undefined }, { name: '마요네즈', amount: undefined }]);
});

test('가진 재료는 아홉 개까지만 보이고 더 보기로 편다', async () => {
  mockPantry = ['재료1', '재료2', '재료3', '재료4', '재료5', '재료6', '재료7', '재료8', '재료9', '재료10', '재료11', '재료12'];
  await render(<Fridge />);
  await screen.findByText('재료9');
  expect(screen.queryByText('재료10')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '3개 더 보기' }));
  screen.getByText('재료12');
});

test('냉장고가 비면 기본 양념을 바로 넣을 수 있다', async () => {
  mockPantry = [];
  await render(<Fridge />);
  await screen.findByText(/집에 있는 재료를 넣으면/);
  expect(screen.queryByText('지금 만들 수 있는 요리')).toBeNull();
  expect(screen.queryByRole('button', { name: '편집' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '소금 넣기' }));
  expect(setPantry).toHaveBeenCalledWith(mockDb, '소금', true);
  await fireEvent.press(screen.getByRole('button', { name: '한 번에 모두 넣기' }));
  await act(async () => new Promise(resolve => setImmediate(resolve)));
  for (const item of BASICS) expect(setPantry).toHaveBeenCalledWith(mockDb, item, true);
});

test('재료는 있고 레시피가 없으면 안내와 가진 재료만 보인다', async () => {
  mockRecipes = [];
  await render(<Fridge />);
  await screen.findByText(/레시피를 담으면 지금 만들 수 있는/);
  screen.getByText(/^가진 재료 \d+$/);
  screen.getByText('목살');
});

test('비슷한 재료가 이미 있으면 받침에 맞춰 알려 준다', async () => {
  mockPantry = ['대파'];
  await render(<Fridge />);
  await fireEvent.changeText(await screen.findByPlaceholderText('재료 검색'), '파');
  screen.getByText("냉장고에 '대파'가 이미 있어요.");
});

test('모두 비우기는 질문으로 묻는다', async () => {
  closeDialog();
  await render(<Fridge />);
  await fireEvent.press(await screen.findByRole('button', { name: '더보기' }));
  (currentDialog() as Extract<Dialog, { kind: 'menu' }>).items.find(i => i.label === '가진 재료 모두 비우기')!.onPress();
  expect(currentDialog()).toMatchObject({ title: '가진 재료를 모두 비울까요?', message: '냉장고의 재료 2개를 모두 빼요.' });
});
