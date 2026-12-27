import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { closeDialog, currentDialog, currentSnack, hideSnack, type Dialog } from '../src/components/dialogs';
import Shopping from '../src/app/(tabs)/shopping';
import { addManual, clearChecked, listByDish, listPantry, listShopping, setChecked, setPantry } from '../src/db/shopping';

afterAll(() => hideSnack());
const mockRouter = { push: jest.fn() };
const mockDb = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/recipes', () => ({
  listRecipes: jest.fn(async () => [{ videoId: 'a', title: '파스타', channel: '요리채널', createdAt: 1, durationSec: 1, ingredients: [], steps: [] }]),
}));
const lines = [
  { name: '새우', amount: '15마리', dishes: ['파스타'], ids: [1], checked: true },
  { name: '우유', amount: '750ml', dishes: ['파스타'], ids: [2], checked: false },
];
jest.mock('../src/db/shopping', () => ({
  addManual: jest.fn(), clearAll: jest.fn(), clearChecked: jest.fn(async () => {}), removeDish: jest.fn(), setChecked: jest.fn(async () => {}), setPantry: jest.fn(), listPantry: jest.fn(async () => []),
  listShopping: jest.fn(async () => lines),
  listByDish: jest.fn(async () => [{ videoId: 'a', dish: '파스타', lines }]),
}));

test('제목 밑에 산 개수가 나오고, 요리 카드에 채널과 개수가 나온다', async () => {
  await render(<Shopping />);
  await screen.findByText('2개 중 1개 샀어요');
  screen.getByText('요리채널');
  screen.getByText('1/2');
  screen.getByText('750ml');
});

test('담은 것이 없으면 제목 밑에 담은 재료 없음이 나온다', async () => {
  (listShopping as jest.Mock).mockResolvedValueOnce([]);
  (listByDish as jest.Mock).mockResolvedValueOnce([]);
  await render(<Shopping />);
  await screen.findByText('담은 재료 없음');
});

test('줄을 누르면 체크하고, 쇼핑 아이콘은 쿠팡을 연다', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  await render(<Shopping />);
  await fireEvent.press(await screen.findByRole('checkbox', { name: '우유' }));
  expect(setChecked).toHaveBeenCalledWith(mockDb, [2], true);
  await fireEvent.press(screen.getByRole('link', { name: '우유 쿠팡에서 보기' }));
  expect(open).toHaveBeenCalledWith(expect.stringContaining('coupang'));
});

test('더보기에서 산 것 지우기와 전체 지우기를 고른다', async () => {
  closeDialog();
  await render(<Shopping />);
  await fireEvent.press(await screen.findByRole('button', { name: '더보기' }));
  const menu = currentDialog() as Extract<Dialog, { kind: 'menu' }>;
  expect(menu.items.map(b => b.label)).toEqual(['산 것 냉장고에 넣기', '산 것 삭제하기', '전체 삭제']);
  menu.items[1].onPress();
  expect(clearChecked).toHaveBeenCalled();
});

test('산 것 냉장고에 넣기는 없는 재료만 넣고 장보기에서 지운다', async () => {
  closeDialog();
  (clearChecked as jest.Mock).mockClear();
  (setPantry as jest.Mock).mockClear();
  await render(<Shopping />);
  await fireEvent.press(await screen.findByRole('button', { name: '더보기' }));
  const menu = currentDialog() as Extract<Dialog, { kind: 'menu' }>;
  await menu.items[0].onPress();
  expect(setPantry).toHaveBeenCalledWith(mockDb, '새우', true);
  expect(clearChecked).toHaveBeenCalled();
  expect(currentSnack()?.text).toBe('재료 1개를 냉장고에 넣었어요');

  // 냉장고에 이미 있으면 다시 넣지 않고 목록에서만 지운다.
  (setPantry as jest.Mock).mockClear();
  (listPantry as jest.Mock).mockResolvedValueOnce(['새우']);
  await menu.items[0].onPress();
  expect(setPantry).not.toHaveBeenCalled();
  expect(currentSnack()?.text).toBe('이미 냉장고에 있어 목록에서 뺐어요');
});

test('모두 지우기와 묶음 빼기는 무엇이 몇 개 지워지는지 묻는다', async () => {
  closeDialog();
  await render(<Shopping />);
  await fireEvent.press(await screen.findByRole('button', { name: '더보기' }));
  (currentDialog() as Extract<Dialog, { kind: 'menu' }>).items[2].onPress();
  expect(currentDialog()).toMatchObject({ title: '장보기를 모두 삭제할까요?', message: '담은 재료 2개가 삭제돼요.' });
  closeDialog();
  await fireEvent.press(screen.getByRole('button', { name: '파스타 빼기' }));
  expect(currentDialog()).toMatchObject({ title: '"파스타"를 뺄까요?', message: '이 묶음의 재료 2개를 장보기에서 빼요.' });
});

test('직접 추가의 추가 버튼은 글자를 입력했을 때만 나온다', async () => {
  await render(<Shopping />);
  const input = await screen.findByPlaceholderText('＋ 직접 추가');
  expect(screen.queryByRole('button', { name: '추가' })).toBeNull();
  await fireEvent.changeText(input, '  ');
  expect(screen.queryByRole('button', { name: '추가' })).toBeNull();
  await fireEvent.changeText(input, '두부');
  await fireEvent.press(screen.getByRole('button', { name: '추가' }));
  expect(addManual).toHaveBeenCalledWith(mockDb, '두부');
});
