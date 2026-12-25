import { callPopular, callRate, callRatings, callSaved, type PopularItem, type PopularQuery, type PopularSort } from './call';

export type { PopularItem, PopularQuery, PopularSort };

export type PopularPage = { items: PopularItem[]; total: number; next: number | null; cuisines: string[] };

/** 인기 요리 한 묶음. 실패하면 null 이다("아직 없어요"와 구별한다). */
export async function fetchPopular(query: PopularQuery = {}, call: typeof callPopular = callPopular): Promise<PopularPage | null> {
  try {
    const r = await call(query);
    return r.ok && r.items ? { items: r.items, total: r.total ?? r.items.length, next: r.next ?? null, cuisines: r.cuisines ?? [] } : null;
  } catch {
    return null;
  }
}

export type ServerRating = { ratingAvg: number; ratingCount: number; channelImage?: string };

/** 영상들의 전체 평점과 채널 그림. 서버는 한 번에 100개까지 받는다. 실패하면 null 이다. */
export async function fetchRatings(videoIds: string[], call: typeof callRatings = callRatings): Promise<Record<string, ServerRating> | null> {
  const found: Record<string, ServerRating> = {};
  try {
    for (let n = 0; n < videoIds.length; n += 100) {
      const r = await call(videoIds.slice(n, n + 100));
      if (!r.ok || !r.items) return null;
      for (const [id, { avg, count }] of Object.entries(r.items)) found[id] = { ratingAvg: avg, ratingCount: count };
      // 평가가 없어도 채널 그림은 온다. 평가 수 0 이면 카드는 내가 남긴 것을 보여 준다.
      for (const [id, channelImage] of Object.entries(r.images ?? {})) found[id] = { ...(found[id] ?? { ratingAvg: 0, ratingCount: 0 }), channelImage };
    }
    return found;
  } catch {
    return null;
  }
}

/** 담았거나 뺐다고 서버에 알린다. 실패해도 폰의 레시피는 그대로다. */
export async function markSaved(videoId: string, saved: boolean, call: typeof callSaved = callSaved): Promise<void> {
  try {
    await call(videoId, saved);
  } catch {}
}

/** 내 별점을 서버에 올린다. 담은 레시피에만 받아 주므로 먼저 담았다고 알린다. */
export async function sendRating(
  videoId: string,
  stars: number,
  deps: { saved: typeof callSaved; rate: typeof callRate } = { saved: callSaved, rate: callRate },
): Promise<void> {
  const rounded = Math.min(5, Math.max(1, Math.round(stars)));
  try {
    await deps.saved(videoId, true);
    await deps.rate(videoId, rounded);
  } catch {}
}
