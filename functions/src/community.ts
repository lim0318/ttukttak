import { addPoints } from './popular';
import type { Store } from './store';
import { getVideo, updateVideo, withChannelImage, type ChannelImageFetch } from './videos';

export { popularVideos, type PopularItem } from './popular';

/** 영상을 내 레시피에 담았거나 뺀 것을 센다. 같은 사람이 여러 번 눌러도 한 번만 센다. */
export async function setSaved(
  store: Store,
  { uid, videoId, saved }: { uid: string; videoId: string; saved: boolean },
  now = Date.now(),
): Promise<'ok' | 'unknown_video'> {
  if (!(await getVideo(store, videoId))) return 'unknown_video';
  let changed = false;
  await store.update<{ active: boolean }>(`saves/${videoId}_${uid}`, cur => {
    changed = (cur?.active ?? false) !== saved;
    return { active: saved };
  });
  if (changed) await updateVideo(store, videoId, v => ({
    ...v,
    saves: Math.max(0, v.saves + (saved ? 1 : -1)),
    days: addPoints(v.days, now, saved ? 2 : -2),
  }));
  return 'ok';
}

/** 별점을 준다. 담은 레시피에만 줄 수 있고, 사람마다 영상 하나에 하나만 남는다(다시 주면 바뀐다). */
export async function rateVideo(
  store: Store,
  { uid, videoId, stars }: { uid: string; videoId: string; stars: number },
  now = Date.now(),
): Promise<'ok' | 'unknown_video' | 'not_saved'> {
  if (!(await getVideo(store, videoId))) return 'unknown_video';
  if (!(await store.get<{ active: boolean }>(`saves/${videoId}_${uid}`))?.active) return 'not_saved';
  let before = 0;
  await store.update<{ stars: number }>(`ratings/${videoId}_${uid}`, cur => {
    before = cur?.stars ?? 0;
    return { stars };
  });
  await updateVideo(store, videoId, v => ({
    ...v,
    ratingSum: v.ratingSum - before + stars,
    ratingCount: v.ratingCount + (before ? 0 : 1),
    ...(!before && { days: addPoints(v.days, now, 1) }),
  }));
  return 'ok';
}

export type Rating = { avg: number; count: number };

/** 영상들의 전체 평점. 내 레시피 카드에 쓴다. 평가가 없는 영상은 넣지 않는다. */
export async function videoRatings(store: Store, videoIds: string[]): Promise<Record<string, Rating>> {
  const videos = await Promise.all([...new Set(videoIds)].map(id => getVideo(store, id)));
  const items: Record<string, Rating> = {};
  for (const v of videos) {
    if (v?.ratingCount) items[v.videoId] = { avg: Math.round((v.ratingSum / v.ratingCount) * 10) / 10, count: v.ratingCount };
  }
  return items;
}

/** 영상들의 채널 그림. 아직 없는 것은 이때 받는다. */
export async function channelImages(store: Store, videoIds: string[], fetchImage: ChannelImageFetch, now: number): Promise<Record<string, string>> {
  const images: Record<string, string> = {};
  await Promise.all(
    [...new Set(videoIds)].map(async id => {
      const video = await getVideo(store, id);
      const url = video && (await withChannelImage(store, video, fetchImage, now)).channelImage;
      if (url) images[id] = url;
    }),
  );
  return images;
}
