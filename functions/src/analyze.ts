import { config } from './config';
import { normalizeIngredient, normalizeName } from './normalize';
import { validateAnalysis, type Analysis } from './shared/recipe';
import type { Store } from './store';
import { cancelReservation, recordFailure, refundNews, reserve, settle, type Denied } from './usage';
import { acquireLock, getVideo, newVideo, putVideo, releaseLock, updateVideo, waitForResult, type VideoDoc, type VideoRecipe } from './videos';

export type OembedResult =
  | { status: 'ok'; title: string; channel: string }
  | { status: 'no_embed' }
  | { status: 'not_public' }
  | { status: 'error' };

/** Gemini 가 실패해도 이미 쓴 토큰이 있으면 오류에 실려 온다. */
export type GeminiFailure = Error & { code?: string; inputTokens?: number; outputTokens?: number };

export type Deps = {
  store: Store;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  oembed: (videoId: string) => Promise<OembedResult>;
  /** 유튜브가 알려 주는 영상 길이(초). 모르면 undefined. */
  duration: (videoId: string) => Promise<number | undefined>;
  gemini: (videoId: string) => Promise<{ analysis: Analysis; inputTokens: number; outputTokens: number }>;
};

export type Code = Denied | 'not_found' | 'not_cooking' | 'not_public' | 'too_long' | 'analysis_failed' | 'busy';
export type Result = { ok: true; video: VideoDoc; fromCache: boolean } | { ok: false; code: Code };

const fail = (code: Code): Result => ({ ok: false, code });

// 요리가 하나뿐이면 재료와 단계의 dish 이름은 필요 없다.
function withoutSingleDish(r: VideoRecipe): VideoRecipe {
  const dishes = new Set([...r.ingredients, ...r.steps].map(x => x.dish).filter(Boolean));
  if (dishes.size > 1) return r;
  const drop = <X extends { dish?: string }>({ dish: _d, ...x }: X) => x;
  return { ...r, ingredients: r.ingredients.map(drop), steps: r.steps.map(drop) };
}

/** 영상 길이를 넘는 단계 시간을 영상 안으로 맞춘다. 거절하지 않는다(어긋난 시간은 운영자가 고칠 수 있다). */
export function clampTimes<S extends { startSec: number; endSec: number }>(steps: S[], lengthSec: number): S[] {
  return steps.map(s => {
    const endSec = Math.max(1, Math.min(s.endSec, Math.floor(lengthSec)));
    const startSec = Math.max(0, Math.min(s.startSec, endSec - 1));
    return { ...s, startSec, endSec };
  });
}

export function cleanRecipe(a: Analysis): VideoRecipe | undefined {
  const { isCooking: _c, ...rest } = a;
  const recipe = withoutSingleDish({
    ...rest,
    ingredients: rest.ingredients.map(normalizeIngredient),
    steps: rest.steps.map(s => ({ ...s, ingredients: s.ingredients.map(normalizeName) })),
  });
  // 정리한 결과도 앱이 받는 모양이어야 한다. 아니면 모두에게 영영 실패하는 레시피가 저장된다.
  return validateAnalysis({ isCooking: true, ...recipe }).ok ? recipe : undefined;
}

async function fromStored(deps: Deps, doc: VideoDoc): Promise<Result> {
  if (doc.status === 'not_cooking') return fail('not_cooking');
  const now = deps.now();
  if (!doc.noEmbed && now - doc.metaAt > config.metaRefreshMs) {
    const info = await deps.oembed(doc.videoId).catch((): OembedResult => ({ status: 'error' }));
    if (info.status === 'ok') {
      // 제목과 채널명만 바꾼다. 그사이 바뀐 신고 수나 확인 표시를 덮어쓰지 않는다.
      doc = await updateVideo(deps.store, doc.videoId, cur => ({ ...cur, title: info.title, channel: info.channel, metaAt: now }));
    }
  }
  return { ok: true, video: doc, fromCache: true };
}

export async function analyzeVideo(deps: Deps, { uid, videoId, admin, cachedOnly }: { uid: string; videoId: string; admin?: boolean; cachedOnly?: boolean }): Promise<Result> {
  const { store } = deps;
  const stored = await getVideo(store, videoId);
  if (stored) return fromStored(deps, stored);
  // 읽기만 하는 요청(미리보기, 별점). 서버에 없으면 새로 분석하지 않는다(지운 영상이 되살아나고 돈이 든다).
  if (cachedOnly) return fail('not_found');

  const slot = await reserve(store, { uid, videoId, now: deps.now(), admin });
  if (!slot.ok) return fail(slot.reason);
  const cancel = () => cancelReservation(store, { uid, now: deps.now() });

  const owner = `${uid}:${Math.random().toString(36).slice(2)}`;
  if (!(await acquireLock(store, videoId, owner, deps.now()))) {
    // 다른 요청이 분석 중이다. 내 자리는 돌려주고, 끝나길 기다렸다 그 결과를 쓴다.
    await cancel();
    const done = await waitForResult(store, videoId, {
      until: deps.now() + config.waitMs,
      pollMs: 2000,
      now: deps.now,
      sleep: deps.sleep,
    });
    if (done && 'video' in done) return fromStored(deps, done.video);
    return fail(done ? (done.failed as Code) : 'busy');
  }

  let failure: Code | undefined;
  const finish = (r: Result): Result => {
    if (!r.ok && r.code !== 'not_cooking') failure = r.code;
    return r;
  };

  try {
    // 잠금을 얻는 사이 다른 요청이 끝냈을 수 있다.
    const again = await getVideo(store, videoId);
    if (again) {
      await cancel();
      return fromStored(deps, again);
    }

    const info = await deps.oembed(videoId).catch((): OembedResult => ({ status: 'error' }));
    if (info.status === 'not_public') {
      await cancel();
      await recordFailure(store, { videoId, now: deps.now() });
      return finish(fail('not_public'));
    }
    if (info.status === 'error') {
      await cancel(); // 유튜브 쪽 문제는 영상의 실패로 세지 않는다.
      return finish(fail('analysis_failed'));
    }

    const length = await deps.duration(videoId).catch(() => undefined);
    if (length !== undefined && length > config.maxDurationSec) {
      await cancel();
      return finish(fail('too_long'));
    }

    let out: Awaited<ReturnType<Deps['gemini']>>;
    try {
      out = await deps.gemini(videoId);
    } catch (e) {
      const err = e as GeminiFailure;
      // 429 처럼 부르기 전에 막힌 것은 토큰 0 을 달고 온다. 그건 비용이 든 것이 아니다.
      const billed = !!(err.inputTokens || err.outputTokens);
      if (billed) await settle(store, { now: deps.now(), inputTokens: err.inputTokens ?? 0, outputTokens: err.outputTokens ?? 0 });
      if (err.code === 'quota' || err.code === 'busy') {
        // 우리 쪽 한도나 서버 사정이다. 영상의 실패로 세지 않는다.
        if (billed) await refundNews(store, { uid, now: deps.now() });
        else await cancel();
        return finish(fail('busy'));
      }
      // 퍼가기가 막힌 영상을 Gemini 가 못 읽으면 볼 수 없는 영상이다.
      // 토큰 값이 없는 실패(시간 초과, 연결 오류)는 잡아 둔 비용을 풀어 준다. 안 풀면 안 쓴 돈으로 하루 한도가 찬다.
      if (!billed) await settle(store, { now: deps.now(), inputTokens: 0, outputTokens: 0 });
      await refundNews(store, { uid, now: deps.now() });
      await recordFailure(store, { videoId, now: deps.now() });
      return finish(fail(info.status === 'no_embed' && err.code === 'upstream' ? 'not_public' : 'analysis_failed'));
    }
    await settle(store, { now: deps.now(), inputTokens: out.inputTokens, outputTokens: out.outputTokens });

    const { analysis } = out;
    const now = deps.now();
    if (!analysis.isCooking) {
      await putVideo(store, newVideo({ videoId, status: 'not_cooking', title: '', channel: '', now }));
      return finish(fail('not_cooking'));
    }
    if (analysis.durationSec > config.maxDurationSec) {
      await refundNews(store, { uid, now });
      await recordFailure(store, { videoId, now });
      return finish(fail('too_long'));
    }

    const recipe = cleanRecipe(analysis);
    if (!recipe) {
      await refundNews(store, { uid, now });
      await recordFailure(store, { videoId, now });
      return finish(fail('analysis_failed'));
    }
    const doc = newVideo({
      videoId,
      status: 'ok',
      recipe: {
        ...recipe,
        ...(length !== undefined && { durationSec: length }),
        steps: clampTimes(recipe.steps, length ?? analysis.durationSec),
      },
      title: (info.status === 'ok' && info.title) || recipe.dishName?.trim() || '이름 없는 요리',
      channel: info.status === 'ok' ? info.channel : '',
      noEmbed: info.status === 'no_embed',
      now,
    });
    await putVideo(store, doc);
    return { ok: true, video: doc, fromCache: false };
  } finally {
    await releaseLock(store, videoId, owner, failure ? { code: failure, at: deps.now() } : undefined);
  }
}
