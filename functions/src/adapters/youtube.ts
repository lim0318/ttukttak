import type { SearchItem } from '../search';

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

type Reply = {
  error?: { errors?: { reason?: string }[] };
  items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; thumbnails?: { medium?: { url?: string } } } }[];
};

/** YouTube Data API 검색. 한도를 넘으면 code 'quota' 오류를 던진다. */
export const youtubeSearch =
  (apiKey: string, fetchFn: typeof fetch = fetch) =>
  async (query: string): Promise<SearchItem[]> => {
    const params = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      // 몇 개를 받든 검색 한도는 한 번이라 최대로 받는다.
      maxResults: '50',
      videoEmbeddable: 'true',
      regionCode: 'KR',
      relevanceLanguage: 'ko',
      q: `${query} 레시피`,
      key: apiKey,
    });
    const res = await fetchFn(`https://www.googleapis.com/youtube/v3/search?${params}`, { signal: AbortSignal.timeout(10_000) });
    const body = (await res.json()) as Reply;
    if (res.status === 403 && body.error?.errors?.some(e => e.reason === 'quotaExceeded' || e.reason === 'rateLimitExceeded'))
      throw Object.assign(new Error('quota'), { code: 'quota' });
    if (!res.ok) throw Object.assign(new Error(`youtube ${res.status}`), { code: 'upstream' });
    return (body.items ?? []).flatMap(i =>
      i.id?.videoId
        ? [{ videoId: i.id.videoId, title: decode(i.snippet?.title ?? ''), channel: decode(i.snippet?.channelTitle ?? ''), thumb: i.snippet?.thumbnails?.medium?.url ?? '' }]
        : [],
    );
  };

/** 영상을 올린 채널의 동그란 그림 주소. 그림이 없으면 '', 묻지 못했으면 undefined(다음에 다시 묻는다). */
export const youtubeChannelImage =
  (apiKey: string, fetchFn: typeof fetch = fetch) =>
  async (videoId: string): Promise<string | undefined> => {
    const get = async (path: string, id: string) => {
      const params = new URLSearchParams({ part: 'snippet', id, key: apiKey });
      const res = await fetchFn(`https://www.googleapis.com/youtube/v3/${path}?${params}`, { signal: AbortSignal.timeout(5_000) });
      if (!res.ok) throw new Error(`youtube ${res.status}`);
      return (await res.json()) as { items?: { snippet?: { channelId?: string; thumbnails?: { medium?: { url?: string } } } }[] };
    };
    try {
      const channelId = (await get('videos', videoId)).items?.[0]?.snippet?.channelId;
      if (!channelId) return '';
      return (await get('channels', channelId)).items?.[0]?.snippet?.thumbnails?.medium?.url ?? '';
    } catch {
      return undefined;
    }
  };

/** 영상들의 조회수. 한 번에 50개까지다. 묻지 못했으면 undefined(다음에 다시 묻는다). */
export const youtubeViews =
  (apiKey: string, fetchFn: typeof fetch = fetch) =>
  async (videoIds: string[]): Promise<Record<string, number> | undefined> => {
    try {
      const params = new URLSearchParams({ part: 'statistics', id: videoIds.join(','), key: apiKey });
      const res = await fetchFn(`https://www.googleapis.com/youtube/v3/videos?${params}`, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return undefined;
      const body = (await res.json()) as { items?: { id?: string; statistics?: { viewCount?: string } }[] };
      return Object.fromEntries((body.items ?? []).flatMap(i => (i.id ? [[i.id, Number(i.statistics?.viewCount ?? 0)]] : [])));
    } catch {
      return undefined;
    }
  };

/** "PT1H2M3S" 같은 ISO 8601 길이를 초로 바꾼다. 읽지 못하면 undefined. */
export function parseIsoDuration(text: string): number | undefined {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text);
  if (!m) return undefined;
  const [d, h, min, s] = m.slice(1).map(x => Number(x ?? 0));
  return d * 86400 + h * 3600 + min * 60 + s;
}

/** 영상 길이(초). 가져오지 못하면 undefined 로 두고 호출한 쪽이 알아서 한다. */
export const youtubeDuration =
  (apiKey: string, fetchFn: typeof fetch = fetch) =>
  async (videoId: string): Promise<number | undefined> => {
    try {
      const params = new URLSearchParams({ part: 'contentDetails', id: videoId, key: apiKey });
      const res = await fetchFn(`https://www.googleapis.com/youtube/v3/videos?${params}`, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return undefined;
      const body = (await res.json()) as { items?: { contentDetails?: { duration?: string } }[] };
      const text = body.items?.[0]?.contentDetails?.duration;
      return text ? parseIsoDuration(text) : undefined;
    } catch {
      return undefined;
    }
  };
