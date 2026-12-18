import type { Deps } from '../analyze';

/** 유튜브 oEmbed 로 공개 여부와 제목·채널명을 확인한다. 401 은 올린 사람이 퍼가기를 막은 영상이다. */
export const oembedFetch =
  (fetchFn: typeof fetch = fetch): Deps['oembed'] =>
  async videoId => {
    const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    const res = await fetchFn(`https://www.youtube.com/oembed?url=${watch}&format=json`, { signal: AbortSignal.timeout(10_000) });
    if (res.status === 401) return { status: 'no_embed' };
    if (res.status === 403 || res.status === 404) return { status: 'not_public' };
    if (!res.ok) return { status: 'error' };
    const body = (await res.json()) as { title?: string; author_name?: string };
    return { status: 'ok', title: body.title ?? '', channel: body.author_name ?? '' };
  };
