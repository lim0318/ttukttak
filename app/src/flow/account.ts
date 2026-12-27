import { resetAdmin } from '../api/admin';
import { signOutAll } from '../api/auth';
import { callDeleteAccount } from '../api/call';
import type { Db } from '../db/recipes';
import { publishProfile } from './profile';

const TABLES = ['recipes', 'recipe_state', 'settings', 'shopping', 'pantry', 'reviews', 'review_queue', 'rating_queue', 'blocked_users', 'cook_log', 'cook_hidden', 'meal_plan'];

/** 계정 삭제. 서버에서 지우지 못했으면 아무것도 건드리지 않고 false 다. */
export async function deleteAccount(db: Db): Promise<boolean> {
  try {
    if (!(await callDeleteAccount()).ok) return false;
  } catch {
    return false;
  }
  for (const table of TABLES) await db.runAsync(`DELETE FROM ${table}`);
  publishProfile({ name: '', photo: '' });
  resetAdmin();
  await signOutAll();
  return true;
}
