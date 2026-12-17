import { addAmounts } from '../shared/amount';
import type { Db } from './recipes';

export type ShoppingLine = { name: string; amount: string; dishes: string[]; ids: number[]; checked: boolean };

type Row = { id: number; name: string; amount: string | null; dish: string | null; checked: number };

async function insert(db: Db, name: string, amount?: string, videoId?: string, dish?: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  const owned = trimmed === '물' || await db.getFirstAsync('SELECT name FROM pantry WHERE name = ?', trimmed);
  await db.runAsync(
    'INSERT INTO shopping (name, amount, videoId, dish, checked) VALUES (?, ?, ?, ?, ?)',
    trimmed,
    amount ?? null,
    videoId ?? null,
    dish ?? null,
    owned ? 1 : 0,
  );
}

export async function addFromRecipe(
  db: Db,
  videoId: string,
  dish: string,
  items: { name: string; amount?: string }[],
): Promise<void> {
  // 다시 담으면 지금 분량으로 바꾼다.
  await db.runAsync('DELETE FROM shopping WHERE videoId = ?', videoId);
  for (const item of items) await insert(db, item.name, item.amount, videoId, dish);
}

export const addManual = (db: Db, name: string) => insert(db, name);

export async function listShopping(db: Db): Promise<ShoppingLine[]> {
  const rows = await db.getAllAsync<Row>('SELECT id, name, amount, dish, checked FROM shopping ORDER BY id');
  const groups = new Map<string, Row[]>();
  for (const row of rows) groups.set(row.name, [...(groups.get(row.name) ?? []), row]);
  const lines = [...groups].map(([name, group]) => ({
    name,
    amount: addAmounts(group.map(r => r.amount ?? undefined)),
    dishes: [...new Set(group.flatMap(r => (r.dish ? [r.dish] : [])))],
    ids: group.map(r => r.id),
    checked: group.every(r => r.checked),
  }));
  return [...lines.filter(l => !l.checked), ...lines.filter(l => l.checked)];
}

export async function setChecked(db: Db, ids: number[], checked: boolean): Promise<void> {
  for (const id of ids) await db.runAsync('UPDATE shopping SET checked = ? WHERE id = ?', checked ? 1 : 0, id);
}

export async function clearChecked(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM shopping WHERE checked = 1');
}

export async function setPantry(db: Db, name: string, on: boolean): Promise<void> {
  const sql = on ? 'INSERT OR REPLACE INTO pantry (name) VALUES (?)' : 'DELETE FROM pantry WHERE name = ?';
  await db.runAsync(sql, name.trim());
}
