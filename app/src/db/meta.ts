import type { Db } from './recipes';

export type RecipeState = { favorite: boolean; viewedAt?: number; servings?: number; have: string[] };
export type Settings = { name: string; photo: string; gender: '' | 'female' | 'male'; birth: string; profileDirty: boolean; guideSeen: boolean; autoLoop: boolean; fontScale: 0.8 | 0.9 | 1 | 1.15 | 1.3; keepAwake: boolean; playbackRate: number; voiceTipSeen: boolean; voiceAgreed: boolean };

type Row = { videoId: string; favorite: number; viewedAt: number | null; servings: number | null; have: string | null };

const toState = (row: Row | null): RecipeState => ({
  favorite: !!row?.favorite,
  have: row?.have ? (JSON.parse(row.have) as string[]) : [],
  ...(row?.viewedAt != null && { viewedAt: row.viewedAt }),
  ...(row?.servings != null && { servings: row.servings }),
});

export async function getState(db: Db, videoId: string): Promise<RecipeState> {
  return toState(await db.getFirstAsync<Row>('SELECT * FROM recipe_state WHERE videoId = ?', videoId));
}

export async function listStates(db: Db): Promise<Record<string, RecipeState>> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM recipe_state');
  return Object.fromEntries(rows.map(row => [row.videoId, toState(row)]));
}

export async function setState(db: Db, videoId: string, patch: Partial<RecipeState>): Promise<void> {
  const next = { ...(await getState(db, videoId)), ...patch };
  await db.runAsync(
    'INSERT OR REPLACE INTO recipe_state (videoId, favorite, viewedAt, servings, have) VALUES (?, ?, ?, ?, ?)',
    videoId,
    next.favorite ? 1 : 0,
    next.viewedAt ?? null,
    next.servings ?? null,
    JSON.stringify(next.have),
  );
}

const DEFAULTS: Settings = { name: '', photo: '', gender: '', birth: '', profileDirty: false, guideSeen: false, autoLoop: true, fontScale: 1, keepAwake: true, playbackRate: 1, voiceTipSeen: false, voiceAgreed: false };

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  return { ...DEFAULTS, ...Object.fromEntries(rows.map(r => [r.key, JSON.parse(r.value)])) };
}

export async function setSetting<K extends keyof Settings>(db: Db, key: K, value: Settings[K]): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}
