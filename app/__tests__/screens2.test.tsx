import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { listRecipes } from '../src/db/recipes';
import { recipesChanged } from '../src/flow/recipesChanged';
import { closeDialog, currentDialog, hideSnack, type Dialog } from '../src/components/dialogs';
import Fridge from '../src/app/(tabs)/fridge';
import Home from '../src/app/(tabs)/index';
import Profile from '../src/app/(tabs)/profile';
import RecipeScreen from '../src/app/recipe/[videoId]';
import ReviewScreen from '../src/app/review/[videoId]';
import { setSetting } from '../src/db/meta';
import { addReview, updateReview } from '../src/db/reviews';
import { setPantry } from '../src/db/shopping';

const mockRouter = { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), back: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
const mockDb = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
    usePreventRemove: () => {},
    Stack: { Screen: () => null },
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn() }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ base64: 'QUJD' }] })),
}));
jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/shopping', () => ({
  addFromRecipe: jest.fn(),
  listPantry: jest.fn(async () => ['두부']),
  setPantry: jest.fn(async () => {}),
}));
jest.mock('../src/db/reviews', () => ({
  ...jest.requireActual('../src/db/reviews'),
  reviewStats: jest.fn(async () => ({ a: { avg: 4, count: 1 } })),
  listReviews: jest.fn(async () => [{ id: 'r1', videoId: 'a', stars: 4, text: '딱 좋았음', createdAt: new Date(2026, 11, 14).getTime() }]),
  addReview: jest.fn(async () => {}),
  updateReview: jest.fn(async () => {}),
  deleteReview: jest.fn(),
  listAllReviews: jest.fn(async () => [
    { id: 'r1', videoId: 'a', stars: 4, text: '딱 좋았음', createdAt: 2 },
    { id: 'r2', videoId: 'zz', stars: 1, text: '지운 요리', createdAt: 1 },
  ]),
}));
jest.mock('../src/db/meta', () => ({
  listStates: jest.fn(async () => ({ b: { favorite: true, have: [] } })),
  getState: jest.fn(async () => ({ favorite: false, have: [] })),
  setState: jest.fn(async () => {}),
  getSettings: jest.fn(async () => ({ name: '러셀', photo: '' })),
  setSetting: jest.fn(async () => {}),
}));
jest.mock('../src/db/recipes', () => {
  const list = [
    { videoId: 'a', title: '두부부침', channel: '', createdAt: 2, durationSec: 1, ingredients: [{ name: '두부' }, { name: '물' }], steps: [] },
    { videoId: 'b', title: '목살덮밥', channel: '', createdAt: 1, durationSec: 1, ingredients: [{ name: '목살' }], steps: [] },
  ];
  return {
    listRecipes: jest.fn(async () => list),
    getRecipe: jest.fn(async () => list[0]),
    saveRecipe: jest.fn(),
    deleteRecipe: jest.fn(),
  };
});

beforeEach(() => { mockParams = { videoId: 'a' }; });
afterAll(() => hideSnack());

test('홈은 별점과 바로 가능을 보여주고 즐겨찾기 탭으로 거른다', async () => {
  await render(<Home />);
  await screen.findByText('(1)');
  screen.getByText('4.0');
  expect(screen.getAllByLabelText('지금 만들 수 있어요')).toHaveLength(1);
  expect(screen.getByRole('button', { name: '전체' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: '관심' }));
  expect(screen.getByRole('button', { name: '관심' })).toBeSelected();
  expect(screen.queryByRole('button', { name: '두부부침' })).toBeNull();
  screen.getByRole('button', { name: '목살덮밥' });
  await fireEvent.press(screen.getByRole('button', { name: '검색' }));
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름이나 재료'), '두부');
  screen.getByRole('button', { name: '두부부침' });
});

test('만들 수 있는 것만 보면 필터에 표시가 뜨고, 알약은 없다', async () => {
  mockParams = { cookable: '1' };
  await render(<Home />);
  await screen.findByRole('button', { name: '두부부침' });
  expect(screen.queryByRole('button', { name: '목살덮밥' })).toBeNull();
  screen.getByText('1');
  expect(screen.queryByText('만들 수 있는 요리만')).toBeNull();
});

test('냉장고는 지금 만들 수 있는 요리 수와 가진 재료 수를 상자에 적는다', async () => {
  await render(<Fridge />);
  await screen.findByText('바로 만들 수 있는 요리');
  screen.getByText('1개 ›');
  screen.getByText('가진 재료 1');
  for (const label of ['지금 가능', '하나만 더']) expect(screen.queryByText(label)).toBeNull();
});

test('냉장고에서 넣고 빼고, 만들 수 있는 요리를 본다', async () => {
  await render(<Fridge />);
  await fireEvent.press(await screen.findByRole('button', { name: '편집' }));
  await fireEvent.press(await screen.findByRole('button', { name: '두부 빼기' }));
  expect(setPantry).toHaveBeenCalledWith(mockDb, '두부', false);
  await fireEvent.press(screen.getByRole('button', { name: '간장 넣기' }));
  expect(setPantry).toHaveBeenCalledWith(mockDb, '간장', true);
  expect(screen.queryByRole('button', { name: '두부 넣기' })).toBeNull();
  await fireEvent.changeText(screen.getByPlaceholderText('재료 검색'), '목살');
  await fireEvent(screen.getByPlaceholderText('재료 검색'), 'submitEditing');
  expect(setPantry).toHaveBeenCalledWith(mockDb, '목살', true);
  await fireEvent.press(screen.getByRole('button', { name: '바로 만들 수 있는 요리 1개 보기' }));
  screen.getByText('가진 재료로 충분해요');
});

test('레시피에서 있음을 보여주고 물은 체크가 없다', async () => {
  await render(<RecipeScreen />);
  await screen.findByText('두부');
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  screen.getByText(/^물/);
  await fireEvent.press(screen.getByRole('checkbox'));
  expect(setPantry).toHaveBeenCalledWith(mockDb, '두부', false);
});

test('레시피에는 후기 탭이 없고 별점 줄을 누르면 후기 화면이 열린다', async () => {
  await render(<RecipeScreen />);
  await screen.findByText(/4\.0 · 후기 1개/);
  expect(screen.queryByRole('button', { name: /^후기 \d/ })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '후기 보기' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/review/a');
});

test('후기 화면에서 별점을 골라 남긴다', async () => {
  await render(<ReviewScreen />);
  await screen.findByText('딱 좋았음');
  screen.getByText('12월 14일');
  await fireEvent.press(screen.getByRole('button', { name: '후기 남기기' }));
  expect(addReview).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: '별 5개' }));
  await fireEvent.changeText(screen.getByPlaceholderText('다음엔 어떻게 만들지 적어 두세요'), '맛있다');
  await fireEvent.press(screen.getByRole('button', { name: '후기 남기기' }));
  expect(addReview).toHaveBeenCalledWith(mockDb, 'a', 5, '맛있다');
});

test('만들 수 있는 것을 열면 골라 둔 탭과 검색어를 푼다', async () => {
  const view = await render(<Home />);
  await fireEvent.press(await screen.findByRole('button', { name: '관심' }));
  await fireEvent.press(screen.getByRole('button', { name: '검색' }));
  await fireEvent.changeText(screen.getByPlaceholderText('요리 이름이나 재료'), '목살');
  mockParams = { cookable: '7' };
  await view.rerender(<Home />);
  await screen.findByRole('button', { name: '두부부침' });
  expect(screen.queryByRole('button', { name: '목살덮밥' })).toBeNull();
});

test('냉장고에서 레시피에 나온 재료를 글자로 찾아 넣는다', async () => {
  await render(<Fridge />);
  await fireEvent.press(await screen.findByRole('button', { name: '편집' }));
  await screen.findByText('레시피에 나온 재료');
  await fireEvent.press(screen.getByRole('button', { name: '목살 넣기' }));
  expect(setPantry).toHaveBeenCalledWith(mockDb, '목살', true);
  await fireEvent.press(screen.getByLabelText('닫기'));
  await fireEvent.changeText(screen.getByPlaceholderText('재료 검색'), '목');
  screen.getByText('목살덮밥');
  await fireEvent.press(screen.getByRole('button', { name: '목살 넣기' }));
  expect(setPantry).toHaveBeenLastCalledWith(mockDb, '목살', true);
  // 사전에 있는 재료는 검색 결과로 나온다.
  await fireEvent.changeText(screen.getByPlaceholderText('재료 검색'), '마늘');
  await fireEvent.press(screen.getByRole('button', { name: '마늘 넣기' }));
  expect(setPantry).toHaveBeenLastCalledWith(mockDb, '마늘', true);
  // 사전에 없는 이름은 그대로 넣을 수 있다.
  await fireEvent.changeText(screen.getByPlaceholderText('재료 검색'), '별난재료');
  await fireEvent.press(screen.getByRole('button', { name: '별난재료 그대로 넣기' }));
  expect(setPantry).toHaveBeenLastCalledWith(mockDb, '별난재료', true);
});

test('프로필에는 이름과 내 후기, 즐겨찾기가 모이고 설정은 톱니로 연다', async () => {
  await render(<Profile />);
  await screen.findByText('러셀');
  expect(screen.queryByText('저장한 요리')).toBeNull(); // 숫자 칸은 없고 개수는 탭 옆에만 있다
  expect(screen.getAllByText('1')).toHaveLength(2); // 탭 옆 후기 1, 관심 1
  screen.getByText('딱 좋았음');
  expect(screen.queryByText('지운 요리')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: '관심' }));
  await fireEvent.press(screen.getByRole('button', { name: '목살덮밥' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/recipe/b');
  await fireEvent.press(screen.getByRole('button', { name: '설정' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/settings');
});

test('프로필 사진을 골라 저장한다', async () => {
  await render(<Profile />);
  await screen.findByText('러셀');
  await fireEvent.press(screen.getByRole('button', { name: '프로필 사진 바꾸기' }));
  await screen.findByLabelText('프로필 사진 바꾸기');
  expect(setSetting).toHaveBeenCalledWith(mockDb, 'photo', 'data:image/jpeg;base64,QUJD');
});

test('프로필 수정에서 이름을 바꿔 저장한다', async () => {
  await render(<Profile />);
  await screen.findByText('러셀');
  await fireEvent.press(screen.getByRole('button', { name: '프로필 수정' }));
  await fireEvent.changeText(screen.getByPlaceholderText('이름'), ' 민수 ');
  await fireEvent.press(screen.getByRole('button', { name: '저장' }));
  expect(setSetting).toHaveBeenCalledWith(mockDb, 'name', '민수');
  await screen.findByText('민수');
});

test('필터에서 별점을 고르면 목록이 줄고 숫자가 뜨며, 초기화하면 돌아온다', async () => {
  await render(<Home />);
  await screen.findByRole('button', { name: '목살덮밥' });
  await fireEvent.press(screen.getByRole('button', { name: '필터' }));
  await fireEvent.press(screen.getByRole('button', { name: '4점 이상' }));
  await fireEvent.press(screen.getByRole('button', { name: '1개 보기' }));
  expect(screen.queryByRole('button', { name: '목살덮밥' })).toBeNull();
  screen.getByRole('button', { name: '두부부침' });
  screen.getByText('1');
  await fireEvent.press(screen.getByRole('button', { name: '필터' }));
  await fireEvent.press(screen.getByRole('button', { name: '필터 초기화' }));
  await fireEvent.press(screen.getByRole('button', { name: '2개 보기' }));
  screen.getByRole('button', { name: '목살덮밥' });
});

test('다른 화면에서 빼기를 되돌리면 홈이 목록을 다시 읽는다', async () => {
  await render(<Home />);
  await screen.findByRole('button', { name: '목살덮밥' });
  (listRecipes as jest.Mock).mockClear();
  await act(async () => recipesChanged());
  expect(listRecipes).toHaveBeenCalled();
});

test('후기 오른쪽 점 셋 메뉴에서 수정하고 삭제한다', async () => {
  closeDialog();
  await render(<ReviewScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: '후기 더보기' }));
  const menu = () => currentDialog() as Extract<Dialog, { kind: 'menu' }>;
  expect(menu().items.map(b => b.label)).toEqual(['수정', '삭제']);
  expect(screen.queryByText('길게 누르면 지울 수 있어요.')).toBeNull();
  await fireEvent.press(await screen.findByRole('button', { name: '후기 더보기' })); // 메뉴를 다시 열어도 문제없다
  const edit = menu().items[0];
  await jest.requireActual('@testing-library/react-native').act(async () => edit.onPress());
  expect(screen.getByDisplayValue('딱 좋았음')).toBeTruthy();
  await fireEvent.changeText(screen.getByDisplayValue('딱 좋았음'), '조금 짰음');
  await fireEvent.press(screen.getByRole('button', { name: '수정 저장' }));
  expect(updateReview).toHaveBeenCalledWith(mockDb, 'r1', 4, '조금 짰음');
  await fireEvent.press(screen.getByRole('button', { name: '후기 더보기' }));
  const remove = menu().items[1];
  await jest.requireActual('@testing-library/react-native').act(async () => remove.onPress());
  expect(currentDialog()).toMatchObject({ title: '이 후기를 삭제할까요?', message: '삭제한 후기는 되돌릴 수 없어요.' });
});
