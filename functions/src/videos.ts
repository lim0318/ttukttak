import { config } from './config';
import type { Analysis } from './shared/recipe';
import type { Store } from './store';

export type VideoRecipe = Omit<Analysis, 'isCooking'>;

export type VideoDoc = {
  videoId: string;
  status: 'ok' | 'not_cooking';
  recipe?: VideoRecipe;
  title: string;
  channel: string;
  noEmbed?: boolean;
  /** 채널의 동그란 그림 주소(없으면 '')와 받은 시각. 30일이 지나면 새로 받는다. */
  channelImage?: string;
  imageAt?: number;
  promptVersion: string;
  model: string;
  createdAt: number;
  /** 제목·채널명을 마지막으로 받은 시각. 30일이 지나면 새로 받는다. */
  metaAt: number;
  verified: boolean;
  ratingSum: number;
  ratingCount: number;
  saves: number;
  reports: number;
  /** 신고한 사람. 같은 사람은 한 번만 센다. 확인됨으로 표시하면 비운다. */
  reporters?: string[];
  /** 유튜브 조회수와 받은 시각. 인기 순위에 쓴다. */
  views?: number;
  viewsAt?: number;
  /** 날짜(한국 시간)별 점수. 담기 2, 첫 평가 1. 최근 31일만 남긴다. */
  days?: Record<string, number>;
};

export function newVideo(input: {
  videoId: string;
  status: VideoDoc['status'];
  recipe?: VideoRecipe;
  title: string;
  channel: string;
  noEmbed?: boolean;
  now: number;
}): VideoDoc {
  const { now, recipe, noEmbed, ...rest } = input;
  return {
    ...rest,
    ...(recipe && { recipe }),
    ...(noEmbed && { noEmbed }),
    promptVersion: config.promptVersion,
    model: config.model,
    createdAt: now,
    metaAt: now,
    verified: false,
    ratingSum: 0,
    ratingCount: 0,
    saves: 0,
    reports: 0,
  };
}

const videoPath = (videoId: string) => `videos/${videoId}`;
const lockPath = (videoId: string) => `locks/${videoId}`;

export const getVideo = (store: Store, videoId: string) => store.get<VideoDoc>(videoPath(videoId));
export const updateVideo = (store: Store, videoId: string, fn: (cur: VideoDoc) => VideoDoc) =>
  store.update<VideoDoc>(videoPath(videoId), cur => fn(cur as VideoDoc));
export const putVideo = (store: Store, doc: VideoDoc) => store.set(videoPath(doc.videoId), doc);

const IMAGE_TTL_MS = 30 * 86_400_000;
export type ChannelImageFetch = (videoId: string) => Promise<string | undefined>;

/** 채널 그림이 없거나 오래됐으면 받아서 저장한다. 못 받으면 가진 그대로 돌려준다. */
export async function withChannelImage(store: Store, video: VideoDoc, fetchImage: ChannelImageFetch, now: number): Promise<VideoDoc> {
  if (video.status !== 'ok' || (video.imageAt !== undefined && now - video.imageAt < IMAGE_TTL_MS)) return video;
  const channelImage = await fetchImage(video.videoId);
  if (channelImage === undefined) return video;
  return updateVideo(store, video.videoId, cur => ({ ...cur, channelImage, imageAt: now }));
}

type Lock = { owner: string; expiresAt: number; failed?: { code: string; at: number } };

/** 같은 영상을 한 번에 한 요청만 분석하게 한다. 만료된 잠금은 이어받는다. */
export async function acquireLock(store: Store, videoId: string, owner: string, now: number): Promise<boolean> {
  const next = await store.update<Lock>(lockPath(videoId), cur =>
    cur && cur.owner !== owner && cur.owner !== '' && cur.expiresAt > now ? cur : { owner, expiresAt: now + config.lockTtlMs },
  );
  return next.owner === owner;
}

/** 잠금을 풀고, 분석이 실패했으면 이유를 남겨 기다리는 요청이 바로 알 수 있게 한다. */
export async function releaseLock(
  store: Store,
  videoId: string,
  owner: string,
  failed?: { code: string; at: number },
): Promise<void> {
  await store.update<Lock>(lockPath(videoId), cur =>
    cur?.owner === owner ? { owner: '', expiresAt: 0, ...(failed && { failed }) } : (cur ?? { owner: '', expiresAt: 0 }),
  );
}

/** 다른 요청이 분석하는 동안 기다린다. 영상이 저장되면 그것을, 그 요청이 실패하면 그 이유를 돌려준다. */
export async function waitForResult(
  store: Store,
  videoId: string,
  { until, pollMs, now, sleep }: { until: number; pollMs: number; now: () => number; sleep: (ms: number) => Promise<void> },
): Promise<{ video: VideoDoc } | { failed: string } | undefined> {
  const since = now();
  while (now() < until) {
    const video = await getVideo(store, videoId);
    if (video) return { video };
    const lock = await store.get<Lock>(lockPath(videoId));
    if (lock?.failed && lock.failed.at >= since) return { failed: lock.failed.code };
    await sleep(pollMs);
  }
  const video = await getVideo(store, videoId);
  return video ? { video } : undefined;
}
