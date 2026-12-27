import { addPlan, plannedDays } from '../src/db/plan';
import { closeDialog, currentDialog, currentSnack, hideSnack } from '../src/components/dialogs';
import { openAddToPlan } from '../src/components/addToPlan';
import { recipeMenu } from '../src/components/recipeMenu';
import type { Recipe } from '../src/shared/recipe';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ router: { navigate: (...a: unknown[]) => mockNavigate(...a) } }));
jest.mock('../src/api/community', () => ({ markSaved: jest.fn() }));
jest.mock('../src/db/plan', () => ({ addPlan: jest.fn(async () => {}), plannedDays: jest.fn(async () => ['2026-12-22']) }));
jest.mock('../src/db/meta', () => ({ setState: jest.fn(async () => {}) }));
jest.mock('../src/db/recipes', () => ({ deleteRecipe: jest.fn(async () => {}) }));

const db = {} as never;
const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부' }], steps: [{ text: '만든다', ingredients: [], startSec: 1, endSec: 20 }],
};
beforeEach(() => {
  closeDialog();
  hideSnack();
  jest.clearAllMocks();
});

test('이미 메뉴에 든 날을 표시해서 요일 창을 연다', async () => {
  await openAddToPlan(db, recipe);
  const d = currentDialog();
  expect(d).toMatchObject({ kind: 'days', title: '캘린더에 넣기', subtitle: '두부조림', marked: ['2026-12-22'] });
  expect(plannedDays).toHaveBeenCalledWith(db, 'aaaaaaaaaaa');
});

test('확인하면 고른 날에 넣고 스낵바에서 메뉴 탭으로 갈 수 있다', async () => {
  await openAddToPlan(db, recipe);
  const d = currentDialog() as Extract<NonNullable<ReturnType<typeof currentDialog>>, { kind: 'days' }>;
  await d.onConfirm(['2026-12-22', '2026-12-25']);
  expect(addPlan).toHaveBeenCalledWith(db, ['2026-12-22', '2026-12-25'], 'aaaaaaaaaaa');
  expect(currentSnack()?.text).toBe('캘린더에 넣었어요');
  currentSnack()?.action?.onPress();
  expect(mockNavigate).toHaveBeenCalledWith('/menu');
});

test('홈 카드를 길게 누른 메뉴에도 캘린더에 넣기가 있다', () => {
  recipeMenu(db, recipe, false, jest.fn());
  const d = currentDialog() as { items: { label: string }[] };
  expect(d.items.map(i => i.label)).toEqual(['캘린더에 넣기', '관심 넣기', '삭제']);
});
