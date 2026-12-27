import { DatabaseSync } from 'node:sqlite';
import { initDb, type Db } from '../src/db/recipes';
import { addFromRecipe, addManual, listShopping, setChecked, setPantry } from '../src/db/shopping';
import { addAmounts, baseServings } from '../src/shared/amount';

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

test('이미 산 것은 새로 살 양에 더하지 않는다', async () => {
  await addFromRecipe(db, 'a', '가', [{ name: '계란', amount: '2개' }]);
  await setChecked(db, (await listShopping(db))[0].ids, true);
  await addFromRecipe(db, 'b', '나', [{ name: '계란', amount: '3개' }]);
  expect((await listShopping(db)).map(l => [l.amount, l.checked])).toEqual([['3개', false], ['2개', true]]);
});
test('합칠 수 없는 같은 분량도 두 번으로 센다', () => {
  expect(addAmounts(['2~3개', '2~3개'])).toBe('4~6개');
  expect(addAmounts(['반 개', '반 개'])).toBe('1개');
  expect(addAmounts(['약 200g', '약 200g'])).toBe('약 200g ×2');
  expect(addAmounts(['적당히', '적당히'])).toBe('적당히');
});
test('사람 수가 아닌 인분 표기는 배수로 조절한다', () => {
  expect(baseServings('30개')).toBeNull();
  expect(baseServings('500g')).toBeNull();
  expect(baseServings('4명')).toBe(4);
  expect(baseServings('2')).toBe(2);
  expect(baseServings('2~3인분')).toBe(2);
});
test('담기를 연달아 눌러도 두 배가 되지 않는다', async () => {
  const add = () => addFromRecipe(db, 'a', '가', [{ name: '두부', amount: '1모' }, { name: '파', amount: '1대' }]);
  await Promise.all([add(), add()]);
  expect((await listShopping(db)).map(l => l.amount)).toEqual(['1모', '1대']);
});
test('손으로 적은 것은 집에 있다고 해 둔 재료여도 살 것으로 넣는다', async () => {
  await setPantry(db, '계란', true);
  await addManual(db, '계란');
  await addManual(db, '물');
  expect((await listShopping(db)).map(l => l.checked)).toEqual([false, false]);
});

test('다시 담아도 분량이 같은 것은 산 것 표시가 남는다', async () => {
  const items = [{ name: '계란', amount: '2개' }, { name: '두부', amount: '1모' }];
  await addFromRecipe(db, 'a', '가', items);
  await setChecked(db, (await listShopping(db)).flatMap(l => l.ids), true);
  await addFromRecipe(db, 'a', '가', [items[0], { name: '두부', amount: '2모' }]);
  expect((await listShopping(db)).map(l => [l.name, l.checked])).toEqual([['두부', false], ['계란', true]]);
});
