import { DatabaseSync } from 'node:sqlite';
import { confirmDelete } from '../src/components/confirmDelete';
import { confirmRemove } from '../src/components/confirmRemove';
import { closeDialog, currentDialog, currentSnack, hideSnack } from '../src/components/dialogs';
import { recipeMenu } from '../src/components/recipeMenu';
import { getState, setState } from '../src/db/meta';
import { addPlan, plannedDays } from '../src/db/plan';
import { getRecipe, initDb, saveRecipe, type Db } from '../src/db/recipes';
import { addReview } from '../src/db/reviews';
import { editableOf } from '../src/shared/edits';
import type { Recipe } from '../src/shared/recipe';
import { planDays } from '../src/shared/week';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
const mockSaved = jest.fn();
jest.mock('../src/api/community', () => ({ markSaved: (...a: unknown[]) => mockSaved(...a) }));

const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부', amount: '1모' }], steps: [{ text: '굽는다', ingredients: [], startSec: 1, endSec: 20 }],
};
const id = recipe.videoId;
const week = planDays(new Date());

function memoryDb(): Db {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => void db.exec(sql),
    runAsync: async (sql: string, ...p: any[]) => db.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: any[]) => db.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: any[]) => db.prepare(sql).get(...p) ?? null,
  } as unknown as Db;
}
let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await initDb(db);
  closeDialog();
  hideSnack();
});
// 버튼을 누른 뒤의 비동기 일이 끝나기를 기다린다.
const settle = () => new Promise(resolve => setImmediate(resolve));
const message = () => (currentDialog() as { message?: string } | null)?.message;
const title = () => (currentDialog() as { title?: string } | null)?.title;

test('지우기 전에 후기와 이번 주부터의 메뉴가 함께 없어진다고 알린다', async () => {
  await saveRecipe(db, recipe);
  await addReview(db, id, 4, '');
  await addPlan(db, [week[0], week[1], week[1], '2000-01-01'], id);
  const remove = jest.fn();
  await confirmDelete(db, recipe, remove);
  expect(title()).toBe('"두부조림"을 삭제할까요?');
  expect(message()).toBe('후기 1개, 캘린더에 넣은 2일도 삭제돼요.');
  expect(remove).not.toHaveBeenCalled();
});

test('같이 없어지는 것이 없으면 묻는 말만 있다', async () => {
  await saveRecipe(db, recipe);
  await confirmDelete(db, recipe, jest.fn());
  expect(title()).toBe('"두부조림"을 삭제할까요?');
  expect(message()).toBeUndefined();
});

test('길게 눌러 지울 때도 고친 내용이 지워진다고 알린다', async () => {
  const edited = { ...recipe, original: editableOf(recipe) };
  await saveRecipe(db, edited);
  await addReview(db, id, 5, '');
  recipeMenu(db, edited, false, jest.fn());
  (currentDialog() as { items: { label: string; onPress: () => void }[] }).items.find(i => i.label === '삭제')!.onPress();
  await settle();
  expect(message()).toBe('수정 내용, 후기 1개도 삭제돼요.');
});

test('인기에서 담은 것을 빼면 알려 주고, 되돌리면 캘린더에 넣은 것까지 돌아온다', async () => {
  const mine: Recipe = { ...recipe, source: 'heart' };
  await saveRecipe(db, mine);
  await setState(db, id, { favorite: true, servings: 3 });
  await addPlan(db, [week[1]], id);
  const after = jest.fn();
  const undone = jest.fn();
  await confirmRemove(db, mine, after, undone);
  expect(currentDialog()).toBeNull();
  expect(await getRecipe(db, id)).toBeNull();
  expect(after).toHaveBeenCalled();
  expect(currentSnack()?.text).toBe('내 레시피와 캘린더에서 뺐어요');
  expect(currentSnack()?.action?.label).toBe('되돌리기');
  currentSnack()!.action!.onPress();
  await settle();
  expect(await getRecipe(db, id)).toEqual(mine);
  expect(await getState(db, id)).toMatchObject({ favorite: true, servings: 3 });
  expect(await plannedDays(db, id)).toEqual([week[1]]);
  expect(undone).toHaveBeenCalled();
});

test('메뉴에 없던 것은 "내 레시피에서 뺐어요"', async () => {
  const mine: Recipe = { ...recipe, source: 'heart' };
  await saveRecipe(db, mine);
  await confirmRemove(db, mine, jest.fn());
  expect(currentSnack()?.text).toBe('내 레시피에서 뺐어요');
});

test('후기가 있으면 먼저 묻는다', async () => {
  const mine: Recipe = { ...recipe, source: 'heart' };
  await saveRecipe(db, mine);
  await addReview(db, id, 3, '');
  await confirmRemove(db, mine, jest.fn());
  expect(message()).toBe('후기 1개도 삭제돼요.');
  expect(await getRecipe(db, id)).not.toBeNull();
});

test('지우면 무엇을 지웠는지 알리고, 서버의 담은 수에서도 뺀다', async () => {
  await saveRecipe(db, recipe);
  await confirmDelete(db, recipe, () => {});
  mockSaved.mockClear();
  (currentDialog() as { onConfirm: () => void }).onConfirm();
  await settle();
  expect(currentSnack()?.text).toBe('"두부조림"을 삭제했어요');
  expect(mockSaved).toHaveBeenCalledWith(id, false);
});

test('관심을 넣고 빼면 알려 준다', async () => {
  await saveRecipe(db, recipe);
  const pick = async (favorite: boolean, label: string) => {
    recipeMenu(db, recipe, favorite, () => {});
    (currentDialog() as { items: { label: string; onPress: () => void }[] }).items.find(i => i.label === label)!.onPress();
    await settle();
    return currentSnack()?.text;
  };
  expect(await pick(false, '관심 넣기')).toBe('관심에 넣었어요');
  expect(await pick(true, '관심 빼기')).toBe('관심에서 뺐어요');
});
