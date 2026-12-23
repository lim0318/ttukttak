import type { Db } from './recipes';

// 나중에 서버로 옮길 수 있게 후기마다 고유 번호를 둔다.
export type Review = { id: string; videoId: string; stars: number; text: string; createdAt: number };

export async function addReview(db: Db, videoId: string, stars: number, text: string): Promise<void> {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error('bad stars');
  const createdAt = Date.now();
  await db.runAsync(
    'INSERT INTO reviews (id, videoId, stars, text, createdAt) VALUES (?, ?, ?, ?, ?)',
    `${createdAt.toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    videoId,
    stars,
    text.trim(),
    createdAt,
  );
}

export const listReviews = (db: Db, videoId: string): Promise<Review[]> =>
  db.getAllAsync<Review>('SELECT * FROM reviews WHERE videoId = ? ORDER BY createdAt DESC', videoId);

export async function updateReview(db: Db, id: string, stars: number, text: string): Promise<void> {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error('bad stars');
  await db.runAsync('UPDATE reviews SET stars = ?, text = ? WHERE id = ?', stars, text.trim(), id);
}

export const listAllReviews = (db: Db): Promise<Review[]> =>
  db.getAllAsync<Review>('SELECT * FROM reviews ORDER BY createdAt DESC');

export async function deleteReview(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM reviews WHERE id = ?', id);
}

export const averageStars = (reviews: Pick<Review, 'stars'>[]): number =>
  reviews.length ? Math.round((reviews.reduce((sum, r) => sum + r.stars, 0) / reviews.length) * 100) / 100 : 0;

/** 4, 4.5, 4.95 를 4.0, 4.5, 4.95 로 적는다 */
export const scoreText = (n: number): string => {
  const s = String(Math.round(n * 100) / 100);
  return s.includes('.') ? s : `${s}.0`;
};

/** 영상마다 내 후기의 별점 평균과 개수 */
export async function reviewStats(db: Db): Promise<Record<string, { avg: number; count: number }>> {
  const rows = await db.getAllAsync<Review>('SELECT * FROM reviews');
  const by: Record<string, Review[]> = {};
  for (const r of rows) (by[r.videoId] ??= []).push(r);
  return Object.fromEntries(Object.entries(by).map(([id, list]) => [id, { avg: averageStars(list), count: list.length }]));
}

/** 영상마다 후기 별점의 평균 */
export async function averageRatings(db: Db): Promise<Record<string, number>> {
  return Object.fromEntries(Object.entries(await reviewStats(db)).map(([id, s]) => [id, s.avg]));
}
