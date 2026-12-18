import type { Store } from './store';
import { dayKey } from './usage';
import { getVideo, updateVideo } from './videos';

/** 레시피가 이상하다는 신고를 저장한다. 확인됨 표시는 내려가고, 운영자는 콘솔에서 사유를 본다. */
export async function reportRecipe(
  store: Store,
  { uid, videoId, reason, now }: { uid: string; videoId: string; reason: string; now: number },
): Promise<'ok' | 'unknown_video' | 'too_many'> {
  if (!(await getVideo(store, videoId))) return 'unknown_video';
  let existed = false;
  await store.update<{ uid: string; videoId: string; reason: string; at: number }>(
    `reports/${videoId}_${uid}_${dayKey(now)}`,
    cur => {
      existed = cur !== undefined;
      return cur ?? { uid, videoId, reason: reason.slice(0, 200), at: now };
    },
  );
  if (existed) return 'too_many';
  await updateVideo(store, videoId, v => ({ ...v, reports: v.reports + 1, verified: false }));
  return 'ok';
}
