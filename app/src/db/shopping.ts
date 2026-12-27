import { addAmounts } from '../shared/amount';
import { key } from '../shared/pantry';
import type { Db } from './recipes';

export type ShoppingLine = { name: string; amount: string; dishes: string[]; ids: number[]; checked: boolean };

export type DishGroup = { videoId: string | null; dish: string; lines: ShoppingLine[] };

export type Row = { id: number; name: string; amount: string | null; videoId: string | null; dish: string | null; checked: number };

async function insert(db: Db, name: string, amount?: string, videoId?: string, dish?: string, bought = false): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  // 손으로 적은 것은 사려고 적은 것이라 그대로 살 것으로 넣는다.
  const owned =
    !!videoId && (trimmed === '물' || !!(await db.getFirstAsync('SELECT name FROM pantry WHERE name = ?', trimmed)));
  await db.runAsync(
    'INSERT INTO shopping (name, amount, videoId, dish, checked) VALUES (?, ?, ?, ?, ?)',
    trimmed,
    amount ?? null,
    videoId ?? null,
    dish ?? null,
    owned || bought ? 1 : 0,
  );
}

// 담기를 연달아 눌러도 지우기와 넣기가 섞이지 않게 차례로 처리한다.
let queue: Promise<unknown> = Promise.resolve();

export function addFromRecipe(
  db: Db,
  videoId: string,
  dish: string,
  items: { name: string; amount?: string }[],
): Promise<void> {
  const run = queue.then(() => replaceRecipe(db, videoId, dish, items));
  queue = run.catch(() => {});
  return run;
}

async function replaceRecipe(
  db: Db,
  videoId: string,
  dish: string,
  items: { name: string; amount?: string }[],
): Promise<void> {
  // 다시 담으면 지금 분량으로 바꾼다.
  // 분량이 그대로인 것은 이미 산 표시를 남긴다.
  const bought = new Set((await select(db)).filter(r => r.videoId === videoId && r.checked).map(r => JSON.stringify([r.name, r.amount])));
  await db.runAsync('DELETE FROM shopping WHERE videoId = ?', videoId);
  for (const item of items) {
    const had = bought.has(JSON.stringify([item.name.trim(), item.amount ?? null]));
    await insert(db, item.name, item.amount, videoId, dish, had);
  }
}

export const addManual = (db: Db, name: string) => insert(db, name);

/** 장보기의 줄을 합치지 않고 그대로 */
export const listRows = (db: Db) => select(db);

const select = (db: Db) =>
  db.getAllAsync<Row>('SELECT id, name, amount, videoId, dish, checked FROM shopping ORDER BY id');

// 같은 재료는 한 줄로 합친다. 산 것과 살 것은 따로 센다.
function merge(rows: Row[]): ShoppingLine[] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = `${row.checked}|${row.name}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const lines = [...groups.values()].map(group => ({
    name: group[0].name,
    amount: addAmounts(group.map(r => r.amount ?? undefined)),
    dishes: [...new Set(group.flatMap(r => (r.dish ? [r.dish] : [])))],
    ids: group.map(r => r.id),
    checked: !!group[0].checked,
  }));
  return [...lines.filter(l => !l.checked), ...lines.filter(l => l.checked)];
}

export const listShopping = async (db: Db): Promise<ShoppingLine[]> => merge(await select(db));

/** 담은 요리별 묶음. 손으로 적은 것은 맨 뒤에 둔다. */
export async function listByDish(db: Db): Promise<DishGroup[]> {
  const groups = new Map<string | null, Row[]>();
  for (const row of await select(db)) groups.set(row.videoId, [...(groups.get(row.videoId) ?? []), row]);
  const list = [...groups].map(([videoId, rows]) => ({
    videoId,
    dish: videoId ? (rows[0].dish ?? '') : '직접 적은 것',
    lines: merge(rows),
  }));
  return [...list.filter(g => g.videoId), ...list.filter(g => !g.videoId)];
}

export async function removeDish(db: Db, videoId: string | null): Promise<void> {
  if (videoId) await db.runAsync('DELETE FROM shopping WHERE videoId = ?', videoId);
  else await db.runAsync('DELETE FROM shopping WHERE videoId IS NULL');
}

/** 고른 줄만 지운다. 되돌릴 수 있게 지운 줄을 돌려준다. */
export async function removeLines(db: Db, ids: number[]): Promise<Row[]> {
  const rows = (await select(db)).filter(r => ids.includes(r.id));
  for (const r of rows) await db.runAsync('DELETE FROM shopping WHERE id = ?', r.id);
  return rows;
}

/** 지운 줄을 번호까지 그대로 되살려 원래 자리에 놓는다. */
export async function restoreLines(db: Db, rows: Row[]): Promise<void> {
  for (const r of rows) {
    await db.runAsync(
      'INSERT OR REPLACE INTO shopping (id, name, amount, videoId, dish, checked) VALUES (?, ?, ?, ?, ?, ?)',
      r.id,
      r.name,
      r.amount,
      r.videoId,
      r.dish,
      r.checked,
    );
  }
}

export async function clearAll(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM shopping');
}

export async function setChecked(db: Db, ids: number[], checked: boolean): Promise<void> {
  for (const id of ids) await db.runAsync('UPDATE shopping SET checked = ? WHERE id = ?', checked ? 1 : 0, id);
}

export async function clearChecked(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM shopping WHERE checked = 1');
}

export const listPantry = async (db: Db): Promise<string[]> =>
  (await db.getAllAsync<{ name: string }>('SELECT name FROM pantry ORDER BY rowid')).map(r => r.name);

export const clearPantry = async (db: Db): Promise<void> => void (await db.runAsync('DELETE FROM pantry'));

export async function setPantry(db: Db, name: string, on: boolean): Promise<void> {
  if (!name.trim()) return;
  // 대파와 파처럼 같은 재료로 보는 이름은 함께 뺀다.
  for (const old of await listPantry(db)) {
    if (key(old) === key(name)) await db.runAsync('DELETE FROM pantry WHERE name = ?', old);
  }
  if (on) await db.runAsync('INSERT OR REPLACE INTO pantry (name) VALUES (?)', name.trim());
}
