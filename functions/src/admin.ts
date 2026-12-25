import { mostlyNoAmount } from './amounts';
import { isKnownIngredient } from './normalize';
import { parseVideoId } from './shared/youtube';
import { dayKey } from './usage';
import type { Store } from './store';
import { clampTimes, cleanRecipe, type OembedResult } from './analyze';
import { withSeconds } from './clock';
import { config } from './config';
import { validateAnalysis } from './shared/recipe';
import { getVideo, newVideo, putVideo, updateVideo, type VideoDoc } from './videos';

const SCAN = 20_000;
const score = (v: VideoDoc) => ((v.ratingSum + 8) / (v.ratingCount + 2)) * 10 + v.saves * 2;

export type QueueItem = {
  videoId: string;
  title: string;
  channel: string;
  verified: boolean;
  reports: number;
  ratingAvg: number;
  ratingCount: number;
  saves: number;
};

const toItem = (v: VideoDoc): QueueItem => ({
  videoId: v.videoId,
  title: v.recipe?.dishName || v.title,
  channel: v.channel,
  verified: v.verified,
  reports: v.reports,
  ratingAvg: v.ratingCount ? Math.round((v.ratingSum / v.ratingCount) * 10) / 10 : 0,
  ratingCount: v.ratingCount,
  saves: v.saves,
});

/** 운영 목록: 요리 영상 전체. 확인 전인 것이 먼저, 그 안에서 신고된 것이 먼저, 그다음 별점·담은 수가 높은 순. */
export async function adminQueue(store: Store): Promise<QueueItem[]> {
  const all = await store.list<VideoDoc>('videos', SCAN);
  return all
    .filter(v => v.status === 'ok')
    .sort((a, b) => Number(a.verified) - Number(b.verified) || (b.reports > 0 ? 1 : 0) - (a.reports > 0 ? 1 : 0) || score(b) - score(a))
    .map(toItem);
}

/** 한 영상의 레시피와 받은 신고 사유 */
export async function adminDetail(store: Store, videoId: string) {
  const v = await getVideo(store, videoId);
  if (!v) return undefined;
  const reports = (await store.list<{ videoId: string; reason: string; at: number }>('reports', SCAN))
    .filter(r => r.videoId === videoId)
    .sort((a, b) => b.at - a.at)
    .map(r => r.reason);
  return { ...toItem(v), recipe: v.recipe, reports: reports, reportCount: v.reports };
}

/**
 * 분석 알고리즘을 나중에 고치는 데 쓰려고, Gemini 가 처음 낸 결과와 운영자가 확인·수정한 결과를 영상마다 모아 둔다.
 * original: 처음 결과(고치기 전), final: 지금 결과, editCount: 고친 횟수(0이면 고치지 않고 그대로 확인함).
 * 영상을 다시 분석하면(createdAt 이 다르면) 새 영상으로 보고 처음부터 다시 모은다.
 */
export type Correction = {
  videoId: string;
  title: string;
  promptVersion: string;
  model: string;
  videoCreatedAt: number;
  original: NonNullable<VideoDoc['recipe']>;
  final: NonNullable<VideoDoc['recipe']>;
  editCount: number;
  firstEditAt?: number;
  lastEditAt?: number;
  verifiedAt?: number;
};

async function recordCorrection(store: Store, v: VideoDoc, recipe: NonNullable<VideoDoc['recipe']>, now: number, kind: 'edit' | 'verify') {
  await store.update<Correction>(`corrections/${v.videoId}`, cur => {
    const same = cur && cur.videoCreatedAt === v.createdAt ? cur : undefined;
    return {
      videoId: v.videoId,
      title: v.title,
      promptVersion: v.promptVersion,
      model: v.model,
      videoCreatedAt: v.createdAt,
      original: same?.original ?? v.recipe ?? recipe,
      final: recipe,
      editCount: (same?.editCount ?? 0) + (kind === 'edit' ? 1 : 0),
      ...(kind === 'edit' ? { firstEditAt: same?.firstEditAt ?? now, lastEditAt: now } : { ...(same?.firstEditAt !== undefined && { firstEditAt: same.firstEditAt }), ...(same?.lastEditAt !== undefined && { lastEditAt: same.lastEditAt }) }),
      ...(kind === 'verify' ? { verifiedAt: now } : same?.verifiedAt !== undefined ? { verifiedAt: same.verifiedAt } : {}),
    };
  });
}

/** 모아 둔 교정 자료 전부(운영자만). 분석 정확도를 재거나 규칙을 고칠 때 쓴다. */
export const adminCorrections = (store: Store) => store.list<Correction>('corrections', 1000);

export async function adminVerify(store: Store, videoId: string, verified: boolean, now = Date.now()): Promise<boolean> {
  const before = await getVideo(store, videoId);
  if (!before) return false;
  if (verified && before.recipe) await recordCorrection(store, before, before.recipe, now, 'verify');
  await updateVideo(store, videoId, v => ({ ...v, verified, ...(verified && { reports: 0, reporters: [] }) }));
  await store.delete('cache/popular');
  return true;
}

/** 서버의 공유 레시피를 고친다. 올바른 모양일 때만 저장한다. */
export async function adminEdit(
  store: Store,
  videoId: string,
  patch: Record<string, unknown>,
  now = Date.now(),
): Promise<'ok' | 'unknown_video' | 'invalid'> {
  const v = await getVideo(store, videoId);
  if (!v?.recipe) return 'unknown_video';
  const { dishName, cuisine, category, ingredients, steps } = patch;
  const merged = {
    ...v.recipe,
    ...(typeof dishName === 'string' && { dishName }),
    ...(typeof cuisine === 'string' && { cuisine }),
    ...(typeof category === 'string' && { category }),
    ...(ingredients !== undefined && { ingredients }),
    ...(steps !== undefined && { steps }),
  };
  const checked = validateAnalysis({ isCooking: true, ...merged });
  if (!checked.ok) return 'invalid';
  const { isCooking: _c, ...recipe } = checked.value;
  await recordCorrection(store, v, recipe, now, 'edit');
  await putVideo(store, { ...v, recipe });
  await store.delete('cache/popular');
  return 'ok';
}

export type ImportResult = { videoId: string; result: 'ok' | 'exists' | 'invalid' | 'not_cooking' | 'not_public' | 'error'; reason?: string };

/** Gemini 웹이 낸 글에서 JSON 객체를 모두 꺼낸다(코드 블록, 앞뒤 설명, 배열로 묶인 것도 읽는다). */
export function pickJsons(text: string): unknown[] {
  const out: unknown[] = [];
  let from = text.indexOf('{');
  while (from >= 0) {
    let depth = 0;
    let inString = false;
    let end = -1;
    for (let i = from; i < text.length && end < 0; i++) {
      const c = text[i];
      if (inString) {
        if (c === '\\') i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) end = i;
    }
    if (end < 0) {
      // 닫히지 않은 것은 깨진 것으로 세고, 그 뒤의 것을 계속 읽는다.
      out.push(undefined);
      from = text.indexOf('{', from + 1);
      continue;
    }
    try {
      out.push(JSON.parse(text.slice(from, end + 1)));
    } catch {
      out.push(undefined);
    }
    from = text.indexOf('{', end + 1);
  }
  return out;
}

const idOf = (raw: unknown, fallback: string) => {
  const v = (raw as { videoId?: unknown } | undefined)?.videoId;
  if (typeof v !== 'string') return fallback;
  return (/^[A-Za-z0-9_-]{11}$/.test(v.trim()) ? v.trim() : parseVideoId(v)) || fallback;
};

async function importOne(
  store: Store,
  deps: { oembed: (videoId: string) => Promise<OembedResult>; now: number },
  videoId: string,
  raw: unknown,
): Promise<ImportResult> {
  const r = (result: ImportResult['result'], reason?: string): ImportResult => ({ videoId, result, ...(reason && { reason }) });
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return r('invalid', '영상 번호를 알 수 없어요.');
  if (!raw || typeof raw !== 'object') return r('invalid', 'JSON을 읽지 못했어요.');
  if (await getVideo(store, videoId)) return r('exists');
  const { videoId: _v, ...a } = withSeconds(raw) as Record<string, unknown>;
  // 웹 채팅은 영상 길이를 틀리기 쉽다. 단계가 그보다 뒤에서 끝나면 길이를 맞춘다.
  if (Array.isArray(a.steps)) {
    const last = Math.max(0, ...a.steps.map(s => Number((s as { endSec?: unknown })?.endSec) || 0));
    if (typeof a.durationSec !== 'number' || a.durationSec < last) a.durationSec = last;
  }
  const checked = validateAnalysis(a);
  if (!checked.ok) return r('invalid', checked.reason);
  if (!checked.value.isCooking) return r('not_cooking');
  if (checked.value.durationSec > config.maxDurationSec) return r('invalid', '영상이 너무 길어요.');
  const recipe = cleanRecipe(checked.value);
  if (!recipe) return r('invalid', '정리한 결과가 올바르지 않아요.');
  if (mostlyNoAmount(recipe.ingredients)) return r('invalid', '분량이 안 나온 재료가 너무 많아요.');
  const info = await deps.oembed(videoId).catch((): OembedResult => ({ status: 'error' }));
  if (info.status === 'not_public') return r('not_public');
  if (info.status === 'error') return r('error');
  const doc = newVideo({
    videoId,
    status: 'ok',
    recipe: { ...recipe, steps: clampTimes(recipe.steps, recipe.durationSec) },
    title: (info.status === 'ok' && info.title) || recipe.dishName?.trim() || '이름 없는 요리',
    channel: info.status === 'ok' ? info.channel : '',
    noEmbed: info.status === 'no_embed',
    now: deps.now,
  });
  await putVideo(store, { ...doc, verified: true, model: 'gemini-web' });
  return r('ok');
}

/**
 * 운영자가 Gemini 웹에서 받은 분석을 서버에 넣는다. 영상마다 JSON 하나이고, 각 JSON 의 videoId 로 영상을 정한다
 * (하나만 넣을 때는 videoId 가 없으면 fallback 을 쓴다). 올바른 모양일 때만 저장하고 바로 확인됨으로 표시한다.
 */
export async function adminImport(
  store: Store,
  deps: { oembed: (videoId: string) => Promise<OembedResult>; now: number },
  text: string,
  fallback = '',
): Promise<ImportResult[]> {
  const raws = pickJsons(text);
  if (raws.length === 0) return [{ videoId: fallback, result: 'invalid', reason: 'JSON을 찾지 못했어요.' }];
  const results: ImportResult[] = [];
  for (const raw of raws) results.push(await importOne(store, deps, idOf(raw, raws.length === 1 ? fallback : ''), raw));
  if (results.some(x => x.result === 'ok')) await store.delete('cache/popular');
  return results;
}

export async function adminRemove(store: Store, videoId: string): Promise<boolean> {
  if (!(await getVideo(store, videoId))) return false;
  await store.delete(`videos/${videoId}`);
  await store.delete('cache/popular');
  return true;
}

/** 지출, 저장된 영상 수, 사전에 없는 재료 */
export async function adminStats(store: Store, now: number) {
  const day = await store.get<{ krw: number }>(`spend/day_${dayKey(now)}`);
  const month = await store.get<{ krw: number }>(`spend/month_${new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 7)}`);
  const all = await store.list<VideoDoc>('videos', SCAN);
  const unknown = new Map<string, number>();
  for (const v of all)
    for (const i of v.recipe?.ingredients ?? [])
      if (!isKnownIngredient(i.name)) unknown.set(i.name, (unknown.get(i.name) ?? 0) + 1);
  return {
    dayKrw: Math.round(day?.krw ?? 0),
    monthKrw: Math.round(month?.krw ?? 0),
    videos: all.length,
    saves: all.reduce((n, v) => n + v.saves, 0),
    unknownIngredients: [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([name]) => name),
  };
}
