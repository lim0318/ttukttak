import type { Recipe } from '../shared/recipe';
import type { Db } from './recipes';

export type PlanItem = { id: number; day: string; recipe: Recipe };

/** 고른 날마다 한 줄씩 넣는다. 같은 날 같은 레시피도 막지 않는다. */
export async function addPlan(db: Db, days: string[], videoId: string): Promise<void> {
  for (const day of days) await db.runAsync('INSERT INTO meal_plan (day, videoId) VALUES (?, ?)', day, videoId);
}

export const removePlan = async (db: Db, id: number): Promise<void> => void (await db.runAsync('DELETE FROM meal_plan WHERE id = ?', id));

/** fromDay 이후의 계획. 레시피 표에 없는 줄은 건너뛴다. */
export async function listPlan(db: Db, fromDay: string): Promise<PlanItem[]> {
  const rows = await db.getAllAsync<{ id: number; day: string; json: string }>(
    'SELECT p.id, p.day, r.json FROM meal_plan p JOIN recipes r ON r.videoId = p.videoId WHERE p.day >= ? ORDER BY p.day, p.id',
    fromDay,
  );
  return rows.map(row => ({ id: row.id, day: row.day, recipe: JSON.parse(row.json) as Recipe }));
}

export const pruneBefore = async (db: Db, day: string): Promise<void> => void (await db.runAsync('DELETE FROM meal_plan WHERE day < ?', day));

export async function plannedDays(db: Db, videoId: string): Promise<string[]> {
  const rows = await db.getAllAsync<{ day: string }>('SELECT DISTINCT day FROM meal_plan WHERE videoId = ? ORDER BY day', videoId);
  return rows.map(r => r.day);
}
