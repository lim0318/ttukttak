import type { Store } from './store';
import { dayKey } from './usage';
import { getVideo, updateVideo } from './videos';

/** 서로 다른 사람이 이만큼 신고하면 확인됨 표시를 내려 인기 요리에서 뺀다. */
const HIDE_AT = 2;

/** 레시피가 이상하다는 신고를 저장한다. 운영자는 운영 화면에서 사유를 본다. */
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
  let hidden = false;
  await updateVideo(store, videoId, v => {
    const fresh = !v.reporters?.includes(uid);
    const reports = v.reports + (fresh ? 1 : 0);
    hidden = v.verified && reports >= HIDE_AT;
    return { ...v, reports, reporters: fresh ? [...(v.reporters ?? []), uid] : v.reporters, verified: hidden ? false : v.verified };
  });
  if (hidden) await store.delete('cache/popular');
  return 'ok';
}
