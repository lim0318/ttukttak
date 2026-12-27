import { categoryOf } from './shared/category';
import type { Store } from './store';
import { getVideo, updateVideo, withChannelImage, type ChannelImageFetch, type VideoDoc } from './videos';

export type PopularItem = { videoId: string; title: string; channel: string; channelImage?: string; ratingAvg: number; ratingCount: number; saves: number; verified: boolean; category?: string; cuisine?: string; views?: number };
export type PopularSort = 'popular' | 'rating' | 'week' | 'month' | 'views';
export type PopularQuery = { sort?: PopularSort; category?: string; cuisine?: string; rated4?: boolean; verified?: boolean; query?: string; offset?: number };
export type PopularPage = { items: PopularItem[]; total: number; next: number | null; cuisines: string[] };
export type ViewsFetch = (videoIds: string[]) => Promise<Record<string, number> | undefined>;
export type PopularDeps = { image?: ChannelImageFetch; views?: ViewsFetch };

/** 순위를 매기는 데 쓰는 점수까지 담은 캐시 한 줄. s 인기, r 평점, w 이번 주, m 이번 달. */
type Ranked = PopularItem & { s: number; r: number; w: number; m: number };

export const PAGE_SIZE = 20;
const LEGACY_SIZE = 50;
const CACHE_TTL_MS = 3600_000;
const CACHE_VERSION = 6;
/** 문서 하나는 1MB 까지라 목록을 나눠 담는다. */
const SHARD = 1000;
const SCAN = 50_000;
const VIEWS_TTL_MS = 30 * 86_400_000;

export const DAYS_KEPT = 31;
export const dayOf = (at: number) => new Date(at + 9 * 3600_000).toISOString().slice(0, 10);

/** 오늘 점수를 더하고 31일이 지난 날은 버린다. */
export function addPoints(days: Record<string, number> | undefined, now: number, points: number): Record<string, number> {
  const from = dayOf(now - (DAYS_KEPT - 1) * 86_400_000);
  const kept = Object.fromEntries(Object.entries(days ?? {}).filter(([d]) => d >= from));
  kept[dayOf(now)] = (kept[dayOf(now)] ?? 0) + points;
  return kept;
}

const since = (v: VideoDoc, now: number, length: number) => {
  const from = dayOf(now - (length - 1) * 86_400_000);
  return Math.max(0, Object.entries(v.days ?? {}).reduce((sum, [d, n]) => (d >= from ? sum + n : sum), 0));
};

// 별점이 적을 때는 가운데(4점) 쪽으로 당긴다.
const pulled = (v: VideoDoc) => (v.ratingSum + 4 * 2) / (v.ratingCount + 2);

const rank = (v: VideoDoc, now: number): Ranked => ({
  videoId: v.videoId,
  title: v.recipe?.dishName || v.title,
  channel: v.channel,
  ...(v.channelImage && { channelImage: v.channelImage }),
  ratingAvg: v.ratingCount ? Math.round((v.ratingSum / v.ratingCount) * 10) / 10 : 0,
  ratingCount: v.ratingCount,
  saves: v.saves,
  verified: v.verified,
  ...(v.views !== undefined && { views: v.views }),
  ...(v.recipe?.category !== undefined && { category: v.recipe.category }),
  ...(v.recipe?.cuisine !== undefined && { cuisine: v.recipe.cuisine }),
  s: pulled(v) * 10 + v.saves * 2 + (v.verified ? 5 : 0) + Math.log10((v.views ?? 0) + 1) * 3,
  r: v.ratingCount ? pulled(v) : 0,
  w: since(v, now, 7),
  m: since(v, now, 30),
});

/** 조회수가 없거나 30일이 지난 영상만 50개씩 묻는다. 못 받으면 가진 것으로 매긴다. */
async function refreshViews(store: Store, videos: VideoDoc[], fetchViews: ViewsFetch, now: number): Promise<void> {
  const old = videos.filter(v => v.viewsAt === undefined || now - v.viewsAt >= VIEWS_TTL_MS);
  for (let n = 0; n < old.length; n += 50) {
    const group = old.slice(n, n + 50);
    const found = await fetchViews(group.map(v => v.videoId));
    if (!found) return;
    await Promise.all(
      group.map(v => {
        v.views = found[v.videoId] ?? 0;
        v.viewsAt = now;
        return updateVideo(store, v.videoId, cur => ({ ...cur, views: v.views, viewsAt: now }));
      }),
    );
  }
}

/** 확인되고 신고가 적은 요리 전부. 한 시간 동안 같은 목록을 쓴다. */
async function rankedList(store: Store, now: number, fetchViews?: ViewsFetch): Promise<Ranked[]> {
  const head = await store.get<{ at: number; v?: number; shards?: number }>('cache/popular');
  if (head && head.v === CACHE_VERSION && now - head.at < CACHE_TTL_MS) {
    const parts = await Promise.all(Array.from({ length: head.shards ?? 0 }, (_, n) => store.get<{ items: Ranked[] }>(`cache/popular_${n}`)));
    return parts.flatMap(p => p?.items ?? []);
  }
  const videos = (await store.list<VideoDoc>('videos', SCAN)).filter(v => v.status === 'ok' && v.verified && v.reports < 3);
  if (fetchViews) await refreshViews(store, videos, fetchViews, now);
  const items = videos.map(v => rank(v, now)).sort((a, b) => b.s - a.s || a.videoId.localeCompare(b.videoId));
  const shards = Math.ceil(items.length / SHARD);
  await Promise.all(Array.from({ length: shards }, (_, n) => store.set(`cache/popular_${n}`, { items: items.slice(n * SHARD, (n + 1) * SHARD) })));
  await store.set('cache/popular', { at: now, v: CACHE_VERSION, shards });
  return items;
}

/** 보낼 것만 채널 그림을 채우고 순위 점수는 뺀다. */
function finish(store: Store, page: Ranked[], now: number, fetchImage?: ChannelImageFetch): Promise<PopularItem[]> {
  return Promise.all(
    page.map(async ({ s: _s, r: _r, w: _w, m: _m, ...item }) => {
      if (item.channelImage || !fetchImage) return item;
      const video = await getVideo(store, item.videoId);
      const channelImage = video && (await withChannelImage(store, video, fetchImage, now)).channelImage;
      return channelImage ? { ...item, channelImage } : item;
    }),
  );
}

const KEY = { popular: 's', rating: 'r', week: 'w', month: 'm', views: 'views' } as const;
const squash = (s: string) => s.replace(/\s/g, '').toLowerCase();

/** 인기 요리 20개. 거르기와 순서 바꾸기를 전체 목록에서 한다. */
export async function popularPage(store: Store, now: number, q: PopularQuery, deps: PopularDeps = {}): Promise<PopularPage> {
  const all = await rankedList(store, now, deps.views);
  const words = squash(q.query ?? '');
  const kept = all.filter(
    i =>
      (!q.category || categoryOf({ category: i.category, dishName: i.title }) === q.category) &&
      (!q.cuisine || i.cuisine === q.cuisine) &&
      (!q.rated4 || (i.ratingCount > 0 && i.ratingAvg >= 4)) &&
      (!q.verified || i.verified) &&
      (!words || squash(i.title).includes(words)),
  );
  const key = KEY[q.sort ?? 'popular'];
  // 목록은 이미 인기순이라 같은 값끼리는 인기순이 남는다.
  if (key !== 's') kept.sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0));
  const offset = q.offset ?? 0;
  const end = offset + PAGE_SIZE;
  return {
    items: await finish(store, kept.slice(offset, end), now, deps.image),
    total: kept.length,
    next: end < kept.length ? end : null,
    cuisines: [...new Set(all.flatMap(i => i.cuisine ?? []))],
  };
}

/** 예전 앱은 조건 없이 물어 상위 50개를 받는다. */
export async function popularVideos(store: Store, now: number, fetchImage?: ChannelImageFetch, fetchViews?: ViewsFetch): Promise<PopularItem[]> {
  return finish(store, (await rankedList(store, now, fetchViews)).slice(0, LEGACY_SIZE), now, fetchImage);
}
