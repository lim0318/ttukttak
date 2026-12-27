import { callPopular, callRate, callRatings, callReviews, callSaved, type PopularItem, type PopularQuery, type PopularSort } from './call';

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

/**
 * 내 별점을 서버에 올린다. 0 이면 거둔다. 담은 레시피에만 받아 주므로 먼저 담았다고 알린다.
 * 다시 보낼 필요가 없으면 true, 못 보냈으면 false 다.
 */
export async function sendRating(
  videoId: string,
  stars: number,
  deps: { saved: typeof callSaved; rate: typeof callRate } = { saved: callSaved, rate: callRate },
): Promise<boolean> {
  const rounded = stars && Math.min(5, Math.max(1, Math.round(stars)));
  try {
    if (rounded) await deps.saved(videoId, true);
    const r = await deps.rate(videoId, rounded);
    // 서버에 없는 영상(직접 만든 것 등)은 다시 보내도 같다.
    return r.ok || r.code === 'unknown_video';
  } catch {
    return false;
  }
}

export type PublicReview = { id: string; uid: string; videoId: string; stars: number; text: string; createdAt: number };
export type NamedReview = PublicReview & { name: string };
export type DishReview = PublicReview & { dish: string };

/** 보냈거나 다시 보내도 같을 거절이면 true */
const settled = async (data: Parameters<typeof callReviews>[0]): Promise<boolean> => {
  try {
    const r = await callReviews(data);
    return r.ok || r.code === 'unknown_video' || r.code === 'invalid' || r.code === 'too_young';
  } catch {
    return false;
  }
};

/** 후기를 올린다. stars 가 0 이면 내린다. */
export const sendReview = (r: { id: string; videoId: string; stars: number; text: string; createdAt: number }) =>
  settled(r.stars ? { action: 'put', ...r, text: r.text.slice(0, 500) } : { action: 'remove', id: r.id });

export const sendProfile = (p: { name: string; gender: string; birth: string }) =>
  settled({ action: 'profile', name: p.name, ...(p.gender && { gender: p.gender }), ...(p.birth && { birth: p.birth }) });

export const reportReview = (uid: string, id: string) => settled({ action: 'report', uid, id });

/** 실패하면 null 이다("아직 없어요"와 구별한다). */
export async function fetchVideoReviews(videoId: string): Promise<NamedReview[] | null> {
  try {
    const r = await callReviews<{ ok: boolean; items?: NamedReview[] }>({ action: 'video', videoId });
    return r.ok ? (r.items ?? []) : null;
  } catch {
    return null;
  }
}

export async function fetchUserReviews(uid: string): Promise<{ name: string; items: DishReview[] } | null> {
  try {
    const r = await callReviews<{ ok: boolean; name?: string; items?: DishReview[] }>({ action: 'user', uid });
    return r.ok ? { name: r.name ?? '', items: r.items ?? [] } : null;
  } catch {
    return null;
  }
}
