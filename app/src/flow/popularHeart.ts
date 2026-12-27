import { router } from 'expo-router';
import type { SQLiteDatabase } from 'expo-sqlite';
import { fetchPreview } from '../api/analyze';
import { markSaved, type PopularItem } from '../api/community';
import { confirmRemove } from '../components/confirmRemove';
import { showSnack } from '../components/dialogs';
import { getRecipe, saveRecipe } from '../db/recipes';
import { listStates, setState } from '../db/meta';
import { tick } from './haptic';

// 지금 받아 오는 중인 영상. 그 하트를 또 눌러도 한 번만 받는다.
const busy = new Set<string>();

/** 인기 요리의 ♡: 안 담은 것은 서버에서 받아 와 담고, 담은 것은 빼거나 관심을 끈다. 바뀌면 after 를 부른다. */
export async function heartPopular(db: SQLiteDatabase, item: PopularItem, after: () => void) {
  if (busy.has(item.videoId)) return;
  tick();
  const mine = await getRecipe(db, item.videoId);
  if (mine) {
    const on = !!(await listStates(db))[item.videoId]?.favorite;
    // 채워진 하트 = 관심. 하트로 담은 레시피의 채워진 하트를 누르면 내 레시피에서 빼고, 빈 하트를 누르면 관심에 다시 넣는다.
    if (mine.source === 'heart' && on) {
      confirmRemove(
        db,
        mine,
        () => {
          markSaved(item.videoId, false);
          after();
        },
        () => {
          markSaved(item.videoId, true);
          after();
        },
      );
    } else {
      await setState(db, item.videoId, { favorite: !on });
      showSnack(on ? '관심에서 뺐어요' : '관심에 넣었어요');
      after();
    }
    return;
  }
  busy.add(item.videoId);
  showSnack('담는 중…', undefined, true);
  try {
    if (!(await keepPopular(db, item.videoId))) return showSnack('담지 못했어요. 인터넷을 확인해 주세요.');
    showSnack('내 레시피에 담았어요', { label: '보기', onPress: () => router.push(`/recipe/${item.videoId}`) });
    after();
  } finally {
    busy.delete(item.videoId);
  }
}

/** 서버에서 받아 와 관심(♡)으로 담는다. 못 받으면 false. */
export async function keepPopular(db: SQLiteDatabase, videoId: string): Promise<boolean> {
  const p = await fetchPreview(videoId);
  if (!p) return false;
  await saveRecipe(db, { ...p.recipe, source: 'heart', createdAt: Date.now() });
  await setState(db, videoId, { favorite: true });
  markSaved(videoId, true);
  return true;
}
