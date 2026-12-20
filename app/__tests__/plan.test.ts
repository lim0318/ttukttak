import { DatabaseSync } from 'node:sqlite';
import { addPlan, listPlan, plannedDays, pruneBefore, removePlan } from '../src/db/plan';
import { deleteRecipe, initDb, saveRecipe, type Db } from '../src/db/recipes';
import type { Recipe } from '../src/shared/recipe';

const recipe = (videoId: string, title: string): Recipe => ({
  videoId, title, channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부', amount: '1모' }],
  steps: [{ text: '썬다', ingredients: ['두부'], startSec: 1, endSec: 20 }],
});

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
  await saveRecipe(db, recipe('aaaaaaaaaaa', '두부조림'));
  await saveRecipe(db, recipe('bbbbbbbbbbb', '김치찌개'));
});

test('고른 날마다 한 줄씩 넣고 날짜 순서로 읽는다', async () => {
  await addPlan(db, ['2026-12-25', '2026-12-22'], 'aaaaaaaaaaa');
  const plan = await listPlan(db, '2026-12-20');
  expect(plan.map(p => p.day)).toEqual(['2026-12-22', '2026-12-25']);
  expect(plan[0].recipe.title).toBe('두부조림');
});

test('같은 날 같은 레시피를 두 번 넣으면 두 줄이다', async () => {
  await addPlan(db, ['2026-12-22'], 'aaaaaaaaaaa');
  await addPlan(db, ['2026-12-22'], 'aaaaaaaaaaa');
  expect(await listPlan(db, '2026-12-20')).toHaveLength(2);
});

test('같은 날 요리는 넣은 순서대로 나온다', async () => {
  await addPlan(db, ['2026-12-22'], 'bbbbbbbbbbb');
  await addPlan(db, ['2026-12-22'], 'aaaaaaaaaaa');
  expect((await listPlan(db, '2026-12-20')).map(p => p.recipe.title)).toEqual(['김치찌개', '두부조림']);
});

test('레시피를 지우면 계획 줄도 사라진다', async () => {
  await addPlan(db, ['2026-12-22'], 'aaaaaaaaaaa');
  await deleteRecipe(db, 'aaaaaaaaaaa');
  expect(await listPlan(db, '2026-12-20')).toEqual([]);
  expect(await db.getAllAsync('SELECT id FROM meal_plan')).toEqual([]);
});

test('레시피 표에서 직접 사라진 줄은 읽을 때 건너뛴다', async () => {
  await addPlan(db, ['2026-12-22'], 'aaaaaaaaaaa');
  await db.runAsync('DELETE FROM recipes WHERE videoId = ?', 'aaaaaaaaaaa');
  expect(await listPlan(db, '2026-12-20')).toEqual([]);
});

test('줄 하나만 빼고, 지난 날을 정리한다', async () => {
  await addPlan(db, ['2026-12-19', '2026-12-22'], 'aaaaaaaaaaa');
  const [first] = await listPlan(db, '2026-12-01');
  await pruneBefore(db, '2026-12-20');
  expect((await listPlan(db, '2026-12-01')).map(p => p.day)).toEqual(['2026-12-22']);
  await removePlan(db, first.id + 1);
  expect(await listPlan(db, '2026-12-01')).toEqual([]);
});

test('레시피가 든 날을 중복 없이 알려준다', async () => {
  await addPlan(db, ['2026-12-22'], 'aaaaaaaaaaa');
  await addPlan(db, ['2026-12-22', '2026-12-25'], 'aaaaaaaaaaa');
  expect((await plannedDays(db, 'aaaaaaaaaaa')).sort()).toEqual(['2026-12-22', '2026-12-25']);
});

test('계획 표가 없는 옛 DB 도 올릴 수 있다', async () => {
  const old = memoryDb();
  await old.execAsync('CREATE TABLE recipes (videoId TEXT PRIMARY KEY, createdAt INTEGER NOT NULL, json TEXT NOT NULL)');
  await initDb(old);
  expect(await listPlan(old, '2026-12-20')).toEqual([]);
});
