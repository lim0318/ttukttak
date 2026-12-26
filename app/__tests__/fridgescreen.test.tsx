import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Fridge from '../src/app/(tabs)/fridge';
import { closeDialog, currentDialog, hideSnack, type Dialog } from '../src/components/dialogs';
import { addFromRecipe, setPantry } from '../src/db/shopping';
import { BASICS } from '../src/shared/pantry';

const mockRouter = { push: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };
const mockDb = {};
let mockReviews: { videoId: string; createdAt: number }[] = [];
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
jest.mock('../src/db/reviews', () => ({ listAllReviews: jest.fn(async () => mockReviews) }));
jest.mock('../src/db/plan', () => ({ listPlan: jest.fn(async () => []) }));
jest.mock('../src/api/community', () => ({ fetchPopular: jest.fn(async () => ({ items: [{ videoId: 'p', title: '마라파스타' }], total: 1, next: null, cuisines: [] })) }));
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

test('오늘 뭐 먹지는 만들 수 있는 요리 하나를 권하고 바로 시작할 수 있다', async () => {
  mockReviews = [];
  await render(<Fridge />);
  await fireEvent.press(await screen.findByRole('button', { name: '오늘 뭐 먹지' }));
  await screen.findByText('목살덮밥');
  await fireEvent.press(screen.getByRole('button', { name: '요리 시작' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/cook/a');
});

test('최근에 만든 것뿐이면 모자란 요리를 권하고, 그것도 없으면 인기 요리를 권한다', async () => {
  mockReviews = [{ videoId: 'a', createdAt: Date.now() }];
  // 권하는 순서는 열 때마다 달라서 첫 번째로 고정한다.
  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  await render(<Fridge />);
  await fireEvent.press(await screen.findByRole('button', { name: '오늘 뭐 먹지' }));
  await screen.findByText('두부만 사면 돼요');
  mockReviews = ['a', 'b', 'c'].map(videoId => ({ videoId, createdAt: Date.now() }));
  await fireEvent.press(screen.getByLabelText('닫기'));
  await fireEvent.press(screen.getByRole('button', { name: '오늘 뭐 먹지' }));
  await screen.findByText('마라파스타');
  screen.getByText('인기 요리에서 골랐어요');
  random.mockRestore();
});

const openShort = async () => fireEvent.press(await screen.findByRole('button', { name: /^재료가 조금 부족한 요리 \d+개$/ }));

test('바로 만들 수 있는 요리는 숫자를 눌러 창에서 본다', async () => {
  await render(<Fridge />);
  const open = await screen.findByRole('button', { name: '바로 만들 수 있는 요리 1개 보기' });
  expect(screen.queryByRole('button', { name: '목살덮밥' })).toBeNull();
  await fireEvent.press(open);
  screen.getByText('가진 재료로 충분해요');
  expect(screen.queryByRole('button', { name: '두부조림' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '목살덮밥 요리 시작' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/cook/a');
  expect(screen.queryByRole('button', { name: '목살덮밥' })).toBeNull();
});

test('조금 부족한 요리는 창에서 모자란 수가 적은 것부터 묶어 보여준다', async () => {
  await render(<Fridge />);
  await openShort();
  screen.getByText('1개만 사면 돼요');
  screen.getByText('2개를 사면 돼요');
  screen.getByText('김치, 마요네즈');
  const names = screen.getAllByRole('button', { name: /^(두부조림|김치볶음밥)$/ }).map(b => b.props.accessibilityLabel);
  expect(names).toEqual(['두부조림', '김치볶음밥']);
});

test('여섯 개 넘게 모자란 요리는 빼고, 부족한 요리가 없으면 줄을 숨긴다', async () => {
  mockRecipes = [recipe('f', '잡채', '당면', '시금치', '당근', '양파', '간장', '설탕'), recipe('a', '목살덮밥', '목살')];
  await render(<Fridge />);
  await screen.findByRole('button', { name: '바로 만들 수 있는 요리 1개 보기' });
  expect(screen.queryByRole('button', { name: /^재료가 조금 부족한 요리/ })).toBeNull();
});

test('다섯 개 모자란 요리까지는 모두 센다', async () => {
  mockRecipes = ['1', '2', '3', '4', '5', '6', '7'].map(n => recipe(n, `요리${n}`, '당면', '시금치', '당근', '양파', '간장'));
  await render(<Fridge />);
  await screen.findByRole('button', { name: '재료가 조금 부족한 요리 7개' });
});

test('담기를 누르면 모자란 재료만 장보기에 담고 창을 닫는다', async () => {
  await render(<Fridge />);
  await openShort();
  await fireEvent.press(screen.getByRole('button', { name: '김치볶음밥 모자란 재료 담기' }));
  await act(async () => new Promise(resolve => setImmediate(resolve)));
  expect(addFromRecipe).toHaveBeenCalledWith(mockDb, 'c', '김치볶음밥', [{ name: '김치', amount: undefined }, { name: '마요네즈', amount: undefined }]);
  expect(screen.queryByRole('button', { name: '김치볶음밥' })).toBeNull();
});

test('가진 재료는 그림과 함께 양념을 뒤로 해서 열다섯 개까지 보이고 더 보기로 편다', async () => {
  mockPantry = ['간장', ...Array.from({ length: 16 }, (_, n) => `재료${n + 1}`)];
  await render(<Fridge />);
  await screen.findByText('재료15');
  expect(screen.getAllByTestId('ingredient-art')).toHaveLength(15);
  expect(screen.queryByText('재료16')).toBeNull();
  expect(screen.queryByText('간장')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '2개 더 보기' }));
  screen.getByText('재료16');
  screen.getByText('간장');
});

test('냉장고가 비면 기본 양념을 바로 넣을 수 있다', async () => {
  mockPantry = [];
  await render(<Fridge />);
  await screen.findByText('가진 재료를 넣어 보세요.');
  screen.getByText('냉장고가 비어 있어요');
  expect(screen.queryByText('바로 만들 수 있는 요리')).toBeNull();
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
