import type { Store } from './store';
import { dayKey } from './usage';
import { updateVideo, getVideo } from './videos';

const PAGE = 500;

/** 한 사람의 문서를 모두 읽어 하나씩 지운다. 500개가 넘으면 다시 읽는다. */
async function each<T>(store: Store, collection: string, uid: string, path: (doc: T) => string, undo: (doc: T) => Promise<unknown> = async () => {}) {
  for (;;) {
    const docs = await store.where<T>(collection, 'uid', uid, PAGE);
    for (const doc of docs) {
      await undo(doc);
      await store.delete(path(doc));
    }
    if (docs.length < PAGE) return;
  }
}

/**
 * 계정을 지울 때 서버에 있는 그 사람의 것을 모두 지운다(담기, 별점, 후기, 프로필, 신고).
 * 하루 사용 횟수(usage, searchUsage)는 비용 한도용이라 남긴다.
 */
export async function deleteAccountData(store: Store, uid: string): Promise<void> {
  type Mine = { videoId: string };
  const change = async (videoId: string, fn: Parameters<typeof updateVideo>[2]) => {
    if (await getVideo(store, videoId)) await updateVideo(store, videoId, fn);
  };
  await each<Mine & { stars: number }>(store, 'ratings', uid, d => `ratings/${d.videoId}_${uid}`, async d => {
    if (d.stars) await change(d.videoId, v => ({ ...v, ratingSum: v.ratingSum - d.stars, ratingCount: v.ratingCount - 1 }));
  });
  await each<Mine & { active: boolean }>(store, 'saves', uid, d => `saves/${d.videoId}_${uid}`, async d => {
    if (d.active) await change(d.videoId, v => ({ ...v, saves: Math.max(0, v.saves - 1) }));
  });
  await each<{ id: string }>(store, 'reviews', uid, d => `reviews/${uid}_${d.id}`);
  await each<Mine & { at: number }>(store, 'reports', uid, d => `reports/${d.videoId}_${uid}_${dayKey(d.at)}`, d =>
    change(d.videoId, v => ({ ...v, reporters: v.reporters?.filter(u => u !== uid) ?? [] })),
  );
  await store.delete(`profiles/${uid}`);
}
