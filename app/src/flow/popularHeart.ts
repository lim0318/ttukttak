import type { SQLiteDatabase } from 'expo-sqlite';
import { fetchPreview } from '../api/analyze';
import { markSaved, type PopularItem } from '../api/community';
import { confirmRemove } from '../components/confirmRemove';
import { getRecipe, saveRecipe } from '../db/recipes';
import { listStates, setState } from '../db/meta';

/** 인기 요리의 ♡: 안 담은 것은 서버에서 받아 와 담고, 담은 것은 빼거나 관심을 끈다. 바뀌면 after 를 부른다. */
export async function heartPopular(db: SQLiteDatabase, item: PopularItem, after: () => void) {
  const mine = await getRecipe(db, item.videoId);
  if (mine) {
    if (mine.source === 'heart') {
      confirmRemove(db, mine, () => {
        markSaved(item.videoId, false);
        after();
      });
    } else {
      const on = !!(await listStates(db))[item.videoId]?.favorite;
      await setState(db, item.videoId, { favorite: !on });
      after();
    }
    return;
  }
  const p = await fetchPreview(item.videoId);
  if (!p) return;
  await saveRecipe(db, { ...p.recipe, source: 'heart', createdAt: Date.now() });
  await setState(db, item.videoId, { favorite: true });
  markSaved(item.videoId, true);
  after();
}
