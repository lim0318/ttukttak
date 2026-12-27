import { displayName } from '../shared/title';
import type { Recipe } from '../shared/recipe';
import { toDay } from '../shared/week';
import type { Db } from './recipes';
import { listAllReviews, type Review } from './reviews';

/** 요리 한 번. day 는 YYYY-MM-DD 이고, 그날 후기를 남겼으면 review 가 붙는다. */
export type Cooked = { day: string; videoId: string; name: string; review?: Review };

/** 달력에서 지운 것을 되돌린다. */
export const showCooked = async (db: Db, day: string, videoId: string): Promise<void> =>
  void (await db.runAsync('DELETE FROM cook_hidden WHERE day = ? AND videoId = ?', day, videoId));

/** 달력에서 그날의 요리를 지운다. 후기에서 온 것도 안 보이게 하되 후기는 남겨야 해서, 지웠다는 표시를 따로 적는다. */
export const hideCooked = async (db: Db, day: string, videoId: string): Promise<void> =>
  void (await db.runAsync('INSERT INTO cook_hidden (day, videoId) VALUES (?, ?)', day, videoId));

/** 다 만든 요리를 적는다. 같은 날 같은 요리는 한 번만 적는다. 지웠던 것을 그날 다시 만들면 다시 보인다. */
export async function addCooked(db: Db, recipe: Recipe, at = Date.now()): Promise<void> {
  await showCooked(db, toDay(new Date(at)), recipe.videoId);
  const rows = await db.getAllAsync<{ cookedAt: number }>('SELECT cookedAt FROM cook_log WHERE videoId = ?', recipe.videoId);
  if (rows.some(r => toDay(new Date(r.cookedAt)) === toDay(new Date(at)))) return;
  await db.runAsync('INSERT INTO cook_log (videoId, name, cookedAt) VALUES (?, ?, ?)', recipe.videoId, displayName(recipe), at);
}

/**
 * 지금까지 만든 요리. 적어 둔 것에, 적기 시작하기 전의 후기(후기를 남긴 날은 만든 날이다)를 보탠다.
 * 레시피를 지워도 적어 둔 기록은 남는다.
 */
export async function listCooked(db: Db): Promise<Cooked[]> {
  const [log, reviews, recipes, hidden] = await Promise.all([
    db.getAllAsync<{ videoId: string; name: string; cookedAt: number }>('SELECT videoId, name, cookedAt FROM cook_log ORDER BY cookedAt'),
    listAllReviews(db),
    db.getAllAsync<{ json: string }>('SELECT json FROM recipes'),
    db.getAllAsync<{ day: string; videoId: string }>('SELECT day, videoId FROM cook_hidden'),
  ]);
  const names = new Map(recipes.map(row => JSON.parse(row.json) as Recipe).map(r => [r.videoId, displayName(r)]));
  const found = new Map<string, Cooked>();
  for (const c of log) {
    const day = toDay(new Date(c.cookedAt));
    found.set(`${day} ${c.videoId}`, { day, videoId: c.videoId, name: names.get(c.videoId) ?? c.name });
  }
  // 최신 후기부터 온다. 같은 날 여러 개면 가장 새 것을 붙인다.
  for (const review of reviews) {
    const day = toDay(new Date(review.createdAt));
    const key = `${day} ${review.videoId}`;
    const name = names.get(review.videoId);
    const has = found.get(key);
    if (has) has.review ??= review;
    else if (name) found.set(key, { day, videoId: review.videoId, name, review });
  }
  for (const h of hidden) found.delete(`${h.day} ${h.videoId}`);
  return [...found.values()];
}
