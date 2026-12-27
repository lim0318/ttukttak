import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Menu from '../src/app/(tabs)/menu';
import DialogHost, { closeDialog, hideSnack } from '../src/components/dialogs';
import { hideCooked, listCooked } from '../src/db/cooked';
import { addPlan, listPlan, removePlan } from '../src/db/plan';
import { listRecipes } from '../src/db/recipes';
import { listPantry } from '../src/db/shopping';
import { addPlanToShopping, planShopped, planShoppingCount } from '../src/flow/planShopping';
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
jest.mock('../src/db/cooked', () => ({ listCooked: jest.fn(async () => []), hideCooked: jest.fn(async () => {}), showCooked: jest.fn(async () => {}) }));
jest.mock('../src/api/community', () => ({ fetchPopular: jest.fn(async () => ({ items: [{ videoId: 'ppppppppppp' }] })) }));
jest.mock('../src/db/plan', () => ({
  listPlan: jest.fn(async () => []), removePlan: jest.fn(async () => {}), pruneBefore: jest.fn(async () => {}), addPlan: jest.fn(async () => {}),
}));
jest.mock('../src/flow/planShopping', () => ({ planShopped: jest.fn(async () => false), planShoppingCount: jest.fn(async () => 0), addPlanToShopping: jest.fn(async () => 18) }));

const setToday = (y: number, m: number, d: number) =>
  jest.useFakeTimers({
    now: new Date(y, m, d, 9),
    doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
const planOf = (rows: { id: number; day: string; recipe: Recipe }[]) => (listPlan as jest.Mock).mockImplementation(async (_db, from: string) => rows.filter(r => r.day >= from));
const cookedOf = (rows: object[]) => (listCooked as jest.Mock).mockImplementation(async () => rows);
const sundayPlan = [
  { id: 1, day: '2026-12-20', recipe: stew },
  { id: 2, day: '2026-12-22', recipe: tofu },
];

beforeEach(() => {
  closeDialog();
  hideSnack();
  jest.clearAllMocks();
  (planShoppingCount as jest.Mock).mockResolvedValue(0);
  (planShopped as jest.Mock).mockResolvedValue(false);
  planOf([]);
  cookedOf([]);
  setToday(2026, 11, 20);
});
afterEach(() => jest.useRealTimers());

const tap = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const show = () =>
  render(
    <>
      <Menu />
      <DialogHost />
    </>,
  );

test('처음에는 이번 주 한 줄과 오늘의 요리가 보인다', async () => {
  planOf(sundayPlan);
  await show();
  await screen.findByText('오늘 · 12월 20일 (일) · 예정');
  screen.getByText('12월');
  screen.getByRole('button', { name: '12월 20일 (일) 예정 1개' });
  screen.getByRole('button', { name: '12월 22일 (화) 예정 1개' });
  screen.getByRole('button', { name: '12월 26일 (토)' });
  expect(screen.queryByRole('button', { name: '12월 27일 (일)' })).toBeNull();
});

test('화살표로 다음 주까지 넘기고, 펼치면 한 달이 보인다', async () => {
  await show();
  await screen.findByRole('button', { name: '뽑기' });
  await tap('다음 주');
  screen.getByRole('button', { name: '12월 27일 (일)' });
  expect(screen.getByRole('button', { name: '다음 주' }).props.accessibilityState.disabled).toBe(true);
  await tap('이전 주');
  await tap('달력 펼치기');
  screen.getByRole('button', { name: '12월 1일 (화)' });
  screen.getByRole('button', { name: '12월 31일 (목)' });
});

test('지난 날은 계획을 넣을 수 없고, 만든 요리는 완료로 보이며 지울 수 있다', async () => {
  setToday(2026, 11, 23);
  cookedOf([{ day: '2026-12-22', videoId: stew.videoId, name: '김치찌개', review: { stars: 5, text: '맛있다' } }]);
  await show();
  await screen.findByRole('button', { name: '12월 22일 (화) 완료 1개' });
  await tap('12월 21일 (월)');
  screen.getByText('이날은 요리가 없어요');
  expect(screen.queryByRole('button', { name: '뽑기' })).toBeNull();
  await tap('12월 22일 (화) 완료 1개');
  screen.getByText('12월 22일 (화) · 완료');
  screen.getByText('★★★★★ · 맛있다');
  await tap('김치찌개 더보기');
  await act(async () => tap('지우기'));
  expect(hideCooked).toHaveBeenCalledWith(mockDb, '2026-12-22', stew.videoId);
});

test('예정은 더보기에서 빼고 되돌릴 수 있다', async () => {
  planOf(sundayPlan);
  await show();
  await screen.findByRole('button', { name: '12월 22일 (화) 예정 1개' });
  await tap('12월 22일 (화) 예정 1개');
  await tap('두부조림 더보기');
  await act(async () => tap('빼기'));
  expect(removePlan).toHaveBeenCalledWith(mockDb, 2);
  await screen.findByText('화요일에서 뺐어요');
  await act(async () => tap('되돌리기'));
  expect(addPlan).toHaveBeenCalledWith(mockDb, ['2026-12-22'], tofu.videoId);
});

test('요리를 누르면 레시피가 열리고, 오늘 재료가 다 있으면 바로 시작한다', async () => {
  planOf(sundayPlan);
  (listPantry as jest.Mock).mockResolvedValueOnce(['두부']);
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: '뚝딱 만들기' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/cook/bbbbbbbbbbb');
  screen.getByText('재료가 다 있어요');
  await tap('김치찌개');
  expect(mockRouter.push).toHaveBeenCalledWith('/recipe/bbbbbbbbbbb');
});

test('고른 날에 요리를 직접 넣는다', async () => {
  await show();
  await screen.findByRole('button', { name: '뽑기' });
  await tap('12월 22일 (화)');
  screen.getByText('화요일엔 뭐 먹을까요?');
  await tap('12월 22일 (화) 요리 추가');
  await fireEvent.press((await screen.findAllByRole('button', { name: '김치찌개' }))[0]);
  expect(addPlan).toHaveBeenCalledWith(mockDb, ['2026-12-22'], stew.videoId);
});

test('빈 날의 뽑기는 그 주에 없고 최근에 만들지 않은 요리를 넣는다', async () => {
  cookedOf([{ day: '2026-12-19', videoId: stew.videoId, name: '김치찌개' }]);
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: '뽑기' }));
  expect(addPlan).toHaveBeenCalledWith(mockDb, ['2026-12-20'], tofu.videoId);
});

test('담은 요리가 없으면 뽑기가 인기 요리를 연다', async () => {
  (listRecipes as jest.Mock).mockResolvedValue([]);
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: '뽑기' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/recipe/ppppppppppp');
  expect(addPlan).not.toHaveBeenCalled();
  (listRecipes as jest.Mock).mockImplementation(async () => mockAll);
});

test('계획이 비면 담기 버튼이 꺼져 있다', async () => {
  await show();
  expect(await screen.findByRole('button', { name: '장보기에 재료 0개 담기' })).toBeDisabled();
});

test('담기는 누른 때의 오늘 기준이고, 스낵바에서 장보기로 간다', async () => {
  planOf(sundayPlan);
  (planShoppingCount as jest.Mock).mockResolvedValue(18);
  await show();
  await screen.findByRole('button', { name: '장보기에 재료 18개 담기' });
  jest.setSystemTime(new Date(2026, 11, 22, 0, 5));
  await tap('장보기에 재료 18개 담기');
  expect((addPlanToShopping as jest.Mock).mock.calls[0][1].getDate()).toBe(22);
  await screen.findByText('재료 18개를 장보기에 담았어요');
  await act(async () => tap('보기'));
  expect(mockRouter.navigate).toHaveBeenCalledWith('/shopping');
});

test('담고 나면 버튼이 담았어요로 바뀌고 눌리지 않는다', async () => {
  planOf(sundayPlan);
  (planShoppingCount as jest.Mock).mockResolvedValue(18);
  await show();
  await screen.findByRole('button', { name: '장보기에 재료 18개 담기' });
  (planShopped as jest.Mock).mockResolvedValue(true);
  await act(async () => tap('장보기에 재료 18개 담기'));
  expect(await screen.findByRole('button', { name: '장보기에 담았어요' })).toBeDisabled();
});

test('만든 요리를 지우면 같은 날의 예정도 함께 빠지고, 되돌리면 둘 다 돌아온다', async () => {
  planOf([{ id: 7, day: '2026-12-20', recipe: stew }]);
  cookedOf([{ day: '2026-12-20', videoId: stew.videoId, name: '김치찌개' }]);
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: '김치찌개 더보기' }));
  await act(async () => tap('지우기'));
  expect(hideCooked).toHaveBeenCalledWith(mockDb, '2026-12-20', stew.videoId);
  expect(removePlan).toHaveBeenCalledWith(mockDb, 7);
  await act(async () => tap('되돌리기'));
  expect(addPlan).toHaveBeenCalledWith(mockDb, ['2026-12-20'], stew.videoId);
});

test('그날 이미 만든 요리를 또 넣으면 넣지 않고 알려 준다', async () => {
  cookedOf([{ day: '2026-12-20', videoId: stew.videoId, name: '김치찌개' }]);
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: '12월 20일 (일) 요리 추가' }));
  const found = await screen.findAllByRole('button', { name: '김치찌개' });
  await act(async () => fireEvent.press(found[found.length - 1]));
  await screen.findByText('그날 이미 만든 요리예요');
  expect(addPlan).not.toHaveBeenCalled();
});
