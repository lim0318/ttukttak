import { DatabaseSync } from 'node:sqlite';
import { adjustStep, deleteRecipe, getRecipe, initDb, listRecipes, saveRecipe, type Db } from '../src/db/recipes';
import type { Recipe } from '../src/shared/recipe';

const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부', amount: '1모' }, { name: '쪽파' }],
  steps: [
    { text: '두부를 썬다', details: ['1cm 두께'], ingredients: ['두부'], startSec: 1, endSec: 20 },
    { text: '굽는다', ingredients: ['쪽파'], startSec: 18, endSec: 100 },
    { text: '담는다', ingredients: [], startSec: 30, endSec: 40 },
  ],
};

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
beforeEach(async () => { db = memoryDb(); await initDb(db); });

test('saves and reads back', async () => {
  await saveRecipe(db, recipe);
  expect(await getRecipe(db, recipe.videoId)).toEqual(recipe);
});
test('lists newest first and upserts by video', async () => {
  await saveRecipe(db, recipe);
  await saveRecipe(db, { ...recipe, videoId: 'bbbbbbbbbbb', createdAt: 2 });
  await saveRecipe(db, { ...recipe, title: '새 제목' });
  expect((await listRecipes(db)).map(r => r.videoId)).toEqual(['bbbbbbbbbbb', 'aaaaaaaaaaa']);
});
test('delete', async () => {
  await saveRecipe(db, recipe);
  await deleteRecipe(db, recipe.videoId);
  expect(await getRecipe(db, recipe.videoId)).toBeNull();
});
test('adjustStep clamps and does not mutate', () => {
  expect(adjustStep(recipe, 0, 'startSec', -2).steps[0].startSec).toBe(0);
  expect(adjustStep(recipe, 1, 'endSec', 2).steps[1].endSec).toBe(100);
  const short = { ...recipe, steps: [{ ...recipe.steps[0], startSec: 18, endSec: 20 }] };
  expect(adjustStep(short, 0, 'startSec', 2).steps[0].startSec).toBe(19);
  expect(adjustStep(short, 0, 'endSec', -2).steps[0].endSec).toBe(19);
  expect(recipe.steps[0].startSec).toBe(1);
});
