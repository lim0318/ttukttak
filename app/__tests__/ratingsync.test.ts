import { sendRating, sendReview } from '../src/api/community';
import { deleteRecipe, initDb, type Db } from '../src/db/recipes';
import { flushRatings, queueRating } from '../src/flow/ratingSync';
import { addReview, deleteReview, listReviews, updateReview } from '../src/db/reviews';
import { DatabaseSync } from 'node:sqlite';

function memoryDb(): Db {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => void db.exec(sql),
    runAsync: async (sql: string, ...p: any[]) => db.prepare(sql).run(...p),
    getAllAsync: async (sql: string, ...p: any[]) => db.prepare(sql).all(...p),
    getFirstAsync: async (sql: string, ...p: any[]) => db.prepare(sql).get(...p) ?? null,
  } as unknown as Db;
}

jest.mock('../src/api/community', () => ({ sendRating: jest.fn(), sendReview: jest.fn(), sendProfile: jest.fn() }));
const send = sendRating as jest.Mock;
const post = sendReview as jest.Mock;
let db: Db;
beforeEach(async () => { db = memoryDb(); await initDb(db); send.mockReset(); post.mockReset(); });

test('보내지 못한 별점은 남겨 두었다가 다시 보내고, 보내면 지운다', async () => {
  send.mockResolvedValueOnce(false);
  await queueRating(db, 'v', 4);
  send.mockResolvedValue(true);
  await flushRatings(db);
  await flushRatings(db);
  expect(send.mock.calls).toEqual([['v', 4], ['v', 4]]);
});

test('후기가 있는 레시피를 지우면 서버의 내 별점도 거둔다', async () => {
  await addReview(db, 'v', 5, '');
  send.mockResolvedValue(true);
  await deleteRecipe(db, 'v');
  await flushRatings(db);
  expect(send.mock.calls).toEqual([['v', 0]]);
  send.mockClear();
  await deleteRecipe(db, 'w');
  await flushRatings(db);
  expect(send).not.toHaveBeenCalled();
});

test('새로 쓰거나 고친 후기만 올리고, 지운 것은 내린다. 못 보내면 다시 보낸다', async () => {
  // 이 기능 전에 써 둔 후기는 올리지 않는다.
  await db.runAsync("INSERT INTO reviews (id, videoId, stars, text, createdAt) VALUES ('old', 'v', 3, '혼자 볼 글', 1)");
  await addReview(db, 'v', 5, ' 좋아요 ');
  const id = (await listReviews(db, 'v')).find(r => r.id !== 'old')!.id;
  post.mockResolvedValueOnce(false);
  await flushRatings(db);
  post.mockResolvedValue(true);
  await updateReview(db, id, 4, '고침');
  await flushRatings(db);
  await deleteReview(db, id);
  await flushRatings(db);
  await flushRatings(db);
  expect(post.mock.calls.map(c => [c[0].id === id, c[0].stars, c[0].text])).toEqual([[true, 5, '좋아요'], [true, 4, '고침'], [true, 0, '']]);
});
