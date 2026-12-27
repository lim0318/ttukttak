import type { PopularQuery } from './popular';
import type { Result } from './analyze';

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export type AnalyzePayload =
  | { ok: true; fromCache: boolean; stats: { ratingSum: number; ratingCount: number; verified: boolean }; recipe: Record<string, unknown> }
  | { ok: false; code: string };

/** 로그인과 입력을 확인하고 분석 결과를 앱이 저장하는 모양으로 바꾼다. */
export async function handleAnalyze(
  run: (input: { uid: string; videoId: string; cachedOnly?: boolean }) => Promise<Result>,
  uid: string | undefined,
  data: unknown,
): Promise<AnalyzePayload> {
  if (!uid) return { ok: false, code: 'unauthenticated' };
  const videoId = (data as { videoId?: unknown } | null)?.videoId;
  if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId)) return { ok: false, code: 'invalid' };
  const cachedOnly = (data as { cachedOnly?: unknown }).cachedOnly === true;
  const r = await run({ uid, videoId, ...(cachedOnly && { cachedOnly }) });
  if (!r.ok) return { ok: false, code: r.code };
  const { video } = r;
  return {
    ok: true,
    fromCache: r.fromCache,
    stats: { ratingSum: video.ratingSum, ratingCount: video.ratingCount, verified: video.verified },
    recipe: {
      videoId: video.videoId,
      title: video.title,
      channel: video.channel,
      ...(video.channelImage && { channelImage: video.channelImage }),
      ...(video.noEmbed && { noEmbed: true }),
      ...video.recipe,
    },
  };
}

const unauth = { ok: false as const, code: 'unauthenticated' };
const invalid = { ok: false as const, code: 'invalid' };

export async function handleSearch<R extends { ok: boolean }>(
  run: (query: string, uid: string) => Promise<R>,
  uid: string | undefined,
  data: unknown,
): Promise<R | typeof unauth | typeof invalid> {
  if (!uid) return unauth;
  const raw = (data as { query?: unknown } | null)?.query;
  const query = typeof raw === 'string' ? raw.trim() : '';
  if (query.length < 1 || query.length > 60) return invalid;
  return run(query, uid);
}

export async function handleReport(
  run: (input: { uid: string; videoId: string; reason: string }) => Promise<'ok' | 'unknown_video' | 'too_many'>,
  uid: string | undefined,
  data: unknown,
): Promise<{ ok: true } | { ok: false; code: string }> {
  if (!uid) return unauth;
  const { videoId, reason } = (data ?? {}) as { videoId?: unknown; reason?: unknown };
  if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId)) return invalid;
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (!text) return invalid;
  const outcome = await run({ uid, videoId, reason: text });
  return outcome === 'ok' ? { ok: true } : { ok: false, code: outcome };
}

export async function handleSaved(
  run: (input: { uid: string; videoId: string; saved: boolean }) => Promise<'ok' | 'unknown_video'>,
  uid: string | undefined,
  data: unknown,
): Promise<{ ok: true } | { ok: false; code: string }> {
  if (!uid) return unauth;
  const { videoId, saved } = (data ?? {}) as { videoId?: unknown; saved?: unknown };
  if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId) || typeof saved !== 'boolean') return invalid;
  const outcome = await run({ uid, videoId, saved });
  return outcome === 'ok' ? { ok: true } : { ok: false, code: outcome };
}

export async function handleRate(
  run: (input: { uid: string; videoId: string; stars: number }) => Promise<'ok' | 'unknown_video' | 'not_saved'>,
  uid: string | undefined,
  data: unknown,
): Promise<{ ok: true } | { ok: false; code: string }> {
  if (!uid) return unauth;
  const { videoId, stars } = (data ?? {}) as { videoId?: unknown; stars?: unknown };
  if (typeof videoId !== 'string' || !VIDEO_ID.test(videoId)) return invalid;
  if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 0 || stars > 5) return invalid;
  const outcome = await run({ uid, videoId, stars });
  return outcome === 'ok' ? { ok: true } : { ok: false, code: outcome };
}

const SORTS = ['popular', 'rating', 'week', 'month', 'views'] as const;
const word = (v: unknown) => (typeof v === 'string' && v && v.length <= 50 ? v : undefined);

/** 조건 없이 부르는 것은 예전 앱이다(legacy). 새 앱은 조건과 시작 위치를 보낸다. */
export async function handlePopular<T, P extends object>(
  { legacy, page }: { legacy: () => Promise<T>; page: (q: PopularQuery) => Promise<P> },
  uid: string | undefined,
  data: unknown,
): Promise<({ ok: true; items: T } | ({ ok: true } & P)) | { ok: false; code: string }> {
  if (!uid) return unauth;
  if (!data) return { ok: true, items: await legacy() };
  const d = data as Record<string, unknown>;
  const offset = Number.isInteger(d.offset) && (d.offset as number) > 0 ? (d.offset as number) : 0;
  return {
    ok: true,
    ...(await page({
      sort: SORTS.find(s => s === d.sort) ?? 'popular',
      category: word(d.category),
      cuisine: word(d.cuisine),
      query: word(d.query),
      rated4: d.rated4 === true,
      verified: d.verified === true,
      offset,
    })),
  };
}

/** 한 번에 묻는 영상은 100개까지다. */
export async function handleRatings<T>(
  run: (videoIds: string[]) => Promise<T>,
  uid: string | undefined,
  data: unknown,
  images?: (videoIds: string[]) => Promise<Record<string, string>>,
): Promise<{ ok: true; items: T; images?: Record<string, string> } | { ok: false; code: string }> {
  if (!uid) return unauth;
  const ids = (data as { videoIds?: unknown } | null)?.videoIds;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 100 || !ids.every(id => typeof id === 'string' && VIDEO_ID.test(id))) return invalid;
  const [items, pictures] = await Promise.all([run(ids as string[]), images?.(ids as string[])]);
  return { ok: true, items, ...(pictures && { images: pictures }) };
}

type AdminDeps = { admins: string[]; run: (action: string, data: Record<string, unknown>) => Promise<unknown> };

/** 운영자 계정만 쓸 수 있다. whoami 는 누구나 물을 수 있고, 계정 번호와 운영자 여부만 돌려준다. */
export async function handleAdmin(
  { admins, run }: AdminDeps,
  uid: string | undefined,
  data: unknown,
): Promise<{ ok: true; admin: boolean; uid: string } | { ok: true; result: unknown } | { ok: false; code: string }> {
  if (!uid) return unauth;
  const body = (data ?? {}) as Record<string, unknown>;
  const admin = admins.includes(uid);
  if (body.action === 'whoami') return { ok: true, admin, uid };
  if (!admin) return { ok: false, code: 'forbidden' };
  if (typeof body.action !== 'string') return invalid;
  return { ok: true, result: await run(body.action, body) };
}
