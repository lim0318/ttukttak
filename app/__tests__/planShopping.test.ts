import { DatabaseSync } from 'node:sqlite';
import { addCooked } from '../src/db/cooked';
import { addPlan } from '../src/db/plan';
import { initDb, saveRecipe, type Db } from '../src/db/recipes';
import { listShopping, removeLines, setPantry } from '../src/db/shopping';
import { setState } from '../src/db/meta';
import { addPlanToShopping, planShopped, planShoppingCount } from '../src/flow/planShopping';
import type { Recipe } from '../src/shared/recipe';

const make = (videoId: string, title: string, ingredients: Recipe['ingredients']): Recipe => ({
  videoId, title, channel: '채널', createdAt: 1, durationSec: 100, ingredients,
  steps: [{ text: '만든다', ingredients: [], startSec: 1, endSec: 20 }],
});
const tofu = make('aaaaaaaaaaa', '두부조림', [
  { name: '두부', amount: '1모' }, { name: '대파', amount: '1대' }, { name: '양념장', amount: '약간' },
]);
const kimchi = make('bbbbbbbbbbb', '김치찌개', [{ name: '대파', amount: '1대' }, { name: '김치', amount: '1/2포기' }]);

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
const sunday = new Date(2026, 11, 20);
const wednesday = new Date(2026, 11, 23);
beforeEach(async () => {
  db = memoryDb();
  await initDb(db);
  await saveRecipe(db, tofu);
  await saveRecipe(db, kimchi);
});
const line = async (name: string) => (await listShopping(db)).find(l => l.name === name);

test('같은 요리를 두 번 넣으면 숫자 양은 두 배, 숫자 없는 양은 그대로', async () => {
  await addPlan(db, ['2026-12-22', '2026-12-25'], tofu.videoId);
  await addPlanToShopping(db, sunday);
  expect((await line('두부'))?.amount).toBe('2모');
  expect((await line('대파'))?.amount).toBe('2대');
  expect((await line('양념장'))?.amount).toBe('약간');
});

test('냉장고에 있는 재료는 장보기에 넣지 않는다', async () => {
  await setPantry(db, '두부', true);
  await addPlan(db, ['2026-12-22'], tofu.videoId);
  await addPlanToShopping(db, sunday);
  expect(await line('두부')).toBeUndefined();
  expect(await line('대파')).toBeDefined();
});

test('지난 날과 다음 주 토요일 이후는 담지 않는다', async () => {
  await addPlan(db, ['2026-12-21'], tofu.videoId);
  await addPlan(db, ['2027-01-03'], kimchi.videoId);
  expect(await planShoppingCount(db, wednesday)).toBe(0);
  expect(await addPlanToShopping(db, wednesday)).toBe(0);
  expect(await listShopping(db)).toEqual([]);
});

test('서로 다른 요리에 같은 재료가 있어도 재료 수는 한 번만 센다', async () => {
  await addPlan(db, ['2026-12-22'], tofu.videoId);
  await addPlan(db, ['2026-12-23'], kimchi.videoId);
  expect(await planShoppingCount(db, sunday)).toBe(4);
});

test('재료 수는 장보기 줄 수와 같게 이름이 정확히 같을 때만 합친다', async () => {
  await saveRecipe(db, make('ccccccccccc', '파전', [{ name: '파', amount: '2대' }]));
  await addPlan(db, ['2026-12-22'], tofu.videoId);
  await addPlan(db, ['2026-12-23'], 'ccccccccccc');
  const count = await planShoppingCount(db, sunday);
  await addPlanToShopping(db, sunday);
  expect(count).toBe((await listShopping(db)).length);
});

test('저장해 둔 인분 배수가 곱해진다', async () => {
  const four = { ...tofu, servings: '2인분' };
  await saveRecipe(db, four);
  await setState(db, four.videoId, { servings: 4 });
  await addPlan(db, ['2026-12-22'], four.videoId);
  await addPlanToShopping(db, sunday);
  expect((await line('두부'))?.amount).toBe('2모');
});

test('계획이 비면 0개를 돌려주고 장보기는 그대로다', async () => {
  expect(await addPlanToShopping(db, sunday)).toBe(0);
  expect(await listShopping(db)).toEqual([]);
});

test('계획의 재료가 그대로 장보기에 있으면 담은 것으로 본다', async () => {
  await addPlan(db, ['2026-12-22'], tofu.videoId);
  expect(await planShopped(db, sunday)).toBe(false);
  await addPlanToShopping(db, sunday);
  expect(await planShopped(db, sunday)).toBe(true);
});

test('장보기에서 빼거나 계획이 늘면 다시 담을 수 있다', async () => {
  await addPlan(db, ['2026-12-22'], tofu.videoId);
  await addPlanToShopping(db, sunday);
  await addPlan(db, ['2026-12-25'], tofu.videoId);
  expect(await planShopped(db, sunday)).toBe(false);
  await addPlanToShopping(db, sunday);
  await removeLines(db, (await line('두부'))!.ids);
  expect(await planShopped(db, sunday)).toBe(false);
});

test('오늘 이미 만든 요리는 담을 것에서 뺀다', async () => {
  await addPlan(db, ['2026-12-20'], tofu.videoId);
  await addCooked(db, tofu, sunday.getTime());
  expect(await planShoppingCount(db, sunday)).toBe(0);
});
