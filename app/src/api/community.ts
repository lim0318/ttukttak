import { callPopular, callRate, callSaved, type PopularItem } from './call';

export type { PopularItem };

/** 인기 요리. 실패하면 빈 목록(줄이 안 보일 뿐이다). */
export async function fetchPopular(call: typeof callPopular = callPopular): Promise<PopularItem[]> {
  try {
    const r = await call();
    return r.ok && r.items ? r.items : [];
  } catch {
    return [];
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
