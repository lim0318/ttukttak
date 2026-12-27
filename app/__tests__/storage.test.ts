import { DatabaseSync } from 'node:sqlite';
import { getSettings, getState, setSetting, setState } from '../src/db/meta';
import { deleteRecipe, initDb, listRecipes, saveRecipe, type Db } from '../src/db/recipes';
import { addFromRecipe, addManual, clearChecked, listShopping, setChecked, setPantry } from '../src/db/shopping';
import type { Recipe } from '../src/shared/recipe';

const recipe: Recipe = {
  videoId: 'aaaaaaaaaaa', title: '두부조림', channel: '채널', createdAt: 1, durationSec: 100,
  ingredients: [{ name: '두부', amount: '1모' }],
  steps: [{ text: '썬다', ingredients: ['두부'], startSec: 1, endSec: 20 }],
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
const tofu = [{ name: '두부', amount: '1모' }];

test('옛 표만 있는 DB 에서 올려도 레시피가 남는다', async () => {
  const old = memoryDb();
  await old.execAsync('CREATE TABLE recipes (videoId TEXT PRIMARY KEY, createdAt INTEGER NOT NULL, json TEXT NOT NULL)');
  await saveRecipe(old, recipe);
  await initDb(old);
  expect(await listRecipes(old)).toEqual([recipe]);
  expect(await listShopping(old)).toEqual([]);
});

test('즐겨찾기, 본 시각, 인분, 체크를 따로 고친다', async () => {
  expect(await getState(db, 'a')).toEqual({ favorite: false, have: [] });
  await setState(db, 'a', { favorite: true, have: ['두부'] });
  await setState(db, 'a', { viewedAt: 5, servings: 2 });
  expect(await getState(db, 'a')).toEqual({ favorite: true, have: ['두부'], viewedAt: 5, servings: 2 });
});

test('레시피를 지우면 상태도 지우고 장보기는 남긴다', async () => {
  await saveRecipe(db, recipe);
  await setState(db, recipe.videoId, { favorite: true });
  await addFromRecipe(db, recipe.videoId, '두부조림', tofu);
  await deleteRecipe(db, recipe.videoId);
  expect((await getState(db, recipe.videoId)).favorite).toBe(false);
  expect(await listShopping(db)).toHaveLength(1);
});

test('설정 기본값과 저장', async () => {
  expect(await getSettings(db)).toEqual({ name: '', photo: '', gender: '', birth: '', profileDirty: false, guideSeen: false, autoLoop: true, fontScale: 1, keepAwake: true, playbackRate: 1, voiceTipSeen: false, voiceAgreed: false });
  await setSetting(db, 'autoLoop', false);
  await setSetting(db, 'fontScale', 1.3);
  expect(await getSettings(db)).toEqual({ name: '', photo: '', gender: '', birth: '', profileDirty: false, guideSeen: false, autoLoop: false, fontScale: 1.3, keepAwake: true, playbackRate: 1, voiceTipSeen: false, voiceAgreed: false });
});

test('물은 살 것이 아니라 체크되어 들어간다', async () => {
  await addFromRecipe(db, 'a', '두부조림', [{ name: '물', amount: '1컵' }]);
  expect(await listShopping(db)).toMatchObject([{ name: '물', checked: true }]);
});

test('같은 레시피를 두 번 담아도 양이 같다', async () => {
  await addFromRecipe(db, 'a', '두부조림', tofu);
  await addFromRecipe(db, 'a', '두부조림', tofu);
  expect(await listShopping(db)).toMatchObject([{ name: '두부', amount: '1모', dishes: ['두부조림'] }]);
});

test('다른 레시피의 같은 재료는 합친다', async () => {
  await addFromRecipe(db, 'a', '두부조림', tofu);
  await addFromRecipe(db, 'b', '두부계란볶음', [{ name: ' 두부 ', amount: '1모' }]);
  expect(await listShopping(db)).toMatchObject([{ name: '두부', amount: '2모', dishes: ['두부조림', '두부계란볶음'] }]);
});

test('집에 있는 재료는 체크되어 들어가고, 산 것 지우기는 체크된 줄만 지운다', async () => {
  await setPantry(db, '간장', true);
  await addManual(db, '우유');
  await addFromRecipe(db, 'a', '두부조림', [...tofu, { name: '간장' }]);
  const lines = await listShopping(db);
  expect(lines.map(l => [l.name, l.checked])).toEqual([['우유', false], ['두부', false], ['간장', true]]);
  await setChecked(db, lines[0].ids, true);
  await clearChecked(db);
  expect((await listShopping(db)).map(l => l.name)).toEqual(['두부']);
});
