import { isKnownIngredient } from './normalize';
import { dayKey } from './usage';
import type { Store } from './store';
import { validateAnalysis } from './shared/recipe';
import { getVideo, putVideo, updateVideo, type VideoDoc } from './videos';

const SCAN = 500;
const score = (v: VideoDoc) => ((v.ratingSum + 8) / (v.ratingCount + 2)) * 10 + v.saves * 2;

export type QueueItem = {
  videoId: string;
  title: string;
  channel: string;
  verified: boolean;
  reports: number;
  ratingAvg: number;
  ratingCount: number;
  saves: number;
};

const toItem = (v: VideoDoc): QueueItem => ({
  videoId: v.videoId,
  title: v.recipe?.dishName || v.title,
  channel: v.channel,
  verified: v.verified,
  reports: v.reports,
  ratingAvg: v.ratingCount ? Math.round((v.ratingSum / v.ratingCount) * 10) / 10 : 0,
  ratingCount: v.ratingCount,
  saves: v.saves,
});

/** 확인 대기 목록: 아직 확인하지 않은 요리 영상. 신고된 것이 먼저, 그다음 별점·담은 수가 높은 순. */
export async function adminQueue(store: Store): Promise<QueueItem[]> {
  const all = await store.list<VideoDoc>('videos', SCAN);
  return all
    .filter(v => v.status === 'ok' && !v.verified)
    .sort((a, b) => (b.reports > 0 ? 1 : 0) - (a.reports > 0 ? 1 : 0) || score(b) - score(a))
    .map(toItem);
}

/** 한 영상의 레시피와 받은 신고 사유 */
export async function adminDetail(store: Store, videoId: string) {
  const v = await getVideo(store, videoId);
  if (!v) return undefined;
  const reports = (await store.list<{ videoId: string; reason: string; at: number }>('reports', 500))
    .filter(r => r.videoId === videoId)
    .sort((a, b) => b.at - a.at)
    .map(r => r.reason);
  return { ...toItem(v), recipe: v.recipe, reports: reports, reportCount: v.reports };
}

export async function adminVerify(store: Store, videoId: string, verified: boolean): Promise<boolean> {
  if (!(await getVideo(store, videoId))) return false;
  await updateVideo(store, videoId, v => ({ ...v, verified, ...(verified && { reports: 0 }) }));
  await store.delete('cache/popular');
  return true;
}

/** 서버의 공유 레시피를 고친다. 올바른 모양일 때만 저장한다. */
export async function adminEdit(
  store: Store,
  videoId: string,
  patch: Record<string, unknown>,
): Promise<'ok' | 'unknown_video' | 'invalid'> {
  const v = await getVideo(store, videoId);
  if (!v?.recipe) return 'unknown_video';
  const { dishName, cuisine, category, ingredients, steps } = patch;
  const merged = {
    ...v.recipe,
    ...(typeof dishName === 'string' && { dishName }),
    ...(typeof cuisine === 'string' && { cuisine }),
    ...(typeof category === 'string' && { category }),
    ...(ingredients !== undefined && { ingredients }),
    ...(steps !== undefined && { steps }),
  };
  const checked = validateAnalysis({ isCooking: true, ...merged });
  if (!checked.ok) return 'invalid';
  const { isCooking: _c, ...recipe } = checked.value;
  await putVideo(store, { ...v, recipe });
  await store.delete('cache/popular');
  return 'ok';
}

export async function adminRemove(store: Store, videoId: string): Promise<boolean> {
  if (!(await getVideo(store, videoId))) return false;
  await store.delete(`videos/${videoId}`);
  await store.delete('cache/popular');
  return true;
}

/** 지출, 저장된 영상 수, 사전에 없는 재료 */
export async function adminStats(store: Store, now: number) {
  const day = await store.get<{ krw: number }>(`spend/day_${dayKey(now)}`);
  const month = await store.get<{ krw: number }>(`spend/month_${new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 7)}`);
  const all = await store.list<VideoDoc>('videos', SCAN);
  const unknown = new Map<string, number>();
  for (const v of all)
    for (const i of v.recipe?.ingredients ?? [])
      if (!isKnownIngredient(i.name)) unknown.set(i.name, (unknown.get(i.name) ?? 0) + 1);
  return {
    dayKrw: Math.round(day?.krw ?? 0),
    monthKrw: Math.round(month?.krw ?? 0),
    videos: all.length,
    saves: all.reduce((n, v) => n + v.saves, 0),
    unknownIngredients: [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([name]) => name),
  };
}
