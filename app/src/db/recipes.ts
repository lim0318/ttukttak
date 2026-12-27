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
    CREATE TABLE IF NOT EXISTS review_queue (id TEXT PRIMARY KEY, videoId TEXT NOT NULL, stars INTEGER NOT NULL, text TEXT NOT NULL, createdAt INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS blocked_users (uid TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS rating_queue (videoId TEXT PRIMARY KEY, stars REAL NOT NULL);
    CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, videoId TEXT NOT NULL, stars INTEGER NOT NULL, text TEXT NOT NULL, createdAt INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cook_log (id INTEGER PRIMARY KEY AUTOINCREMENT, videoId TEXT NOT NULL, name TEXT NOT NULL, cookedAt INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cook_hidden (day TEXT NOT NULL, videoId TEXT NOT NULL);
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

/** 뺀 것을 되돌리려고 지우기 전에 담아 두는 것. 후기가 있으면 먼저 묻고 지우므로 여기에는 담지 않는다. */
export type Snapshot = { recipe: Recipe; state: Record<string, unknown> | null; days: string[] };

export async function snapshotRecipe(db: Db, videoId: string): Promise<Snapshot | null> {
  const recipe = await getRecipe(db, videoId);
  if (!recipe) return null;
  const state = await db.getFirstAsync<Record<string, unknown>>('SELECT * FROM recipe_state WHERE videoId = ?', videoId);
  const plan = await db.getAllAsync<{ day: string }>('SELECT day FROM meal_plan WHERE videoId = ? ORDER BY id', videoId);
  return { recipe, state: state ?? null, days: plan.map(p => p.day) };
}

export async function restoreRecipe(db: Db, { recipe, state, days }: Snapshot): Promise<void> {
  await saveRecipe(db, recipe);
  if (state) {
    await db.runAsync(
      'INSERT OR REPLACE INTO recipe_state (videoId, favorite, viewedAt, servings, have) VALUES (?, ?, ?, ?, ?)',
      recipe.videoId,
      state.favorite as number,
      state.viewedAt as number | null,
      state.servings as number | null,
      state.have as string | null,
    );
  }
  for (const day of days) await db.runAsync('INSERT INTO meal_plan (day, videoId) VALUES (?, ?)', day, recipe.videoId);
}

export async function deleteRecipe(db: Db, videoId: string): Promise<void> {
  await db.runAsync('DELETE FROM recipes WHERE videoId = ?', videoId);
  await db.runAsync('DELETE FROM recipe_state WHERE videoId = ?', videoId);
  // 후기가 같이 지워지므로 서버에 올린 내 별점도 거두게 적어 둔다.
  await db.runAsync('INSERT OR REPLACE INTO rating_queue (videoId, stars) SELECT videoId, 0 FROM reviews WHERE videoId = ? LIMIT 1', videoId);
  await db.runAsync("INSERT OR REPLACE INTO review_queue (id, videoId, stars, text, createdAt) SELECT id, videoId, 0, '', createdAt FROM reviews WHERE videoId = ?", videoId);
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
