import { validateAnalysis, type Analysis, type Recipe } from '../shared/recipe';
import { generate as generateWithFirebase } from './model';

export class ApiError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const TIMEOUT_MS = 300_000;
const RETRY_WITHIN_MS = 100_000;

type Deps = { fetch: typeof fetch; generate: (videoId: string) => Promise<string> };

function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const status = (e as { customErrorData?: { status?: number } }).customErrorData?.status;
  if (status === 429) return new ApiError('quota');
  if (status === 503) return new ApiError('busy');
  if (status === 401 || status === 403) return new ApiError('unauthorized');
  if (/network request failed/i.test(String((e as Error).message))) return new ApiError('offline');
  console.warn('analysis failed', e);
  return new ApiError('analysis_failed');
}

function withoutSingleDish<T extends Pick<Analysis, 'ingredients' | 'steps'>>(a: T): T {
  if (new Set([...a.ingredients, ...a.steps].map(x => x.dish).filter(Boolean)).size > 1) return a;
  const drop = <X extends { dish?: string }>({ dish, ...x }: X) => x;
  return { ...a, ingredients: a.ingredients.map(drop), steps: a.steps.map(drop) };
}

async function analyze(videoId: string, deps: Deps): Promise<Recipe> {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
  const info = await deps.fetch(`https://www.youtube.com/oembed?url=${watch}&format=json`);
  // oEmbed 의 401 은 올린 사람이 퍼가기를 막은 영상이다. 공개 영상이면 글 레시피는 만들 수 있다.
  const noEmbed = info.status === 401;
  if ([403, 404].includes(info.status)) throw new ApiError('not_public');
  if (!info.ok && !noEmbed) throw new ApiError('analysis_failed');
  const { title, author_name } = noEmbed ? { title: '', author_name: '' } : await info.json();

  const started = Date.now();
  let analysis: Analysis | undefined;
  for (let attempt = 0; attempt < 2 && !analysis; attempt++) {
    if (attempt > 0 && Date.now() - started > RETRY_WITHIN_MS) break;
    const output = await deps.generate(videoId).catch(e => {
      const status = (e as { customErrorData?: { status?: number } }).customErrorData?.status;
      if (noEmbed && (status === 400 || status === 403)) throw new ApiError('not_public');
      throw e;
    });
    try {
      const result = validateAnalysis(JSON.parse(output));
      if (result.ok) analysis = result.value;
      else console.warn('bad analysis', result.reason);
    } catch {
      console.warn('bad analysis: not json');
    }
  }
  if (!analysis) throw new ApiError('analysis_failed');
  const { isCooking, ...rest } = analysis;
  if (!isCooking) throw new ApiError('not_cooking');
  return {
    ...withoutSingleDish(rest),
    videoId,
    title: title || rest.dishName?.trim() || '이름 없는 요리',
    channel: author_name,
    createdAt: Date.now(),
    ...(noEmbed && { noEmbed }),
  };
}

export async function requestAnalysis(
  videoId: string,
  signal: AbortSignal,
  deps: Deps = { fetch, generate: generateWithFirebase },
): Promise<Recipe> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel = () => {};
  const stop = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError('timeout')), TIMEOUT_MS);
    cancel = () => reject(new ApiError('cancelled'));
    signal.addEventListener('abort', cancel);
  });
  try {
    return await Promise.race([analyze(videoId, deps), stop]);
  } catch (e) {
    throw toApiError(e);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}
