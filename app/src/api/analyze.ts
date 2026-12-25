import { validateAnalysis, type Recipe } from '../shared/recipe';
import { callAnalyze, type AnalyzePayload, type Stats } from './call';

export class ApiError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const TIMEOUT_MS = 300_000;

type Deps = { call: (videoId: string) => Promise<AnalyzePayload> };

// 서버가 알려 주는 이유 중 앱이 따로 안내하는 것은 그대로 쓰고, 나머지는 "가져오지 못했어요"가 된다.
const KNOWN = [
  'not_cooking',
  'not_public',
  'too_long',
  'daily_limit',
  'attempt_limit',
  'video_failed_today',
  'budget',
  'busy',
];

export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const code = (e as { code?: string }).code ?? '';
  // 이 라이브러리는 'unauthenticated' 처럼 접두어 없는 코드를 준다. 'functions/…' 형태도 함께 받는다.
  const short = code.replace(/^functions\//, '');
  if (short === 'unauthenticated' || short === 'permission-denied') return new ApiError('unauthorized');
  if (short === 'deadline-exceeded') return new ApiError('timeout');
  if (short === 'unavailable' || /network request failed/i.test(String((e as Error).message))) return new ApiError('offline');
  console.warn('analysis failed', e);
  return new ApiError('analysis_failed');
}

async function fetchRecipe(videoId: string, deps: Deps): Promise<{ recipe: Recipe; stats?: Stats }> {
  const payload = await deps.call(videoId);
  if (!payload.ok) {
    if (payload.code === 'unauthenticated') throw new ApiError('unauthorized');
    throw new ApiError(KNOWN.includes(payload.code) ? payload.code : 'analysis_failed');
  }
  const { videoId: id, title, channel, channelImage, noEmbed, ...analysis } = payload.recipe as Record<string, unknown>;
  const checked = validateAnalysis({ isCooking: true, ...analysis });
  if (!checked.ok || typeof id !== 'string' || typeof title !== 'string' || typeof channel !== 'string') {
    console.warn('bad recipe from server');
    throw new ApiError('analysis_failed');
  }
  const { isCooking: _isCooking, ...rest } = checked.value;
  return {
    recipe: { ...rest, videoId: id, title, channel, createdAt: Date.now(), ...(typeof channelImage === 'string' && { channelImage }), ...(noEmbed === true && { noEmbed: true }) },
    stats: payload.stats,
  };
}

/** 내 폰에 없는 레시피를 서버에서 읽어 온다(미리보기). 이미 저장된 영상이라 새 분석은 하지 않는다. */
export async function fetchPreview(
  videoId: string,
  deps: Deps = { call: id => callAnalyze(id, true) },
): Promise<{ recipe: Recipe; stats?: Stats } | null> {
  try {
    return await fetchRecipe(videoId, deps);
  } catch {
    return null;
  }
}

export async function requestAnalysis(
  videoId: string,
  signal: AbortSignal,
  deps: Deps = { call: callAnalyze },
): Promise<Recipe> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel = () => {};
  const stop = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError('timeout')), TIMEOUT_MS);
    cancel = () => reject(new ApiError('cancelled'));
    signal.addEventListener('abort', cancel);
  });
  try {
    return (await Promise.race([fetchRecipe(videoId, deps), stop])).recipe;
  } catch (e) {
    throw toApiError(e);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}
