import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import Shopping from '../src/app/(tabs)/shopping';
import { setChecked } from '../src/db/shopping';
import { coupangSearchUrl } from '../src/shared/coupang';

type MockLine = { name: string; amount: string; dishes: string[]; ids: number[]; checked: boolean };
let mockLines: MockLine[] = [];
let mockGroups: { videoId: string | null; dish: string; lines: MockLine[] }[] = [];
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => ({ push: jest.fn() }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// 매번 새 객체를 주면 목록을 끝없이 다시 읽는다.
const mockDb = {};
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('../src/db/recipes', () => ({ listRecipes: jest.fn(async () => []) }));
jest.mock('../src/db/shopping', () => ({
  setChecked: jest.fn(async () => {}),
  listShopping: jest.fn(async () => mockLines),
  listByDish: jest.fn(async () => mockGroups),
}));

const line = (name: string, id: number, checked = false) => ({ name, amount: '', dishes: [], ids: [id], checked });
const open = jest.spyOn(Linking, 'openURL').mockImplementation(async () => {});
beforeEach(() => open.mockClear());
const start = async () => {
  // '두부'는 두 요리에 들어 있어도 한 번만 찾는다.
  mockLines = [line('두부', 1), line('대파', 2), line('우유', 3, true), line('새우젓', 5)];
  mockGroups = [
    { videoId: null, dish: '직접 적은 것', lines: mockLines },
    { videoId: 'v', dish: '찌개', lines: [line('두부', 4)] },
  ];
  await render(<Shopping />);
  await fireEvent.press(await screen.findByRole('button', { name: '쿠팡에서 재료 3개 차례로 담기' }));
};

test('안 산 재료를 겹치지 않게 차례로 찾고, 담은 것에는 담음만 붙인다', async () => {
  await start();
  expect(open).toHaveBeenLastCalledWith(coupangSearchUrl('두부'));
  screen.getByText('두부 담았어요? (1/3)');
  await fireEvent.press(screen.getByRole('button', { name: '담았어요 · 다음: 대파' }));
  expect(open).toHaveBeenLastCalledWith(coupangSearchUrl('대파'));
  expect(screen.getAllByText('담음')).toHaveLength(2);
  await fireEvent.press(screen.getByRole('button', { name: '안 담고 다음' }));
  await fireEvent.press(screen.getByRole('button', { name: '담았어요 · 끝내기' }));
  expect(screen.queryByText(/담았어요\?/)).toBeNull();
  expect(screen.getAllByText('담음')).toHaveLength(3);
  expect(setChecked).not.toHaveBeenCalled();
  expect(open).toHaveBeenCalledTimes(3);
});

test('그만하면 더 열지 않는다', async () => {
  await start();
  await fireEvent.press(screen.getByRole('button', { name: '그만하기' }));
  expect(screen.queryByText(/담았어요\?/)).toBeNull();
  screen.getByRole('button', { name: '쿠팡에서 재료 3개 차례로 담기' });
  expect(open).toHaveBeenCalledTimes(1);
});

test('도는 중에도 산 것을 냉장고에 넣는 버튼은 남는다', async () => {
  await start();
  screen.getByRole('button', { name: '산 것 1개 냉장고에 넣기' });
  screen.getByRole('button', { name: '그만하기' });
});
