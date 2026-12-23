import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Menu from '../src/app/(tabs)/menu';
import DialogHost, { closeDialog, hideSnack } from '../src/components/dialogs';
import { addPlan, listPlan, removePlan } from '../src/db/plan';
import { addPlanToShopping, planShoppingCount } from '../src/flow/planShopping';
import type { Recipe } from '../src/shared/recipe';

const mockRouter = { push: jest.fn(), navigate: jest.fn() };
const mockDb = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return { useRouter: () => mockRouter, useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
const make = (videoId: string, title: string): Recipe => ({
  videoId, title, channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부' }], steps: [{ text: '만든다', ingredients: [], startSec: 1, endSec: 20 }],
});
const stew = make('bbbbbbbbbbb', '김치찌개');
const tofu = make('aaaaaaaaaaa', '두부조림');
const mockAll = [stew, tofu];
jest.mock('../src/db/recipes', () => ({ listRecipes: jest.fn(async () => mockAll) }));
jest.mock('../src/db/shopping', () => ({ listPantry: jest.fn(async () => []) }));
jest.mock('../src/db/plan', () => ({
  listPlan: jest.fn(async () => []), removePlan: jest.fn(async () => {}), pruneBefore: jest.fn(async () => {}), addPlan: jest.fn(async () => {}),
}));
jest.mock('../src/flow/planShopping', () => ({ planShoppingCount: jest.fn(async () => 0), addPlanToShopping: jest.fn(async () => 18) }));

const setToday = (y: number, m: number, d: number) =>
  jest.useFakeTimers({
    now: new Date(y, m, d, 9),
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
const planOf = (rows: { id: number; day: string; recipe: Recipe }[]) => (listPlan as jest.Mock).mockImplementation(async (_db, from: string) => rows.filter(r => r.day >= from));
const sundayPlan = [
  { id: 1, day: '2026-12-20', recipe: stew },
  { id: 2, day: '2026-12-22', recipe: tofu },
];

beforeEach(() => {
  closeDialog();
  hideSnack();
  jest.clearAllMocks();
  (planShoppingCount as jest.Mock).mockResolvedValue(0);
  planOf([]);
  setToday(2026, 11, 20);
});
afterEach(() => jest.useRealTimers());

test('이번 주 일곱 줄과 요리가 보인다', async () => {
  planOf(sundayPlan);
  await render(<Menu />);
  await screen.findByText('김치찌개');
  screen.getByText('두부조림');
  for (const label of ['12월 20일 (일) 요리 추가', '12월 21일 (월) 요리 추가', '12월 26일 (토) 요리 추가']) screen.getByRole('button', { name: label });
});

test('제목 아래에 고른 주의 날짜와 요리 수가 나온다', async () => {
  planOf(sundayPlan);
  await render(<Menu />);
  await screen.findByText('12월 20일 – 26일 | 요리 2개');
  await fireEvent.press(screen.getByText('다음 주'));
  screen.getByText('12월 27일 – 1월 2일 | 요리 0개');
  expect(screen.queryByText(/메뉴 기준/)).toBeNull();
});

test('다음 주를 누르면 12/27부터 보인다', async () => {
  await render(<Menu />);
  await fireEvent.press(await screen.findByText('다음 주'));
  screen.getByRole('button', { name: '12월 27일 (일) 요리 추가' });
  expect(screen.queryByText('다음 주 메뉴를 짜 볼까요?')).toBeNull();
});

test('수요일에 열면 지난 요일은 흐리고 요리를 추가할 수 없다', async () => {
  setToday(2026, 11, 23);
  await render(<Menu />);
  const past = await screen.findByRole('button', { name: '12월 22일 (화) 요리 추가' });
  expect(past.props.accessibilityState.disabled).toBe(true);
  expect(screen.getByRole('button', { name: '12월 23일 (수) 요리 추가' }).props.accessibilityState?.disabled).toBeFalsy();
});

test('✕를 누르면 그 줄을 빼고 다시 읽는다', async () => {
  planOf(sundayPlan);
  await render(<Menu />);
  await fireEvent.press(await screen.findByRole('button', { name: '두부조림 빼기' }));
  expect(removePlan).toHaveBeenCalledWith(mockDb, 2);
});

test('요리를 누르면 레시피가 열린다', async () => {
  planOf(sundayPlan);
  await render(<Menu />);
  await fireEvent.press(await screen.findByRole('button', { name: '김치찌개' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/recipe/bbbbbbbbbbb');
});

test('요일의 요리 추가에서 고르면 그 요일에 넣는다', async () => {
  await render(<Menu />);
  await fireEvent.press(await screen.findByRole('button', { name: '12월 22일 (화) 요리 추가' }));
  screen.getByText('12월 22일 (화) 요리 추가');
  await fireEvent.press((await screen.findAllByRole('button', { name: '김치찌개' }))[0]);
  expect(addPlan).toHaveBeenCalledWith(mockDb, ['2026-12-22'], 'bbbbbbbbbbb');
});

test('화면을 켜 둔 채 자정을 넘기면 담기는 그때의 오늘 기준이다', async () => {
  planOf(sundayPlan);
  (planShoppingCount as jest.Mock).mockResolvedValue(18);
  await render(<Menu />);
  await screen.findByText('재료 18개');
  jest.setSystemTime(new Date(2026, 11, 22, 0, 5));
  await fireEvent.press(screen.getByRole('button', { name: '장보기에 담기' }));
  const used = (addPlanToShopping as jest.Mock).mock.calls[0][1] as Date;
  expect(used.getDate()).toBe(22);
});

test('계획이 비면 담기 버튼이 꺼져 있다', async () => {
  await render(<Menu />);
  const button = await screen.findByRole('button', { name: '장보기에 담기' });
  expect(button.props.accessibilityState.disabled).toBe(true);
});

test('계획이 있으면 재료 수가 나오고, 누르면 담고 스낵바에서 장보기로 간다', async () => {
  planOf(sundayPlan);
  (planShoppingCount as jest.Mock).mockResolvedValue(18);
  await render(
    <>
      <Menu />
      <DialogHost />
    </>,
  );
  await screen.findByText('재료 18개');
  await fireEvent.press(screen.getByRole('button', { name: '장보기에 담기' }));
  expect(addPlanToShopping).toHaveBeenCalled();
  await screen.findByText('재료 18개를 장보기에 담았어요');
  await act(async () => fireEvent.press(screen.getByRole('button', { name: '장보기' })));
  expect(mockRouter.navigate).toHaveBeenCalledWith('/shopping');
});

test('✕를 누르면 뺐다고 알리고 되돌릴 수 있다', async () => {
  planOf(sundayPlan);
  await render(
    <>
      <Menu />
      <DialogHost />
    </>,
  );
  await fireEvent.press(await screen.findByRole('button', { name: '두부조림 빼기' }));
  await screen.findByText('화요일 메뉴에서 뺐어요');
  await act(async () => fireEvent.press(screen.getByRole('button', { name: '되돌리기' })));
  expect(addPlan).toHaveBeenCalledWith(mockDb, ['2026-12-22'], 'aaaaaaaaaaa');
});

test('담을 재료가 없으면 버튼 이름은 그대로 두고 꺼 둔다', async () => {
  const view = await render(<Menu />);
  const off = await screen.findByRole('button', { name: '장보기에 담기' });
  expect(off).toBeDisabled();
  screen.getByText('재료 0개');
  expect(screen.queryByText('요리를 넣으면 장보기에 담을 수 있어요')).toBeNull();
  await view.unmount();
  planOf(sundayPlan);
  await render(<Menu />);
  expect(await screen.findByRole('button', { name: '장보기에 담기' })).toBeDisabled();
});
