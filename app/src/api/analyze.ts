import type { Recipe } from '../shared/recipe';

export class ApiError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const TIMEOUT_MS = 300_000;

export async function requestAnalysis(videoId: string, signal: AbortSignal): Promise<Recipe> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  const cancel = () => controller.abort();
  signal.addEventListener('abort', cancel);
  try {
    const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL ?? ''}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-app-token': process.env.EXPO_PUBLIC_APP_TOKEN ?? '' },
      body: JSON.stringify({ videoId }),
      signal: controller.signal,
    });
    const body = await response.json();
    if (!response.ok) throw new ApiError(body.error ?? 'analysis_failed');
    return body as Recipe;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(timedOut ? 'timeout' : 'offline');
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}
