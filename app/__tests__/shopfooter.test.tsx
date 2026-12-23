import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Shopping from '../src/app/(tabs)/shopping';
import { hideSnack } from '../src/components/dialogs';
import { bottomSpace } from '../src/flow/bottomSpace';
import { getFooter } from '../src/flow/footer';
import { clearChecked, setPantry } from '../src/db/shopping';

const mockDb = {};
let mockLines: { name: string; amount: string; dishes: string[]; ids: number[]; checked: boolean }[] = [];
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => ({ push: jest.fn() }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/recipes', () => ({ listRecipes: jest.fn(async () => []) }));
jest.mock('../src/db/shopping', () => ({
  clearChecked: jest.fn(async () => {}),
  setPantry: jest.fn(async () => {}),
  listPantry: jest.fn(async () => []),
  listShopping: jest.fn(async () => mockLines),
  listByDish: jest.fn(async () => [{ videoId: null, dish: '직접 적은 것', lines: mockLines }]),
}));

afterAll(() => hideSnack());
const line = (name: string, id: number, checked: boolean) => ({ name, amount: '', dishes: [], ids: [id], checked });

test('산 것이 있으면 아래에 냉장고로 옮기는 버튼이 고정되고, 스낵바는 그 위로 간다', async () => {
  mockLines = [line('새우', 1, true), line('우유', 2, false)];
  const view = await render(<Shopping />);
  await fireEvent.press(await screen.findByRole('button', { name: '산 것 1개 냉장고에 넣기' }));
  await act(async () => new Promise(resolve => setImmediate(resolve)));
  expect(setPantry).toHaveBeenCalledWith(mockDb, '새우', true);
  expect(clearChecked).toHaveBeenCalled();
  expect(getFooter()).toBe(true);
  await view.unmount();
  expect(getFooter()).toBe(false);
});

test('산 것이 없으면 버튼이 없다', async () => {
  mockLines = [line('우유', 2, false)];
  await render(<Shopping />);
  await screen.findByText('우유');
  expect(screen.queryByRole('button', { name: /냉장고에 넣기/ })).toBeNull();
  expect(getFooter()).toBe(false);
  screen.getByText('쿠팡');
});

test('고정 버튼이 있으면 스낵바와 타이머 줄이 버튼 위로 올라간다', () => {
  expect(bottomSpace(['(tabs)', 'shopping'], 0, true)).toEqual({ snack: 130, strip: 130, stripRight: 16 });
  expect(bottomSpace(['(tabs)', 'shopping'], 1, true).snack).toBe(186);
});
