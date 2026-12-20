import type { SQLiteDatabase } from 'expo-sqlite';
import type { Recipe } from '../shared/recipe';

export type Db = Pick<SQLiteDatabase, 'execAsync' | 'runAsync' | 'getAllAsync' | 'getFirstAsync'>;

export async function initDb(db: Db): Promise<void> {
  await db.execAsync(
    'CREATE TABLE IF NOT EXISTS recipes (videoId TEXT PRIMARY KEY, createdAt INTEGER NOT NULL, json TEXT NOT NULL)',
  );
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS recipe_state (videoId TEXT PRIMARY KEY, favorite INTEGER DEFAULT 0, viewedAt INTEGER, servings REAL, have TEXT);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS shopping (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, amount TEXT, videoId TEXT, dish TEXT, checked INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS pantry (name TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, videoId TEXT NOT NULL, stars INTEGER NOT NULL, text TEXT NOT NULL, createdAt INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS meal_plan (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, videoId TEXT NOT NULL);
  `);
}

export async function saveRecipe(db: Db, r: Recipe): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO recipes (videoId, createdAt, json) VALUES (?, ?, ?)',
    r.videoId,
    r.createdAt,
    JSON.stringify(r),
  );
}

export async function getRecipe(db: Db, videoId: string): Promise<Recipe | null> {
  const row = await db.getFirstAsync<{ json: string }>('SELECT json FROM recipes WHERE videoId = ?', videoId);
  return row ? (JSON.parse(row.json) as Recipe) : null;
}

export async function listRecipes(db: Db): Promise<Recipe[]> {
  const rows = await db.getAllAsync<{ json: string }>('SELECT json FROM recipes ORDER BY createdAt DESC');
  return rows.map(row => JSON.parse(row.json) as Recipe);
}

export async function deleteRecipe(db: Db, videoId: string): Promise<void> {
  await db.runAsync('DELETE FROM recipes WHERE videoId = ?', videoId);
  await db.runAsync('DELETE FROM recipe_state WHERE videoId = ?', videoId);
  await db.runAsync('DELETE FROM reviews WHERE videoId = ?', videoId);
  await db.runAsync('DELETE FROM meal_plan WHERE videoId = ?', videoId);
}

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

export function adjustStep(r: Recipe, i: number, field: 'startSec' | 'endSec', delta: number): Recipe {
  const steps = r.steps.map((s, n) => {
    if (n !== i) return s;
    const max = r.durationSec || Number.MAX_SAFE_INTEGER;
    const value =
      field === 'startSec' ? clamp(s.startSec + delta, 0, s.endSec - 1) : clamp(s.endSec + delta, s.startSec + 1, max);
    return { ...s, [field]: value };
  });
  return { ...r, steps };
}
