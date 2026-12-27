import { deleteAccount } from '../src/flow/account';
import { callDeleteAccount } from '../src/api/call';
import { signOutAll } from '../src/api/auth';
import { initDb, type Db } from '../src/db/recipes';
import { addReview } from '../src/db/reviews';
import { getSettings, setSetting } from '../src/db/meta';
import { DatabaseSync } from 'node:sqlite';

jest.mock('../src/api/call', () => ({ callDeleteAccount: jest.fn() }));
jest.mock('../src/api/auth', () => ({ signOutAll: jest.fn() }));
jest.mock('../src/api/admin', () => ({ resetAdmin: jest.fn() }));

function memoryDb(): Db {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => void db.exec(sql),
    runAsync: async (sql: string, ...p: any[]) => db.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: any[]) => db.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: any[]) => db.prepare(sql).get(...p) ?? null,
  } as unknown as Db;
}

test('서버에서 지운 뒤에만 휴대폰 기록을 비우고 로그아웃한다', async () => {
  const db = memoryDb();
  await initDb(db);
  await setSetting(db, 'name', '러셀');
  await addReview(db, 'v', 5, '좋아요');
  (callDeleteAccount as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  expect(await deleteAccount(db)).toBe(false);
  expect((await getSettings(db)).name).toBe('러셀');
  expect(signOutAll).not.toHaveBeenCalled();
  (callDeleteAccount as jest.Mock).mockResolvedValue({ ok: true });
  expect(await deleteAccount(db)).toBe(true);
  expect((await getSettings(db)).name).toBe('');
  for (const table of ['reviews', 'review_queue']) expect(await db.getAllAsync(`SELECT * FROM ${table}`)).toEqual([]);
  expect(signOutAll).toHaveBeenCalled();
});
