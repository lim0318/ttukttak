import { DatabaseSync } from 'node:sqlite';
import { deleteRecipe, initDb, listRecipes, saveRecipe, type Db } from '../src/db/recipes';
import { missingOne } from '../src/shared/pantry';
import { addReview, averageStars, scoreText, deleteReview, averageRatings, listReviews } from '../src/db/reviews';
import { listPantry, listShopping, setPantry } from '../src/db/shopping';
import { addToShopping } from '../src/flow/addToShopping';
import { homeList } from '../src/flow/homeList';
import { categoryOf } from '../src/shared/category';
import { canMake, findIngredients, has, isWater, recipeIngredients } from '../src/shared/pantry';
import type { Recipe } from '../src/shared/recipe';

const make = (ingredients: string[], extra: Partial<Recipe> = {}): Recipe => ({
  videoId: 'a', title: '제목', channel: '', createdAt: 1, durationSec: 10, steps: [],
  ingredients: ingredients.map(name => ({ name })), ...extra,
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
beforeEach(async () => { db = memoryDb(); await initDb(db); });

test('냉장고가 비었거나 재료 없는 레시피는 바로 가능이 아니다', () => {
  expect(canMake(make(['물']), [])).toBe(false);
  expect(canMake(make([]), ['두부'])).toBe(false);
  expect(canMake(make(['두부', '간장']), ['두부'])).toBe(false);
});

test('물은 빼고 따지고, 비슷한 이름은 같은 재료로 본다', () => {
  for (const w of ['물', '뜨거운 물', '찬물', '끓는 물', '면수', '얼음']) expect(isWater(w)).toBe(true);
  expect(canMake(make(['파', '달걀', '칵테일새우', '끓는 물']), ['대파', '계란', '칵테일 새우'])).toBe(true);
  expect(has(['두부'], '순두부')).toBe(false);
});

test('냉장고에서 빼면 같은 이름이 모두 빠진다', async () => {
  await setPantry(db, '대파', true);
  await setPantry(db, '파', true);
  expect(await listPantry(db)).toEqual(['파']);
  await setPantry(db, '대파', false);
  expect(await listPantry(db)).toEqual([]);
});

test('장보기에는 냉장고에 있는 것과 물을 빼고 담는다', async () => {
  await setPantry(db, '계란', true);
  expect(await addToShopping(db, make(['달걀', '물', '두부']))).toBe(1);
  expect((await listShopping(db)).map(l => l.name)).toEqual(['두부']);
});

test('후기는 최신순이고, 별점 1~5만 받고, 레시피와 함께 지운다', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1);
  await addReview(db, 'a', 3, ' 매웠다 ');
  now.mockReturnValue(2);
  await addReview(db, 'a', 5, '');
  now.mockRestore();
  await expect(addReview(db, 'a', 0, '글')).rejects.toThrow();
  const list = await listReviews(db, 'a');
  expect(list.map(r => [r.stars, r.text])).toEqual([[5, ''], [3, '매웠다']]);
  expect(await averageRatings(db)).toEqual({ a: 4 });
  await deleteReview(db, list[0].id);
  expect(await averageRatings(db)).toEqual({ a: 3 });
  await deleteRecipe(db, 'a');
  expect(await listReviews(db, 'a')).toEqual([]);
});

test('후기 표가 없는 옛 DB 에서 올려도 레시피가 남는다', async () => {
  const old = memoryDb();
  await old.execAsync('CREATE TABLE recipes (videoId TEXT PRIMARY KEY, createdAt INTEGER NOT NULL, json TEXT NOT NULL)');
  await saveRecipe(old, make(['두부']));
  await initDb(old);
  expect(await listRecipes(old)).toHaveLength(1);
  expect(await listReviews(old, 'a')).toEqual([]);
});

test('종류 값이 없으면 이름으로 정하고, 고른 기타는 그대로 둔다', () => {
  expect(categoryOf({ dishName: '목살덮밥' })).toBe('밥');
  expect(categoryOf({ title: '김치 볶음밥 만들기' })).toBe('밥');
  expect(categoryOf({ dishName: '목살덮밥', category: '기타' })).toBe('기타');
  expect(categoryOf({ dishName: '두부조림' })).toBe('기타');
});

test('검색어가 있으면 종류와 나라를 무시하고 띄어쓰기 없이 찾는다', () => {
  const r = make([], { dishName: '목살 덮밥', category: '기타' });
  expect(homeList([r], '목살덮밥', '밥', '일식')).toEqual([r]);
  expect(homeList([r], '덮밥'.normalize('NFD'), '전체')).toEqual([r]);
});

test('레시피에 나온 재료를 많이 쓰인 순서로 모으고, 물과 가진 재료와 같은 이름은 뺀다', () => {
  const list = [
    make(['두부', '간장', '물'], { videoId: 'a', dishName: '두부조림' }),
    make(['파', '두부', '계란'], { videoId: 'b', title: '두부부침' }),
    make(['대파', '목살'], { videoId: 'c', title: '덮밥' }),
  ];
  expect(recipeIngredients(list, ['달걀']).map(i => [i.name, i.dishes])).toEqual([
    ['두부', ['두부조림', '두부부침']],
    ['파', ['두부부침', '덮밥']],
    ['간장', ['두부조림']],
    ['목살', ['덮밥']],
  ]);
});

test('재료를 글자로 찾는다', () => {
  const found = findIngredients([{ name: '편마늘', dishes: ['목살덮밥'] }, { name: '대파', dishes: [] }], ['다진 마늘', '소금'], '마 늘');
  expect(found.map(i => i.name)).toEqual(['편마늘', '다진 마늘']);
  expect(found[1].dishes).toEqual([]);
});

test('평균 별점은 소수 첫째 자리까지, 후기가 없으면 0', () => {
  expect(averageStars([{ stars: 4 }, { stars: 3 }])).toBe(3.5);
  expect(averageStars([{ stars: 5 }, { stars: 4 }, { stars: 4 }])).toBe(4.33);
  expect(averageStars([])).toBe(0);
});

test('점수는 소수 둘째 자리까지, 정수는 .0 을 붙인다', () => {
  expect(scoreText(4)).toBe('4.0');
  expect(scoreText(4.5)).toBe('4.5');
  expect(scoreText(4.954)).toBe('4.95');
});

test('재료가 딱 하나만 모자란 레시피와 그 재료를 찾는다', () => {
  const r = (videoId: string, names: string[]) => ({
    videoId, title: videoId, channel: '', createdAt: 1, durationSec: 1, steps: [], ingredients: names.map(name => ({ name })),
  });
  const list = [r('a', ['두부', '김치', '물']), r('b', ['두부', '김치', '참치']), r('c', ['두부', '물']), r('d', ['물'])];
  // 두부만 있다: a 는 김치만 모자라고, b 는 둘이 모자라고, c 는 이미 만들 수 있고, d 는 물뿐이라 아니다.
  expect(missingOne(list, ['두부']).map(x => [x.recipe.videoId, x.missing])).toEqual([['a', '김치']]);
});
